import * as constants from '../src/constants';
import {
  ALTAR_UPGRADE_COSTS,
  BASE_SUMMON_COST,
  BLESSED_SUMMON_INTERVAL_CASUAL,
  BLESSED_SUMMON_INTERVAL_HARD,
  BOSS_FREEZE_COOLDOWN,
  BOSS_PULLBACK_COOLDOWN,
  CASUAL_MODE_BASE_HP,
  COMMANDER_AURA_RADIUS,
  COMMANDER_HASTE_BONUS,
  COMMANDER_REGEN_PCT,
  COMBAT_SLOT_COUNT,
  ELEMENTS,
  ENEMY_BASE_STATS,
  GAME_HEIGHT,
  GAME_WIDTH,
  GUARDIAN_T1_STATS,
  HARD_BOSS_SLAM_STUN,
  HARD_BOSS_TELEGRAPH_DURATION,
  HARD_BOSS_TELEGRAPH_INTERVAL,
  HARD_BOSS_TELEGRAPH_RADIUS,
  HARD_MODE_BASE_HP,
  HARD_MODE_ENEMY_HP_MULT,
  HARD_MODE_ENEMY_SPEED_MULT,
  HARD_PEDESTAL_CRACK_AS_PENALTY,
  HARD_PEDESTAL_CRACK_DURATION,
  HARD_SHIELD_HP_RATIO,
  HARD_SHIELD_SAME_ELEMENT_RESIST,
  HARD_SHIELD_START_WAVE,
  INTEREST_CAP,
  LIVING_SLOTS,
  MAX_NEIGHBOR_HASTE_BONUS,
  MAX_SHADOWFLAME_LAKES_PER_GUARDIAN,
  MAX_SUMMON_COST_CASUAL,
  MAX_SUMMON_COST_HARD,
  MAX_SUMMON_COST_INFLATION,
  MICRO_QUESTS,
  PASSIVE_GOLD_PER_SEC,
  PITY_OCCUPIED_THRESHOLD,
  RANK_R1_EQUIVALENT,
  REACTION_COMBO_BONUS_PER_STACK,
  REACTION_COMBO_MAX_BONUS,
  ROT_BURST_COOLDOWN,
  STARTING_GOLD,
  SUMMON_COST_STEP,
  TOTAL_SLOT_COUNT,
  WAVE_CLEAR_BONUS_BASE,
  WAVE_CLEAR_BONUS_PER_WAVE,
  WAVES_18,
} from '../src/constants';
import {
  ALL_TITANS,
  ELEMENT_ORDER,
  SOLO_ELEMENT_PROGRESSION,
  TITAN_IDS,
  TITAN_VII_REGISTRY,
  evaluateTwoMerge,
  getEffectiveDps,
  getSoloSpec,
  getTitanSpec,
  type SoloDragonSpec,
  type TitanId,
  type TitanSpec,
} from '../src/DragonRegistry';
import { createSeededRng, getDailyChallengeConfig, getWaveEntries } from '../src/EndlessAndDaily';
import { PathSpline } from '../src/PathSpline';
import type { AltarLevel, DragonRank, ElementType, EnemyKind, GameMode, Guardian, MutatorId, SoloRank } from '../src/types';

// Optional new constants (gracefully fallback when running baseline before edits)
const MAX_HEAL_PER_WAVE: number =
  'MAX_HEAL_PER_WAVE' in constants ? (constants as { MAX_HEAL_PER_WAVE: number }).MAX_HEAL_PER_WAVE : 9999;
const CASUAL_BOSS_SLAM_STUN: number =
  'CASUAL_BOSS_SLAM_STUN' in constants
    ? (constants as { CASUAL_BOSS_SLAM_STUN: number }).CASUAL_BOSS_SLAM_STUN
    : 1.1;

type Archetype = 'sloppy_casual' | 'engaged_casual' | 'skilled_tactician' | 'engaged_hard' | 'skilled_hard';

interface SimConfig {
  archetype: Archetype;
  mode: GameMode;
  seed: number;
  maxWaves?: number;
  mutators?: MutatorId[];
  forcedEarlyElements?: ElementType[];
  preferredElement?: ElementType;
  dodgeChance?: number;
  ignoreInterest?: boolean;
  lateAltar?: boolean;
  randomPlacement?: boolean;
  preferReactions?: boolean;
  maxEarlySummonBudget?: number;
  baseHpOverride?: number;
}

interface SimEnemy {
  id: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  speed: number;
  armor: number;
  baseDamage: number;
  goldReward: number;
  pathDist: number;
  x: number;
  y: number;
  slowTimer: number;
  slowStrength: number;
  freezeTimer: number;
  stunTimer: number;
  rootTimer: number;
  rootCooldown: number;
  shockTimer: number;
  shockCritBonus: number;
  brittleTimer: number;
  brittleBonus: number;
  burnTimer: number;
  burnDps: number;
  maxBurnRank: number;
  burnOwnerId?: number;
  poisonTimer: number;
  poisonDps: number;
  poisonStacks: number;
  poisonOwnerId?: number;
  poisonArmorPen: number;
  poisonTrueDamage: boolean;
  poisonLowHpDouble: boolean;
  poisonLowHpThreshold: number;
  poisonLowHpMult: number;
  poisonSpreadOnDeath: boolean;
  wildfireDetonateDamage: number;
  wildfireDetonateRadius: number;
  wildfireSpreadsStatuses: boolean;
  abyssMarkTimer: number;
  abyssMarkDamage: number;
  abyssMarkShare: number;
  abyssMarkOwnerId?: number;
  shatterTimer: number;
  waterHitCount: number;
  freezeBossCooldown: number;
  rotBurstCooldown: number;
  pullBackBossCooldown: number;
  healBlockTimer: number;
  shieldElement: ElementType | null;
  shieldHp: number;
  shieldMaxHp: number;
  isCommander: boolean;
  commanderAura: 'haste' | 'regen' | null;
  bossSlamCooldown: number;
  transformed: boolean;
  spawnWave: number;
}

interface SimPuddle {
  x: number;
  y: number;
  radius: number;
  dps: number;
  t: number;
  duration: number;
  sourceGuardianId?: number;
  element: ElementType;
  isTrueDamage: boolean;
  blocksRegen: boolean;
}

interface SimTelegraph {
  slotIndex: number;
  bossId: number;
  t: number;
  duration: number;
}

interface SimGuardian extends Guardian {
  totalDamageDealt: number;
}

interface SimResult {
  victory: boolean;
  waveReached: number;
  hpLeft: number;
  maxHp: number;
  damageByWave: number[];
  hpLostByWave: number[];
  titansAwakened: number;
  altarLv2Wave: number;
  altarLv3Wave: number;
  totalInterest: number;
  totalHealed: number;
  totalGoldEarned: number;
  reactionsTriggered: number;
  bossKillsWave: Record<number, number>; // wave -> time to kill last boss in wave
}

const SLOT_POS = LIVING_SLOTS.map((s) => ({
  x: s.uv.x * GAME_WIDTH,
  y: s.uv.y * GAME_HEIGHT,
  isCombat: s.isCombat,
}));

const HARD_SHIELD_ELEMENTS: ElementType[] = ['fire', 'water', 'dark'];

// Rank combat pedestals by actual path coverage (precomputed from spline)
function computePedestalCoverage(spline: PathSpline): number[] {
  const scores: number[] = [];
  for (let i = 0; i < COMBAT_SLOT_COUNT; i++) {
    const p = SLOT_POS[i];
    let hits = 0;
    for (let d = 0; d <= spline.totalLength; d += 25) {
      const pt = spline.getPointAtDistance(d);
      if (Math.hypot(pt.x - p.x, pt.y - p.y) <= 360) hits++;
    }
    scores.push(hits);
  }
  return scores;
}

const SPLINE = new PathSpline();
const PEDESTAL_COVERAGE = computePedestalCoverage(SPLINE);
const PEDESTALS_BY_BEST = [...Array(COMBAT_SLOT_COUNT).keys()].sort(
  (a, b) => PEDESTAL_COVERAGE[b] - PEDESTAL_COVERAGE[a]
);

function getCounterElements(el: ElementType): ElementType[] {
  if (el === 'fire') return ['water'];
  if (el === 'water') return ['fire', 'light'];
  if (el === 'dark') return ['light', 'nature'];
  return [];
}

function getSpec(g: Guardian): SoloDragonSpec | TitanSpec {
  if (g.rank === 7) return getTitanSpec((g.titanId ?? g.dragonId ?? g.element) as TitanId);
  return getSoloSpec(g.element, g.rank as SoloRank);
}

function getGuardianElements(g: Guardian): ElementType[] {
  if (g.rank === 7) return getTitanSpec((g.titanId ?? g.dragonId ?? g.element) as TitanId).elements;
  return [g.element];
}

export function runSimulation(cfg: SimConfig): SimResult {
  const rng = createSeededRng(cfg.seed);
  const mode = cfg.mode;
  const mutators = new Set<MutatorId>(cfg.mutators ?? []);
  const maxWaves = cfg.maxWaves ?? WAVES_18.length;

  let baseMaxHp = cfg.baseHpOverride ?? (mode === 'hard' ? (mutators.has('fragile_gate') ? 1 : HARD_MODE_BASE_HP) : CASUAL_MODE_BASE_HP);
  let baseHp = baseMaxHp;
  let gold = STARTING_GOLD;
  let goldTrickleAcc = 0;
  let totalInterest = 0;
  let totalHealed = 0;
  let healedThisWave = 0;
  let totalGoldEarned = STARTING_GOLD;
  let reactionsTriggered = 0;

  let altarLevel: AltarLevel = 1;
  let altarLv2Wave = -1;
  let altarLv3Wave = -1;
  let summonCount = 0;
  let blessedCounter = 0;
  let lv3BlessedTriggerCount = 0;
  let earlyForcedIdx = 0;
  let elementBag: ElementType[] = [];

  let nextId = 1;
  const guardians: SimGuardian[] = [];
  const enemies: SimEnemy[] = [];
  const puddles: SimPuddle[] = [];
  const telegraphs: SimTelegraph[] = [];
  const pedestalCrack = new Array(TOTAL_SLOT_COUNT).fill(0);
  const awardedTrophies = new Set<number>();
  const completedQuests = new Set<string>();
  const bossKillsWave: Record<number, number> = {};

  let hardShieldCycle = 0;
  let hardKnightCount = 0;
  let hardCommanderCycle = 0;
  let reactionCombo = 0;
  let reactionComboTimer = 0;
  let titansAwakened = 0;

  const damageByWave: number[] = [];
  const hpLostByWave: number[] = [];

  // Archetype knobs
  const dodgeChance =
    cfg.dodgeChance ?? (cfg.archetype === 'skilled_hard' ? 0.85 : cfg.archetype === 'engaged_hard' ? 0.1 : 0);
  const ignoreInterest = cfg.ignoreInterest ?? cfg.archetype === 'sloppy_casual';
  const lateAltar = cfg.lateAltar ?? cfg.archetype === 'sloppy_casual';
  const randomPlacement = cfg.randomPlacement ?? cfg.archetype === 'sloppy_casual';
  const preferReactions =
    cfg.preferReactions ??
    (cfg.archetype === 'skilled_tactician' || cfg.archetype === 'skilled_hard' || cfg.archetype === 'engaged_casual' || cfg.archetype === 'engaged_hard');

  function getSummonCost(): number {
    const hasInflation = mode === 'hard' && mutators.has('mana_inflation');
    const maxCap = hasInflation
      ? MAX_SUMMON_COST_INFLATION
      : mode === 'hard'
        ? MAX_SUMMON_COST_HARD
        : MAX_SUMMON_COST_CASUAL;
    const stepInterval = hasInflation ? 3 : 4;
    return Math.min(maxCap, BASE_SUMMON_COST + Math.floor(summonCount / stepInterval) * SUMMON_COST_STEP);
  }

  function getComboMult(): number {
    if (reactionCombo <= 1) return 1;
    return 1 + Math.min(REACTION_COMBO_MAX_BONUS, (reactionCombo - 1) * REACTION_COMBO_BONUS_PER_STACK);
  }

  function registerReaction(): void {
    reactionsTriggered++;
    reactionCombo = reactionComboTimer > 0 ? reactionCombo + 1 : 1;
    reactionComboTimer = 3.5;
  }

  function healBase(amount: number): void {
    if (amount <= 0) return;
    const allowedWave = Math.max(0, MAX_HEAL_PER_WAVE - healedThisWave);
    const eff = Math.min(amount, allowedWave, baseMaxHp - baseHp);
    if (eff > 0) {
      baseHp += eff;
      healedThisWave += eff;
      totalHealed += eff;
    }
  }

  function refillBag(): void {
    elementBag = [...ELEMENTS, ...ELEMENTS];
    for (let i = elementBag.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [elementBag[i], elementBag[j]] = [elementBag[j], elementBag[i]];
    }
  }

  function hasAnyMerge(): boolean {
    const active = guardians.filter((g) => g.state === 'active' && g.rank < 7);
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        if (evaluateTwoMerge(active[i], active[j]) !== null) return true;
      }
    }
    return false;
  }

  function pickElement(): ElementType {
    if (cfg.forcedEarlyElements && earlyForcedIdx < cfg.forcedEarlyElements.length) {
      return cfg.forcedEarlyElements[earlyForcedIdx++];
    }
    if (guardians.length >= PITY_OCCUPIED_THRESHOLD && !hasAnyMerge()) {
      const pool = guardians.filter((g) => g.state === 'active' && g.rank <= 5);
      const fallback = pool.length > 0 ? pool : guardians.filter((g) => g.state === 'active' && g.rank === 6);
      if (fallback.length > 0) {
        const minRank = Math.min(...fallback.map((g) => g.rank));
        const cand = fallback.find((g) => g.rank === minRank && g.slotIndex < COMBAT_SLOT_COUNT) ?? fallback.find((g) => g.rank === minRank)!;
        const idx = elementBag.indexOf(cand.element);
        if (idx !== -1) elementBag.splice(idx, 1);
        return cand.element;
      }
    }
    if (elementBag.length === 0) refillBag();
    return elementBag.pop()!;
  }

  function findFreeSlot(): number {
    for (let i = COMBAT_SLOT_COUNT; i < TOTAL_SLOT_COUNT; i++) {
      if (!guardians.some((g) => g.slotIndex === i)) return i;
    }
    for (let i = 0; i < COMBAT_SLOT_COUNT; i++) {
      if (!guardians.some((g) => g.slotIndex === i)) return i;
    }
    return -1;
  }

  function makeGuardian(el: ElementType, slotIndex: number, rank: SoloRank, cost: number): SimGuardian {
    const g: SimGuardian = {
      id: nextId++,
      slotIndex,
      element: el,
      dragonId: el,
      rank,
      state: 'active',
      stateTimer: 0,
      stunTimer: 0,
      attackCooldown: 0,
      attackAnimTimer: 0,
      attackAnimDuration: 0.5,
      shotsFired: 0,
      idlePhase: 0,
      idleOffset: 0,
      blinkTimer: 1,
      blinkRemaining: 0,
      flipX: false,
      recoil: 0,
      victoryJumpPhase: 0,
      investedGold: cost,
      totalDamageDealt: 0,
    };
    if (rank === 1 && el === 'nature') {
      const sp = getSoloSpec('nature', 1);
      if (sp.healOnHatch) healBase(sp.healOnHatch);
    }
    return g;
  }

  function pickMirrorElement(targetRank: SoloRank): ElementType {
    const checkRank = (rank: SoloRank): ElementType | null => {
      const counts = new Map<ElementType, number>();
      for (const g of guardians) {
        if (g.rank !== rank) continue;
        counts.set(g.element, (counts.get(g.element) ?? 0) + 1);
      }
      const unpaired = [...counts.entries()].filter(([, c]) => c % 2 === 1);
      if (unpaired.length === 0) return null;
      unpaired.sort((a, b) => getEffectiveDps(getSoloSpec(b[0], rank)) - getEffectiveDps(getSoloSpec(a[0], rank)));
      return unpaired[0][0];
    };
    const exact = checkRank(targetRank);
    if (exact) return exact;
    for (let r = 1; r <= 5; r++) {
      if (r === targetRank) continue;
      const cand = checkRank(r as SoloRank);
      if (cand) return cand;
    }
    return pickElement();
  }

  function doSummon(): boolean {
    const slot = findFreeSlot();
    if (slot === -1) return false;
    const cost = getSummonCost();
    if (gold < cost) return false;
    gold -= cost;
    summonCount++;
    blessedCounter++;
    const interval = mode === 'hard' ? BLESSED_SUMMON_INTERVAL_HARD : BLESSED_SUMMON_INTERVAL_CASUAL;
    const isBlessed = blessedCounter >= interval;
    if (isBlessed) blessedCounter = 0;

    let el: ElementType;
    let rank: SoloRank;
    if (isBlessed) {
      if (altarLevel === 1) rank = 2;
      else if (altarLevel === 2) rank = 3;
      else {
        lv3BlessedTriggerCount++;
        rank = lv3BlessedTriggerCount % 3 === 0 ? 5 : 4;
      }
      el = pickMirrorElement(rank);
    } else {
      el = pickElement();
      if (altarLevel === 1) rank = 1;
      else if (altarLevel === 2) rank = rng() < 0.82 ? 2 : 3;
      else rank = rng() < 0.85 ? 3 : 4;
    }
    guardians.push(makeGuardian(el, slot, rank, cost));
    return true;
  }

  function tryUpgradeAltar(waveNum: number): boolean {
    if (altarLevel >= 3) return false;
    const nextLv = (altarLevel + 1) as 2 | 3;
    const cost = ALTAR_UPGRADE_COSTS[nextLv];
    if (lateAltar) {
      if (nextLv === 2 && waveNum < 9) return false;
      if (nextLv === 3 && waveNum < 15) return false;
    }
    if (cfg.archetype === 'engaged_casual' || cfg.archetype === 'engaged_hard') {
      if (nextLv === 2 && waveNum < 6) return false;
      if (nextLv === 3 && waveNum < 11) return false;
    }
    if (cfg.archetype === 'skilled_tactician' || cfg.archetype === 'skilled_hard') {
      // Skilled upgrades ASAP once board has >= 5 units to maximize Ascension Wave
      const eligible = guardians.filter((g) => g.rank === (nextLv === 2 ? 1 : 2)).length;
      if (eligible < 2 && gold < cost + 80) return false;
    }
    if (gold < cost) return false;
    gold -= cost;
    altarLevel = nextLv;
    if (nextLv === 2) altarLv2Wave = waveNum;
    else altarLv3Wave = waveNum;
    const fromRank: SoloRank = nextLv === 2 ? 1 : 2;
    const toRank: SoloRank = nextLv === 2 ? 2 : 3;
    for (const g of guardians) {
      if (g.rank === fromRank) {
        g.rank = toRank;
        g.dragonId = g.element;
      }
    }
    if (nextLv === 2 && !completedQuests.has('altar_lv2')) {
      completedQuests.add('altar_lv2');
      const q = MICRO_QUESTS.find((x) => x.id === 'altar_lv2')!;
      gold += q.rewardGold;
      totalGoldEarned += q.rewardGold;
    }
    return true;
  }

  function autoMergeAll(waveNum: number): void {
    let merged = true;
    while (merged) {
      merged = false;
      // Ranks 1..5 solo merges
      for (let i = 0; i < guardians.length; i++) {
        for (let j = i + 1; j < guardians.length; j++) {
          const a = guardians[i];
          const b = guardians[j];
          if (a.rank >= 6 || b.rank >= 6) continue;
          const res = evaluateTwoMerge(a, b);
          if (res && res.targetRank <= 6) {
            const keep = a.slotIndex < b.slotIndex ? a : b;
            const drop = keep === a ? b : a;
            keep.rank = res.targetRank;
            keep.dragonId = keep.element;
            keep.investedGold += drop.investedGold;
            keep.totalDamageDealt += drop.totalDamageDealt;
            guardians.splice(guardians.indexOf(drop), 1);
            if (keep.rank >= 3 && !completedQuests.has('wing_r3')) {
              completedQuests.add('wing_r3');
              const q = MICRO_QUESTS.find((x) => x.id === 'wing_r3')!;
              gold += q.rewardGold;
              totalGoldEarned += q.rewardGold;
            }
            merged = true;
            break;
          }
        }
        if (merged) break;
      }
      if (merged) continue;
      // Rank 6+6 Titan synthesis
      const r6 = guardians.filter((g) => g.rank === 6);
      if (r6.length >= 2) {
        let pair: [SimGuardian, SimGuardian] | null = null;
        if (cfg.preferredElement) {
          const same = r6.filter((g) => g.element === cfg.preferredElement);
          if (same.length >= 2) pair = [same[0], same[1]];
        }
        if (!pair) {
          // Sloppy players delay R6+R6 Titan merges until W17 unless completely full
          if (lateAltar && waveNum < 17 && guardians.length < 14) break;
          pair = [r6[0], r6[1]];
        }
        const [a, b] = pair;
        const res = evaluateTwoMerge(a, b);
        if (res && res.titanSpec) {
          a.rank = 7;
          a.titanId = res.titanSpec.id;
          a.dragonId = res.titanSpec.id;
          a.secondaryElement = res.titanSpec.secondaryElement;
          a.investedGold += b.investedGold;
          a.totalDamageDealt += b.totalDamageDealt;
          guardians.splice(guardians.indexOf(b), 1);
          titansAwakened++;
          if (!completedQuests.has('titan_r7')) {
            completedQuests.add('titan_r7');
            const q = MICRO_QUESTS.find((x) => x.id === 'titan_r7')!;
            gold += q.rewardGold;
            totalGoldEarned += q.rewardGold;
          }
          merged = true;
        }
      }
    }
  }

  function optimizePlacement(): void {
    if (randomPlacement) {
      // Sloppy casual leaves up to 2 dragons idle in meadow slots when pedestals are open
      const combatCount = guardians.filter((g) => g.slotIndex < COMBAT_SLOT_COUNT).length;
      let fillBudget = Math.max(0, COMBAT_SLOT_COUNT - 2 - combatCount);
      for (let i = 0; i < COMBAT_SLOT_COUNT && fillBudget > 0; i++) {
        if (!guardians.some((g) => g.slotIndex === i)) {
          const meadow = guardians.find((g) => g.slotIndex >= COMBAT_SLOT_COUNT);
          if (meadow) {
            meadow.slotIndex = i;
            fillBudget--;
          }
        }
      }
      return;
    }
    // Score guardians by rank, DPS, and elemental diversity for skilled players
    const elementCounts = new Map<ElementType, number>();
    const sorted = [...guardians].sort((a, b) => {
      if (a.rank !== b.rank) return b.rank - a.rank;
      return getEffectiveDps(getSpec(b)) - getEffectiveDps(getSpec(a));
    });
    const combatOrder: SimGuardian[] = [];
    if (preferReactions) {
      // Put one top-rank of each distinct element first so reactions fire reliably
      for (const g of sorted) {
        if (combatOrder.length >= COMBAT_SLOT_COUNT) break;
        const el = g.element;
        if ((elementCounts.get(el) ?? 0) === 0 || g.rank >= 6) {
          combatOrder.push(g);
          elementCounts.set(el, (elementCounts.get(el) ?? 0) + 1);
        }
      }
    }
    for (const g of sorted) {
      if (combatOrder.length >= COMBAT_SLOT_COUNT) break;
      if (!combatOrder.includes(g)) combatOrder.push(g);
    }
    const meadow = sorted.filter((g) => !combatOrder.includes(g));
    // Reassign slots cleanly
    combatOrder.forEach((g, idx) => {
      g.slotIndex = PEDESTALS_BY_BEST[idx];
    });
    meadow.forEach((g, idx) => {
      g.slotIndex = COMBAT_SLOT_COUNT + idx;
    });
  }

  function manageEconomy(waveNum: number): void {
    // 1. Altar upgrades
    if (tryUpgradeAltar(waveNum)) {
      autoMergeAll(waveNum);
    }
    // 2. Summon reserve logic (Interest + realistic Altar saving)
    let reserveGold = 0;
    const isSkilled = cfg.archetype === 'skilled_tactician' || cfg.archetype === 'skilled_hard';
    const isEngaged = cfg.archetype === 'engaged_casual' || cfg.archetype === 'engaged_hard';
    if (!ignoreInterest) {
      if (waveNum >= 3 && waveNum <= 9) {
        if (gold >= 100 && gold < 155) reserveGold = 100;
        else if (gold >= 200 && gold < 255) reserveGold = 200;
      } else if (waveNum >= 10 && waveNum <= 11 && baseHp >= 13) {
        if (gold >= 300 && gold < 355) reserveGold = 300;
      }
      if (isEngaged) {
        reserveGold = waveNum >= 4 && waveNum <= 8 && gold >= 100 && gold < 160 ? 100 : 0;
      }
    }
    const combatCount = guardians.filter((g) => g.slotIndex < COMBAT_SLOT_COUNT).length;
    if (!lateAltar && combatCount >= 4 && baseHp >= 10) {
      if (
        altarLevel === 1 &&
        ((isSkilled && waveNum >= 4) || (isEngaged && waveNum >= 5)) &&
        gold >= ALTAR_UPGRADE_COSTS[2] * 0.55
      ) {
        reserveGold = Math.max(reserveGold, ALTAR_UPGRADE_COSTS[2]);
      } else if (
        altarLevel === 2 &&
        ((isSkilled && waveNum >= 9) || (isEngaged && waveNum >= 10)) &&
        gold >= ALTAR_UPGRADE_COSTS[3] * 0.55
      ) {
        reserveGold = Math.max(reserveGold, ALTAR_UPGRADE_COSTS[3]);
      }
    }
    // If danger or very few dragons on early waves, spend freely
    const activeCount = guardians.length;
    if (activeCount < 3 || baseHp <= 8 || waveNum >= 15) reserveGold = 0;

    let guard = 0;
    while (guard++ < 15) {
      const cost = getSummonCost();
      if (gold - cost < reserveGold) break;
      if (!doSummon()) break;
      autoMergeAll(waveNum);
      if (tryUpgradeAltar(waveNum)) {
        autoMergeAll(waveNum);
      }
    }
    // Board full emergency merge or dismiss lowest rank
    autoMergeAll(waveNum);
    optimizePlacement();
  }

  function getActiveLordBonuses(excludeId: number): Record<ElementType, number> {
    const b: Record<ElementType, number> = { fire: 0, water: 0, nature: 0, light: 0, dark: 0 };
    for (const g of guardians) {
      if (g.id === excludeId || g.slotIndex >= COMBAT_SLOT_COUNT) continue;
      if (g.rank === 6) {
        const sp = getSoloSpec(g.element, 6);
        if ((sp.roadAuraDamageBonus ?? 0) > b[g.element]) b[g.element] = sp.roadAuraDamageBonus!;
      } else if (g.rank === 7) {
        const sp = getTitanSpec((g.titanId ?? g.element) as TitanId);
        if (sp.isPrimordialAbsolute && sp.domainDamageBonus && sp.domainDamageBonus > b[sp.primaryElement]) {
          b[sp.primaryElement] = sp.domainDamageBonus;
        }
      }
    }
    return b;
  }

  function getLordMult(g: SimGuardian): number {
    if (g.slotIndex >= COMBAT_SLOT_COUNT) return 1;
    const b = getActiveLordBonuses(g.id);
    let tot = 0;
    for (const el of getGuardianElements(g)) tot += b[el];
    return 1 + tot;
  }

  function getHasteMult(g: SimGuardian): number {
    if (g.slotIndex >= COMBAT_SLOT_COUNT) return 1;
    let nb = 0;
    let gb = 0;
    let covered = false;
    const ga = SLOT_POS[g.slotIndex];
    for (const other of guardians) {
      if (other.id === g.id || other.slotIndex >= COMBAT_SLOT_COUNT) continue;
      const sp = getSpec(other);
      const r = 'neighborHasteRadius' in sp ? (sp.neighborHasteRadius ?? 345) : 345;
      const nh = sp.neighborHasteBonus ?? 0;
      const gh = 'globalHasteBonus' in sp && sp.globalHasteBonus ? sp.globalHasteBonus : 0;
      const ob = SLOT_POS[other.slotIndex];
      const isN = nh > 0 && Math.hypot(ga.x - ob.x, ga.y - ob.y) <= r;
      if (isN) {
        nb += nh;
        if (gh > 0) covered = true;
      } else if (gh > gb) {
        gb = gh;
      }
    }
    return 1 + Math.min(MAX_NEIGHBOR_HASTE_BONUS, nb + (covered ? 0 : gb));
  }

  function getControlMult(g: SimGuardian): number {
    if (!getGuardianElements(g).includes('water')) return 1;
    let bonus = 0;
    for (const o of guardians) {
      if (o.slotIndex >= COMBAT_SLOT_COUNT || o.rank !== 6) continue;
      const b = getSoloSpec(o.element, 6).roadAuraWaterControlBonus ?? 0;
      if (b > bonus) bonus = b;
    }
    return 1 + bonus;
  }

  function hasNatureTrueDmg(): boolean {
    return guardians.some((g) => g.slotIndex < COMBAT_SLOT_COUNT && g.rank === 6 && getSoloSpec(g.element, 6).roadAuraPoisonTrueDamage);
  }

  function getRoadDarkPen(): number {
    let best = 0;
    for (const g of guardians) {
      if (g.slotIndex >= COMBAT_SLOT_COUNT || g.rank !== 6) continue;
      const p = getSoloSpec(g.element, 6).roadAuraDarkArmorPen ?? 0;
      if (p > best) best = p;
    }
    return best;
  }

  function getIgnisBurn(): { dps: number; ownerId?: number } {
    for (const g of guardians) {
      if (g.slotIndex >= COMBAT_SLOT_COUNT || g.rank !== 7) continue;
      const t = getTitanSpec((g.titanId ?? g.element) as TitanId);
      if (t.domainGlobalBurnDps) return { dps: t.domainGlobalBurnDps, ownerId: g.id };
    }
    return { dps: 0 };
  }

  function getBoreasSlow(): number {
    let best = 0;
    for (const g of guardians) {
      if (g.slotIndex >= COMBAT_SLOT_COUNT || g.rank !== 7) continue;
      const t = getTitanSpec((g.titanId ?? g.element) as TitanId);
      if (t.domainGlobalMinSlow && t.domainGlobalMinSlow > best) best = t.domainGlobalMinSlow;
    }
    return best;
  }

  function getYggdrasilDomain(): { heal: number; fullHpGold: number } | null {
    for (const g of guardians) {
      if (g.slotIndex >= COMBAT_SLOT_COUNT || g.rank !== 7) continue;
      const t = getTitanSpec((g.titanId ?? g.element) as TitanId);
      if (t.domainWaveEndHeal) return { heal: t.domainWaveEndHeal, fullHpGold: t.domainWaveEndFullHpGold ?? 25 };
    }
    return null;
  }

  function spawnEnemy(kind: EnemyKind, hpScale: number, waveNumber: number): void {
    const base = ENEMY_BASE_STATS[kind];
    let hp = Math.round(base.hp * hpScale);
    let speed = base.speed;
    if (mode === 'hard') {
      hp = Math.round(hp * HARD_MODE_ENEMY_HP_MULT);
      speed *= HARD_MODE_ENEMY_SPEED_MULT;
    }
    const isEliteOrBoss = kind === 'shield_knight' || kind === 'stone_golem' || kind === 'magma_golem';
    let shieldElement: ElementType | null = null;
    let shieldMaxHp = 0;
    if (mode === 'hard' && waveNumber >= HARD_SHIELD_START_WAVE && isEliteOrBoss) {
      shieldElement = HARD_SHIELD_ELEMENTS[hardShieldCycle++ % HARD_SHIELD_ELEMENTS.length];
      shieldMaxHp = Math.round(hp * HARD_SHIELD_HP_RATIO);
    }
    let isCommander = false;
    let commanderAura: 'haste' | 'regen' | null = null;
    if (mode === 'hard' && waveNumber >= 4) {
      if (kind === 'stone_golem' || kind === 'magma_golem') isCommander = true;
      else if (kind === 'shield_knight') {
        hardKnightCount++;
        if (hardKnightCount % 3 === 1) isCommander = true;
      }
      if (isCommander) commanderAura = hardCommanderCycle++ % 2 === 0 ? 'haste' : 'regen';
    }
    const pt = SPLINE.getPointAtDistance(0);
    enemies.push({
      id: nextId++,
      kind,
      hp,
      maxHp: hp,
      speed,
      armor: base.armor,
      baseDamage: base.baseDamage,
      goldReward: base.goldReward,
      pathDist: 0,
      x: pt.x,
      y: pt.y,
      slowTimer: 0,
      slowStrength: 0,
      freezeTimer: 0,
      stunTimer: 0,
      rootTimer: 0,
      rootCooldown: 0,
      shockTimer: 0,
      shockCritBonus: 0,
      brittleTimer: 0,
      brittleBonus: 0,
      burnTimer: 0,
      burnDps: 0,
      maxBurnRank: 1,
      poisonTimer: 0,
      poisonDps: 0,
      poisonStacks: 0,
      poisonArmorPen: 0,
      poisonTrueDamage: false,
      poisonLowHpDouble: false,
      poisonLowHpThreshold: 0.5,
      poisonLowHpMult: 2.5,
      poisonSpreadOnDeath: false,
      wildfireDetonateDamage: 0,
      wildfireDetonateRadius: 120,
      wildfireSpreadsStatuses: false,
      abyssMarkTimer: 0,
      abyssMarkDamage: 0,
      abyssMarkShare: 0.15,
      shatterTimer: 0,
      waterHitCount: 0,
      freezeBossCooldown: 0,
      rotBurstCooldown: 0,
      pullBackBossCooldown: 0,
      healBlockTimer: 0,
      shieldElement,
      shieldHp: shieldMaxHp,
      shieldMaxHp,
      isCommander,
      commanderAura,
      bossSlamCooldown: kind === 'stone_golem' || kind === 'magma_golem' ? (mode === 'hard' ? 4.5 : 6.5) : 0,
      transformed: kind === 'magma_golem',
      spawnWave: waveNumber,
    });
  }

  function pushBack(e: SimEnemy, dist: number): void {
    e.pathDist = Math.max(0, e.pathDist - dist);
    const pt = SPLINE.getPointAtDistance(e.pathDist);
    e.x = pt.x;
    e.y = pt.y;
  }

  function killEnemy(e: SimEnemy): void {
    if (e.hp > 0) e.hp = 0;
    gold += e.goldReward;
    totalGoldEarned += e.goldReward;
    // Boss trophy
    let trophyRank: SoloRank | null = null;
    if (e.spawnWave === 6 && (e.kind === 'stone_golem' || e.kind === 'magma_golem') && !awardedTrophies.has(6)) {
      trophyRank = 3;
      awardedTrophies.add(6);
    } else if (e.spawnWave === 12 && e.kind === 'magma_golem' && !awardedTrophies.has(12)) {
      trophyRank = 4;
      awardedTrophies.add(12);
    } else if (e.spawnWave === 15 && (e.kind === 'stone_golem' || e.kind === 'magma_golem') && !awardedTrophies.has(15)) {
      trophyRank = 5;
      awardedTrophies.add(15);
    }
    if (trophyRank !== null) {
      const slot = findFreeSlot();
      if (slot !== -1) {
        const el = pickMirrorElement(trophyRank);
        guardians.push(makeGuardian(el, slot, trophyRank, BASE_SUMMON_COST * RANK_R1_EQUIVALENT[trophyRank]));
      } else {
        const fb = BASE_SUMMON_COST * RANK_R1_EQUIVALENT[trophyRank];
        gold += fb;
        totalGoldEarned += fb;
      }
    }

    // Spore explosion / Wildfire
    const hasSpore = e.burnTimer > 0 && e.poisonTimer > 0;
    const isWild = e.wildfireSpreadsStatuses && (e.burnTimer > 0 || e.poisonTimer > 0 || e.wildfireDetonateDamage > 0);
    if (hasSpore || isWild) {
      const rad = Math.max(120, e.wildfireDetonateRadius);
      const detBase = Math.max(40 + 25 * e.maxBurnRank, e.wildfireDetonateDamage);
      const detDmg = Math.round(detBase * getComboMult());
      const spreadBurn = e.burnDps;
      const spreadWild = e.wildfireSpreadsStatuses;
      const spreadWildDmg = e.wildfireDetonateDamage;
      const spreadPoison = Math.max(8, e.poisonDps);
      e.wildfireDetonateDamage = 0;
      e.wildfireSpreadsStatuses = false;
      registerReaction();
      for (const n of enemies) {
        if (n.id === e.id || n.hp <= 0) continue;
        if (Math.hypot(n.x - e.x, n.y - e.y) <= rad) {
          n.poisonStacks = Math.min(3, n.poisonStacks + 1);
          n.poisonTimer = Math.max(n.poisonTimer, 3.0);
          if (spreadPoison >= n.poisonDps) n.poisonDps = spreadPoison;
          if (spreadWild) {
            if (spreadBurn > 0) {
              n.burnTimer = Math.max(n.burnTimer, 3.5);
              n.burnDps = Math.max(n.burnDps, spreadBurn);
            }
            if (spreadWildDmg > 0) {
              n.wildfireDetonateDamage = Math.max(n.wildfireDetonateDamage, spreadWildDmg);
              n.wildfireDetonateRadius = rad;
              n.wildfireSpreadsStatuses = true;
            }
          }
          dealDamage(n, detDmg, 'fire', 0, e.burnOwnerId ?? e.poisonOwnerId, true);
        }
      }
    }

    // Nightshade poison spread
    if (e.poisonSpreadOnDeath && e.poisonTimer > 0 && e.poisonDps > 0) {
      e.poisonSpreadOnDeath = false;
      let nearest: SimEnemy | null = null;
      let bestD = 260;
      for (const c of enemies) {
        if (c.id === e.id || c.hp <= 0) continue;
        const d = Math.hypot(c.x - e.x, c.y - e.y);
        if (d < bestD) {
          bestD = d;
          nearest = c;
        }
      }
      if (nearest) {
        nearest.poisonTimer = Math.max(nearest.poisonTimer, Math.max(2.5, e.poisonTimer));
        nearest.poisonDps = Math.max(nearest.poisonDps, e.poisonDps);
        nearest.poisonStacks = Math.min(3, Math.max(nearest.poisonStacks, e.poisonStacks || 1));
        nearest.poisonLowHpDouble = true;
        nearest.poisonLowHpThreshold = e.poisonLowHpThreshold;
        nearest.poisonLowHpMult = e.poisonLowHpMult;
        nearest.poisonSpreadOnDeath = true;
      }
    }
  }

  function checkAbyssalShatter(e: SimEnemy): void {
    if (e.hp <= 0) return;
    if (e.abyssMarkTimer > 0 && (e.shockTimer > 0 || e.freezeTimer > 0)) {
      if (e.shatterTimer <= 0) registerReaction();
      e.shatterTimer = 4.0;
    }
  }

  function dealDamage(
    e: SimEnemy,
    raw: number,
    el: ElementType,
    armorPen: number,
    ownerId: number | undefined,
    skipThermal = false,
    autoThermal = false,
    skipAbyssAccum = false,
    bypassShield = false
  ): void {
    if (e.hp <= 0) return;
    let mult = 1;
    if (e.kind === 'slime' && el === 'fire') mult *= 1.25;
    if (e.kind === 'imp' && (el === 'water' || el === 'light')) mult *= 1.25;
    if (e.shatterTimer > 0) mult *= 1 + 0.25 * getComboMult();
    let shatterIce = false;
    if (!skipThermal && ((el === 'fire' && (e.freezeTimer > 0 || e.slowTimer > 0)) || autoThermal)) {
      mult *= 1.35;
      if (e.freezeTimer > 0) {
        shatterIce = true;
        e.freezeTimer = 0;
      }
    }
    const effArmor = e.armor * (1 - Math.max(0, Math.min(1, armorPen)));
    let eff = Math.max(1, Math.round(raw * mult * (1 - effArmor)));

    if (!bypassShield && e.shieldHp > 0 && e.shieldElement) {
      if (el === e.shieldElement) {
        eff = Math.max(1, Math.round(eff * (1 - HARD_SHIELD_SAME_ELEMENT_RESIST)));
        const abs = Math.min(e.shieldHp, eff);
        e.shieldHp -= abs;
        eff -= abs;
      } else if (getCounterElements(e.shieldElement).includes(el)) {
        e.shieldHp = 0;
        e.shieldElement = null;
      } else {
        const abs = Math.min(e.shieldHp, eff);
        e.shieldHp -= abs;
        eff -= abs;
      }
      if (e.shieldHp <= 0) e.shieldElement = null;
    }

    if (eff > 0) {
      const dealt = Math.min(e.hp, eff);
      e.hp -= eff;
      if (ownerId !== undefined) {
        const src = guardians.find((g) => g.id === ownerId);
        if (src) src.totalDamageDealt += dealt;
      }
      if (!skipAbyssAccum && e.abyssMarkTimer > 0) {
        e.abyssMarkDamage += dealt * e.abyssMarkShare;
      }
    }

    if (shatterIce) {
      registerReaction();
      const sDmg = Math.max(1, Math.round(raw * 0.5 * getComboMult()));
      for (const n of enemies) {
        if (n.id !== e.id && n.hp > 0 && Math.hypot(n.x - e.x, n.y - e.y) <= 95) {
          dealDamage(n, sDmg, 'water', 0, ownerId, true);
        }
      }
    }

    if (e.kind === 'stone_golem' && !e.transformed && e.hp > 0 && e.hp / e.maxHp < 0.4) {
      e.transformed = true;
      e.kind = 'magma_golem';
      e.speed *= 1.35;
      e.bossSlamCooldown = mode === 'hard' ? Math.min(e.bossSlamCooldown, 2.5) : 6.0;
    }

    if (e.hp <= 0) killEnemy(e);
    else checkAbyssalShatter(e);
  }

  function applyHit(
    e: SimEnemy,
    baseDmg: number,
    el: ElementType,
    armorPen: number,
    g: SimGuardian,
    spec: SoloDragonSpec | TitanSpec,
    forceStun?: number,
    forceRoot?: number,
    overrideFreezeDur?: number
  ): void {
    if (e.hp <= 0) return;
    const isBoss = e.kind === 'stone_golem' || e.kind === 'magma_golem';
    const titan = g.rank === 7 ? (spec as TitanSpec) : null;
    const solo = g.rank < 7 ? (spec as SoloDragonSpec) : null;
    const controlMult = getControlMult(g);

    if (titan?.armorShredPerHit) e.armor = Math.max(0, e.armor - titan.armorShredPerHit);
    const wasChilled = e.slowTimer > 0;
    const hadPoison = e.poisonTimer > 0 && e.poisonDps > 0;
    const prePoisonDps = e.poisonDps;
    const prePoisonStacks = Math.max(1, e.poisonStacks);
    const hpRatio = e.hp / e.maxHp;

    let dmg = baseDmg;
    if (spec.bossBonusMult && isBoss) dmg *= spec.bossBonusMult;

    let critChance = titan?.critChance ?? 0;
    let critMult = titan?.critMult ?? 1;
    if (e.shockTimer > 0) {
      critChance += e.shockCritBonus || 0.15;
      critMult = Math.max(critMult, 1.5);
    }
    const isGuar =
      (titan?.guaranteedCritHighHp !== undefined && hpRatio > titan.guaranteedCritHighHp) ||
      (titan?.guaranteedCritLowHp !== undefined && hpRatio < titan.guaranteedCritLowHp);
    const isDarkExec = solo?.executeHpThreshold !== undefined && hpRatio < solo.executeHpThreshold;
    if (isDarkExec) dmg *= solo!.executeCritMult ?? 1.6;
    else if (isGuar || (critChance > 0 && critMult > 1 && rng() < critChance)) dmg *= critMult;

    if (e.brittleTimer > 0) {
      dmg *= 1 + (e.brittleBonus > 0 ? e.brittleBonus : 0.25);
      e.brittleTimer = 0;
      e.brittleBonus = 0;
    }

    if (spec.burnDps && spec.burnDuration) {
      e.burnTimer = Math.max(e.burnTimer, spec.burnDuration);
      if (spec.burnDps >= e.burnDps) {
        e.burnDps = spec.burnDps;
        e.burnOwnerId = g.id;
      }
      e.maxBurnRank = Math.max(e.maxBurnRank, g.rank);
    }
    if (spec.poisonDps && spec.poisonDuration) {
      const maxS = solo?.poisonMaxStacks ?? 3;
      e.poisonStacks = Math.min(maxS, e.poisonStacks + 1);
      e.poisonTimer = Math.max(e.poisonTimer, spec.poisonDuration);
      if (spec.poisonDps >= e.poisonDps) {
        e.poisonDps = spec.poisonDps;
        e.poisonOwnerId = g.id;
        e.poisonArmorPen = armorPen;
      }
      if (titan?.poisonTrueDamage) e.poisonTrueDamage = true;
      if (titan?.poisonLowHpMult) {
        e.poisonLowHpDouble = true;
        e.poisonLowHpThreshold = titan.poisonLowHpThreshold ?? 0.5;
        e.poisonLowHpMult = titan.poisonLowHpMult;
      }
      if (titan?.poisonSpreadOnDeath) e.poisonSpreadOnDeath = true;
    }
    if (titan?.wildfireDetonateDamage) {
      e.wildfireDetonateDamage = Math.max(e.wildfireDetonateDamage, titan.wildfireDetonateDamage);
      if (titan.wildfireDetonateRadius) e.wildfireDetonateRadius = Math.max(e.wildfireDetonateRadius, titan.wildfireDetonateRadius);
      if (titan.wildfireSpreadsStatuses) e.wildfireSpreadsStatuses = true;
    }

    dealDamage(e, Math.round(dmg), el, armorPen, g.id, false, Boolean(titan?.autoThermalShock));

    if (isDarkExec && e.abyssMarkDamage > 0 && e.hp > 0) {
      const m = Math.round(e.abyssMarkDamage);
      e.abyssMarkDamage = 0;
      dealDamage(e, m, 'dark', 1.0, g.id, true, false, true);
    }

    const allowRot = el === 'dark' || titan?.attackStyle === 'abyssal_vortex';
    if (allowRot && hadPoison && e.rotBurstCooldown <= 0 && e.hp > 0) {
      const burst = Math.round(2.0 * prePoisonDps * prePoisonStacks * getComboMult());
      if (burst > 0) {
        e.rotBurstCooldown = ROT_BURST_COOLDOWN;
        registerReaction();
        dealDamage(e, burst, 'dark', armorPen, g.id, true, false, true);
      }
    }

    if (titan?.domainExecuteHpThreshold !== undefined && e.hp > 0) {
      const thresh = isBoss ? (titan.domainExecuteBossHpThreshold ?? 0.06) : titan.domainExecuteHpThreshold;
      if (e.hp / e.maxHp < thresh) {
        dealDamage(e, Math.max(1, Math.ceil(e.hp)), 'dark', 1.0, g.id, true, false, true, true);
      }
    }
    if (e.hp <= 0) return;

    if (solo?.rootPoisonStacks && e.poisonStacks >= solo.rootPoisonStacks && e.rootCooldown <= 0) {
      e.rootTimer = Math.max(e.rootTimer, solo.rootDuration ?? 0.8);
      e.rootCooldown = solo.rootCooldown ?? 4.0;
    }
    if (spec.slowDuration && spec.slowStrength) {
      e.slowTimer = Math.max(e.slowTimer, spec.slowDuration * controlMult);
      e.slowStrength = Math.max(e.slowStrength, spec.slowStrength);
    }
    const freezeDur = overrideFreezeDur ?? (titan?.freezeDuration ? titan.freezeDuration * controlMult : 0);
    const freezeChance = overrideFreezeDur !== undefined ? 1 : (titan?.freezeChance ?? 0);
    if (freezeDur > 0 && (freezeChance >= 1 || rng() < freezeChance)) {
      if (isBoss) {
        if (e.freezeBossCooldown <= 0) {
          e.freezeTimer = Math.max(e.freezeTimer, freezeDur);
          e.freezeBossCooldown = titan?.freezeBossCooldown ?? BOSS_FREEZE_COOLDOWN;
        }
      } else {
        e.freezeTimer = Math.max(e.freezeTimer, freezeDur);
      }
    }
    if (solo?.crystallizeEveryNHits && wasChilled) {
      e.waterHitCount++;
      if (e.waterHitCount % solo.crystallizeEveryNHits === 0) {
        if (!isBoss || e.freezeBossCooldown <= 0) {
          e.freezeTimer = Math.max(e.freezeTimer, (solo.crystallizeFreezeDur ?? 0.95) * controlMult);
          if (isBoss) e.freezeBossCooldown = BOSS_FREEZE_COOLDOWN;
        }
        e.brittleTimer = Math.max(e.brittleTimer, solo.crystallizeBrittleDur ?? 2.6);
        e.brittleBonus = Math.max(e.brittleBonus, solo.crystallizeBrittleBonus ?? 0.25);
      }
    }
    if (titan?.brittleDuration) {
      e.brittleTimer = Math.max(e.brittleTimer, titan.brittleDuration);
      e.brittleBonus = Math.max(e.brittleBonus, titan.brittleBonus ?? 0.25);
    }
    if (solo?.shockDuration) {
      e.shockTimer = Math.max(e.shockTimer, solo.shockDuration);
      e.shockCritBonus = Math.max(e.shockCritBonus, solo.shockCritBonus ?? 0.15);
    }
    if (solo?.abyssMarkDuration) {
      e.abyssMarkTimer = Math.max(e.abyssMarkTimer, solo.abyssMarkDuration);
      e.abyssMarkShare = Math.max(e.abyssMarkShare, solo.abyssMarkShare ?? 0.15);
      e.abyssMarkOwnerId = g.id;
    }
    if (forceRoot) e.rootTimer = Math.max(e.rootTimer, forceRoot);
    if (forceStun) e.stunTimer = Math.max(e.stunTimer, forceStun);

    const pullDist = titan
      ? titan.attackStyle === 'lagoon_vortex'
        ? titan.healEveryNShots && g.shotsFired % titan.healEveryNShots === 0
          ? (titan.pullBackDist ?? 32)
          : 0
        : isBoss
          ? (titan.pullBackBossDist ?? titan.pullBackDist ?? 0)
          : (titan.pullBackDist ?? 0)
      : 0;
    if (pullDist > 0) {
      if (isBoss) {
        if (e.pullBackBossCooldown <= 0) {
          pushBack(e, pullDist);
          e.pullBackBossCooldown = BOSS_PULLBACK_COOLDOWN;
        }
      } else {
        pushBack(e, pullDist);
      }
    }
    checkAbyssalShatter(e);
  }

  function pushPuddle(p: SimPuddle): void {
    if (p.blocksRegen && p.sourceGuardianId !== undefined) {
      let cnt = puddles.filter((x) => x.blocksRegen && x.sourceGuardianId === p.sourceGuardianId).length;
      while (cnt >= MAX_SHADOWFLAME_LAKES_PER_GUARDIAN) {
        const idx = puddles.findIndex((x) => x.blocksRegen && x.sourceGuardianId === p.sourceGuardianId);
        if (idx === -1) break;
        puddles.splice(idx, 1);
        cnt--;
      }
    }
    puddles.push(p);
  }

  // Initial economy before Wave 1
  if (cfg.maxEarlySummonBudget !== undefined) {
    while (gold >= getSummonCost() && totalGoldEarned - gold < cfg.maxEarlySummonBudget) {
      if (!doSummon()) break;
    }
    autoMergeAll(1);
    optimizePlacement();
  } else {
    manageEconomy(1);
  }

  const DT = 0.05;
  let victory = false;
  let waveReached = 1;

  for (let w = 0; w < maxWaves; w++) {
    const waveNum = w + 1;
    waveReached = waveNum;
    healedThisWave = 0;
    const waveStartHp = baseHp;
    const dmgBefore = guardians.reduce((s, g) => s + g.totalDamageDealt, 0);

    const groups = getWaveEntries(w);
    const hasTwinEclipse = mode === 'hard' && mutators.has('twin_eclipse');
    let groupIdx = 0;
    let spawnedInGroup = 0;
    let spawnTimer = 0.5;
    let waveTime = 0;
    let lastBossKillTime = 0;
    let hadBoss = false;

    while (waveTime < 220) {
      waveTime += DT;

      // Passive gold trickle
      goldTrickleAcc += PASSIVE_GOLD_PER_SEC * DT;
      if (goldTrickleAcc >= 1) {
        const whole = Math.floor(goldTrickleAcc);
        gold += whole;
        totalGoldEarned += whole;
        goldTrickleAcc -= whole;
      }

      if (reactionComboTimer > 0) {
        reactionComboTimer -= DT;
        if (reactionComboTimer <= 0) reactionCombo = 0;
      }
      for (let i = 0; i < pedestalCrack.length; i++) {
        if (pedestalCrack[i] > 0) pedestalCrack[i] = Math.max(0, pedestalCrack[i] - DT);
      }

      // Spawn
      if (groupIdx < groups.length) {
        spawnTimer -= DT;
        if (spawnTimer <= 0) {
          const gr = groups[groupIdx];
          const isTwin =
            hasTwinEclipse &&
            ((waveNum === 6 && gr.kind === 'stone_golem') ||
              (waveNum === 12 && gr.kind === 'magma_golem') ||
              (waveNum === 18 && gr.kind === 'magma_golem'));
          const effCount = isTwin ? gr.count * 2 : gr.count;
          spawnEnemy(gr.kind, gr.hpScale ?? 1, waveNum);
          if (gr.kind === 'stone_golem' || gr.kind === 'magma_golem') hadBoss = true;
          spawnedInGroup++;
          if (spawnedInGroup >= effCount) {
            groupIdx++;
            spawnedInGroup = 0;
            spawnTimer = groupIdx < groups.length ? groups[groupIdx].interval : 0;
          } else {
            spawnTimer = gr.interval;
          }
        }
      }

      // Spend gold mid-wave occasionally (sloppy_casual only manages between waves)
      if (cfg.archetype !== 'sloppy_casual' && Math.floor(waveTime / 3) !== Math.floor((waveTime - DT) / 3)) {
        manageEconomy(waveNum);
      }

      // Telegraphs
      for (let i = telegraphs.length - 1; i >= 0; i--) {
        const tl = telegraphs[i];
        if (!enemies.some((e) => e.id === tl.bossId && e.hp > 0)) {
          telegraphs.splice(i, 1);
          continue;
        }
        tl.t += DT;
        if (tl.t >= tl.duration) {
          telegraphs.splice(i, 1);
          if (rng() >= dodgeChance) {
            const occ = guardians.find((g) => g.slotIndex === tl.slotIndex);
            if (occ) occ.stunTimer = Math.max(occ.stunTimer, HARD_BOSS_SLAM_STUN);
            pedestalCrack[tl.slotIndex] = HARD_PEDESTAL_CRACK_DURATION;
          }
        }
      }

      // Guardians attack
      const roadDarkPen = getRoadDarkPen();
      for (const g of guardians) {
        if (g.slotIndex >= COMBAT_SLOT_COUNT) continue;
        if (g.stunTimer > 0) {
          g.stunTimer = Math.max(0, g.stunTimer - DT);
          continue;
        }
        g.attackCooldown -= DT;
        if (g.attackCooldown > 0) continue;

        const spec = getSpec(g);
        const pos = SLOT_POS[g.slotIndex];
        const inRange = enemies.filter((e) => e.hp > 0 && Math.hypot(e.x - pos.x, e.y - pos.y) <= spec.range);
        if (inRange.length === 0) continue;
        inRange.sort((a, b) => b.pathDist - a.pathDist);
        const target = inRange[0];

        const lordMult = getLordMult(g);
        const hasteMult = getHasteMult(g);
        const crackMult = pedestalCrack[g.slotIndex] > 0 ? 1 - HARD_PEDESTAL_CRACK_AS_PENALTY : 1;
        g.attackCooldown = spec.cooldown / (hasteMult * crackMult);

        const dmg = Math.round(spec.damage * lordMult);
        const primaryEl: ElementType = 'primaryElement' in spec ? spec.primaryElement : spec.element;
        const armorPen = Math.min(1, (spec.armorPenetration ?? 0) + roadDarkPen);
        g.shotsFired++;

        if (spec.healEveryNShots && g.shotsFired % spec.healEveryNShots === 0) healBase(1);
        if ('goldEveryNShots' in spec && spec.goldEveryNShots && g.shotsFired % spec.goldEveryNShots === 0) {
          const ga = spec.goldEveryNShotsAmount ?? 15;
          gold += ga;
          totalGoldEarned += ga;
        }
        if ('puddleEveryNShots' in spec && spec.puddleEveryNShots && g.shotsFired % spec.puddleEveryNShots === 0) {
          pushPuddle({
            x: target.x,
            y: target.y,
            radius: spec.puddleRadius ?? 95,
            dps: spec.puddleDps ?? 75,
            t: 0,
            duration: spec.puddleDuration ?? 2.4,
            sourceGuardianId: g.id,
            element: primaryEl,
            isTrueDamage: false,
            blocksRegen: false,
          });
        }
        if ('puddleDuration' in spec && spec.puddleDuration && !('puddleEveryNShots' in spec && spec.puddleEveryNShots)) {
          const tSpec = spec as TitanSpec;
          pushPuddle({
            x: target.x,
            y: target.y,
            radius: tSpec.puddleRadius ?? 118,
            dps: tSpec.puddleDps ?? 360,
            t: 0,
            duration: tSpec.puddleDuration!,
            sourceGuardianId: g.id,
            element: tSpec.puddleTrueDamage ? 'dark' : primaryEl,
            isTrueDamage: Boolean(tSpec.puddleTrueDamage),
            blocksRegen: Boolean(tSpec.puddleBlocksRegen),
          });
        }

        const isUlt = Boolean(spec.ultEveryNShots && g.shotsFired % spec.ultEveryNShots === 0);
        if (isUlt) {
          if (g.rank === 6 && 'ultDetonatesBurn' in spec && spec.ultDetonatesBurn) {
            const rad = spec.ultAoeRadius ?? 190;
            const ud = Math.round(dmg * (spec.ultBonusMult ?? 1.75));
            for (const e of [...enemies]) {
              if (e.hp > 0 && Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
                if (e.burnTimer > 0 && e.burnDps > 0) {
                  const det = Math.max(1, Math.round(e.burnDps * e.burnTimer));
                  e.burnTimer = 0;
                  e.burnDps = 0;
                  dealDamage(e, det, 'fire', 1.0, g.id, true);
                }
                if (e.hp > 0) applyHit(e, ud, 'fire', armorPen, g, spec);
              }
            }
            continue;
          }
          if (g.rank === 7 && 'ultMeteorCount' in spec && spec.ultMeteorCount) {
            const rad = spec.ultAoeRadius ?? 180;
            const md = Math.round((spec.ultMeteorDamage ?? 1200) * lordMult);
            const alive = enemies.filter((e) => e.hp > 0).sort((a, b) => b.pathDist - a.pathDist);
            const pts: { x: number; y: number }[] = [];
            for (const c of alive) {
              if (pts.every((p) => Math.hypot(c.x - p.x, c.y - p.y) >= 110)) {
                pts.push({ x: c.x, y: c.y });
                if (pts.length >= spec.ultMeteorCount) break;
              }
            }
            while (pts.length < spec.ultMeteorCount) pts.push({ x: target.x, y: target.y });
            const hit = new Set<number>();
            for (const mp of pts) {
              pushPuddle({
                x: mp.x,
                y: mp.y,
                radius: rad,
                dps: spec.ultCraterDps ?? 100,
                t: 0,
                duration: spec.ultCraterDuration ?? 3.5,
                sourceGuardianId: g.id,
                element: 'fire',
                isTrueDamage: false,
                blocksRegen: false,
              });
              for (const e of [...enemies]) {
                if (e.hp > 0 && Math.hypot(e.x - mp.x, e.y - mp.y) <= rad) {
                  const effD = hit.has(e.id) ? Math.round(md * 0.4) : md;
                  hit.add(e.id);
                  applyHit(e, effD, 'fire', armorPen, g, spec);
                }
              }
            }
            continue;
          }
          if (g.rank === 6 && 'ultFreezeDuration' in spec && spec.ultFreezeDuration) {
            const rad = spec.ultAoeRadius ?? 225;
            for (const e of [...enemies]) {
              if (e.hp > 0 && Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
                const isBoss = e.kind === 'stone_golem' || e.kind === 'magma_golem';
                applyHit(e, dmg, 'water', armorPen, g, spec, undefined, undefined, isBoss ? 0 : spec.ultFreezeDuration * getControlMult(g));
              }
            }
            continue;
          }
          if (g.rank === 7 && 'ultGlobalFreezeDuration' in spec && spec.ultGlobalFreezeDuration) {
            const rad = spec.aoeRadius ?? 170;
            for (const e of [...enemies]) {
              if (e.hp <= 0) continue;
              const isBoss = e.kind === 'stone_golem' || e.kind === 'magma_golem';
              const fDur = (isBoss ? (spec.ultGlobalFreezeBossDuration ?? 0.75) : spec.ultGlobalFreezeDuration) * getControlMult(g);
              if (Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
                applyHit(e, dmg, 'water', armorPen, g, spec, undefined, undefined, fDur);
              } else {
                e.slowTimer = Math.max(e.slowTimer, (spec.slowDuration ?? 3.5) * getControlMult(g));
                e.slowStrength = Math.max(e.slowStrength, spec.slowStrength ?? 0.6);
                if (!isBoss || e.freezeBossCooldown <= 0) {
                  e.freezeTimer = Math.max(e.freezeTimer, fDur);
                  if (isBoss) e.freezeBossCooldown = BOSS_FREEZE_COOLDOWN;
                }
                e.brittleTimer = Math.max(e.brittleTimer, spec.brittleDuration ?? 3.2);
                e.brittleBonus = Math.max(e.brittleBonus, spec.ultBrittleBonus ?? 0.35);
                checkAbyssalShatter(e);
              }
            }
            continue;
          }
          if (g.rank === 6 && 'ultTargets' in spec && spec.ultTargets && spec.ultRootDuration) {
            const targets = inRange.slice(0, spec.ultTargets);
            const ud = Math.round(dmg * (spec.ultBonusMult ?? 1.5));
            for (const e of targets) applyHit(e, ud, 'nature', armorPen, g, spec, undefined, spec.ultRootDuration);
            if (spec.ultHealBase) healBase(spec.ultHealBase);
            continue;
          }
          if (g.rank === 7 && 'ultRootTargets' in spec && spec.ultRootTargets) {
            const rt = enemies.filter((e) => e.hp > 0).sort((a, b) => b.pathDist - a.pathDist).slice(0, spec.ultRootTargets);
            for (const e of rt) {
              e.rootTimer = Math.max(e.rootTimer, spec.ultRootDuration ?? 1.6);
              if (spec.ultBurstsPoisonStacks && e.poisonTimer > 0 && e.poisonDps > 0) {
                dealDamage(e, Math.max(1, Math.round(e.poisonDps * Math.max(1, e.poisonStacks))), 'nature', 1.0, g.id);
              }
            }
          }
          if (g.rank === 7 && 'ultGlobalDamage' in spec && spec.ultGlobalDamage) {
            const sd = Math.round(spec.ultGlobalDamage * lordMult);
            for (const e of [...enemies]) {
              if (e.hp <= 0) continue;
              dealDamage(e, sd, 'light', roadDarkPen, g.id);
              if (e.hp > 0) {
                e.shockTimer = Math.max(e.shockTimer, spec.ultShockDuration ?? 3.0);
              }
            }
          }
          if (spec.attackStyle === 'dark_orb') {
            const rad = spec.ultAoeRadius ?? 145;
            const pull = spec.ultPullBackDist ?? 42;
            const isErebus = 'ultTrueDamage' in spec && Boolean(spec.ultTrueDamage);
            const ud = isErebus
              ? Math.round((spec as TitanSpec).ultTrueDamage! * lordMult)
              : Math.round(dmg * ('ultBonusMult' in spec ? (spec.ultBonusMult ?? 2.0) : 2.0));
            for (const e of [...enemies]) {
              if (e.hp > 0 && Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
                const isBoss = e.kind === 'stone_golem' || e.kind === 'magma_golem';
                applyHit(e, isBoss && isErebus ? Math.round(ud * 1.25) : ud, 'dark', 1.0, g, spec);
                if (e.hp > 0 && (!isBoss || e.pullBackBossCooldown <= 0)) {
                  pushBack(e, pull);
                  if (isBoss) e.pullBackBossCooldown = BOSS_PULLBACK_COOLDOWN;
                }
              }
            }
            continue;
          }
        }

        // Standard attack styles
        if (
          spec.attackStyle === 'chain_light' ||
          spec.attackStyle === 'solar_chain' ||
          spec.attackStyle === 'aurora_chain' ||
          spec.attackStyle === 'eclipse_chain'
        ) {
          const isLightUlt = isUlt && g.rank === 6 && 'ultChainNoDecay' in spec && Boolean(spec.ultChainNoDecay);
          let totalT = isLightUlt && 'ultTargets' in spec && spec.ultTargets ? spec.ultTargets : (spec.chainTargets ?? 2);
          let jumpR = 'chainJumpRadius' in spec ? (spec.chainJumpRadius ?? 260) : 260;
          const jf = isLightUlt ? 1.0 : (spec.chainJumpFactor ?? 0.85);
          let scTrig = false;
          const checkSC = (e: SimEnemy) => {
            if (primaryEl === 'light' && !scTrig && (e.slowTimer > 0 || e.freezeTimer > 0)) {
              scTrig = true;
              totalT += 2;
              jumpR = Math.max(jumpR, 360);
              registerReaction();
            }
          };
          const list: SimEnemy[] = [target];
          const seen = new Set<number>([target.id]);
          checkSC(target);
          let curr = target;
          for (let j = 1; j < totalT; j++) {
            let next: SimEnemy | null = null;
            let bestD = jumpR;
            for (const c of enemies) {
              if (seen.has(c.id) || c.hp <= 0) continue;
              const d = Math.hypot(c.x - curr.x, c.y - curr.y);
              if (d < bestD) {
                bestD = d;
                next = c;
              }
            }
            if (!next) break;
            seen.add(next.id);
            list.push(next);
            checkSC(next);
            curr = next;
          }
          if (spec.attackStyle === 'solar_chain') {
            const er = ('chainExplosionRadius' in spec ? spec.chainExplosionRadius : undefined) ?? 96;
            list.forEach((pt, idx) => {
              const pd = Math.round(dmg * Math.pow(jf, idx));
              for (const n of [...enemies]) {
                if (n.hp > 0 && Math.hypot(n.x - pt.x, n.y - pt.y) <= er) {
                  applyHit(n, pd, 'fire', armorPen, g, spec);
                }
              }
            });
          } else {
            list.forEach((e, idx) => {
              const stun = idx === 0 && isLightUlt && 'ultStunDuration' in spec ? spec.ultStunDuration : undefined;
              applyHit(e, dmg * Math.pow(jf, idx), primaryEl, armorPen, g, spec, stun);
            });
          }
        } else if (spec.attackStyle === 'sunbloom_ray') {
          // Piercing ray along line from guardian to target
          const dx = target.x - pos.x;
          const dy = target.y - pos.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          for (const e of [...enemies]) {
            if (e.hp <= 0) continue;
            const px = e.x - pos.x;
            const py = e.y - pos.y;
            const proj = (px * dx + py * dy) / len;
            const perp = Math.abs(px * dy - py * dx) / len;
            if (proj >= 0 && proj <= spec.range + 60 && perp <= 52) {
              applyHit(e, dmg, 'nature', armorPen, g, spec);
            }
          }
        } else if (
          spec.attackStyle === 'multi_thorn' ||
          spec.attackStyle === 'triple_thorn' ||
          spec.attackStyle === 'nightshade_thorn'
        ) {
          const shots = spec.shotsPerAttack ?? 2;
          for (let s = 0; s < shots; s++) {
            const st = inRange[s] ?? target;
            applyHit(st, dmg, 'nature', armorPen, g, spec);
          }
        } else {
          const aoe = 'aoeRadius' in spec ? (spec.aoeRadius ?? 0) : 0;
          if (aoe > 0) {
            for (const e of [...enemies]) {
              if (e.hp > 0 && Math.hypot(e.x - target.x, e.y - target.y) <= aoe) {
                applyHit(e, dmg, primaryEl, armorPen, g, spec);
              }
            }
          } else {
            applyHit(target, dmg, primaryEl, armorPen, g, spec);
          }
        }
      }

      // Ground puddles
      const pTrue = hasNatureTrueDmg();
      for (let i = puddles.length - 1; i >= 0; i--) {
        const p = puddles[i];
        p.t += DT;
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) <= p.radius) {
            if (p.blocksRegen) e.healBlockTimer = Math.max(e.healBlockTimer, 0.25);
            const effArmor = p.isTrueDamage ? 0 : e.armor * (1 - roadDarkPen);
            const td = p.dps * (1 - effArmor) * DT;
            const dealt = Math.min(e.hp, td);
            e.hp -= td;
            if (p.sourceGuardianId !== undefined) {
              const src = guardians.find((g) => g.id === p.sourceGuardianId);
              if (src) src.totalDamageDealt += dealt;
            }
            if (e.hp <= 0) killEnemy(e);
          }
        }
        if (p.t >= p.duration) puddles.splice(i, 1);
      }

      // Enemies tick
      const ignis = getIgnisBurn();
      const boreas = getBoreasSlow();
      const commanders = mode === 'hard' ? enemies.filter((e) => e.hp > 0 && e.isCommander && e.commanderAura) : [];

      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.hp <= 0) {
          if (e.kind === 'stone_golem' || e.kind === 'magma_golem') lastBossKillTime = waveTime;
          enemies.splice(i, 1);
          continue;
        }
        if (e.slowTimer > 0) {
          e.slowTimer = Math.max(0, e.slowTimer - DT);
          if (e.slowTimer <= 0) e.slowStrength = 0;
        }
        if (boreas > 0) {
          e.slowTimer = Math.max(e.slowTimer, 0.25);
          e.slowStrength = Math.max(e.slowStrength, boreas);
        }
        if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - DT);
        if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - DT);
        if (e.rootTimer > 0) e.rootTimer = Math.max(0, e.rootTimer - DT);
        if (e.rootCooldown > 0) e.rootCooldown = Math.max(0, e.rootCooldown - DT);
        if (e.shockTimer > 0) e.shockTimer = Math.max(0, e.shockTimer - DT);
        if (e.shatterTimer > 0) e.shatterTimer = Math.max(0, e.shatterTimer - DT);
        if (e.freezeBossCooldown > 0) e.freezeBossCooldown = Math.max(0, e.freezeBossCooldown - DT);
        if (e.rotBurstCooldown > 0) e.rotBurstCooldown = Math.max(0, e.rotBurstCooldown - DT);
        if (e.pullBackBossCooldown > 0) e.pullBackBossCooldown = Math.max(0, e.pullBackBossCooldown - DT);
        if (e.healBlockTimer > 0) e.healBlockTimer = Math.max(0, e.healBlockTimer - DT);
        if (e.brittleTimer > 0) {
          e.brittleTimer = Math.max(0, e.brittleTimer - DT);
          if (e.brittleTimer <= 0) e.brittleBonus = 0;
        }
        if (e.abyssMarkTimer > 0) {
          e.abyssMarkTimer = Math.max(0, e.abyssMarkTimer - DT);
          if (e.abyssMarkTimer <= 0 && e.abyssMarkDamage > 0) {
            const b = Math.round(e.abyssMarkDamage);
            e.abyssMarkDamage = 0;
            dealDamage(e, b, 'dark', 1.0, e.abyssMarkOwnerId, true, false, true);
            if (e.hp <= 0) {
              enemies.splice(i, 1);
              continue;
            }
          }
        }
        if (ignis.dps > 0) {
          e.burnTimer = Math.max(e.burnTimer, 0.25);
          if (ignis.dps >= e.burnDps) {
            e.burnDps = ignis.dps;
            e.burnOwnerId = ignis.ownerId;
          }
          e.maxBurnRank = Math.max(e.maxBurnRank, 7);
        }
        if (e.burnTimer > 0) {
          e.burnTimer -= DT;
          const td = e.burnDps * DT;
          const dealt = Math.min(e.hp, td);
          e.hp -= td;
          if (e.burnOwnerId !== undefined) {
            const src = guardians.find((g) => g.id === e.burnOwnerId);
            if (src) src.totalDamageDealt += dealt;
          }
          if (e.hp <= 0) {
            killEnemy(e);
            if (e.kind === 'stone_golem' || e.kind === 'magma_golem') lastBossKillTime = waveTime;
            enemies.splice(i, 1);
            continue;
          }
          if (e.burnTimer <= 0) e.burnDps = 0;
        }
        if (e.poisonTimer > 0) {
          e.poisonTimer -= DT;
          const lhMult = e.poisonLowHpDouble && e.hp < e.maxHp * e.poisonLowHpThreshold ? e.poisonLowHpMult : 1;
          const pen = pTrue || e.poisonTrueDamage ? 1 : Math.min(1, e.poisonArmorPen + roadDarkPen);
          const td = e.poisonDps * Math.max(1, e.poisonStacks) * lhMult * (1 - e.armor * (1 - pen)) * DT;
          const dealt = Math.min(e.hp, td);
          e.hp -= td;
          if (e.poisonOwnerId !== undefined) {
            const src = guardians.find((g) => g.id === e.poisonOwnerId);
            if (src) src.totalDamageDealt += dealt;
          }
          if (e.hp <= 0) {
            killEnemy(e);
            if (e.kind === 'stone_golem' || e.kind === 'magma_golem') lastBossKillTime = waveTime;
            enemies.splice(i, 1);
            continue;
          }
          if (e.poisonTimer <= 0) {
            e.poisonDps = 0;
            e.poisonStacks = 0;
            e.poisonLowHpDouble = false;
            e.poisonSpreadOnDeath = false;
          }
        }

        let cmdHaste = false;
        let cmdRegen = false;
        for (const cmd of commanders) {
          if (Math.hypot(e.x - cmd.x, e.y - cmd.y) <= COMMANDER_AURA_RADIUS) {
            if (cmd.commanderAura === 'haste') cmdHaste = true;
            else if (cmd.commanderAura === 'regen') cmdRegen = true;
          }
        }
        if (cmdRegen && e.healBlockTimer <= 0 && e.hp < e.maxHp) {
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * COMMANDER_REGEN_PCT * DT);
        }

        const isCC = e.freezeTimer > 0 || e.stunTimer > 0;
        const isRoot = e.rootTimer > 0;
        if (!isCC && (e.kind === 'stone_golem' || e.kind === 'magma_golem')) {
          e.bossSlamCooldown -= DT;
          if (e.bossSlamCooldown <= 0 && e.pathDist > 100 && e.pathDist < SPLINE.totalLength - 120) {
            if (mode === 'hard') {
              const targetSlot = guardians
                .filter((g) => g.slotIndex < COMBAT_SLOT_COUNT && Math.hypot(SLOT_POS[g.slotIndex].x - e.x, SLOT_POS[g.slotIndex].y - e.y) <= HARD_BOSS_TELEGRAPH_RADIUS)
                .sort((a, b) => getEffectiveDps(getSpec(b)) - getEffectiveDps(getSpec(a)))[0];
              if (targetSlot) {
                telegraphs.push({ slotIndex: targetSlot.slotIndex, bossId: e.id, t: 0, duration: HARD_BOSS_TELEGRAPH_DURATION });
                e.bossSlamCooldown = HARD_BOSS_TELEGRAPH_INTERVAL;
              } else {
                e.bossSlamCooldown = 0.5;
              }
            } else {
              // Casual slam dazes single nearest combat dragon
              let nearest: SimGuardian | null = null;
              let bestD = 320;
              for (const g of guardians) {
                if (g.slotIndex >= COMBAT_SLOT_COUNT) continue;
                const d = Math.hypot(SLOT_POS[g.slotIndex].x - e.x, SLOT_POS[g.slotIndex].y - e.y);
                if (d < bestD) {
                  bestD = d;
                  nearest = g;
                }
              }
              if (nearest) nearest.stunTimer = Math.max(nearest.stunTimer, CASUAL_BOSS_SLAM_STUN);
              e.bossSlamCooldown = e.kind === 'magma_golem' ? 7.5 : 9.5;
            }
          }
        }

        const speedMult =
          isCC || isRoot ? 0 : e.slowTimer > 0 ? Math.max(0.25, 1 - e.slowStrength) : 1;
        e.pathDist += e.speed * speedMult * (cmdHaste && speedMult > 0 ? 1 + COMMANDER_HASTE_BONUS : 1) * DT;
        if (e.pathDist >= SPLINE.totalLength) {
          baseHp = Math.max(0, baseHp - e.baseDamage);
          enemies.splice(i, 1);
          if (baseHp <= 0) break;
          continue;
        }
        const pt = SPLINE.getPointAtDistance(e.pathDist);
        e.x = pt.x;
        e.y = pt.y;
      }

      if (baseHp <= 0) break;
      if (groupIdx >= groups.length && enemies.length === 0) break;
    }

    if (hadBoss && lastBossKillTime > 0) bossKillsWave[waveNum] = Number(lastBossKillTime.toFixed(1));
    const dmgAfter = guardians.reduce((s, g) => s + g.totalDamageDealt, 0);
    damageByWave.push(Math.round(dmgAfter - dmgBefore));
    hpLostByWave.push(Math.max(0, waveStartHp - baseHp));

    if (baseHp <= 0) {
      victory = false;
      break;
    }

    // Wave-end interest & clear bonus
    const interest = Math.min(INTEREST_CAP, Math.floor(gold / 10));
    gold += interest;
    totalInterest += interest;
    totalGoldEarned += interest;

    const clearBonus = WAVE_CLEAR_BONUS_BASE + WAVE_CLEAR_BONUS_PER_WAVE * waveNum;
    gold += clearBonus;
    totalGoldEarned += clearBonus;

    const ygg = getYggdrasilDomain();
    if (ygg) {
      if (baseHp < baseMaxHp) healBase(ygg.heal);
      else {
        gold += ygg.fullHpGold;
        totalGoldEarned += ygg.fullHpGold;
      }
    }

    if (w === maxWaves - 1) victory = true;
    else manageEconomy(waveNum + 1);
  }

  return {
    victory,
    waveReached,
    hpLeft: baseHp,
    maxHp: baseMaxHp,
    damageByWave,
    hpLostByWave,
    titansAwakened,
    altarLv2Wave,
    altarLv3Wave,
    totalInterest,
    totalHealed,
    totalGoldEarned,
    reactionsTriggered,
    bossKillsWave,
  };
}

function runCohort(archetype: Archetype, mode: GameMode, seeds: number, extra?: Partial<SimConfig>): void {
  const results: SimResult[] = [];
  for (let s = 1; s <= seeds; s++) {
    results.push(runSimulation({ archetype, mode, seed: s * 1009 + archetype.length * 37, ...extra }));
  }
  const wins = results.filter((r) => r.victory);
  const wr = Math.round((wins.length / results.length) * 100);
  const avgHpWin = wins.length > 0 ? (wins.reduce((a, b) => a + b.hpLeft, 0) / wins.length).toFixed(1) : '-';
  const avgWaveFail =
    results.length - wins.length > 0
      ? (results.filter((r) => !r.victory).reduce((a, b) => a + b.waveReached, 0) / (results.length - wins.length)).toFixed(1)
      : '-';
  const avgAltar2 = (
    results.filter((r) => r.altarLv2Wave > 0).reduce((a, b) => a + b.altarLv2Wave, 0) /
    Math.max(1, results.filter((r) => r.altarLv2Wave > 0).length)
  ).toFixed(1);
  const avgAltar3 = (
    results.filter((r) => r.altarLv3Wave > 0).reduce((a, b) => a + b.altarLv3Wave, 0) /
    Math.max(1, results.filter((r) => r.altarLv3Wave > 0).length)
  ).toFixed(1);
  const avgTitans = (results.reduce((a, b) => a + b.titansAwakened, 0) / results.length).toFixed(1);
  const avgHeal = (results.reduce((a, b) => a + b.totalHealed, 0) / results.length).toFixed(1);
  const avgReact = Math.round(results.reduce((a, b) => a + b.reactionsTriggered, 0) / results.length);
  const avgBoss = (w: number): string => {
    const arr = results.map((r) => r.bossKillsWave[w]).filter((v): v is number => v !== undefined);
    return arr.length ? `${(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(0)}s` : '-';
  };
  const label = extra?.mutators?.length ? `${archetype}+${extra.mutators.join(',')}` : archetype;
  console.log(
    `${label.padEnd(30)} | WR: ${String(wr).padStart(3)}% | winHP: ${String(avgHpWin).padStart(4)}/${results[0].maxHp} | failW: ${String(avgWaveFail).padStart(4)} | A2/A3: W${avgAltar2}/W${avgAltar3} | T7: ${avgTitans} | h:${avgHeal} b:${avgBoss(6)}/${avgBoss(12)}/${avgBoss(18)} | rx:${avgReact}`
  );
}

function estimateEffectiveWaveDps(spec: SoloDragonSpec | TitanSpec, avgPack = 4): { st: number; wave: number; boss: number } {
  const shots = spec.shotsPerAttack ?? 1;
  const critChance = 'critChance' in spec ? (spec.critChance ?? 0) : 0;
  const critMult = 'critMult' in spec ? (spec.critMult ?? 1) : 1;
  const critAvg = critChance > 0 && critMult > 1 ? 1 + critChance * (critMult - 1) : 1;
  const hitDps = (spec.damage * shots * critAvg) / spec.cooldown;
  const burn = spec.burnDps ?? 0;
  const poisonMax = 'poisonMaxStacks' in spec ? (spec.poisonMaxStacks ?? 3) : 3;
  const poison = (spec.poisonDps ?? 0) * (spec.attackStyle === 'triple_thorn' || spec.attackStyle === 'nightshade_thorn' || spec.attackStyle === 'multi_thorn' ? Math.min(poisonMax, 2.5) : poisonMax);
  const puddle = ('puddleDuration' in spec && spec.puddleDuration && !('puddleEveryNShots' in spec)) ? (spec.puddleDps ?? 0) : ('puddleEveryNShots' in spec && spec.puddleEveryNShots ? ((spec.puddleDps ?? 0) * (spec.puddleDuration ?? 2.4)) / (spec.puddleEveryNShots * spec.cooldown) : 0);

  let targetFactor = 1;
  if ('chainTargets' in spec && spec.chainTargets) {
    const jf = spec.chainJumpFactor ?? 0.85;
    let sum = 0;
    for (let i = 0; i < Math.min(spec.chainTargets, avgPack + 2); i++) sum += Math.pow(jf, i);
    targetFactor = sum;
  } else if ('aoeRadius' in spec && spec.aoeRadius) {
    targetFactor = Math.min(avgPack + 1.5, 1 + (spec.aoeRadius / 105) * (avgPack * 0.52));
  } else if (spec.attackStyle === 'sunbloom_ray') {
    targetFactor = Math.min(avgPack, 3.2);
  }
  const bossMult = spec.bossBonusMult ?? 1;
  const penBoost = 1 + (spec.armorPenetration ?? 0) * 0.35; // vs ~0.25-0.4 armor
  const ultBoost = spec.ultEveryNShots ? 1 + 0.14 : 1;

  const st = Math.round((hitDps + burn + poison + puddle) * ultBoost);
  const wave = Math.round((hitDps * targetFactor + (burn + poison * 0.7 + puddle) * Math.min(avgPack, 2.6)) * ultBoost);
  const boss = Math.round((hitDps * bossMult * penBoost + burn + poison + puddle) * ultBoost);
  return { st, wave, boss };
}

function auditParityAndDescriptions(): number {
  console.log('\n=== ELEMENT PROGRESSION (Single-Target / Wave-Clear / Boss eDPS & Merge Ratio) ===');
  for (const el of ELEMENT_ORDER) {
    const parts: string[] = [];
    for (let r = 1; r <= 6; r++) {
      const sp = SOLO_ELEMENT_PROGRESSION[el][r as SoloRank];
      const d = estimateEffectiveWaveDps(sp);
      const prev = r > 1 ? estimateEffectiveWaveDps(SOLO_ELEMENT_PROGRESSION[el][(r - 1) as SoloRank]) : null;
      const wRatio = prev ? (d.wave / prev.wave).toFixed(2) : '-';
      parts.push(`R${r}:${d.st}/${d.wave}/${d.boss}(×${wRatio})`);
    }
    console.log(el.padEnd(7), parts.join(' | '));
  }

  console.log('\n=== RANK VII TITANS vs RANK VI AVERAGE ===');
  const r6AvgWave =
    ELEMENT_ORDER.reduce((s, el) => s + estimateEffectiveWaveDps(SOLO_ELEMENT_PROGRESSION[el][6]).wave, 0) / 5;
  const r6AvgBoss =
    ELEMENT_ORDER.reduce((s, el) => s + estimateEffectiveWaveDps(SOLO_ELEMENT_PROGRESSION[el][6]).boss, 0) / 5;
  for (const id of TITAN_IDS) {
    const t = TITAN_VII_REGISTRY[id];
    const d = estimateEffectiveWaveDps(t, 5);
    const sameR6 = estimateEffectiveWaveDps(SOLO_ELEMENT_PROGRESSION[t.primaryElement][6], 5);
    console.log(
      `${t.shortNameRu.padEnd(20)} | dmg:${String(t.damage).padStart(4)}×${t.shotsPerAttack ?? 1} cd:${t.cooldown} | ST:${String(d.st).padStart(5)} W:${String(d.wave).padStart(5)} (${(d.wave / sameR6.wave).toFixed(2)}× R6, ${(d.wave / r6AvgWave).toFixed(2)}× avg) | B:${String(d.boss).padStart(5)} (${(d.boss / r6AvgBoss).toFixed(2)}× avg)`
    );
  }

  // Endless continuity check
  const w18 = WAVES_18[17];
  const w19 = getWaveEntries(18);
  const waveHp = (entries: typeof w18) =>
    entries.reduce((s, g) => s + Math.round(ENEMY_BASE_STATS[g.kind].hp * (g.hpScale ?? 1)) * g.count, 0);
  const hp18 = waveHp(w18);
  const hp19 = waveHp(w19);
  console.log(`\n=== ENDLESS CONTINUITY ===\nW18 total HP: ${hp18} | W19 total HP: ${hp19} | Ratio W19/W18: ${(hp19 / hp18).toFixed(2)}×`);

  // Tooltip / Description sync audit
  console.log('\n=== DESCRIPTION & CONSTANTS SYNC AUDIT ===');
  let issues = 0;
  for (const el of ELEMENT_ORDER) {
    const t1 = GUARDIAN_T1_STATS[el];
    const r1 = SOLO_ELEMENT_PROGRESSION[el][1];
    if (t1.damage !== r1.damage || t1.cooldown !== r1.cooldown || t1.range !== r1.range) {
      console.error(`MISMATCH GUARDIAN_T1_STATS.${el}:`, t1, 'vs R1:', { damage: r1.damage, cooldown: r1.cooldown, range: r1.range });
      issues++;
    }
    for (let r = 1; r <= 6; r++) {
      const sp = SOLO_ELEMENT_PROGRESSION[el][r as SoloRank];
      const text = [sp.shortDescRu, sp.descriptionRu, sp.talentDescRu ?? '', sp.auraDescRu ?? '', sp.ultDescRu ?? ''].join(' ');
      if (sp.burnDps && !text.includes(`${sp.burnDps} DPS`)) {
        console.error(`DESC MISMATCH ${el} R${r}: missing burnDps ${sp.burnDps} DPS`);
        issues++;
      }
      if (sp.poisonDps && !text.includes(`${sp.poisonDps} DPS`)) {
        console.error(`DESC MISMATCH ${el} R${r}: missing poisonDps ${sp.poisonDps} DPS`);
        issues++;
      }
      if (sp.slowStrength && !text.includes(`${Math.round(sp.slowStrength * 100)}%`)) {
        console.error(`DESC MISMATCH ${el} R${r}: missing slowStrength ${Math.round(sp.slowStrength * 100)}%`);
        issues++;
      }
      if (sp.shotsPerAttack >= 2 && !text.includes(`${sp.damage}×${sp.shotsPerAttack}`)) {
        console.error(`DESC MISMATCH ${el} R${r}: missing multi-shot ${sp.damage}×${sp.shotsPerAttack}`);
        issues++;
      }
      if (sp.roadAuraDamageBonus && !text.includes(`+${Math.round(sp.roadAuraDamageBonus * 100)}%`)) {
        console.error(`DESC MISMATCH ${el} R${r}: missing aura +${Math.round(sp.roadAuraDamageBonus * 100)}%`);
        issues++;
      }
      if (sp.healEveryNShots && !text.includes(`${sp.healEveryNShots}`)) {
        console.error(`DESC MISMATCH ${el} R${r}: missing healEveryNShots ${sp.healEveryNShots}`);
        issues++;
      }
      if (sp.puddleDps && !text.includes(`${sp.puddleDps} DPS`)) {
        console.error(`DESC MISMATCH ${el} R${r}: missing puddleDps ${sp.puddleDps} DPS`);
        issues++;
      }
      if (sp.chainTargets && !text.includes(`${sp.chainTargets} `)) {
        console.error(`DESC MISMATCH ${el} R${r}: missing chainTargets ${sp.chainTargets}`);
        issues++;
      }
    }
  }
  for (const t of ALL_TITANS) {
    const text = [t.shortAbilityRu, t.descriptionRu, t.domainDescRu ?? '', t.ultDescRu ?? ''].join(' ');
    if (t.domainDamageBonus && !text.includes(`+${Math.round(t.domainDamageBonus * 100)}%`)) {
      console.error(`DESC MISMATCH Titan ${t.id}: missing domainDamageBonus +${Math.round(t.domainDamageBonus * 100)}%`);
      issues++;
    }
    if (t.ultMeteorDamage && !text.includes(`${t.ultMeteorDamage}`)) {
      console.error(`DESC MISMATCH Titan ${t.id}: missing ultMeteorDamage ${t.ultMeteorDamage}`);
      issues++;
    }
    if (t.ultCraterDps && !text.includes(`${t.ultCraterDps} DPS`)) {
      console.error(`DESC MISMATCH Titan ${t.id}: missing ultCraterDps ${t.ultCraterDps} DPS`);
      issues++;
    }
    if (t.ultGlobalDamage && !text.includes(`${t.ultGlobalDamage}`)) {
      console.error(`DESC MISMATCH Titan ${t.id}: missing ultGlobalDamage ${t.ultGlobalDamage}`);
      issues++;
    }
    if (t.ultTrueDamage && !text.includes(`${t.ultTrueDamage}`)) {
      console.error(`DESC MISMATCH Titan ${t.id}: missing ultTrueDamage ${t.ultTrueDamage}`);
      issues++;
    }
    if (t.domainGlobalBurnDps && !text.includes(`${t.domainGlobalBurnDps} DPS`)) {
      console.error(`DESC MISMATCH Titan ${t.id}: missing domainGlobalBurnDps ${t.domainGlobalBurnDps} DPS`);
      issues++;
    }
    if (t.burnDps && !text.includes(`${t.burnDps}`)) {
      console.error(`DESC MISMATCH Titan ${t.id}: missing burnDps ${t.burnDps}`);
      issues++;
    }
    if (t.poisonDps && !text.includes(`${t.poisonDps}`)) {
      console.error(`DESC MISMATCH Titan ${t.id}: missing poisonDps ${t.poisonDps}`);
      issues++;
    }
    if (t.puddleDps && !text.includes(`${t.puddleDps}`)) {
      console.error(`DESC MISMATCH Titan ${t.id}: missing puddleDps ${t.puddleDps}`);
      issues++;
    }
    if (t.wildfireDetonateDamage && !text.includes(`${t.wildfireDetonateDamage}`)) {
      console.error(`DESC MISMATCH Titan ${t.id}: missing wildfireDetonateDamage ${t.wildfireDetonateDamage}`);
      issues++;
    }
    if (t.healEveryNShots && !text.includes(`${t.healEveryNShots}`)) {
      console.error(`DESC MISMATCH Titan ${t.id}: missing healEveryNShots ${t.healEveryNShots}`);
      issues++;
    }
    if (t.damage && (t.shotsPerAttack ?? 1) >= 2 && !text.includes(`${t.damage}×${t.shotsPerAttack}`)) {
      console.error(`DESC MISMATCH Titan ${t.id}: missing multi-shot ${t.damage}×${t.shotsPerAttack}`);
      issues++;
    }
    if (t.damage && (t.shotsPerAttack ?? 1) === 1 && t.attackStyle !== 'beam_fire' && t.attackStyle !== 'beam_frost' && t.attackStyle !== 'wildfire_spores' && t.attackStyle !== 'steam_geyser' && t.attackStyle !== 'lagoon_vortex' && t.attackStyle !== 'abyssal_vortex' && !text.includes(`${t.damage}`)) {
      console.error(`DESC MISMATCH Titan ${t.id}: missing damage ${t.damage}`);
      issues++;
    }
  }
  console.log(`Sync Audit issues found: ${issues}`);
  return issues;
}

function runStressSuite(): void {
  console.log('\n=== STRESS AUDIT ===');
  // 1. Unlucky early RNG starts (W1-W5 recovery)
  const unluckyStarts: { name: string; els: ElementType[] }[] = [
    { name: 'pure_water_start', els: ['water', 'water', 'water', 'water', 'water', 'water'] },
    { name: 'pure_light_start', els: ['light', 'light', 'light', 'light', 'light', 'light'] },
    { name: 'pure_dark_start', els: ['dark', 'dark', 'dark', 'dark', 'dark', 'dark'] },
    { name: 'pure_nature_start', els: ['nature', 'nature', 'nature', 'nature', 'nature', 'nature'] },
    { name: 'pure_fire_start', els: ['fire', 'fire', 'fire', 'fire', 'fire', 'fire'] },
  ];
  console.log('\n-- Unlucky Early RNG (Casual, engaged, 10 seeds each) --');
  for (const st of unluckyStarts) {
    runCohort('engaged_casual', 'casual', 10, { forcedEarlyElements: st.els, preferredElement: st.els[0] });
    console.log(`   ^ (${st.name})`);
  }

  // 2. Hard Mode Mutators & Daily Challenge
  console.log('\n-- Hard Mode Mutators (skilled_hard, 12 seeds each) --');
  runCohort('skilled_hard', 'hard', 12, { mutators: ['fragile_gate'] });
  runCohort('skilled_hard', 'hard', 12, { mutators: ['mana_inflation'] });
  runCohort('skilled_hard', 'hard', 12, { mutators: ['twin_eclipse'] });

  console.log('\n-- Daily Challenge (last 5 days, skilled_hard) --');
  for (let d = 0; d < 5; d++) {
    const dt = new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
    const daily = getDailyChallengeConfig(dt);
    const res = runSimulation({
      archetype: 'skilled_hard',
      mode: 'hard',
      seed: daily.seed,
      mutators: [daily.dailyMutator],
      baseHpOverride: daily.baseHp,
    });
    console.log(`Daily ${dt} (${daily.dailyMutator}, ${daily.starterElement}): ${res.victory ? 'WIN' : 'FAIL'} W${res.waveReached} HP:${res.hpLeft}/${res.maxHp}`);
  }

  // 3. Wave-by-wave eHP jump smoothness
  console.log('\n-- Wave eHP Curve (Casual) --');
  let prevEhp = 0;
  for (let w = 0; w < 22; w++) {
    const entries = getWaveEntries(w);
    const ehp = entries.reduce((s, g) => {
      const b = ENEMY_BASE_STATS[g.kind];
      return s + Math.round((b.hp * (g.hpScale ?? 1)) / (1 - b.armor)) * g.count;
    }, 0);
    const ratio = prevEhp > 0 ? (ehp / prevEhp).toFixed(2) : '-';
    const bar = w >= 18 ? ' [ENDLESS]' : '';
    console.log(`W${String(w + 1).padStart(2)}: eHP=${String(ehp).padStart(8)} (×${ratio})${bar}`);
    prevEhp = ehp;
  }

  // 4. Average HP lost by wave (engaged_casual)
  const sampleRuns = Array.from({ length: 20 }, (_, i) =>
    runSimulation({ archetype: 'engaged_casual', mode: 'casual', seed: (i + 1) * 1009 + 500 })
  );
  console.log('\n-- Engaged Casual avg HP lost per wave (W1..W18) --');
  const lossStr = Array.from({ length: 18 }, (_, w) => {
    const arr = sampleRuns.filter((r) => r.hpLostByWave.length > w).map((r) => r.hpLostByWave[w]);
    const avg = arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : '-';
    return `W${w + 1}:${avg}`;
  }).join(' ');
  console.log(lossStr);
}

// Main
const isStress = process.argv.includes('--stress');
console.log('=== ELEMENTAL GUARDIANS BALANCE SIMULATOR ===');
console.log(`Config: START_GOLD=${STARTING_GOLD}, ALTAR=${ALTAR_UPGRADE_COSTS[2]}/${ALTAR_UPGRADE_COSTS[3]}, CLEAR=${WAVE_CLEAR_BONUS_BASE}+${WAVE_CLEAR_BONUS_PER_WAVE}*w, HARD_HP=${HARD_MODE_ENEMY_HP_MULT}, MAX_HEAL_WAVE=${MAX_HEAL_PER_WAVE}`);
console.log('\n--- ARCHETYPE BENCHMARKS (20 seeds each) ---');
runCohort('sloppy_casual', 'casual', 20);
runCohort('engaged_casual', 'casual', 20);
runCohort('skilled_tactician', 'casual', 20);
runCohort('engaged_hard', 'hard', 20);
runCohort('skilled_hard', 'hard', 20);

const issues = auditParityAndDescriptions();
if (isStress) runStressSuite();
if (issues > 0) {
  process.exitCode = 1;
}
