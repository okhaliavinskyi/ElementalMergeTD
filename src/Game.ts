import { GameAssets } from './AssetManager';
import { audioEngine } from './AudioEngine';
import {
  BASE_SUMMON_COST,
  BLESSED_SUMMON_INTERVAL,
  COMBAT_SLOT_COUNT,
  DISMISS_REFUND_RATE,
  ELEMENTAL_LORD_AURA_BONUS,
  ELEMENT_COLORS,
  ELEMENTS,
  GAME_HEIGHT,
  GAME_WIDTH,
  GUARDIAN_T1_STATS,
  LIVING_SLOTS,
  MAX_SUMMON_COST,
  PASSIVE_GOLD_PER_SEC,
  RANK_R1_EQUIVALENT,
  RANK_ROMAN,
  STARTING_GOLD,
  SUMMON_COST_STEP,
  TOTAL_SLOT_COUNT,
  WAVES,
} from './constants';
import {
  ALL_T2_DRAGONS,
  DragonT2Id,
  DragonT2Spec,
  ELEMENT_NAMES_RU,
  getDragonById,
  getEffectiveDps,
  getGuardianElements,
  getGuardianSpeciesId,
  getMergePreviewText,
  getPhase1SynthesisResult,
  getPhase2AscensionResult,
  MergeResultInfo,
  RANK_COOLDOWN_MULT,
  RANK_DAMAGE_MULT,
  RANK_RANGE_MULT,
} from './DragonRegistry';
import { PathSpline } from './PathSpline';
import { Storage } from './Storage';
import {
  DragonRank,
  ElementType,
  Enemy,
  EnemyKind,
  FloatingText,
  GameStatus,
  GoldCoinParticle,
  GroundPuddle,
  Guardian,
  MergeVfxEntity,
  Projectile,
  SpriteAsset,
  Vec2,
  VfxEffect,
} from './types';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type PairInteraction =
  | {
      kind: 'merge_ready';
      participants: Guardian[];
      result: MergeResultInfo;
      glow: 'gold' | 'dual';
    }
  | {
      kind: 'ambiguous_pair';
      options: { partner: Guardian; result: MergeResultInfo }[];
    }
  | { kind: 'swap' };

interface SmartMergeAction {
  participants: Guardian[];
  targetSlot: number;
  result: MergeResultInfo;
  labelTop: string;
  labelBottom: string;
}

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private assets: GameAssets;
  private spline = new PathSpline();

  private status: GameStatus = 'playing';
  private timeScale: 1 | 2 = 1;
  private baseHp = 20;
  private baseMaxHp = 20;

  private gold = STARTING_GOLD;
  private goldTrickleAcc = 0;
  private summonCount = 0;
  private blessedCounter = 0;
  private elementBag: ElementType[] = [];

  private guardians: Guardian[] = [];
  private activeMergeAnimations: MergeVfxEntity[] = [];
  private groundPuddles: GroundPuddle[] = [];
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private goldParticles: GoldCoinParticle[] = [];
  private vfx: VfxEffect[] = [];
  private floatingTexts: FloatingText[] = [];

  private nextId = 1;
  private waveIndex = 0;
  private waveGroupIndex = 0;
  private waveSpawnedInGroup = 0;
  private waveSpawnTimer = 1.6;
  private betweenWaveTimer = 0;
  private waitingNextWave = false;
  private bossMusicActive = false;

  private screenShake = 0;
  private idleTimer = 0;
  private totalTime = 0;

  // Input & Trio Selection state
  private draggingGuardian: {
    guardian: Guardian;
    startX: number;
    startY: number;
    x: number;
    y: number;
    moved: boolean;
  } | null = null;
  private selectedIds: number[] = [];
  private pendingMergeTargetSlot: number | null = null;
  private pickerCancelBtnRect: Rect = { x: GAME_WIDTH - 96, y: 122, w: 72, h: 48 };
  private dragonBookOpen = false;
  private dragonBookSelectedId: DragonT2Id = 'fire_water';
  private dragonBookOpenedFromPause = false;

  // Top Bar UI hitboxes
  private pauseBtnRect: Rect = { x: GAME_WIDTH - 104, y: 18, w: 86, h: 86 };
  private bookBtnRect: Rect = { x: GAME_WIDTH - 202, y: 18, w: 86, h: 86 };
  private conceptsBtnRect: Rect = { x: GAME_WIDTH - 332, y: 18, w: 118, h: 86 };
  private speedBtnRect: Rect = { x: GAME_WIDTH - 434, y: 18, w: 90, h: 86 };

  // Bottom Action Bar hitboxes
  private mergeBtnRect: Rect = { x: 46, y: 1728, w: 270, h: 132 };
  private summonBtnRect: Rect = { x: 334, y: 1708, w: 412, h: 162 };
  private releaseBtnRect: Rect = { x: 764, y: 1728, w: 270, h: 132 };

  // Compact Inspector Bar (above bottom bar when 1 dragon is selected)
  private inspectorRect: Rect = { x: 46, y: 1516, w: 988, h: 170 };
  private inspectorCloseBtnRect: Rect = { x: 966, y: 1528, w: 52, h: 52 };

  // Modals
  private modalPrimaryBtnRect: Rect = { x: 340, y: 840, w: 400, h: 90 };
  private modalSecondaryBtnRect: Rect = { x: 340, y: 948, w: 400, h: 90 };
  private modalBookBtnRect: Rect = { x: 340, y: 1056, w: 400, h: 90 };
  private modalConceptsBtnRect: Rect = { x: 340, y: 1164, w: 400, h: 90 };
  private modalMusicBtnRect: Rect = { x: 340, y: 1272, w: 400, h: 84 };
  private modalSfxBtnRect: Rect = { x: 340, y: 1372, w: 400, h: 84 };

  private bookCloseBtnRect: Rect = { x: 920, y: 116, w: 80, h: 80 };
  private bookCardRects: { id: DragonT2Id; rect: Rect }[] = [];

  private victoryAnimTimer = 0;
  private fireworkTimer = 0;
  public useBoarForImp = false;
  private goldHudPos: Vec2 = { x: 520, y: 62 };

  private lastTimestamp = 0;

  constructor(canvas: HTMLCanvasElement, assets: GameAssets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.assets = assets;

    this.computeBookCardRects();
    this.setupInput();
    this.resetGame();
  }

  private computeBookCardRects(): void {
    this.bookCardRects = [];
    const cols = 3;
    const startX = 68;
    const startY = 232;
    const cardW = 302;
    const cardH = 228;
    const gapX = 19;
    const gapY = 16;

    ALL_T2_DRAGONS.forEach((spec, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      this.bookCardRects.push({
        id: spec.id,
        rect: {
          x: startX + col * (cardW + gapX),
          y: startY + row * (cardH + gapY),
          w: cardW,
          h: cardH,
        },
      });
    });
  }

  public resetGame(): void {
    this.status = 'playing';
    this.timeScale = 1;
    this.baseHp = 20;
    this.baseMaxHp = 20;
    this.gold = STARTING_GOLD;
    this.goldTrickleAcc = 0;
    this.summonCount = 0;
    this.blessedCounter = 0;
    this.elementBag = [];

    this.guardians = [];
    this.activeMergeAnimations = [];
    this.groundPuddles = [];
    this.enemies = [];
    this.projectiles = [];
    this.goldParticles = [];
    this.vfx = [];
    this.floatingTexts = [];

    this.waveIndex = 0;
    this.waveGroupIndex = 0;
    this.waveSpawnedInGroup = 0;
    this.waveSpawnTimer = 1.8;
    this.betweenWaveTimer = 0;
    this.waitingNextWave = false;
    this.bossMusicActive = false;
    this.screenShake = 0;
    this.idleTimer = 0;
    this.victoryAnimTimer = 0;
    this.fireworkTimer = 0;
    this.selectedIds = [];
    this.pendingMergeTargetSlot = null;
    this.draggingGuardian = null;
    this.dragonBookOpen = false;

    // Seed 1 starter Fire hatchling on an S-bend combat pedestal so the player sees immediate combat
    this.guardians.push(this.createGuardian('fire', 4, 1, 'active', undefined, BASE_SUMMON_COST));

    audioEngine.switchMusic('amb_arena_loop', 0.8);
    this.addFloatingText('ВОЛНА 1/10', GAME_WIDTH * 0.5, 220, '#ffe885', 46);
  }

  private createGuardian(
    el: ElementType,
    slotIndex: number,
    rank: DragonRank = 1,
    state: 'egg' | 'hatching' | 'active' = 'egg',
    dragonId?: DragonT2Id,
    investedGold?: number
  ): Guardian {
    const spec = rank >= 2 ? getDragonById(dragonId ?? el) : null;
    return {
      id: this.nextId++,
      slotIndex,
      element: spec ? spec.primaryElement : el,
      secondaryElement: spec?.secondaryElement,
      dragonId: spec?.id,
      rank,
      state,
      stateTimer: state === 'egg' ? 0.72 : 0,
      stunTimer: 0,
      attackCooldown: 0.25,
      attackAnimTimer: 0,
      attackAnimDuration: rank === 1 ? 0.48 : 0.9,
      shotsFired: 0,
      idlePhase: Math.random() * 4,
      blinkTimer: 3.5 + Math.random() * 2.0,
      blinkRemaining: 0,
      flipX: false,
      recoil: 0,
      victoryJumpPhase: Math.random() * Math.PI * 2,
      investedGold: investedGold ?? BASE_SUMMON_COST * RANK_R1_EQUIVALENT[rank],
    };
  }

  public start(): void {
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(rawDt);
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private getSlotPos(slotIndex: number): Vec2 {
    const def = LIVING_SLOTS[slotIndex] ?? LIVING_SLOTS[0];
    return { x: def.uv.x * GAME_WIDTH, y: def.uv.y * GAME_HEIGHT };
  }

  private isSlotCombat(slotIndex: number): boolean {
    return Boolean(LIVING_SLOTS[slotIndex]?.isCombat);
  }

  private isSlotOccupied(slotIndex: number): boolean {
    return (
      this.guardians.some((g) => g.slotIndex === slotIndex) ||
      this.activeMergeAnimations.some((m) => m.slotIndex === slotIndex)
    );
  }

  private getSummonCost(): number {
    return Math.min(MAX_SUMMON_COST, BASE_SUMMON_COST + Math.floor(this.summonCount / 3) * SUMMON_COST_STEP);
  }

  private isEnemyAlive(e: Enemy): boolean {
    return e.hp > 0 && e.deathTimer <= 0 && !e.attackingBase;
  }

  private getEggAnimFrames(el: ElementType): SpriteAsset[] {
    const specific = this.assets.eggsAnim[el];
    if (specific && specific.length === 12) return specific;
    return this.assets.eggUniversalAnim;
  }

  private getEnemyAnimFrames(kind: EnemyKind): SpriteAsset[] {
    if (kind === 'imp' && this.useBoarForImp && this.assets.enemyBoarAnimFrames.length === 12) {
      return this.assets.enemyBoarAnimFrames;
    }
    return this.assets.enemiesAnim[kind];
  }

  // ==================== SUMMON & SMART PITY ====================
  private findFreeSlotForSummon(): number {
    // Prefer Meadow Sanctuary Nests (8..13) first so players grow & merge in the meadow,
    // then spill over to empty Combat Pedestals (0..7)
    for (let i = COMBAT_SLOT_COUNT; i < TOTAL_SLOT_COUNT; i++) {
      if (!this.isSlotOccupied(i)) return i;
    }
    for (let i = 0; i < COMBAT_SLOT_COUNT; i++) {
      if (!this.isSlotOccupied(i)) return i;
    }
    return -1;
  }

  private pickSummonElement(): ElementType {
    const occupiedCount = this.guardians.length + this.activeMergeAnimations.length;
    const anyMergeExists = this.anyMergePossibleOnBoard();

    // Board-fullness Pity: if >= 10 slots occupied and no merge exists, guarantee an element that helps form a synthesis
    if (occupiedCount >= 10 && !anyMergeExists) {
      const r1Counts = new Map<ElementType, number>();
      for (const g of this.guardians) {
        if (g.rank === 1) {
          r1Counts.set(g.element, (r1Counts.get(g.element) ?? 0) + 1);
        }
      }
      let bestEl: ElementType | null = null;
      let bestCount = 0;
      for (const [el, cnt] of r1Counts.entries()) {
        if (cnt > bestCount) {
          bestCount = cnt;
          bestEl = el;
        }
      }
      if (bestEl) return bestEl;
    }

    if (this.elementBag.length === 0) {
      // 15-card triple bag: 3 copies of each of the 5 elements so 3xA Pure Synthesis is naturally possible
      this.elementBag = [...ELEMENTS, ...ELEMENTS, ...ELEMENTS];
      for (let i = this.elementBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.elementBag[i], this.elementBag[j]] = [this.elementBag[j], this.elementBag[i]];
      }
    }
    return this.elementBag.pop()!;
  }

  /**
   * Smart Mirror Egg selection for Blessed Summons & Stone Golem Boss Trophies:
   * Duplicates an existing unpaired Rank II (or Rank III) species on the board so it helps complete
   * Phase 2 Species Ascension instead of cluttering the 14 slots with random unpaired species.
   */
  private pickSmartMirrorSpecies(): DragonT2Id {
    const r2Counts = new Map<DragonT2Id, { count: number; onCombat: boolean }>();
    const r3Counts = new Map<DragonT2Id, { count: number; onCombat: boolean }>();

    const record = (map: Map<DragonT2Id, { count: number; onCombat: boolean }>, id: DragonT2Id, slotIndex: number) => {
      const prev = map.get(id) ?? { count: 0, onCombat: false };
      map.set(id, {
        count: prev.count + 1,
        onCombat: prev.onCombat || this.isSlotCombat(slotIndex),
      });
    };

    for (const g of this.guardians) {
      if (g.rank === 2) {
        const id = getGuardianSpeciesId(g);
        if (id) record(r2Counts, id, g.slotIndex);
      } else if (g.rank === 3) {
        const id = getGuardianSpeciesId(g);
        if (id) record(r3Counts, id, g.slotIndex);
      }
    }
    for (const m of this.activeMergeAnimations) {
      if (m.targetRank === 2) record(r2Counts, m.resultDragonId, m.slotIndex);
      else if (m.targetRank === 3) record(r3Counts, m.resultDragonId, m.slotIndex);
    }

    const unpairedR2 = [...r2Counts.entries()]
      .filter(([, info]) => info.count % 2 === 1)
      .sort((a, b) => {
        if (a[1].onCombat !== b[1].onCombat) return a[1].onCombat ? -1 : 1;
        return getEffectiveDps(getDragonById(b[0]), 2) - getEffectiveDps(getDragonById(a[0]), 2);
      });
    if (unpairedR2.length > 0) return unpairedR2[0][0];

    const unpairedR3 = [...r3Counts.entries()]
      .filter(([, info]) => info.count % 2 === 1)
      .sort((a, b) => {
        if (a[1].onCombat !== b[1].onCombat) return a[1].onCombat ? -1 : 1;
        return getEffectiveDps(getDragonById(b[0]), 3) - getEffectiveDps(getDragonById(a[0]), 3);
      });
    if (unpairedR3.length > 0) return unpairedR3[0][0];

    // Fallback: Pure Mono Rank II of the most abundant Rank I element on the board
    const r1Counts = new Map<ElementType, number>();
    for (const g of this.guardians) {
      if (g.rank === 1) r1Counts.set(g.element, (r1Counts.get(g.element) ?? 0) + 1);
    }
    let bestEl: ElementType | null = null;
    let bestCount = 0;
    for (const [el, cnt] of r1Counts.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt;
        bestEl = el;
      }
    }
    return bestEl ?? this.pickSummonElement();
  }

  private handleSummonClick(): void {
    const slotIndex = this.findFreeSlotForSummon();
    if (slotIndex === -1) {
      this.addFloatingText('Поле заполнено! Объедините или отпустите', GAME_WIDTH * 0.5, 1650, '#ff8066', 26);
      audioEngine.playSfx('sfx_tile_swap', { x: GAME_WIDTH * 0.5, playbackRate: 0.72 });
      return;
    }

    const cost = this.getSummonCost();
    if (this.gold < cost) {
      this.addFloatingText(`Нужно ${cost} золота!`, GAME_WIDTH * 0.5, 1650, '#ffd466', 28);
      audioEngine.playSfx('sfx_tile_swap', { x: GAME_WIDTH * 0.5, playbackRate: 0.75 });
      return;
    }

    this.gold -= cost;
    this.summonCount++;
    this.blessedCounter++;

    const isBlessed = this.blessedCounter >= BLESSED_SUMMON_INTERVAL;
    if (isBlessed) this.blessedCounter = 0;

    const pos = this.getSlotPos(slotIndex);

    if (isBlessed) {
      const mirrorId = this.pickSmartMirrorSpecies();
      const spec = getDragonById(mirrorId);
      this.guardians.push(this.createGuardian(spec.primaryElement, slotIndex, 2, 'egg', mirrorId, cost));
      audioEngine.playSfx('sfx_egg_crack', { x: pos.x, volume: 0.9, cooldownMs: 65 });
      this.vfx.push({
        kind: 'egg_beam',
        x: pos.x,
        y: pos.y,
        color: '#ffe55c',
        size: 140,
        t: 0,
        duration: 0.72,
      });
      this.addFloatingText(`★ ЗЕРКАЛЬНЫЙ ПРИЗЫВ: ${spec.nameRu} II!`, pos.x, pos.y - 95, '#ffe55c', 28);
      return;
    }

    const el = this.pickSummonElement();
    this.guardians.push(this.createGuardian(el, slotIndex, 1, 'egg', undefined, cost));
    audioEngine.playSfx('sfx_egg_crack', { x: pos.x, volume: 0.9, cooldownMs: 65 });

    this.vfx.push({
      kind: 'egg_beam',
      x: pos.x,
      y: pos.y,
      color: ELEMENT_COLORS[el],
      size: 110,
      t: 0,
      duration: 0.72,
    });
  }

  private awardGold(amount: number, x: number, y: number, spawnCoins = true): void {
    if (amount <= 0) return;
    if (!spawnCoins) {
      this.gold += amount;
      return;
    }
    const count = Math.min(4, Math.max(1, Math.round(amount / 10)));
    const perCoin = Math.floor(amount / count);
    let rem = amount - perCoin * count;

    for (let i = 0; i < count; i++) {
      const val = perCoin + (rem > 0 ? 1 : 0);
      if (rem > 0) rem--;
      this.goldParticles.push({
        startX: x + (Math.random() - 0.5) * 26,
        startY: y - 16 + (Math.random() - 0.5) * 18,
        ctrlX: (x + this.goldHudPos.x) * 0.5 + (Math.random() - 0.5) * 140,
        ctrlY: Math.min(y, this.goldHudPos.y) - 90,
        endX: this.goldHudPos.x,
        endY: this.goldHudPos.y,
        t: 0,
        duration: 0.45 + i * 0.05,
        amount: val,
        size: 16,
      });
    }
  }

  private healBase(amount: number, x: number, y: number): void {
    const prev = this.baseHp;
    this.baseHp = Math.min(this.baseMaxHp, this.baseHp + amount);
    const gained = this.baseHp - prev;
    if (gained > 0) {
      audioEngine.playSfx('sfx_water_splash', { x, playbackRate: 1.15, volume: 0.7, cooldownMs: 65 });
      this.addFloatingText(`+${gained} HP`, x, y, '#6aff88', 30);
    }
  }

  private syncBossMusic(): void {
    const hasBoss = this.enemies.some((e) => e.kind === 'stone_golem' || e.kind === 'magma_golem');
    if (hasBoss && !this.bossMusicActive) {
      this.bossMusicActive = true;
      audioEngine.switchMusic('bgm_boss_loop', 1.0);
    } else if (!hasBoss && this.bossMusicActive) {
      this.bossMusicActive = false;
      audioEngine.switchMusic('amb_arena_loop', 1.0);
    }
  }

  private update(rawDt: number): void {
    this.totalTime += rawDt;

    if (this.status === 'victory') {
      this.victoryAnimTimer += rawDt;
      this.fireworkTimer -= rawDt;
      if (this.fireworkTimer <= 0) {
        this.fireworkTimer = 0.35;
        this.spawnFirework();
      }
      this.updateVfxAndText(rawDt);
      for (const g of this.guardians) {
        g.victoryJumpPhase += rawDt * 7;
      }
      return;
    }

    if (this.status !== 'playing' || this.dragonBookOpen) return;

    const dt = rawDt * this.timeScale;
    this.idleTimer += rawDt;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - rawDt * 35);

    // Passive wave gold trickle + zero-dragon softlock rescue
    this.goldTrickleAcc += PASSIVE_GOLD_PER_SEC * dt;
    if (this.goldTrickleAcc >= 1) {
      const whole = Math.floor(this.goldTrickleAcc);
      this.gold += whole;
      this.goldTrickleAcc -= whole;
    }
    if (
      this.guardians.length === 0 &&
      this.activeMergeAnimations.length === 0 &&
      this.gold < this.getSummonCost()
    ) {
      const rescueSlot = this.findFreeSlotForSummon();
      if (rescueSlot !== -1) {
        const el = ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)];
        this.guardians.push(this.createGuardian(el, rescueSlot, 1, 'egg', undefined, BASE_SUMMON_COST));
        const pos = this.getSlotPos(rescueSlot);
        this.addFloatingText('ДАР ЗАМКА!', pos.x, pos.y - 75, '#73ff9d', 28);
      }
    }

    // Flying gold coins
    for (let i = this.goldParticles.length - 1; i >= 0; i--) {
      const c = this.goldParticles[i];
      c.t += rawDt * 1.25;
      if (c.t >= c.duration) {
        this.gold += c.amount;
        this.goldParticles.splice(i, 1);
      }
    }

    this.updateWaves(dt);
    this.updateMergeAnimations(dt);
    this.updateGuardians(dt);
    this.updateProjectiles(dt);
    this.updateGroundPuddles(dt);
    this.updateEnemies(dt);
    this.syncBossMusic();
    this.updateVfxAndText(dt);
  }

  private updateWaves(dt: number): void {
    if (this.waveIndex >= WAVES.length) return;

    if (this.waitingNextWave) {
      if (this.enemies.length === 0) {
        this.betweenWaveTimer -= dt;
        if (this.betweenWaveTimer <= 0) {
          this.waitingNextWave = false;
          const clearBonus = 25 + (this.waveIndex + 1) * 8;
          this.awardGold(clearBonus, GAME_WIDTH * 0.5, 420, true);
          this.addFloatingText(`+${clearBonus} ЗОЛОТА`, GAME_WIDTH * 0.5, 380, '#ffe36e', 30);

          this.waveIndex++;
          if (this.waveIndex >= WAVES.length) {
            this.status = 'victory';
            Storage.recordVictory();
            audioEngine.switchMusic('amb_arena_loop', 1.0);
            audioEngine.playSfx('sfx_victory_fanfare', { x: GAME_WIDTH * 0.5, volume: 1.0, cooldownMs: 100 });
            return;
          }
          Storage.recordWave(this.waveIndex + 1);
          this.waveGroupIndex = 0;
          this.waveSpawnedInGroup = 0;
          this.waveSpawnTimer = 1.0;
          this.addFloatingText(`ВОЛНА ${this.waveIndex + 1}/10`, GAME_WIDTH * 0.5, 220, '#ffe885', 46);
        }
      }
      return;
    }

    const wave = WAVES[this.waveIndex];
    const group = wave[this.waveGroupIndex];
    if (!group) {
      this.waitingNextWave = true;
      this.betweenWaveTimer = 1.8;
      return;
    }

    this.waveSpawnTimer -= dt;
    if (this.waveSpawnTimer <= 0) {
      this.spawnEnemy(group.kind, group.hpScale ?? 1.0);
      this.waveSpawnedInGroup++;
      if (this.waveSpawnedInGroup >= group.count) {
        this.waveGroupIndex++;
        this.waveSpawnedInGroup = 0;
        const nextGroup = wave[this.waveGroupIndex];
        this.waveSpawnTimer = nextGroup ? nextGroup.interval : 0;
      } else {
        this.waveSpawnTimer = group.interval;
      }
    }
  }

  private spawnEnemy(kind: EnemyKind, hpScale: number): void {
    const pt = this.spline.getPointAtDistance(0);
    let hp = 70;
    let speed = 96;
    let armor = 0;
    let baseDamage = 1;
    let goldReward = 8;

    if (kind === 'slime') {
      hp = Math.round(70 * hpScale);
      speed = 104;
      baseDamage = 1;
      goldReward = 8;
      audioEngine.playSfx('sfx_summon_pop', { x: pt.x, volume: 0.45, pitchJitter: 0.06, cooldownMs: 70 });
    } else if (kind === 'imp') {
      hp = Math.round(138 * hpScale);
      speed = 135;
      baseDamage = 2;
      goldReward = 12;
      audioEngine.playSfx('sfx_summon_pop', { x: pt.x, volume: 0.5, playbackRate: 0.92, cooldownMs: 70 });
    } else if (kind === 'shield_knight') {
      hp = Math.round(240 * hpScale);
      speed = 82;
      armor = 0.4;
      baseDamage = 2;
      goldReward = 18;
      audioEngine.playSfx('sfx_summon_pop', { x: pt.x, volume: 0.55, playbackRate: 0.85, cooldownMs: 70 });
    } else if (kind === 'stone_golem') {
      hp = Math.round(920 * hpScale);
      speed = 50;
      armor = 0.25;
      baseDamage = 5;
      goldReward = 75;
      this.screenShake = Math.max(this.screenShake, 8);
      audioEngine.playSfx('sfx_boss_horn', { x: pt.x, volume: 1.0, cooldownMs: 120 });
    } else if (kind === 'magma_golem') {
      hp = Math.round(1150 * hpScale);
      speed = 65;
      armor = 0.25;
      baseDamage = 6;
      goldReward = 160;
      this.screenShake = Math.max(this.screenShake, 12);
      audioEngine.playSfx('sfx_boss_horn', { x: pt.x, volume: 1.0, playbackRate: 0.9, cooldownMs: 120 });
    }

    this.enemies.push({
      id: this.nextId++,
      kind,
      hp,
      maxHp: hp,
      speed,
      armor,
      baseDamage,
      goldReward,
      pathDist: 0,
      x: pt.x,
      y: pt.y,
      flipX: pt.dx < -0.05,
      slowTimer: 0,
      slowStrength: 0.4,
      freezeTimer: 0,
      stunTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      poisonTimer: 0,
      poisonDps: 0,
      poisonLowHpDouble: false,
      wildfireDetonateDamage: 0,
      hitFlash: 0,
      hitRecoilTimer: 0,
      idlePauseTimer: 0,
      attackTimer: 0,
      deathTimer: 0,
      bossSlamCooldown: kind === 'stone_golem' || kind === 'magma_golem' ? 6.5 : 0,
      attackingBase: false,
      transformed: kind === 'magma_golem',
      walkPhase: Math.random(),
    });
  }

  // ==================== 3-MERGE & EVOLUTION HELPERS ====================
  private getGuardianSpec(g: Guardian): DragonT2Spec | null {
    if (g.rank < 2) return null;
    const id: DragonT2Id = g.dragonId ?? g.element;
    return getDragonById(id);
  }

  private getGuardianCombatStats(g: Guardian): { damage: number; cooldown: number; range: number } {
    const lordMult = this.isSlotCombat(g.slotIndex) ? this.getElementalLordDamageMult(g) : 1;
    if (g.rank === 1) {
      const base = GUARDIAN_T1_STATS[g.element];
      return {
        damage: Math.round(base.damage * lordMult),
        cooldown: base.cooldown,
        range: base.range,
      };
    }
    const spec = this.getGuardianSpec(g)!;
    return {
      damage: Math.round(spec.damage * RANK_DAMAGE_MULT[g.rank] * lordMult),
      cooldown: spec.cooldown * RANK_COOLDOWN_MULT[g.rank],
      range: Math.round(spec.range * RANK_RANGE_MULT[g.rank]),
    };
  }

  /**
   * Computes active Elemental Lord Aura damage bonuses per element from Pure Mono-Guardians (rank >= 2)
   * positioned on Road Combat Pedestals (slots 0..7).
   */
  private getActiveLordBonuses(): Record<ElementType, number> {
    const bonuses: Record<ElementType, number> = {
      fire: 0,
      water: 0,
      nature: 0,
      light: 0,
      dark: 0,
    };
    for (const g of this.guardians) {
      if (g.state !== 'active' || g.rank < 2 || !this.isSlotCombat(g.slotIndex)) continue;
      const spec = this.getGuardianSpec(g);
      if (!spec || spec.isHybrid) continue;
      const aura = ELEMENTAL_LORD_AURA_BONUS[g.rank as 2 | 3 | 4] ?? 0;
      if (aura > bonuses[spec.primaryElement]) {
        bonuses[spec.primaryElement] = aura;
      }
    }
    return bonuses;
  }

  private getElementalLordDamageMult(g: Guardian): number {
    if (!this.isSlotCombat(g.slotIndex)) return 1;
    const bonuses = this.getActiveLordBonuses();
    let totalBonus = 0;
    for (const el of getGuardianElements(g)) {
      totalBonus += bonuses[el];
    }
    return 1 + totalBonus;
  }

  private areSlotsNeighbors(slotA: number, slotB: number): boolean {
    if (slotA === slotB) return false;
    const a = this.getSlotPos(slotA);
    const b = this.getSlotPos(slotB);
    return Math.hypot(a.x - b.x, a.y - b.y) <= 345;
  }

  private getNeighborHasteMult(g: Guardian): number {
    if (!this.isSlotCombat(g.slotIndex)) return 1;
    let bonus = 0;
    for (const other of this.guardians) {
      if (other.id === g.id || other.state !== 'active' || other.rank < 2) continue;
      if (!this.isSlotCombat(other.slotIndex)) continue;
      const spec = this.getGuardianSpec(other);
      let h = spec?.neighborHasteBonus ?? 0;
      if (other.rank === 4) h += 0.1;
      if (h > 0 && this.areSlotsNeighbors(g.slotIndex, other.slotIndex)) {
        bonus += h;
      }
    }
    return 1 + bonus;
  }

  private pickPreferredMeadowPartner(candidates: Guardian[], refSlot: number): Guardian {
    const refPos = this.getSlotPos(refSlot);
    return [...candidates].sort((a, b) => {
      const aMeadow = this.isSlotCombat(a.slotIndex) ? 1 : 0;
      const bMeadow = this.isSlotCombat(b.slotIndex) ? 1 : 0;
      if (aMeadow !== bMeadow) return aMeadow - bMeadow;
      const posA = this.getSlotPos(a.slotIndex);
      const posB = this.getSlotPos(b.slotIndex);
      return Math.hypot(posA.x - refPos.x, posA.y - refPos.y) - Math.hypot(posB.x - refPos.x, posB.y - refPos.y);
    })[0];
  }

  /**
   * Evaluates dropping or pairing `dragged` with `occupant` without ever auto-guessing an ambiguous hybrid recipe.
   */
  private evaluatePairInteraction(dragged: Guardian, occupant: Guardian): PairInteraction {
    if (dragged.id === occupant.id || dragged.state !== 'active' || occupant.state !== 'active') {
      return { kind: 'swap' };
    }

    // Phase 2 — Strict Species Ascension (Rank II -> III -> IV, strictly 2 identical species & rank)
    if (dragged.rank >= 2 || occupant.rank >= 2) {
      const asc = getPhase2AscensionResult(dragged, occupant);
      if (asc) {
        return { kind: 'merge_ready', participants: [dragged, occupant], result: asc, glow: 'gold' };
      }
      return { kind: 'swap' };
    }

    // Phase 1 — Elemental Synthesis (Rank I -> II, strictly 3 hatchlings, max 2 distinct elements)
    const others = this.guardians.filter(
      (g) => g.state === 'active' && g.rank === 1 && g.id !== dragged.id && g.id !== occupant.id
    );

    if (dragged.element !== occupant.element) {
      // A + B requires a 3rd hatchling of either A or B; both yield Hybrid(A, B) unambiguously
      const matching = others.filter((c) => c.element === dragged.element || c.element === occupant.element);
      if (matching.length === 0) return { kind: 'swap' };
      const partner = this.pickPreferredMeadowPartner(matching, occupant.slotIndex);
      const res = getPhase1SynthesisResult(dragged, occupant, partner);
      if (!res) return { kind: 'swap' };
      return { kind: 'merge_ready', participants: [dragged, occupant, partner], result: res, glow: 'dual' };
    }

    // dragged.element === occupant.element (A + A)
    const sameEl = others.filter((c) => c.element === dragged.element);
    if (sameEl.length > 0) {
      const partner = this.pickPreferredMeadowPartner(sameEl, occupant.slotIndex);
      const res = getPhase1SynthesisResult(dragged, occupant, partner);
      if (res) {
        return { kind: 'merge_ready', participants: [dragged, occupant, partner], result: res, glow: 'gold' };
      }
    }

    if (others.length === 0) return { kind: 'swap' };

    const distinctOtherEls = new Set(others.map((c) => c.element));
    if (distinctOtherEls.size === 1) {
      const partner = this.pickPreferredMeadowPartner(others, occupant.slotIndex);
      const res = getPhase1SynthesisResult(dragged, occupant, partner);
      if (res) {
        return { kind: 'merge_ready', participants: [dragged, occupant, partner], result: res, glow: 'dual' };
      }
    }

    // Ambiguous 2xA pair with >= 2 different 3rd elements available: require player choice!
    const options = others
      .map((c) => {
        const res = getPhase1SynthesisResult(dragged, occupant, c);
        return res ? { partner: c, result: res } : null;
      })
      .filter((opt): opt is { partner: Guardian; result: MergeResultInfo } => Boolean(opt));

    return options.length > 0 ? { kind: 'ambiguous_pair', options } : { kind: 'swap' };
  }

  private getPhase1CatalystOptions(g1: Guardian, g2: Guardian): { partner: Guardian; result: MergeResultInfo }[] {
    if (g1.rank !== 1 || g2.rank !== 1 || g1.state !== 'active' || g2.state !== 'active') return [];
    const out: { partner: Guardian; result: MergeResultInfo }[] = [];
    for (const c of this.guardians) {
      if (c.id === g1.id || c.id === g2.id || c.state !== 'active' || c.rank !== 1) continue;
      const res = getPhase1SynthesisResult(g1, g2, c);
      if (res) out.push({ partner: c, result: res });
    }
    return out;
  }

  private anyMergePossibleOnBoard(): boolean {
    const active = this.guardians.filter((g) => g.state === 'active' && g.rank < 4);
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        if (active[i].rank >= 2 && getPhase2AscensionResult(active[i], active[j])) return true;
        if (active[i].rank === 1 && active[j].rank === 1) {
          for (let k = j + 1; k < active.length; k++) {
            if (active[k].rank === 1 && getPhase1SynthesisResult(active[i], active[j], active[k])) return true;
          }
        }
      }
    }
    return false;
  }

  private pickCombatPreferredSlot(units: Guardian[]): number {
    if (this.pendingMergeTargetSlot !== null && units.some((u) => u.slotIndex === this.pendingMergeTargetSlot)) {
      return this.pendingMergeTargetSlot;
    }
    const combat = units.find((u) => this.isSlotCombat(u.slotIndex));
    return combat ? combat.slotIndex : units[units.length - 1].slotIndex;
  }

  /**
   * Bottom-left Smart Merge button: activates ONLY when the merge target is 100% unambiguous
   * (selected units, a Phase 2 identical-species pair, a Pure 3xA trio, or a single unique hybrid recipe).
   */
  private findUnambiguousMergeAction(): SmartMergeAction | null {
    const selected = this.selectedIds
      .map((id) => this.guardians.find((g) => g.id === id && g.state === 'active'))
      .filter((g): g is Guardian => Boolean(g));

    if (selected.length === 3) {
      const res = getPhase1SynthesisResult(selected[0], selected[1], selected[2]);
      if (res) {
        return {
          participants: selected,
          targetSlot: this.pickCombatPreferredSlot(selected),
          result: res,
          labelTop: res.isPureSynthesis ? `⚡ ЧИСТЫЙ ×3 (+${res.goldBonus})` : '⚡ СИНТЕЗ ×3',
          labelBottom: getMergePreviewText(res.spec, res.targetRank),
        };
      }
    }

    if (selected.length === 2) {
      const asc = getPhase2AscensionResult(selected[0], selected[1]);
      if (asc) {
        return {
          participants: selected,
          targetSlot: this.pickCombatPreferredSlot(selected),
          result: asc,
          labelTop: '⚡ ВОЗВЫСИТЬ ×2',
          labelBottom: getMergePreviewText(asc.spec, asc.targetRank),
        };
      }
      const catalysts = this.getPhase1CatalystOptions(selected[0], selected[1]);
      const uniqueIds = new Set(catalysts.map((c) => c.result.dragonId));
      if (uniqueIds.size === 1 && catalysts.length > 0) {
        const chosen = this.pickPreferredMeadowPartner(
          catalysts.map((c) => c.partner),
          selected[1].slotIndex
        );
        const res = getPhase1SynthesisResult(selected[0], selected[1], chosen)!;
        const allThree = [selected[0], selected[1], chosen];
        return {
          participants: allThree,
          targetSlot: this.pickCombatPreferredSlot(allThree),
          result: res,
          labelTop: res.isPureSynthesis ? `⚡ ЧИСТЫЙ ×3 (+${res.goldBonus})` : '⚡ СИНТЕЗ ×3',
          labelBottom: getMergePreviewText(res.spec, res.targetRank),
        };
      }
      return null;
    }

    if (selected.length === 1) {
      const sel = selected[0];
      if (sel.rank >= 2 && sel.rank < 4) {
        const twin = this.guardians.find((g) => g.id !== sel.id && getPhase2AscensionResult(sel, g) !== null);
        if (twin) {
          const res = getPhase2AscensionResult(sel, twin)!;
          return {
            participants: [sel, twin],
            targetSlot: this.pickCombatPreferredSlot([sel, twin]),
            result: res,
            labelTop: '⚡ ВОЗВЫСИТЬ ×2',
            labelBottom: getMergePreviewText(res.spec, res.targetRank),
          };
        }
        return null;
      }
      if (sel.rank === 1) {
        const sameEl = this.guardians.filter((g) => g.state === 'active' && g.rank === 1 && g.element === sel.element);
        if (sameEl.length >= 3) {
          const trio = sameEl.slice(0, 3);
          const res = getPhase1SynthesisResult(trio[0], trio[1], trio[2])!;
          return {
            participants: trio,
            targetSlot: this.pickCombatPreferredSlot(trio),
            result: res,
            labelTop: `⚡ ЧИСТЫЙ ×3 (+${res.goldBonus})`,
            labelBottom: getMergePreviewText(res.spec, res.targetRank),
          };
        }
      }
      return null;
    }

    // No manual selection: check unambiguous board-wide actions
    // 1. Any Rank III -> IV or Rank II -> III identical-species pair (prioritize Rank III -> IV)
    const activeHigh = this.guardians.filter((g) => g.state === 'active' && g.rank >= 2 && g.rank < 4);
    let bestAsc: { pair: [Guardian, Guardian]; res: MergeResultInfo } | null = null;
    for (let i = 0; i < activeHigh.length; i++) {
      for (let j = i + 1; j < activeHigh.length; j++) {
        const res = getPhase2AscensionResult(activeHigh[i], activeHigh[j]);
        if (res && (!bestAsc || res.targetRank > bestAsc.res.targetRank)) {
          bestAsc = { pair: [activeHigh[i], activeHigh[j]], res };
        }
      }
    }
    if (bestAsc) {
      return {
        participants: bestAsc.pair,
        targetSlot: this.pickCombatPreferredSlot(bestAsc.pair),
        result: bestAsc.res,
        labelTop: '⚡ ВОЗВЫСИТЬ ×2',
        labelBottom: getMergePreviewText(bestAsc.res.spec, bestAsc.res.targetRank),
      };
    }

    // 2. Any Pure Mono 3xA Rank I trio
    const r1Active = this.guardians.filter((g) => g.state === 'active' && g.rank === 1);
    for (const el of ELEMENTS) {
      const group = r1Active.filter((g) => g.element === el);
      if (group.length >= 3) {
        const trio = group.slice(0, 3);
        const res = getPhase1SynthesisResult(trio[0], trio[1], trio[2])!;
        return {
          participants: trio,
          targetSlot: this.pickCombatPreferredSlot(trio),
          result: res,
          labelTop: `⚡ ЧИСТЫЙ ×3 (+${res.goldBonus})`,
          labelBottom: getMergePreviewText(res.spec, res.targetRank),
        };
      }
    }

    // 3. Only if all valid Rank I trios on the board produce literally 1 unique species
    const possibleSpecies = new Map<DragonT2Id, { trio: Guardian[]; res: MergeResultInfo }>();
    for (let i = 0; i < r1Active.length; i++) {
      for (let j = i + 1; j < r1Active.length; j++) {
        for (let k = j + 1; k < r1Active.length; k++) {
          const res = getPhase1SynthesisResult(r1Active[i], r1Active[j], r1Active[k]);
          if (res && !possibleSpecies.has(res.dragonId)) {
            possibleSpecies.set(res.dragonId, { trio: [r1Active[i], r1Active[j], r1Active[k]], res });
          }
        }
      }
    }
    if (possibleSpecies.size === 1) {
      const only = [...possibleSpecies.values()][0];
      return {
        participants: only.trio,
        targetSlot: this.pickCombatPreferredSlot(only.trio),
        result: only.res,
        labelTop: '⚡ СИНТЕЗ ×3',
        labelBottom: getMergePreviewText(only.res.spec, only.res.targetRank),
      };
    }

    return null;
  }

  private findHintMergePair(): { fromSlot: number; toSlot: number } | null {
    const action = this.findUnambiguousMergeAction();
    if (action && action.participants.length >= 2) {
      const toSlot = action.targetSlot;
      const other = action.participants.find((p) => p.slotIndex !== toSlot) ?? action.participants[0];
      return { fromSlot: other.slotIndex, toSlot };
    }
    return null;
  }

  private executeMerge(participants: Guardian[], targetSlot: number, res: MergeResultInfo): void {
    const targetPos = this.getSlotPos(targetSlot);
    const totalInvested = participants.reduce((sum, g) => sum + g.investedGold, 0);
    const removeIds = new Set(participants.map((g) => g.id));
    this.guardians = this.guardians.filter((g) => !removeIds.has(g.id));
    this.selectedIds = [];
    this.pendingMergeTargetSlot = null;

    this.activeMergeAnimations.push({
      id: this.nextId++,
      slotIndex: targetSlot,
      mergeKey: res.mergeKey,
      resultDragonId: res.dragonId,
      targetRank: res.targetRank,
      elA: res.elA,
      elB: res.elB,
      investedGold: totalInvested,
      t: 0,
      duration: 1.25,
      peakFlashTriggered: false,
      x: targetPos.x,
      y: targetPos.y,
    });

    if (res.goldBonus > 0) {
      this.awardGold(res.goldBonus, targetPos.x, targetPos.y - 45, true);
      this.addFloatingText(`✨ ЧИСТЫЙ РЕЗОНАНС +${res.goldBonus}`, targetPos.x, targetPos.y - 105, '#ffe55c', 28);
    }

    audioEngine.playSfx('sfx_merge_evolve', { x: targetPos.x, volume: 1.0, cooldownMs: 70 });
    this.vfx.push({
      kind: 'ring',
      x: targetPos.x,
      y: targetPos.y - 25,
      color: res.spec.color,
      size: 155,
      t: 0,
      duration: 0.55,
    });
  }

  private triggerTransmutationCatalyst(): void {
    // Emergency deadlock breaker at 14/14 when zero Phase 1 and zero Phase 2 merges exist
    const r1 = this.guardians.filter((g) => g.state === 'active' && g.rank === 1);
    if (r1.length >= 3) {
      const counts = new Map<ElementType, number>();
      r1.forEach((g) => counts.set(g.element, (counts.get(g.element) ?? 0) + 1));
      let majorEl: ElementType = r1[0].element;
      let maxCnt = 0;
      for (const [el, cnt] of counts.entries()) {
        if (cnt > maxCnt) {
          maxCnt = cnt;
          majorEl = el;
        }
      }
      const victim = r1.find((g) => g.element !== majorEl);
      if (victim) {
        victim.element = majorEl;
        const pos = this.getSlotPos(victim.slotIndex);
        this.vfx.push({ kind: 'hatch_glow', x: pos.x, y: pos.y - 30, size: 220, t: 0, duration: 0.5 });
        this.addFloatingText('✨ ТРАНСМУТАЦИЯ!', pos.x, pos.y - 90, '#ffe55c', 30);
        audioEngine.playSfx('sfx_guardian_aura_chord', { x: pos.x, volume: 0.9 });
        return;
      }
    }

    // Fallback: harmonize two same-rank Rank II/III dragons to unlock a Phase 2 Species Ascension
    for (const rank of [2, 3] as const) {
      const atRank = this.guardians.filter((g) => g.state === 'active' && g.rank === rank);
      if (atRank.length >= 2) {
        const target = atRank[0];
        const victim = atRank[1];
        const spec = this.getGuardianSpec(target);
        if (spec) {
          victim.dragonId = spec.id;
          victim.element = spec.primaryElement;
          victim.secondaryElement = spec.secondaryElement;
          const pos = this.getSlotPos(victim.slotIndex);
          this.vfx.push({ kind: 'hatch_glow', x: pos.x, y: pos.y - 30, size: 220, t: 0, duration: 0.5 });
          this.addFloatingText('✨ ЗЕРКАЛЬНАЯ ТРАНСМУТАЦИЯ!', pos.x, pos.y - 90, '#ffe55c', 28);
          audioEngine.playSfx('sfx_guardian_aura_chord', { x: pos.x, volume: 0.9 });
          return;
        }
      }
    }
  }

  private getDismissRefund(g: Guardian): number {
    return Math.max(15, Math.round(g.investedGold * DISMISS_REFUND_RATE));
  }

  private dismissGuardian(g: Guardian): void {
    const idx = this.guardians.indexOf(g);
    if (idx === -1) return;
    const pos = this.getSlotPos(g.slotIndex);
    this.guardians.splice(idx, 1);
    this.selectedIds = this.selectedIds.filter((id) => id !== g.id);
    if (this.selectedIds.length < 2) this.pendingMergeTargetSlot = null;

    const refund = this.getDismissRefund(g);
    audioEngine.playSfx('sfx_guardian_drag', { x: pos.x, playbackRate: 0.85, volume: 0.8 });
    this.awardGold(refund, pos.x, pos.y - 30, true);
    this.addFloatingText(`+${refund} ЗОЛОТА`, pos.x, pos.y - 80, '#ffe48a', 30);
  }

  private updateMergeAnimations(dt: number): void {
    for (let i = this.activeMergeAnimations.length - 1; i >= 0; i--) {
      const m = this.activeMergeAnimations[i];
      m.t += dt;
      const frameIdx = Math.min(17, Math.floor((m.t / m.duration) * 18));

      if (frameIdx >= 6 && !m.peakFlashTriggered) {
        m.peakFlashTriggered = true;
        this.screenShake = Math.max(this.screenShake, 7);
        audioEngine.playSfx('sfx_guardian_aura_chord', { x: m.x, volume: 0.85, cooldownMs: 65 });
        this.vfx.push({
          kind: 'hatch_glow',
          x: m.x,
          y: m.y - 46,
          size: 270,
          t: 0,
          duration: 0.48,
        });
      }

      if (m.t >= m.duration) {
        this.activeMergeAnimations.splice(i, 1);
        const spec = getDragonById(m.resultDragonId);
        const newGuardian = this.createGuardian(
          spec.primaryElement,
          m.slotIndex,
          m.targetRank,
          'active',
          spec.id,
          m.investedGold
        );
        this.guardians.push(newGuardian);
        this.addFloatingText(`${spec.nameRu} ${RANK_ROMAN[m.targetRank]}!`, m.x, m.y - 125, spec.color, 34);
        if (spec.elements.includes('nature')) {
          this.healBase(m.targetRank, m.x, m.y - 75);
        }
      }
    }
  }

  private updateGroundPuddles(dt: number): void {
    for (let i = this.groundPuddles.length - 1; i >= 0; i--) {
      const p = this.groundPuddles[i];
      p.t += dt;
      if (p.t >= p.duration) {
        this.groundPuddles.splice(i, 1);
        continue;
      }
      for (const e of this.enemies) {
        if (!this.isEnemyAlive(e)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= p.radius) {
          e.burnTimer = Math.max(e.burnTimer, 0.8);
          e.burnDps = Math.max(e.burnDps, p.dps);
        }
      }
    }
  }

  private updateGuardians(dt: number): void {
    for (const g of this.guardians) {
      g.idlePhase += dt;
      if (g.recoil > 0) g.recoil = Math.max(0, g.recoil - dt * 6);
      if (g.attackAnimTimer > 0) g.attackAnimTimer = Math.max(0, g.attackAnimTimer - dt);
      if (g.stunTimer > 0) g.stunTimer = Math.max(0, g.stunTimer - dt);

      if (g.state === 'active') {
        if (g.blinkRemaining > 0) {
          g.blinkRemaining = Math.max(0, g.blinkRemaining - dt);
        } else {
          g.blinkTimer -= dt;
          if (g.blinkTimer <= 0) {
            g.blinkRemaining = g.rank >= 2 ? 0.16 : 0.14;
            g.blinkTimer = 3.5 + Math.random() * 1.5;
          }
        }
      }

      if (g.state === 'egg') {
        g.stateTimer -= dt;
        if (g.stateTimer <= 0) {
          g.state = 'hatching';
          g.stateTimer = 0.24;
          const pos = this.getSlotPos(g.slotIndex);
          audioEngine.playSfx('sfx_dragon_hatch', { x: pos.x, volume: 0.95, cooldownMs: 65 });
          this.vfx.push({ kind: 'hatch_glow', x: pos.x, y: pos.y - 35, size: 240, t: 0, duration: 0.45 });
        }
        continue;
      }

      if (g.state === 'hatching') {
        g.stateTimer -= dt;
        if (g.stateTimer <= 0) {
          g.state = 'active';
          const pos = this.getSlotPos(g.slotIndex);
          audioEngine.playSfx('sfx_guardian_aura_chord', { x: pos.x, volume: 0.85, cooldownMs: 65 });
          this.vfx.push({
            kind: 'egg_shell_fade',
            element: g.element,
            x: pos.x,
            y: pos.y,
            size: 162,
            t: 0,
            duration: 0.45,
          });
          if (g.element === 'nature') {
            this.healBase(1, pos.x, pos.y - 60);
          }
        }
        continue;
      }

      // Only dragons on Road Combat Pedestals (slots 0..7) attack enemies; meadow nests incubate & merge!
      if (!this.isSlotCombat(g.slotIndex)) {
        g.pendingAttack = undefined;
        continue;
      }

      if (g.stunTimer > 0) {
        g.pendingAttack = undefined;
        continue;
      }

      if (this.draggingGuardian?.guardian.id === g.id && this.draggingGuardian.moved) {
        g.pendingAttack = undefined;
        continue;
      }

      if (g.pendingAttack) {
        g.pendingAttack.delay -= dt;
        if (g.pendingAttack.delay <= 0) {
          const pending = g.pendingAttack;
          g.pendingAttack = undefined;
          const pos = this.getSlotPos(g.slotIndex);
          const stats = this.getGuardianCombatStats(g);
          let target = this.enemies.find((e) => e.id === pending.targetId && this.isEnemyAlive(e)) ?? null;
          if (!target) {
            for (const e of this.enemies) {
              if (!this.isEnemyAlive(e)) continue;
              const d = Math.hypot(e.x - pos.x, e.y - (pos.y - 30));
              if (d <= stats.range && (!target || e.pathDist > target.pathDist)) {
                target = e;
              }
            }
          }
          if (target) {
            g.flipX = target.x < pos.x;
            g.recoil = 1;
            if (g.rank >= 2) {
              this.fireGuardianT2Attack(g, pos.x, pos.y, target, pending.damage);
            } else {
              this.fireGuardianAttack(g, pos.x, pos.y - 48, target, pending.damage);
            }
          }
        }
      }

      g.attackCooldown -= dt;
      if (g.attackCooldown <= 0 && this.enemies.length > 0) {
        const pos = this.getSlotPos(g.slotIndex);
        const stats = this.getGuardianCombatStats(g);
        const hasteMult = this.getNeighborHasteMult(g);
        const effectiveCooldown = stats.cooldown / hasteMult;
        const damage = stats.damage;

        let best: Enemy | null = null;
        for (const e of this.enemies) {
          if (!this.isEnemyAlive(e)) continue;
          const d = Math.hypot(e.x - pos.x, e.y - (pos.y - 30));
          if (d <= stats.range) {
            if (!best || e.pathDist > best.pathDist) {
              best = e;
            }
          }
        }

        if (best) {
          g.flipX = best.x < pos.x;
          g.attackCooldown = effectiveCooldown;
          if (g.rank === 1) {
            const atkDur = Math.min(0.48, effectiveCooldown * 0.85);
            g.attackAnimDuration = atkDur;
            g.attackAnimTimer = atkDur;
            g.pendingAttack = { targetId: best.id, damage, delay: atkDur * (4 / 8) };
          } else {
            const totalTarget = 0.26 + 0.36 + 0.28;
            const scale = effectiveCooldown < totalTarget ? Math.max(0.62, (effectiveCooldown * 0.96) / totalTarget) : 1;
            const antDur = 0.26 * scale;
            const actDur = 0.36 * scale;
            const recDur = 0.28 * scale;
            const totalDur = antDur + actDur + recDur;
            g.t2AnticipationDur = antDur;
            g.t2AttackDur = actDur;
            g.t2RecoverDur = recDur;
            g.attackAnimDuration = totalDur;
            g.attackAnimTimer = totalDur;
            g.pendingAttack = { targetId: best.id, damage, delay: antDur };
          }
        }
      }
    }
  }

  private fireGuardianT2Attack(g: Guardian, padX: number, padY: number, target: Enemy, damage: number): void {
    const spec = this.getGuardianSpec(g)!;
    const mouthX = padX + (g.flipX ? -58 : 58);
    const mouthY = padY - 46;

    g.shotsFired++;

    // Rank III Elder Burst (every 6th shot) & Rank IV Sovereign Cataclysm (every 5th shot)
    let shotDmg = damage;
    const isCataclysm = g.rank === 4 && g.shotsFired % 5 === 0;
    const isElderBurst = g.rank === 3 && g.shotsFired % 6 === 0;
    if (isCataclysm) {
      shotDmg = Math.round(damage * 1.65);
      this.vfx.push({ kind: 'ring', x: target.x, y: target.y, color: '#ffe55c', size: 150, t: 0, duration: 0.4 });
      this.addFloatingText('КАТАКЛИЗМ!', padX, padY - 95, '#ffe55c', 26);
    } else if (isElderBurst) {
      shotDmg = Math.round(damage * 1.45);
      this.vfx.push({ kind: 'ring', x: target.x, y: target.y, color: spec.color, size: 120, t: 0, duration: 0.35 });
    }

    if (spec.healEveryNShots && g.shotsFired % spec.healEveryNShots === 0) {
      this.healBase(1, mouthX, mouthY - 24);
    }

    const applyStatusToEnemy = (e: Enemy) => {
      if (spec.burnDps && spec.burnDuration) {
        e.burnTimer = Math.max(e.burnTimer, spec.burnDuration);
        e.burnDps = Math.max(e.burnDps, spec.burnDps * (g.rank >= 3 ? 1.25 : 1));
      }
      if (spec.poisonDps && spec.poisonDuration) {
        e.poisonTimer = Math.max(e.poisonTimer, spec.poisonDuration);
        e.poisonDps = Math.max(e.poisonDps, spec.poisonDps * (g.rank >= 3 ? 1.25 : 1));
        if (spec.poisonLowHpDouble) e.poisonLowHpDouble = true;
      }
      if (spec.wildfireDetonateDamage) {
        e.wildfireDetonateDamage = Math.max(e.wildfireDetonateDamage, spec.wildfireDetonateDamage);
      }
      if (spec.slowDuration && spec.slowStrength) {
        e.slowTimer = Math.max(e.slowTimer, spec.slowDuration);
        e.slowStrength = Math.max(e.slowStrength, spec.slowStrength);
      }
      if (spec.freezeDuration && spec.freezeChance && Math.random() < spec.freezeChance) {
        e.freezeTimer = Math.max(e.freezeTimer, spec.freezeDuration);
      }
      if (spec.pullBackDist && e.kind !== 'stone_golem' && e.kind !== 'magma_golem') {
        e.pathDist = Math.max(0, e.pathDist - spec.pullBackDist);
        const pt = this.spline.getPointAtDistance(e.pathDist);
        e.x = pt.x;
        e.y = pt.y;
      }
    };

    const computeHitDamage = (e: Enemy, baseDmg: number): { dmg: number; isCrit: boolean } => {
      let d = baseDmg;
      const isBoss = e.kind === 'stone_golem' || e.kind === 'magma_golem';
      if (spec.armoredBonusMult && e.armor > 0) d *= spec.armoredBonusMult;
      if (spec.bossBonusMult && isBoss) d *= spec.bossBonusMult;
      let isCrit = false;
      if (spec.critChance && spec.critMult && Math.random() < spec.critChance) {
        d *= spec.critMult;
        isCrit = true;
      }
      return { dmg: Math.round(d), isCrit };
    };

    const armorPen = spec.armorPenetration ?? 0;
    const aoeBoost = g.rank === 4 ? 1.3 : g.rank === 3 ? 1.15 : 1.0;

    if (spec.attackStyle === 'beam_fire') {
      audioEngine.playSfx('sfx_fireball_cast', { x: mouthX, volume: 0.82, cooldownMs: 55 });
      audioEngine.playSfx('sfx_explosion_impact', { x: target.x, volume: 0.85, cooldownMs: 55 });
      this.vfx.push({
        kind: 'beam_fire',
        x: mouthX,
        y: mouthY,
        targetX: target.x,
        targetY: target.y,
        size: Math.max(185, Math.hypot(target.x - mouthX, target.y - mouthY) + 35),
        t: 0,
        duration: 0.3,
      });
      this.vfx.push({ kind: 'explosion_fire', x: target.x, y: target.y, size: 125 * aoeBoost, t: 0, duration: 0.36 });
      const radius = (spec.aoeRadius ?? 130) * aoeBoost;
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= radius) {
          applyStatusToEnemy(e);
          this.damageEnemy(e, shotDmg, 'fire', armorPen, true);
        }
      }
      return;
    }

    if (spec.attackStyle === 'beam_frost') {
      audioEngine.playSfx('sfx_frost_breath', { x: mouthX, volume: 0.88, cooldownMs: 60 });
      this.vfx.push({
        kind: 'beam_frost',
        x: mouthX,
        y: mouthY,
        targetX: target.x,
        targetY: target.y,
        size: Math.max(185, Math.hypot(target.x - mouthX, target.y - mouthY) + 35),
        t: 0,
        duration: 0.32,
      });
      const radius = (spec.aoeRadius ?? 120) * aoeBoost;
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= radius) {
          applyStatusToEnemy(e);
          this.damageEnemy(e, shotDmg, 'water', armorPen, true);
        }
      }
      return;
    }

    if (spec.attackStyle === 'steam_geyser') {
      audioEngine.playSfx('sfx_frost_breath', { x: mouthX, playbackRate: 1.18, volume: 0.8, cooldownMs: 60 });
      this.vfx.push({
        kind: 'beam_steam',
        x: mouthX,
        y: mouthY,
        targetX: target.x,
        targetY: target.y,
        color: spec.color,
        secondaryColor: spec.secondaryColor,
        size: Math.max(185, Math.hypot(target.x - mouthX, target.y - mouthY) + 35),
        t: 0,
        duration: 0.32,
      });
      this.vfx.push({ kind: 'splash_water', x: target.x, y: target.y, size: 115, t: 0, duration: 0.38 });
      const radius = (spec.aoeRadius ?? 125) * aoeBoost;
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= radius) {
          applyStatusToEnemy(e);
          const { dmg } = computeHitDamage(e, shotDmg);
          this.damageEnemy(e, dmg, 'fire', armorPen, true);
        }
      }
      return;
    }

    if (spec.attackStyle === 'lagoon_vortex' || spec.attackStyle === 'abyssal_vortex') {
      const isAbyss = spec.attackStyle === 'abyssal_vortex';
      audioEngine.playSfx('sfx_water_torrent', {
        x: target.x,
        playbackRate: isAbyss ? 0.78 : 1.08,
        volume: 0.85,
        cooldownMs: 60,
      });
      this.vfx.push({
        kind: isAbyss ? 'vortex_abyssal' : 'vortex_lagoon',
        x: target.x,
        y: target.y,
        color: spec.color,
        secondaryColor: spec.secondaryColor,
        size: (spec.aoeRadius ?? 118) * 1.15 * aoeBoost,
        t: 0,
        duration: 0.45,
      });
      const radius = (spec.aoeRadius ?? 118) * aoeBoost;
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= radius) {
          applyStatusToEnemy(e);
          const { dmg } = computeHitDamage(e, shotDmg);
          this.damageEnemy(e, dmg, isAbyss ? 'dark' : 'water', armorPen, true);
        }
      }
      return;
    }

    if (spec.attackStyle === 'sunbloom_ray') {
      audioEngine.playSfx('sfx_chain_lightning', { x: mouthX, playbackRate: 1.28, volume: 0.62, cooldownMs: 55 });
      this.vfx.push({
        kind: 'beam_sunbloom',
        x: mouthX,
        y: mouthY,
        targetX: target.x,
        targetY: target.y,
        color: '#63e26c',
        secondaryColor: '#ffe259',
        size: 10,
        t: 0,
        duration: 0.24,
      });
      applyStatusToEnemy(target);
      this.damageEnemy(target, shotDmg, 'nature', armorPen, false);
      return;
    }

    if (
      spec.attackStyle === 'chain_light' ||
      spec.attackStyle === 'solar_chain' ||
      spec.attackStyle === 'aurora_chain' ||
      spec.attackStyle === 'eclipse_chain'
    ) {
      audioEngine.playSfx('sfx_chain_lightning', {
        x: mouthX,
        volume: 0.88,
        playbackRate: spec.attackStyle === 'eclipse_chain' ? 0.84 : spec.attackStyle === 'aurora_chain' ? 1.12 : 1.0,
        cooldownMs: 60,
      });
      const totalTargets = (spec.chainTargets ?? 4) + (g.rank >= 4 ? 2 : g.rank === 3 ? 1 : 0);
      const hitList: Enemy[] = [target];
      const hitIds = new Set<number>([target.id]);
      let curr: Enemy = target;

      for (let j = 1; j < totalTargets; j++) {
        let next: Enemy | null = null;
        let bestD = 275;
        for (const cand of this.enemies) {
          if (hitIds.has(cand.id) || !this.isEnemyAlive(cand)) continue;
          const d = Math.hypot(cand.x - curr.x, cand.y - curr.y);
          if (d < bestD) {
            bestD = d;
            next = cand;
          }
        }
        if (!next) break;
        hitIds.add(next.id);
        hitList.push(next);
        curr = next;
      }

      const pts: Vec2[] = [{ x: mouthX, y: mouthY }, ...hitList.map((e) => ({ x: e.x, y: e.y }))];
      const chainColor =
        spec.attackStyle === 'solar_chain'
          ? '#ffae42'
          : spec.attackStyle === 'aurora_chain'
            ? '#7ef0ff'
            : spec.attackStyle === 'eclipse_chain'
              ? '#d48cff'
              : '#fff280';

      this.vfx.push({ kind: 'light_chain', x: mouthX, y: mouthY, points: pts, color: chainColor, size: 9, t: 0, duration: 0.28 });

      hitList.forEach((e, idx) => {
        const falloff = idx === 0 ? 1.0 : spec.attackStyle === 'solar_chain' ? 0.9 : 0.82;
        const { dmg, isCrit } = computeHitDamage(e, shotDmg * falloff);
        applyStatusToEnemy(e);
        this.damageEnemy(e, dmg, spec.primaryElement, armorPen, true);
        if (isCrit) {
          this.addFloatingText('КРИТ ×2!', e.x, e.y - 78, '#ffeb6b', 28);
        }
        if (spec.attackStyle === 'solar_chain') {
          this.vfx.push({ kind: 'explosion_fire', x: e.x, y: e.y, size: 105, t: 0, duration: 0.34 });
        }
      });
      return;
    }

    if (spec.attackStyle === 'triple_thorn') {
      audioEngine.playSfx('sfx_tile_swap', { x: mouthX, volume: 0.55, playbackRate: 1.22, cooldownMs: 55 });
      const stats = this.getGuardianCombatStats(g);
      const candidates = this.enemies
        .filter((e) => this.isEnemyAlive(e) && Math.hypot(e.x - padX, e.y - (padY - 30)) <= stats.range)
        .sort((a, b) => b.pathDist - a.pathDist);
      this.spawnT2Projectile(spec, g.rank, mouthX - 12, mouthY - 8, target, shotDmg);
      this.spawnT2Projectile(spec, g.rank, mouthX, mouthY, candidates[1] ?? target, shotDmg);
      this.spawnT2Projectile(spec, g.rank, mouthX + 12, mouthY + 8, candidates[2] ?? target, shotDmg);
      return;
    }

    audioEngine.playSfx('sfx_fireball_cast', { x: mouthX, volume: 0.75, cooldownMs: 55 });
    this.spawnT2Projectile(spec, g.rank, mouthX, mouthY, target, shotDmg);
  }

  private spawnT2Projectile(
    spec: DragonT2Spec,
    rank: DragonRank,
    sx: number,
    sy: number,
    target: Enemy,
    damage: number
  ): void {
    const dx = target.x - sx;
    const dy = target.y - sy;
    const len = Math.max(1, Math.hypot(dx, dy));
    const speed = spec.attackStyle === 'triple_thorn' || spec.attackStyle === 'nightshade_thorn' ? 720 : 600;

    this.projectiles.push({
      id: this.nextId++,
      element: spec.primaryElement,
      secondaryElement: spec.secondaryElement,
      dragonId: spec.id,
      rank,
      x: sx,
      y: sy,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      speed,
      targetId: target.id,
      damage,
      aoeRadius: spec.aoeRadius ?? 0,
      slowDuration: spec.slowDuration ?? 0,
      slowStrength: spec.slowStrength ?? 0.4,
      freezeChance: spec.freezeChance ?? 0,
      freezeDuration: spec.freezeDuration ?? 0,
      burnDps: spec.burnDps ?? 0,
      burnDuration: spec.burnDuration ?? 0,
      poisonDps: spec.poisonDps ?? 0,
      poisonDuration: spec.poisonDuration ?? 0,
      poisonLowHpDouble: Boolean(spec.poisonLowHpDouble),
      wildfireDetonateDamage: spec.wildfireDetonateDamage ?? 0,
      armorPenetration: spec.armorPenetration ?? 0,
      armoredBonusMult: spec.armoredBonusMult ?? 1.0,
      armorMultGolem: spec.bossBonusMult ?? 1.0,
      pullBackDist: spec.pullBackDist ?? 0,
      puddleDuration: spec.puddleDuration ?? 0,
      puddleDps: spec.puddleDps ?? 0,
      puddleRadius: spec.puddleRadius ?? 0,
      critChance: spec.critChance ?? 0,
      critMult: spec.critMult ?? 1.0,
      rotation: Math.atan2(dy, dx),
      life: 2.6,
    });
  }

  private fireGuardianAttack(g: Guardian, sx: number, sy: number, target: Enemy, damage: number): void {
    const mouthX = sx + (g.flipX ? -52 : 52);
    const mouthY = sy;

    if (g.element === 'light') {
      audioEngine.playSfx('sfx_chain_lightning', { x: mouthX, volume: 0.85, cooldownMs: 60 });
      const hitIds = new Set<number>([target.id]);
      const pts: Vec2[] = [{ x: mouthX, y: mouthY }, { x: target.x, y: target.y }];
      this.damageEnemy(target, damage, 'light', 0);

      let curr: Enemy = target;
      for (let j = 0; j < 2; j++) {
        let next: Enemy | null = null;
        let bestD = 240;
        for (const cand of this.enemies) {
          if (hitIds.has(cand.id) || !this.isEnemyAlive(cand)) continue;
          const d = Math.hypot(cand.x - curr.x, cand.y - curr.y);
          if (d < bestD) {
            bestD = d;
            next = cand;
          }
        }
        if (!next) break;
        hitIds.add(next.id);
        pts.push({ x: next.x, y: next.y });
        this.damageEnemy(next, Math.round(damage * 0.78), 'light', 0, false);
        curr = next;
      }

      this.vfx.push({ kind: 'light_chain', x: mouthX, y: mouthY, points: pts, color: '#fff280', size: 5, t: 0, duration: 0.25 });
      return;
    }

    audioEngine.playSfx('sfx_fireball_cast', { x: mouthX, volume: 0.55, cooldownMs: 55 });
    const dx = target.x - mouthX;
    const dy = target.y - mouthY;
    const len = Math.max(1, Math.hypot(dx, dy));
    const speed = g.element === 'nature' ? 680 : 600;

    this.projectiles.push({
      id: this.nextId++,
      element: g.element,
      rank: 1,
      x: mouthX,
      y: mouthY,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      speed,
      targetId: target.id,
      damage,
      aoeRadius: g.element === 'fire' ? 110 : g.element === 'water' ? 65 : 0,
      slowDuration: g.element === 'water' ? 2.5 : 0,
      slowStrength: 0.4,
      freezeChance: 0,
      freezeDuration: 0,
      burnDps: 0,
      burnDuration: 0,
      poisonDps: g.element === 'nature' ? 8 : 0,
      poisonDuration: g.element === 'nature' ? 3.0 : 0,
      poisonLowHpDouble: false,
      wildfireDetonateDamage: 0,
      armorPenetration: g.element === 'dark' ? 1.0 : 0,
      armoredBonusMult: 1.0,
      armorMultGolem: g.element === 'dark' ? 1.75 : 1.0,
      pullBackDist: 0,
      puddleDuration: 0,
      puddleDps: 0,
      puddleRadius: 0,
      critChance: 0,
      critMult: 1.0,
      rotation: Math.atan2(dy, dx),
      life: 2.5,
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const target = this.enemies.find((e) => e.id === p.targetId && this.isEnemyAlive(e));
      if (target) {
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 28) {
          this.onProjectileHit(p, target);
          this.projectiles.splice(i, 1);
          continue;
        }
        p.vx = (dx / dist) * p.speed;
        p.vy = (dy / dist) * p.speed;
        p.rotation = Math.atan2(dy, dx);
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (!target) {
        const hit = this.enemies.find((e) => this.isEnemyAlive(e) && Math.hypot(e.x - p.x, e.y - p.y) < 30);
        if (hit) {
          this.onProjectileHit(p, hit);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private onProjectileHit(p: Projectile, target: Enemy): void {
    const applyHit = (e: Enemy) => {
      if (p.burnDuration > 0 && p.burnDps > 0) {
        e.burnTimer = Math.max(e.burnTimer, p.burnDuration);
        e.burnDps = Math.max(e.burnDps, p.burnDps);
      }
      if (p.poisonDuration > 0 && p.poisonDps > 0) {
        e.poisonTimer = Math.max(e.poisonTimer, p.poisonDuration);
        e.poisonDps = Math.max(e.poisonDps, p.poisonDps);
        if (p.poisonLowHpDouble) e.poisonLowHpDouble = true;
      }
      if (p.wildfireDetonateDamage > 0) {
        e.wildfireDetonateDamage = Math.max(e.wildfireDetonateDamage, p.wildfireDetonateDamage);
      }
      if (p.slowDuration > 0) {
        e.slowTimer = Math.max(e.slowTimer, p.slowDuration);
        e.slowStrength = Math.max(e.slowStrength, p.slowStrength || 0.4);
      }
      if (p.freezeDuration > 0 && (p.freezeChance <= 0 || Math.random() < p.freezeChance)) {
        e.freezeTimer = Math.max(e.freezeTimer, p.freezeDuration);
      }
      const isGolem = e.kind === 'stone_golem' || e.kind === 'magma_golem';
      let dmg = p.damage;
      if (isGolem && p.armorMultGolem > 1) dmg = Math.round(dmg * p.armorMultGolem);
      if (e.armor > 0 && p.armoredBonusMult > 1) dmg = Math.round(dmg * p.armoredBonusMult);
      this.damageEnemy(e, dmg, p.element, p.armorPenetration, isGolem || p.rank >= 2);
    };

    if (p.puddleDuration > 0 && p.puddleRadius > 0) {
      this.groundPuddles.push({
        x: target.x,
        y: target.y,
        radius: p.puddleRadius,
        dps: p.puddleDps,
        t: 0,
        duration: p.puddleDuration,
        color: '#a24dff',
        secondaryColor: '#ff4838',
      });
    }

    if (p.aoeRadius > 0) {
      if (p.element === 'water') {
        audioEngine.playSfx('sfx_water_splash', { x: target.x, volume: 0.72, cooldownMs: 55 });
        this.vfx.push({ kind: 'splash_water', x: target.x, y: target.y, size: 88, t: 0, duration: 0.35 });
      } else {
        audioEngine.playSfx('sfx_explosion_impact', { x: target.x, volume: 0.78, cooldownMs: 55 });
        this.vfx.push({ kind: 'explosion_fire', x: target.x, y: target.y, size: 115, t: 0, duration: 0.38 });
      }
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= p.aoeRadius) {
          applyHit(e);
        }
      }
    } else {
      if (p.element === 'dark') {
        this.vfx.push({ kind: 'ring', x: target.x, y: target.y, color: '#b05cff', size: 75, t: 0, duration: 0.28 });
      }
      applyHit(target);
    }
  }

  private triggerEnemyDeath(enemy: Enemy, element: ElementType): void {
    enemy.hp = 0;
    enemy.deathTimer = 0.3;
    this.awardGold(enemy.goldReward, enemy.x, enemy.y, true);

    // Stone Golem Boss Trophy: Mirror Duplicate Egg II (helps ascend existing species!)
    const isMidBossGolem =
      enemy.kind === 'stone_golem' || (enemy.kind === 'magma_golem' && this.waveIndex < WAVES.length - 1);
    if (isMidBossGolem) {
      const freeSlot = this.findFreeSlotForSummon();
      if (freeSlot !== -1) {
        const mirrorId = this.pickSmartMirrorSpecies();
        const spec = getDragonById(mirrorId);
        this.guardians.push(
          this.createGuardian(spec.primaryElement, freeSlot, 2, 'egg', mirrorId, BASE_SUMMON_COST * 3)
        );
        const pos = this.getSlotPos(freeSlot);
        this.addFloatingText(`🏆 ТРОФЕЙ-ДУБЛИКАТ: ${spec.nameRu} II!`, pos.x, pos.y - 80, '#ffe55c', 26);
      }
    }

    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6;
      this.vfx.push({
        kind: 'spark',
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(ang) * 95,
        vy: Math.sin(ang) * 95,
        color: ELEMENT_COLORS[element],
        size: 8,
        t: 0,
        duration: 0.35,
      });
    }

    if (enemy.burnTimer > 0 && enemy.poisonTimer > 0 && enemy.wildfireDetonateDamage > 0) {
      const detDmg = enemy.wildfireDetonateDamage;
      enemy.wildfireDetonateDamage = 0;
      this.vfx.push({ kind: 'explosion_fire', x: enemy.x, y: enemy.y, size: 135, t: 0, duration: 0.42 });
      this.addFloatingText('ВЗРЫВ СПОР!', enemy.x, enemy.y - 72, '#ff8e3b', 28);
      for (const near of [...this.enemies]) {
        if (near.id !== enemy.id && this.isEnemyAlive(near) && Math.hypot(near.x - enemy.x, near.y - enemy.y) <= 120) {
          this.damageEnemy(near, detDmg, 'fire', 0, true);
        }
      }
    }
  }

  private damageEnemy(
    enemy: Enemy,
    rawDamage: number,
    element: ElementType,
    armorPenetration: boolean | number,
    triggerRecoil = false
  ): void {
    if (!this.isEnemyAlive(enemy)) return;

    let mult = 1.0;
    // Elemental weaknesses & cross-element combos
    if (enemy.kind === 'slime' && element === 'fire') mult *= 1.25;
    if (enemy.kind === 'imp' && (element === 'water' || element === 'light')) mult *= 1.25;
    if (element === 'fire' && (enemy.freezeTimer > 0 || enemy.slowTimer > 0)) {
      mult *= 1.35; // Thermal Shock!
    }
    if (element === 'dark' && (enemy.freezeTimer > 0 || enemy.burnTimer > 0) && (enemy.armor > 0 || enemy.kind.includes('golem'))) {
      mult *= 1.25; // Abyssal Shatter!
    }

    const pen = typeof armorPenetration === 'boolean' ? (armorPenetration ? 1 : 0) : Math.max(0, Math.min(1, armorPenetration));
    const effectiveArmor = enemy.armor * (1 - pen);
    const effective = Math.max(1, Math.round(rawDamage * mult * (1 - effectiveArmor)));
    enemy.hp -= effective;
    enemy.hitFlash = 0.14;
    if (triggerRecoil || effective >= 45) {
      enemy.hitRecoilTimer = Math.max(enemy.hitRecoilTimer, 0.14);
    }

    this.addFloatingText(
      `-${effective}`,
      enemy.x + (Math.random() - 0.5) * 24,
      enemy.y - 45,
      ELEMENT_COLORS[element],
      24
    );

    if (
      enemy.kind === 'stone_golem' &&
      !enemy.transformed &&
      enemy.hp > 0 &&
      enemy.hp / enemy.maxHp < 0.4
    ) {
      enemy.transformed = true;
      enemy.kind = 'magma_golem';
      enemy.speed *= 1.35;
      enemy.idlePauseTimer = 0.42;
      enemy.bossSlamCooldown = 6.0;
      this.screenShake = Math.max(this.screenShake, 9);
      audioEngine.playSfx('sfx_boss_horn', { x: enemy.x, volume: 1.0, playbackRate: 1.08, cooldownMs: 120 });
      this.vfx.push({ kind: 'explosion_fire', x: enemy.x, y: enemy.y, size: 140, t: 0, duration: 0.45 });
      this.addFloatingText('ЯРОСТЬ!', enemy.x, enemy.y - 75, '#ff4d24', 32);
    }

    if (enemy.hp <= 0) {
      this.triggerEnemyDeath(enemy, element);
    }
  }

  private triggerBossSlam(e: Enemy): void {
    e.attackTimer = 0.42;
    this.screenShake = Math.max(this.screenShake, e.kind === 'magma_golem' ? 10 : 7);
    audioEngine.playSfx('sfx_explosion_impact', {
      x: e.x,
      volume: 0.85,
      playbackRate: e.kind === 'magma_golem' ? 0.72 : 0.62,
      cooldownMs: 90,
    });
    this.vfx.push({
      kind: 'ring',
      x: e.x,
      y: e.y,
      color: e.kind === 'magma_golem' ? '#ff6a2b' : '#7ae7ff',
      size: 140,
      t: 0,
      duration: 0.4,
    });

    // Boss Ground Slam briefly dazes (1.1s) the single nearest combat dragon
    let nearest: Guardian | null = null;
    let bestD = 320;
    for (const g of this.guardians) {
      if (g.state !== 'active' || !this.isSlotCombat(g.slotIndex)) continue;
      const pos = this.getSlotPos(g.slotIndex);
      const d = Math.hypot(pos.x - e.x, pos.y - e.y);
      if (d < bestD) {
        bestD = d;
        nearest = g;
      }
    }
    if (nearest) {
      nearest.stunTimer = 1.1;
      const pos = this.getSlotPos(nearest.slotIndex);
      this.addFloatingText('ОГЛУШЕН 1.1с!', pos.x, pos.y - 80, '#ff8866', 24);
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.deathTimer > 0) {
        e.deathTimer -= dt;
        if (e.deathTimer <= 0) this.enemies.splice(i, 1);
        continue;
      }

      if (e.attackingBase) {
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) this.enemies.splice(i, 1);
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.hitRecoilTimer > 0) e.hitRecoilTimer = Math.max(0, e.hitRecoilTimer - dt);
      if (e.slowTimer > 0) {
        e.slowTimer = Math.max(0, e.slowTimer - dt);
        if (e.slowTimer <= 0) e.slowStrength = 0.4;
      }
      if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
      if (e.attackTimer > 0) e.attackTimer = Math.max(0, e.attackTimer - dt);

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.hp -= e.burnDps * dt;
        if (e.hp <= 0) {
          this.triggerEnemyDeath(e, 'fire');
          continue;
        }
        if (e.burnTimer <= 0) e.burnDps = 0;
      }

      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt;
        const poisonMult = e.poisonLowHpDouble && e.hp < e.maxHp * 0.5 ? 2.0 : 1.0;
        e.hp -= e.poisonDps * poisonMult * dt;
        if (e.hp <= 0) {
          this.triggerEnemyDeath(e, 'nature');
          continue;
        }
        if (e.poisonTimer <= 0) {
          e.poisonDps = 0;
          e.poisonLowHpDouble = false;
        }
      }

      const isCrowdControlled = e.freezeTimer > 0 || e.stunTimer > 0;
      if (!isCrowdControlled && (e.kind === 'stone_golem' || e.kind === 'magma_golem')) {
        if (e.idlePauseTimer > 0) {
          e.idlePauseTimer -= dt;
          if (e.idlePauseTimer <= 0) {
            e.idlePauseTimer = 0;
            this.triggerBossSlam(e);
          }
          continue;
        }
        if (e.attackTimer <= 0) {
          e.bossSlamCooldown -= dt;
          if (e.bossSlamCooldown <= 0 && e.pathDist > 120 && e.pathDist < this.spline.totalLength - 140) {
            e.idlePauseTimer = 0.45;
            e.bossSlamCooldown = e.kind === 'magma_golem' ? 7.5 : 9.5;
            continue;
          }
        }
      }

      const speedMult =
        isCrowdControlled || e.attackTimer > 0 || e.idlePauseTimer > 0
          ? 0
          : e.slowTimer > 0
            ? Math.max(0.25, 1 - (e.slowStrength || 0.4))
            : 1.0;

      e.pathDist += e.speed * speedMult * dt;
      const walkCycleRate =
        e.kind === 'slime' ? 1.25 : e.kind === 'imp' ? 1.65 : e.kind === 'shield_knight' ? 1.15 : e.kind === 'stone_golem' ? 0.8 : 1.0;
      e.walkPhase += dt * walkCycleRate * speedMult;

      // Enemy reaches the Magical Castle Gate (top-right)!
      if (e.pathDist >= this.spline.totalLength) {
        e.pathDist = this.spline.totalLength;
        e.attackingBase = true;
        e.attackTimer = 0.34;
        e.flipX = false;
        this.baseHp = Math.max(0, this.baseHp - e.baseDamage);
        this.screenShake = Math.max(this.screenShake, 10);
        audioEngine.playSfx('sfx_explosion_impact', { x: e.x, volume: 0.85, playbackRate: 0.8, cooldownMs: 65 });
        this.addFloatingText(`-${e.baseDamage} HP`, e.x - 20, e.y - 30, '#ff4444', 34);
        if (this.baseHp <= 0) {
          this.status = 'defeat';
          audioEngine.switchMusic('amb_arena_waterfall', 1.0);
          audioEngine.playSfx('sfx_boss_horn', { x: GAME_WIDTH * 0.5, playbackRate: 0.72, volume: 0.95 });
          return;
        }
        continue;
      }

      const pt = this.spline.getPointAtDistance(e.pathDist);
      e.x = pt.x;
      e.y = pt.y;
      if (pt.dx < -0.05) e.flipX = true;
      else if (pt.dx > 0.05) e.flipX = false;
    }
  }

  private updateVfxAndText(dt: number): void {
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      const v = this.vfx[i];
      v.t += dt;
      if (v.vx) v.x += v.vx * dt;
      if (v.vy) {
        v.y += v.vy * dt;
        if (v.kind === 'shard' || v.kind === 'confetti') v.vy += 260 * dt;
      }
      if (v.rotation !== undefined && v.rotSpeed !== undefined) {
        v.rotation += v.rotSpeed * dt;
      }
      if (v.t >= v.duration) this.vfx.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.t += dt;
      ft.y += ft.vy * dt;
      if (ft.t >= ft.duration) this.floatingTexts.splice(i, 1);
    }
  }

  private spawnFirework(): void {
    const cx = 140 + Math.random() * (GAME_WIDTH - 280);
    const cy = 110 + Math.random() * 440;
    audioEngine.playSfx('sfx_fireworks', { x: cx, volume: 0.8, cooldownMs: 65 });
    this.vfx.push({ kind: 'firework_burst', x: cx, y: cy, size: 240 + Math.random() * 110, t: 0, duration: 0.9, rotation: Math.random() * Math.PI * 2 });
    const colors = ['#ff5e2b', '#36b5ff', '#42d65c', '#ffd94a', '#b05cff', '#ff4fa3'];
    for (let i = 0; i < 10; i++) {
      const ang = (Math.PI * 2 * i) / 10 + Math.random() * 0.2;
      const spd = 110 + Math.random() * 180;
      this.vfx.push({
        kind: 'confetti',
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 80,
        color: colors[i % colors.length],
        size: 11 + Math.random() * 5,
        t: 0,
        duration: 1.2,
        rotation: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 12,
      });
    }
  }

  private addFloatingText(text: string, x: number, y: number, color: string, size = 28): void {
    this.floatingTexts.push({ text, x, y, vy: -55, color, size, t: 0, duration: 0.85 });
  }

  // ==================== INPUT ====================
  private toGameCoords(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * GAME_WIDTH,
      y: ((clientY - rect.top) / rect.height) * GAME_HEIGHT,
    };
  }

  private hitRect(p: Vec2, r: Rect): boolean {
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  private setupInput(): void {
    const unlockAudio = () => audioEngine.unlock();
    this.canvas.addEventListener('touchstart', unlockAudio, { passive: true });

    this.canvas.addEventListener('pointerdown', (e) => {
      audioEngine.unlock();
      this.idleTimer = 0;
      const p = this.toGameCoords(e.clientX, e.clientY);

      if (this.dragonBookOpen) {
        if (this.hitRect(p, this.bookCloseBtnRect)) {
          this.dragonBookOpen = false;
          audioEngine.playSfx('sfx_tile_swap', { x: p.x });
          if (this.dragonBookOpenedFromPause) this.status = 'paused';
          return;
        }
        for (const item of this.bookCardRects) {
          if (this.hitRect(p, item.rect)) {
            this.dragonBookSelectedId = item.id;
            audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.12 });
            return;
          }
        }
        return;
      }

      if (this.status === 'paused') {
        if (this.hitRect(p, this.modalPrimaryBtnRect)) {
          this.status = 'playing';
          audioEngine.playSfx('sfx_tile_swap', { x: p.x });
          audioEngine.switchMusic(this.bossMusicActive ? 'bgm_boss_loop' : 'amb_arena_loop', 0.8);
        } else if (this.hitRect(p, this.modalSecondaryBtnRect)) {
          audioEngine.playSfx('sfx_tile_swap', { x: p.x });
          this.resetGame();
        } else if (this.hitRect(p, this.modalBookBtnRect)) {
          audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.1 });
          this.dragonBookOpen = true;
          this.dragonBookOpenedFromPause = true;
        } else if (this.hitRect(p, this.modalConceptsBtnRect)) {
          window.location.assign('./concepts.html');
        } else if (this.hitRect(p, this.modalMusicBtnRect)) {
          audioEngine.setMusicEnabled(!audioEngine.musicEnabled);
          audioEngine.playSfx('sfx_tile_swap', { x: p.x });
        } else if (this.hitRect(p, this.modalSfxBtnRect)) {
          const next = !audioEngine.sfxEnabled;
          audioEngine.setSfxEnabled(next);
          if (next) audioEngine.playSfx('sfx_tile_swap', { x: p.x });
        }
        return;
      }

      if (this.status === 'victory' || this.status === 'defeat') {
        if (this.hitRect(p, this.modalPrimaryBtnRect)) {
          audioEngine.playSfx('sfx_tile_swap', { x: p.x });
          this.resetGame();
        }
        return;
      }

      // Top bar buttons
      if (this.hitRect(p, this.pauseBtnRect)) {
        this.selectedIds = [];
        this.pendingMergeTargetSlot = null;
        this.status = 'paused';
        audioEngine.playSfx('sfx_guardian_drag', { x: p.x, volume: 0.7 });
        audioEngine.switchMusic('amb_arena_waterfall', 0.8);
        return;
      }
      if (this.hitRect(p, this.bookBtnRect)) {
        this.selectedIds = [];
        this.pendingMergeTargetSlot = null;
        this.dragonBookOpen = true;
        this.dragonBookOpenedFromPause = false;
        audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.12 });
        return;
      }
      if (this.hitRect(p, this.conceptsBtnRect)) {
        window.location.assign('./concepts.html');
        return;
      }
      if (this.hitRect(p, this.speedBtnRect)) {
        this.timeScale = this.timeScale === 1 ? 2 : 1;
        audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: this.timeScale === 2 ? 1.15 : 0.95 });
        return;
      }

      // 2/3 Catalyst Picker cancel button
      if (this.selectedIds.length === 2 && this.hitRect(p, this.pickerCancelBtnRect)) {
        this.selectedIds = [];
        this.pendingMergeTargetSlot = null;
        audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 0.88 });
        return;
      }

      // Bottom Action Bar
      if (this.hitRect(p, this.summonBtnRect)) {
        this.handleSummonClick();
        return;
      }
      if (this.hitRect(p, this.mergeBtnRect)) {
        const action = this.findUnambiguousMergeAction();
        if (action) {
          this.executeMerge(action.participants, action.targetSlot, action.result);
        } else if (
          !this.anyMergePossibleOnBoard() &&
          this.guardians.length + this.activeMergeAnimations.length >= TOTAL_SLOT_COUNT
        ) {
          this.triggerTransmutationCatalyst();
        }
        return;
      }
      if (this.hitRect(p, this.releaseBtnRect)) {
        if (this.selectedIds.length === 1) {
          const sel = this.guardians.find((g) => g.id === this.selectedIds[0] && g.state === 'active');
          if (sel) {
            this.dismissGuardian(sel);
            return;
          }
        }
        return;
      }

      // Inspector close X
      if (this.selectedIds.length === 1 && this.hitRect(p, this.inspectorRect)) {
        if (this.hitRect(p, this.inspectorCloseBtnRect)) {
          this.selectedIds = [];
          this.pendingMergeTargetSlot = null;
          audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 0.9 });
        }
        return;
      }

      // Check clicking a dragon on any of the 14 slots
      for (const g of this.guardians) {
        if (g.state !== 'active') continue;
        const pos = this.getSlotPos(g.slotIndex);
        if (Math.hypot(p.x - pos.x, p.y - (pos.y - 34)) < 78) {
          this.draggingGuardian = { guardian: g, startX: p.x, startY: p.y, x: p.x, y: p.y, moved: false };
          audioEngine.playSfx('sfx_guardian_drag', { x: pos.x, volume: 0.85, cooldownMs: 55 });
          return;
        }
      }

      // If 1 dragon is selected, tapping an empty slot moves it there cleanly!
      if (this.selectedIds.length === 1) {
        const sel = this.guardians.find((g) => g.id === this.selectedIds[0] && g.state === 'active');
        if (sel) {
          for (let i = 0; i < TOTAL_SLOT_COUNT; i++) {
            if (this.isSlotOccupied(i)) continue;
            const pos = this.getSlotPos(i);
            if (Math.hypot(p.x - pos.x, p.y - (pos.y - 20)) < 76) {
              sel.slotIndex = i;
              sel.pendingAttack = undefined;
              this.selectedIds = [];
              this.pendingMergeTargetSlot = null;
              audioEngine.playSfx('sfx_guardian_place', { x: pos.x, volume: 0.9 });
              return;
            }
          }
        }
      }

      this.selectedIds = [];
      this.pendingMergeTargetSlot = null;
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.status !== 'playing' || this.dragonBookOpen) return;
      if (!this.draggingGuardian) return;
      const p = this.toGameCoords(e.clientX, e.clientY);
      this.draggingGuardian.x = p.x;
      this.draggingGuardian.y = p.y;
      if (!this.draggingGuardian.moved && Math.hypot(p.x - this.draggingGuardian.startX, p.y - this.draggingGuardian.startY) > 14) {
        this.draggingGuardian.moved = true;
        this.selectedIds = [];
        this.pendingMergeTargetSlot = null;
      }
    });

    const endDrag = (e: PointerEvent) => {
      if (!this.draggingGuardian) return;
      const p = this.toGameCoords(e.clientX, e.clientY);
      const dragState = this.draggingGuardian;
      const dragged = dragState.guardian;
      this.draggingGuardian = null;

      if (!dragState.moved) {
        this.handleGuardianTap(dragged);
        return;
      }

      // Drop onto Release Altar
      if (this.hitRect(p, this.releaseBtnRect)) {
        this.dismissGuardian(dragged);
        return;
      }

      // Drop onto target slot (0..13)
      let targetSlot = -1;
      let bestD = 104;
      for (let i = 0; i < TOTAL_SLOT_COUNT; i++) {
        const slotPos = this.getSlotPos(i);
        const d = Math.hypot(p.x - slotPos.x, p.y - (slotPos.y - 22));
        if (d < bestD) {
          bestD = d;
          targetSlot = i;
        }
      }

      if (targetSlot !== -1 && targetSlot !== dragged.slotIndex) {
        const slotMerging = this.activeMergeAnimations.some((m) => m.slotIndex === targetSlot);
        const occupant = this.guardians.find((g) => g.slotIndex === targetSlot);
        const targetPos = this.getSlotPos(targetSlot);

        if (slotMerging) {
          audioEngine.playSfx('sfx_tile_swap', { x: targetPos.x, playbackRate: 0.78 });
        } else if (!occupant) {
          dragged.slotIndex = targetSlot;
          dragged.pendingAttack = undefined;
          audioEngine.playSfx('sfx_guardian_place', { x: targetPos.x, volume: 0.9, cooldownMs: 55 });
        } else {
          const interaction = this.evaluatePairInteraction(dragged, occupant);
          if (interaction.kind === 'merge_ready') {
            this.executeMerge(interaction.participants, targetSlot, interaction.result);
          } else if (interaction.kind === 'ambiguous_pair') {
            // Do NOT auto-pick a random hybrid! Lock 2/3 pair and let player tap the 3rd catalyst.
            this.selectedIds = [dragged.id, occupant.id];
            this.pendingMergeTargetSlot = this.isSlotCombat(targetSlot)
              ? targetSlot
              : this.isSlotCombat(dragged.slotIndex)
                ? dragged.slotIndex
                : targetSlot;
            audioEngine.playSfx('sfx_tile_swap', { x: targetPos.x, playbackRate: 1.18 });
            this.addFloatingText('Выберите 3-ю стихию!', targetPos.x, targetPos.y - 95, '#ffae42', 26);
          } else {
            // Swap positions cleanly!
            const oldSlot = dragged.slotIndex;
            dragged.slotIndex = targetSlot;
            occupant.slotIndex = oldSlot;
            dragged.pendingAttack = undefined;
            occupant.pendingAttack = undefined;
            audioEngine.playSfx('sfx_guardian_place', { x: targetPos.x, volume: 0.85, cooldownMs: 55 });
          }
        }
      }
    };

    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  private handleGuardianTap(tapped: Guardian): void {
    const pos = this.getSlotPos(tapped.slotIndex);
    const idx = this.selectedIds.indexOf(tapped.id);
    if (idx !== -1) {
      this.selectedIds.splice(idx, 1);
      if (this.selectedIds.length < 2) this.pendingMergeTargetSlot = null;
      audioEngine.playSfx('sfx_tile_swap', { x: pos.x, playbackRate: 0.92 });
      return;
    }

    if (this.selectedIds.length === 0) {
      this.selectedIds = [tapped.id];
      this.pendingMergeTargetSlot = null;
      audioEngine.playSfx('sfx_tile_swap', { x: pos.x, playbackRate: 1.08 });
      return;
    }

    if (this.selectedIds.length === 1) {
      const first = this.guardians.find((g) => g.id === this.selectedIds[0] && g.state === 'active');
      if (!first) {
        this.selectedIds = [tapped.id];
        return;
      }

      // Phase 2: 2 identical Rank II or Rank III species -> immediate Ascension!
      if (first.rank >= 2 || tapped.rank >= 2) {
        const asc = getPhase2AscensionResult(first, tapped);
        if (asc) {
          const spawnSlot = this.isSlotCombat(first.slotIndex) ? first.slotIndex : tapped.slotIndex;
          this.executeMerge([first, tapped], spawnSlot, asc);
          return;
        }
        this.selectedIds = [tapped.id];
        this.pendingMergeTargetSlot = null;
        audioEngine.playSfx('sfx_tile_swap', { x: pos.x, playbackRate: 1.05 });
        return;
      }

      // Phase 1: two Rank I hatchlings -> lock 2/3 if at least one valid 3rd catalyst exists
      const catalysts = this.getPhase1CatalystOptions(first, tapped);
      if (catalysts.length > 0) {
        this.selectedIds = [first.id, tapped.id];
        this.pendingMergeTargetSlot = this.isSlotCombat(first.slotIndex)
          ? first.slotIndex
          : this.isSlotCombat(tapped.slotIndex)
            ? tapped.slotIndex
            : tapped.slotIndex;
        audioEngine.playSfx('sfx_tile_swap', { x: pos.x, playbackRate: 1.18 });
      } else {
        if (first.element !== tapped.element && this.guardians.some((g) => g.state === 'active' && g.rank === 1 && g.id !== first.id && g.id !== tapped.id)) {
          this.addFloatingText('Макс. 2 стихии в слиянии!', pos.x, pos.y - 90, '#ff8066', 24);
        }
        this.selectedIds = [tapped.id];
        this.pendingMergeTargetSlot = null;
        audioEngine.playSfx('sfx_tile_swap', { x: pos.x, playbackRate: 1.05 });
      }
      return;
    }

    if (this.selectedIds.length === 2) {
      const g1 = this.guardians.find((g) => g.id === this.selectedIds[0] && g.state === 'active');
      const g2 = this.guardians.find((g) => g.id === this.selectedIds[1] && g.state === 'active');
      if (g1 && g2) {
        const res = getPhase1SynthesisResult(g1, g2, tapped);
        if (res) {
          const allThree = [g1, g2, tapped];
          const spawnSlot = this.pickCombatPreferredSlot(allThree);
          this.executeMerge(allThree, spawnSlot, res);
          return;
        }
        if (tapped.rank === 1) {
          this.addFloatingText('Нельзя смешивать 3 разные стихии!', pos.x, pos.y - 90, '#ff8066', 24);
          audioEngine.playSfx('sfx_tile_swap', { x: pos.x, playbackRate: 0.72 });
          return;
        }
      }
      this.selectedIds = [tapped.id];
      this.pendingMergeTargetSlot = null;
      audioEngine.playSfx('sfx_tile_swap', { x: pos.x, playbackRate: 1.05 });
    }
  }

  // ==================== RENDERING ====================
  private drawSprite(
    sprite: SpriteAsset,
    x: number,
    y: number,
    targetW: number,
    targetH: number,
    anchorX = 0.5,
    anchorY = 0.5,
    flipX = false,
    rotation = 0,
    scaleX = 1,
    scaleY = 1
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    if (rotation !== 0) ctx.rotate(rotation);
    ctx.scale((flipX ? -1 : 1) * scaleX, scaleY);
    ctx.drawImage(sprite.canvas, -targetW * anchorX, -targetH * anchorY, targetW, targetH);
    ctx.restore();
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    ctx.save();
    if (this.screenShake > 0) {
      ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
    }

    ctx.drawImage(this.assets.arenaBgFull, 0, 0, GAME_WIDTH, GAME_HEIGHT);

    this.renderLivingBattlefield();
    this.renderTopHUD();
    this.renderBottomActionBar();
    this.renderGoldParticles();
    this.renderVfxAndFloatingText();
    this.renderIdleHint();

    ctx.restore();

    if (this.status === 'playing' && !this.dragonBookOpen && this.selectedIds.length === 1 && !this.draggingGuardian?.moved) {
      this.renderCompactInspector();
    }

    if (this.dragonBookOpen) this.renderDragonBookModal();
    else if (this.status === 'paused') this.renderPauseModal();
    else if (this.status === 'victory') this.renderVictoryModal();
    else if (this.status === 'defeat') this.renderDefeatModal();
  }

  private renderRangeAndRoadCoverage(pos: Vec2, range: number, color: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.12;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y - 20, range, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y - 20, range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Highlight road spline samples covered inside this range
    ctx.fillStyle = '#ffe875';
    ctx.globalAlpha = 0.65;
    const samples = this.spline.getSamples();
    for (let i = 0; i < samples.length; i += 4) {
      const s = samples[i];
      if (Math.hypot(s.x - pos.x, s.y - (pos.y - 20)) <= range) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderLivingBattlefield(): void {
    const ctx = this.ctx;

    // Subtle enemy entry portal at lower-left road start
    const entry = this.spline.getPointAtDistance(0);
    ctx.save();
    const portalPulse = 1 + Math.sin(this.totalTime * 4) * 0.08;
    const pGrad = ctx.createRadialGradient(entry.x + 12, entry.y, 6, entry.x + 12, entry.y, 46 * portalPulse);
    pGrad.addColorStop(0, 'rgba(190, 90, 255, 0.75)');
    pGrad.addColorStop(1, 'rgba(60, 15, 95, 0)');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.ellipse(entry.x + 12, entry.y, 46 * portalPulse, 30 * portalPulse, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Render diegetic Meadow Sanctuary Nests (slots 8..13) & 2 extra stone overlooks (slots 6..7)
    for (const slot of LIVING_SLOTS) {
      const pos = this.getSlotPos(slot.index);
      if (!slot.isCombat) {
        // Hand-painted sanctuary stone nest with glowing emerald-gold rune dots
        this.drawSprite(this.assets.stonePedestal, pos.x, pos.y + 4, 136, 92, 0.5, 0.5);
        ctx.save();
        ctx.strokeStyle = 'rgba(130, 240, 145, 0.52)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y + 4, 58, 28, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 232, 128, 0.72)';
        for (let r = 0; r < 8; r++) {
          const ang = (Math.PI * 2 * r) / 8 + this.totalTime * 0.25;
          const rx = pos.x + Math.cos(ang) * 52;
          const ry = pos.y + 4 + Math.sin(ang) * 24;
          ctx.beginPath();
          ctx.arc(rx, ry, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (slot.index >= 6) {
        // 2 extra hand-painted stone combat pedestals on flat grass overlooks
        this.drawSprite(this.assets.stonePedestal, pos.x, pos.y + 4, 146, 100, 0.5, 0.5);
      }
    }

    // Ground puddles
    for (const p of this.groundPuddles) {
      const ratio = Math.min(1, p.t / p.duration);
      const alpha = ratio > 0.78 ? (1 - ratio) / 0.22 : Math.min(1, p.t / 0.2);
      const pulse = 1 + Math.sin(this.totalTime * 11 + p.x) * 0.06;
      ctx.save();
      ctx.globalAlpha = 0.72 * alpha;
      const grad = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, p.radius * pulse);
      grad.addColorStop(0, 'rgba(255, 86, 56, 0.92)');
      grad.addColorStop(0.52, 'rgba(155, 58, 255, 0.78)');
      grad.addColorStop(1, 'rgba(55, 10, 95, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.radius * pulse, p.radius * 0.55 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Range circle for dragged or single-selected combat dragon
    if (this.draggingGuardian?.moved) {
      const dg = this.draggingGuardian.guardian;
      const stats = this.getGuardianCombatStats(dg);
      const hoverPos = { x: this.draggingGuardian.x, y: this.draggingGuardian.y + 20 };
      this.renderRangeAndRoadCoverage(hoverPos, stats.range, ELEMENT_COLORS[dg.element]);
    } else if (this.selectedIds.length === 1) {
      const sel = this.guardians.find((g) => g.id === this.selectedIds[0] && g.state === 'active');
      if (sel && this.isSlotCombat(sel.slotIndex)) {
        const stats = this.getGuardianCombatStats(sel);
        this.renderRangeAndRoadCoverage(this.getSlotPos(sel.slotIndex), stats.range, ELEMENT_COLORS[sel.element]);

        // If Pure Mono Lord is selected, draw golden resonance lines to buffed road allies
        const selSpec = this.getGuardianSpec(sel);
        if (selSpec && !selSpec.isHybrid) {
          const lordPos = this.getSlotPos(sel.slotIndex);
          for (const ally of this.guardians) {
            if (ally.id === sel.id || ally.state !== 'active' || !this.isSlotCombat(ally.slotIndex)) continue;
            if (getGuardianElements(ally).includes(selSpec.primaryElement)) {
              this.drawMagneticTether(lordPos, this.getSlotPos(ally.slotIndex), ELEMENT_COLORS[selSpec.primaryElement]);
            }
          }
        }
      }
    }

    // Drag hover target & visual feedback (Gold = Pure/Ascension, Dual = Hybrid, Amber = Choose 3rd, Turquoise = Swap, Green = Move)
    let hoveredSlotIndex = -1;
    let hoveredInteraction: PairInteraction | null = null;
    if (this.draggingGuardian?.moved) {
      const dg = this.draggingGuardian.guardian;
      let bestD = 104;
      for (let i = 0; i < TOTAL_SLOT_COUNT; i++) {
        if (i === dg.slotIndex) continue;
        const slotPos = this.getSlotPos(i);
        const d = Math.hypot(this.draggingGuardian.x - slotPos.x, this.draggingGuardian.y - (slotPos.y - 22));
        if (d < bestD) {
          bestD = d;
          hoveredSlotIndex = i;
          const occ = this.guardians.find((g) => g.slotIndex === i);
          hoveredInteraction = occ ? this.evaluatePairInteraction(dg, occ) : null;
        }
      }

      // Highlight all slots when dragging
      const pulse = 1 + Math.sin(this.totalTime * 7) * 0.06;
      for (let i = 0; i < TOTAL_SLOT_COUNT; i++) {
        if (i === dg.slotIndex || this.activeMergeAnimations.some((m) => m.slotIndex === i)) continue;
        const occ = this.guardians.find((g) => g.slotIndex === i);
        const pos = this.getSlotPos(i);
        const inter = occ ? this.evaluatePairInteraction(dg, occ) : null;

        ctx.save();
        if (inter?.kind === 'merge_ready' && inter.glow === 'gold') {
          ctx.strokeStyle = '#ffe55c';
          ctx.lineWidth = hoveredSlotIndex === i ? 7 : 5;
          ctx.shadowColor = '#ffe55c';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y + 4, 62 * pulse, 30 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (inter?.kind === 'merge_ready' && inter.glow === 'dual') {
          const cA = ELEMENT_COLORS[inter.result.elA];
          const cB = ELEMENT_COLORS[inter.result.elB];
          ctx.strokeStyle = cA;
          ctx.lineWidth = hoveredSlotIndex === i ? 6 : 4.5;
          ctx.shadowColor = cA;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y + 4, 65 * pulse, 32 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = cB;
          ctx.lineWidth = hoveredSlotIndex === i ? 4.5 : 3.5;
          ctx.shadowColor = cB;
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y + 4, 54 * pulse, 25 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (inter?.kind === 'ambiguous_pair') {
          ctx.strokeStyle = '#ffae42';
          ctx.lineWidth = hoveredSlotIndex === i ? 7 : 5;
          ctx.shadowColor = '#ffae42';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y + 4, 62 * pulse, 30 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (!occ) {
          ctx.strokeStyle = '#73ff9d';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y + 4, 62 * pulse, 30 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // Turquoise Swap ring
          ctx.strokeStyle = hoveredSlotIndex === i ? '#45e6ff' : 'rgba(69, 230, 255, 0.58)';
          ctx.lineWidth = hoveredSlotIndex === i ? 5 : 3;
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y + 4, 62 * pulse, 30 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Draw glowing magnetic tether beams when hovering a ready merge
    if (hoveredSlotIndex !== -1 && hoveredInteraction?.kind === 'merge_ready') {
      const targetPos = this.getSlotPos(hoveredSlotIndex);
      for (const part of hoveredInteraction.participants) {
        if (part.id === this.draggingGuardian?.guardian.id || part.slotIndex === hoveredSlotIndex) continue;
        this.drawMagneticTether(this.getSlotPos(part.slotIndex), targetPos, hoveredInteraction.result.spec.color);
      }
      this.drawMagneticTether(
        { x: this.draggingGuardian!.x, y: this.draggingGuardian!.y },
        targetPos,
        hoveredInteraction.result.spec.color
      );
    }

    // Highlight Phase 2 twin when 1 Rank II/III dragon is selected
    let selectedTwinHighlights: { guardian: Guardian; nextRank: DragonRank }[] = [];
    if (!this.draggingGuardian?.moved && this.selectedIds.length === 1) {
      const sel = this.guardians.find((g) => g.id === this.selectedIds[0] && g.state === 'active');
      if (sel && sel.rank >= 2 && sel.rank < 4) {
        for (const other of this.guardians) {
          if (other.id !== sel.id && getPhase2AscensionResult(sel, other)) {
            selectedTwinHighlights.push({ guardian: other, nextRank: (sel.rank + 1) as DragonRank });
            const oPos = this.getSlotPos(other.slotIndex);
            ctx.save();
            ctx.strokeStyle = '#ffe55c';
            ctx.lineWidth = 5;
            ctx.shadowColor = '#ffe55c';
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.ellipse(oPos.x, oPos.y + 4, 68, 33, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    // Catalyst Picker highlights when 2 Rank I dragons are selected (2/3)
    let catalystPickerData: {
      g1: Guardian;
      g2: Guardian;
      options: { partner: Guardian; result: MergeResultInfo }[];
    } | null = null;
    if (!this.draggingGuardian?.moved && this.selectedIds.length === 2) {
      const g1 = this.guardians.find((g) => g.id === this.selectedIds[0] && g.state === 'active');
      const g2 = this.guardians.find((g) => g.id === this.selectedIds[1] && g.state === 'active');
      if (g1 && g2 && g1.rank === 1 && g2.rank === 1) {
        const options = this.getPhase1CatalystOptions(g1, g2);
        if (options.length > 0) {
          catalystPickerData = { g1, g2, options };
          const p1 = this.getSlotPos(g1.slotIndex);
          const p2 = this.getSlotPos(g2.slotIndex);
          this.drawMagneticTether(p1, p2, ELEMENT_COLORS[g1.element]);
          for (const opt of options) {
            const cPos = this.getSlotPos(opt.partner.slotIndex);
            ctx.save();
            ctx.strokeStyle = opt.result.isPureSynthesis ? '#ffe55c' : opt.result.spec.color;
            ctx.lineWidth = 5;
            ctx.shadowColor = opt.result.isPureSynthesis ? '#ffe55c' : opt.result.spec.color;
            ctx.shadowBlur = 16;
            ctx.beginPath();
            ctx.ellipse(cPos.x, cPos.y + 4, 68, 33, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    // Sort & draw entities by Y
    const renderables: { y: number; draw: () => void }[] = [];

    for (const v of this.vfx) {
      if (v.kind === 'egg_shell_fade' && v.element) {
        const el = v.element;
        const p = Math.max(0, Math.min(1, v.t / v.duration));
        renderables.push({
          y: v.y - 1,
          draw: () => {
            const eggFrames = this.getEggAnimFrames(el);
            if (!eggFrames || eggFrames.length !== 12) return;
            const shellIdx = p < 0.5 ? 10 : 11;
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - p);
            this.drawGridFrame(eggFrames[shellIdx], v.x, v.y + 6, v.size, false);
            ctx.restore();
          },
        });
      }
    }

    for (const m of this.activeMergeAnimations) {
      renderables.push({ y: m.y + 1, draw: () => this.renderMergeAnimation(m) });
    }

    for (const g of this.guardians) {
      const isDragged = this.draggingGuardian?.guardian.id === g.id && this.draggingGuardian.moved;
      const pos = isDragged ? { x: this.draggingGuardian!.x, y: this.draggingGuardian!.y + 30 } : this.getSlotPos(g.slotIndex);
      renderables.push({ y: isDragged ? 9999 : pos.y, draw: () => this.renderGuardian(g, pos.x, pos.y) });
    }

    for (const e of this.enemies) {
      renderables.push({ y: e.y, draw: () => this.renderEnemy(e) });
    }

    renderables.sort((a, b) => a.y - b.y);
    for (const r of renderables) r.draw();

    for (const p of this.projectiles) {
      const spr = this.assets.projectiles[p.element];
      const size = p.rank >= 2 ? 66 : 50;
      const aspect = spr.width / spr.height;
      this.drawSprite(spr, p.x, p.y, size * aspect, size, 0.5, 0.5, false, p.rotation);
      if (p.secondaryElement) {
        ctx.save();
        ctx.strokeStyle = ELEMENT_COLORS[p.secondaryElement];
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Live Merge / Swap Preview Pill above hovered target
    if (hoveredSlotIndex !== -1 && hoveredInteraction) {
      const pos = this.getSlotPos(hoveredSlotIndex);
      if (hoveredInteraction.kind === 'merge_ready') {
        const res = hoveredInteraction.result;
        const lordMult = this.isSlotCombat(hoveredSlotIndex)
          ? 1 + res.spec.elements.reduce((acc, el) => acc + this.getActiveLordBonuses()[el], 0)
          : 1;
        const bonusTag = res.goldBonus > 0 ? ` · +${res.goldBonus}🪙` : '';
        const txt = `${getMergePreviewText(res.spec, res.targetRank)} · DPS ${getEffectiveDps(res.spec, res.targetRank, 1, lordMult)}${bonusTag}`;
        this.renderMergePreviewPill(txt, pos.x, pos.y - 148, res.isPureSynthesis ? '#ffe55c' : res.spec.color);
      } else if (hoveredInteraction.kind === 'ambiguous_pair') {
        const dg = this.draggingGuardian!.guardian;
        const distinctNames = new Set(hoveredInteraction.options.map((o) => o.result.spec.id));
        const txt = `Выбрать гибрид: 2× ${ELEMENT_NAMES_RU[dg.element]} + ? (${distinctNames.size} рец.)`;
        this.renderMergePreviewPill(txt, pos.x, pos.y - 148, '#ffae42');
      } else {
        this.renderMergePreviewPill('⇄ Обмен позициями', pos.x, pos.y - 148, '#45e6ff');
      }
    }

    // Mini-labels above Phase 2 twins
    for (const twin of selectedTwinHighlights) {
      const pos = this.getSlotPos(twin.guardian.slotIndex);
      this.renderMergePreviewPill(`+ Возвысить → ${RANK_ROMAN[twin.nextRank]}`, pos.x, pos.y - 134, '#ffe55c');
    }

    // Catalyst Picker mini-pills & top prompt banner when 2/3 Rank I pair is locked
    if (catalystPickerData) {
      const { g1, g2, options } = catalystPickerData;
      for (const opt of options) {
        const cPos = this.getSlotPos(opt.partner.slotIndex);
        const elName = ELEMENT_NAMES_RU[opt.partner.element];
        const tag = opt.result.isPureSynthesis
          ? `+ ${elName} → ${opt.result.spec.shortPickerNameRu} +15🪙`
          : `+ ${elName} → ${opt.result.spec.shortPickerNameRu}`;
        this.renderMergePreviewPill(tag, cPos.x, cPos.y - 122, opt.result.isPureSynthesis ? '#ffe55c' : opt.result.spec.color);
      }

      const hasBossBar = this.enemies.some(
        (e) => this.isEnemyAlive(e) && (e.kind === 'stone_golem' || e.kind === 'magma_golem')
      );
      const bannerY = hasBossBar ? 168 : 120;
      const bannerW = GAME_WIDTH - 48;
      const bannerH = 54;
      const bx = 24;
      ctx.save();
      ctx.fillStyle = 'rgba(20, 14, 10, 0.94)';
      ctx.strokeStyle = '#ffae42';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(bx, bannerY, bannerW, bannerH, 16);
      ctx.fill();
      ctx.stroke();

      const promptTxt =
        g1.element === g2.element
          ? `Пара 2/3 (2× ${ELEMENT_NAMES_RU[g1.element]}): нажмите на 3-ю стихию для выбора рецепта!`
          : `Пара 2/3 (${ELEMENT_NAMES_RU[g1.element]} + ${ELEMENT_NAMES_RU[g2.element]}): нажмите на ${ELEMENT_NAMES_RU[g1.element]} или ${ELEMENT_NAMES_RU[g2.element]}!`;
      this.drawOutlinedText(promptTxt, bx + (bannerW - 76) * 0.5, bannerY + 35, '#ffe89c', 21, 'center');

      this.pickerCancelBtnRect = { x: bx + bannerW - 74, y: bannerY + 6, w: 66, h: 42 };
      const pcb = this.pickerCancelBtnRect;
      ctx.fillStyle = '#5c1f19';
      ctx.strokeStyle = '#f2c166';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(pcb.x, pcb.y, pcb.w, pcb.h, 10);
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText('✕', pcb.x + pcb.w * 0.5, pcb.y + 30, '#ffffff', 24, 'center');
      ctx.restore();
    }
  }

  private drawMagneticTether(from: Vec2, to: Vec2, color: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.shadowColor = '#ffe55c';
    ctx.shadowBlur = 14;
    ctx.setLineDash([16, 10]);
    ctx.lineDashOffset = -this.totalTime * 90;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y - 24);
    ctx.lineTo(to.x, to.y - 24);
    ctx.stroke();
    ctx.restore();
  }

  private renderMergePreviewPill(text: string, x: number, y: number, accentColor: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = '900 23px Nunito, sans-serif';
    const tw = ctx.measureText(text).width;
    const w = Math.min(GAME_WIDTH - 40, tw + 44);
    const h = 48;
    const px = Math.max(20, Math.min(GAME_WIDTH - 20 - w, x - w * 0.5));
    const py = Math.max(120, y - h * 0.5);

    ctx.fillStyle = 'rgba(20, 14, 10, 0.94)';
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(px, py, w, h, 14);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText(text, px + w * 0.5, py + 32, '#fff5d1', 22, 'center');
    ctx.restore();
  }

  private renderMergeAnimation(m: MergeVfxEntity): void {
    const ctx = this.ctx;
    const frames = this.assets.mergesAnim[m.mergeKey];
    if (!frames || frames.length === 0) return;
    const progress = Math.max(0, Math.min(0.9999, m.t / m.duration));
    const frameIdx = Math.min(frames.length - 1, Math.floor(progress * 18));

    let scale = 1.0;
    let scaleY = 1.0;
    if (frameIdx <= 5) {
      scale = 0.95 + (frameIdx / 5) * 0.2;
      scaleY = scale;
    } else if (frameIdx <= 8) {
      scale = 1.15 - ((frameIdx - 6) / 3) * 0.11;
      scaleY = scale;
    }

    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.4 + progress * 0.6);
    this.drawSprite(this.assets.auraGold, m.x, m.y + 6, 155, 78, 0.5, 0.5);
    ctx.restore();

    this.drawGridFrame(frames[frameIdx], m.x, m.y + 16, 212, false, 0, scale, scaleY);
  }

  private drawGridFrame(
    spr: SpriteAsset,
    x: number,
    y: number,
    targetCellH: number,
    flipX = false,
    rotation = 0,
    scaleX = 1,
    scaleY = 1
  ): void {
    const refCellH = spr.sourceHeight ?? 584;
    const unitScale = targetCellH / refCellH;
    const drawW = spr.width * unitScale;
    const drawH = spr.height * unitScale;
    this.drawSprite(spr, x, y, drawW, drawH, spr.anchorX ?? 0.5, spr.anchorY ?? 0.9, flipX, rotation, scaleX, scaleY);
  }

  private getT2AnimFrameIndex(g: Guardian): number {
    if (this.status === 'victory') {
      const victorySeq = [7, 8, 12, 14];
      const hopProgress = (((g.victoryJumpPhase % Math.PI) + Math.PI) % Math.PI) / Math.PI;
      return victorySeq[Math.min(victorySeq.length - 1, Math.floor(hopProgress * victorySeq.length))];
    }
    if (g.attackAnimTimer > 0) {
      const antDur = g.t2AnticipationDur ?? 0.26;
      const actDur = g.t2AttackDur ?? 0.36;
      const recDur = g.t2RecoverDur ?? 0.28;
      const totalDur = g.attackAnimDuration > 0 ? g.attackAnimDuration : antDur + actDur + recDur;
      const elapsed = Math.max(0, totalDur - g.attackAnimTimer);
      if (elapsed < antDur) return 6 + Math.floor(Math.min(0.9999, elapsed / Math.max(0.01, antDur)) * 4);
      if (elapsed < antDur + actDur) return 10 + Math.floor(Math.min(0.9999, (elapsed - antDur) / Math.max(0.01, actDur)) * 4);
      return 14 + Math.floor(Math.min(0.9999, (elapsed - antDur - actDur) / Math.max(0.01, recDur)) * 4);
    }
    if (g.blinkRemaining > 0) return 5;
    const idleSeq = [0, 1, 2, 3, 4, 1];
    return idleSeq[Math.floor(g.idlePhase * 7) % idleSeq.length];
  }

  private renderGuardian(g: Guardian, x: number, y: number): void {
    const ctx = this.ctx;
    const animT1 = this.assets.guardiansT1Anim[g.element];
    const hasT1Anim = g.rank === 1 && animT1 && animT1.length === 12;
    const eggFrames = this.getEggAnimFrames(g.element);
    const hasEggAnim = eggFrames && eggFrames.length === 12;

    if (g.state === 'egg') {
      if (hasEggAnim) {
        const elapsed = Math.max(0, 0.72 - g.stateTimer);
        const fIdx = elapsed < 0.18 ? (elapsed < 0.09 ? 0 : 1) : 2 + Math.floor(Math.min(0.9999, (elapsed - 0.18) / 0.54) * 6);
        this.drawGridFrame(eggFrames[fIdx], x, y + 6, 158, false);
      }
      return;
    }

    if (g.state === 'hatching') {
      const p = Math.max(0, Math.min(1, 1 - g.stateTimer / 0.24));
      this.drawSprite(this.assets.vfxHatchGlow, x, y - 34, 195 + p * 85, 195 + p * 85);
      if (hasEggAnim) this.drawGridFrame(eggFrames[p < 0.5 ? 8 : 9], x, y + 6, 158, false);
      const popY = y - Math.sin(p * Math.PI) * 58;
      const popScale = 0.54 + p * 0.46;
      if (hasT1Anim) {
        const hatchSeq = [4, 6, 7, 0];
        this.drawGridFrame(animT1[hatchSeq[Math.min(3, Math.floor(p * 4))]], x, popY + 12, 168, g.flipX, 0, popScale, popScale);
      }
      return;
    }

    const t2Spec = this.getGuardianSpec(g);
    const isPureLordOnRoad = Boolean(t2Spec && !t2Spec.isHybrid && g.rank >= 2 && this.isSlotCombat(g.slotIndex));
    const aura = g.rank >= 3 || t2Spec?.hasGoldAura || (g.rank === 2 && !t2Spec?.isHybrid) ? this.assets.auraGold : this.assets.auraGreen;
    const auraScale = g.rank === 4 ? 1.25 : g.rank === 3 ? 1.15 : 1.0;
    this.drawSprite(aura, x, y + 6, 132 * auraScale, 66 * auraScale, 0.5, 0.5);

    if (isPureLordOnRoad) {
      ctx.save();
      ctx.strokeStyle = ELEMENT_COLORS[g.element];
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -this.totalTime * 35;
      ctx.beginPath();
      ctx.ellipse(x, y + 6, 72 * auraScale, 34 * auraScale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const selIdx = this.selectedIds.indexOf(g.id);
    if (selIdx !== -1) {
      ctx.save();
      ctx.strokeStyle = '#ffe55c';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(x, y + 6, 68, 33, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (g.rank === 1 && this.selectedIds.length === 2) {
        this.drawOutlinedText(`${selIdx + 1}/3`, x, y - 115, '#ffe55c', 22, 'center');
      }
      ctx.restore();
    }

    const isAttacking = g.attackAnimTimer > 0;
    const recoilScale = 1 + g.recoil * 0.05;
    const jumpY = this.status === 'victory' ? Math.abs(Math.sin(g.victoryJumpPhase)) * -26 : 0;

    if (g.rank >= 2) {
      const dragonId: DragonT2Id = g.dragonId ?? g.element;
      const animT2 = this.assets.dragonsT2Anim[dragonId];
      const cellH = g.rank === 4 ? 236 : g.rank === 3 ? 218 : 200;
      if (animT2 && animT2.length === 18) {
        const fIdx = this.getT2AnimFrameIndex(g);
        this.drawGridFrame(animT2[fIdx], x, y + 16 + jumpY, cellH, g.flipX, 0, recoilScale, recoilScale);
      }
    } else if (hasT1Anim) {
      let fIdx = 0;
      if (this.status === 'victory') {
        const victorySeq = [5, 6, 7, 2];
        const hopProgress = (((g.victoryJumpPhase % Math.PI) + Math.PI) % Math.PI) / Math.PI;
        fIdx = victorySeq[Math.min(3, Math.floor(hopProgress * 4))];
      } else if (isAttacking) {
        const atkSeq = [4, 5, 6, 7, 8, 9, 10, 11];
        const dur = g.attackAnimDuration > 0 ? g.attackAnimDuration : 0.48;
        fIdx = atkSeq[Math.floor(Math.max(0, Math.min(0.9999, 1 - g.attackAnimTimer / dur)) * 8)];
      } else if (g.blinkRemaining > 0) fIdx = 3;
      else fIdx = [0, 1, 2, 1][Math.floor(g.idlePhase * 6) % 4];

      this.drawGridFrame(animT1[fIdx], x, y + 12 + jumpY, 168, g.flipX, 0, recoilScale, recoilScale);
    }

    // Cooldown bar on combat pedestals
    if (this.isSlotCombat(g.slotIndex)) {
      const stats = this.getGuardianCombatStats(g);
      const haste = this.getNeighborHasteMult(g);
      const cdRatio = Math.max(0, Math.min(1, 1 - g.attackCooldown / (stats.cooldown / haste)));
      const barW = 72;
      const barX = x - barW * 0.5;
      const barY = y + 24;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(barX, barY, barW, 7);
      ctx.fillStyle = ELEMENT_COLORS[g.element];
      ctx.fillRect(barX + 1, barY + 1, (barW - 2) * cdRatio, 5);
    }

    // Rank badge (I / II / III / Crown IV, with ★ for Pure Elemental Lords on road)
    const badgeY = g.rank === 1 ? y - 92 : g.rank === 2 ? y - 118 : g.rank === 3 ? y - 134 : y - 148;
    const badgeText =
      g.rank === 4
        ? '👑 IV'
        : isPureLordOnRoad
          ? `★ ${RANK_ROMAN[g.rank]}`
          : RANK_ROMAN[g.rank];
    const badgeColor = g.rank === 4 ? '#ffe055' : g.rank === 3 ? '#7ef0ff' : g.rank === 2 ? '#ffe599' : '#e6dcc8';
    this.drawOutlinedText(badgeText, x, badgeY, badgeColor, g.rank >= 3 ? 22 : 18, 'center');

    if (g.stunTimer > 0) {
      this.drawOutlinedText('💫', x, badgeY - 26, '#ff8866', 26, 'center');
    }
  }

  private renderEnemy(e: Enemy): void {
    const ctx = this.ctx;
    const frames = this.getEnemyAnimFrames(e.kind);
    const hasAnim12 = frames && frames.length === 12;
    const targetCellH = e.kind === 'slime' ? 122 : e.kind === 'imp' ? 148 : e.kind === 'shield_knight' ? 132 : e.kind === 'stone_golem' ? 178 : 186;
    const hpBarOffsetH = e.kind === 'slime' ? 82 : e.kind === 'imp' ? 94 : e.kind === 'shield_knight' ? 112 : 152;
    const fadeAlpha = e.deathTimer > 0 ? Math.max(0, Math.min(1, e.deathTimer / 0.3)) : 1;

    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    if (e.freezeTimer > 0) ctx.filter = 'hue-rotate(175deg) brightness(1.25) saturate(1.2)';
    else if (e.slowTimer > 0) ctx.filter = 'hue-rotate(155deg) saturate(1.35)';
    else if (e.hitFlash > 0) ctx.filter = 'brightness(1.75)';

    if (hasAnim12) {
      let frameIdx: number;
      if (e.deathTimer > 0 || e.freezeTimer > 0 || e.stunTimer > 0) frameIdx = 11;
      else if (e.hitRecoilTimer > 0) frameIdx = 10;
      else if (e.attackTimer > 0) frameIdx = 9;
      else if (e.idlePauseTimer > 0) frameIdx = 8;
      else frameIdx = Math.floor(e.walkPhase * 8) % 8;
      this.drawGridFrame(frames[frameIdx], e.x, e.y, targetCellH, e.flipX);
    }
    ctx.restore();

    if (e.deathTimer > 0 || e.attackingBase) return;
    const barW = e.kind.includes('golem') ? 104 : 74;
    const barH = 15;
    const barX = e.x - barW * 0.5;
    const barY = e.y - hpBarOffsetH * 0.95 - 12;
    const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(barX + 3, barY + 3, barW - 6, barH - 6);
    ctx.fillStyle = ratio > 0.4 ? '#4ce364' : '#ff4d4d';
    ctx.fillRect(barX + 3, barY + 3, (barW - 6) * ratio, barH - 6);
    ctx.drawImage(this.assets.uiHpBar.canvas, barX, barY, barW, barH);
  }

  private renderTopHUD(): void {
    const ctx = this.ctx;
    // Top translucent wood/stone pill bar
    ctx.save();
    ctx.fillStyle = 'rgba(22, 16, 12, 0.82)';
    ctx.strokeStyle = '#c89b54';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(14, 14, GAME_WIDTH - 28, 94, 22);
    ctx.fill();
    ctx.stroke();

    // HP Heart
    this.drawSprite(this.assets.iconHeart, 56, 61, 48, 48);
    this.drawOutlinedText(`${this.baseHp}/${this.baseMaxHp}`, 90, 70, '#ffffff', 27, 'left');

    // Wave Skull
    this.drawSprite(this.assets.iconSkull, 225, 61, 44, 44);
    this.drawOutlinedText(`${Math.min(this.waveIndex + 1, 10)}/10`, 256, 70, '#ffd98e', 27, 'left');

    // Glossy Gold Coin Counter
    this.drawGoldCoin(415, 60, 20);
    this.drawOutlinedText(`${this.gold}`, 446, 71, '#ffe47a', 32, 'left');

    // x2 Speed button
    const sb = this.speedBtnRect;
    ctx.drawImage(this.assets.btnBlueAction.canvas, sb.x, sb.y, sb.w, sb.h);
    this.drawOutlinedText(`x${this.timeScale}`, sb.x + sb.w * 0.5, sb.y + 54, '#ffffff', 30, 'center');

    // Concepts Showcase button
    const cb = this.conceptsBtnRect;
    ctx.fillStyle = '#3b2819';
    ctx.strokeStyle = '#e8b959';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cb.x, cb.y, cb.w, cb.h, 18);
    ctx.fill();
    ctx.stroke();
    this.drawOutlinedText('ГАЙД', cb.x + cb.w * 0.5, cb.y + 53, '#ffe49e', 23, 'center');

    // Book button
    const bb = this.bookBtnRect;
    ctx.fillStyle = '#3b2819';
    ctx.strokeStyle = '#e8b959';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(bb.x, bb.y, bb.w, bb.h, 18);
    ctx.fill();
    ctx.stroke();
    this.drawOutlinedText('КНИГА', bb.x + bb.w * 0.5, bb.y + 53, '#ffe49e', 20, 'center');

    // Pause button
    this.drawSprite(this.assets.btnPause, this.pauseBtnRect.x + 43, this.pauseBtnRect.y + 43, 86, 86);

    // Boss HP Bar when a Golem Boss is alive
    const boss = this.enemies.find((e) => this.isEnemyAlive(e) && (e.kind === 'stone_golem' || e.kind === 'magma_golem'));
    if (boss) {
      const bw = 540;
      const bx = (GAME_WIDTH - bw) * 0.5;
      const by = 122;
      const ratio = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
      ctx.fillStyle = 'rgba(20, 10, 10, 0.88)';
      ctx.strokeStyle = boss.kind === 'magma_golem' ? '#ff6a2b' : '#9ad8ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 36, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = boss.kind === 'magma_golem' ? '#ff4824' : '#4ec3ff';
      ctx.beginPath();
      ctx.roundRect(bx + 4, by + 4, Math.max(8, (bw - 8) * ratio), 28, 8);
      ctx.fill();

      const label = boss.kind === 'magma_golem' ? 'БОСС: МАГМА-ГОЛЕМ' : 'БОСС: КАМЕННЫЙ ГОЛЕМ';
      this.drawOutlinedText(`${label} (${Math.ceil(boss.hp)})`, GAME_WIDTH * 0.5, by + 26, '#ffffff', 19, 'center');
    }
    ctx.restore();
  }

  private renderBottomActionBar(): void {
    const ctx = this.ctx;
    ctx.save();

    // 1. Left Contextual Button: Unambiguous Smart Merge or Transmute
    const mb = this.mergeBtnRect;
    const action = this.findUnambiguousMergeAction();
    const boardFullNoMerge =
      !action &&
      !this.anyMergePossibleOnBoard() &&
      this.guardians.length + this.activeMergeAnimations.length >= TOTAL_SLOT_COUNT;

    if (action) {
      const grad = ctx.createLinearGradient(mb.x, mb.y, mb.x, mb.y + mb.h);
      grad.addColorStop(0, '#44d678');
      grad.addColorStop(1, '#1a7a3e');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#ffe55c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(mb.x, mb.y, mb.w, mb.h, 24);
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText(action.labelTop, mb.x + mb.w * 0.5, mb.y + 54, '#ffffff', 21, 'center');
      this.drawOutlinedText(action.labelBottom, mb.x + mb.w * 0.5, mb.y + 92, '#ffe885', 17, 'center');
    } else if (boardFullNoMerge) {
      ctx.fillStyle = '#6c2cb8';
      ctx.strokeStyle = '#ffe55c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(mb.x, mb.y, mb.w, mb.h, 24);
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText('✨ ТРАНСМУТАЦИЯ', mb.x + mb.w * 0.5, mb.y + 58, '#ffffff', 21, 'center');
      this.drawOutlinedText('Открыть слияние', mb.x + mb.w * 0.5, mb.y + 94, '#ffdfff', 18, 'center');
    } else {
      ctx.fillStyle = 'rgba(26, 20, 15, 0.85)';
      ctx.strokeStyle = '#7a603a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(mb.x, mb.y, mb.w, mb.h, 24);
      ctx.fill();
      ctx.stroke();
      const topTxt = this.selectedIds.length === 2 ? 'Выбери 3-ю стихию' : 'Синтез: 3× I / 2× II+';
      const botTxt = this.selectedIds.length === 2 ? 'Тапни катализатор' : 'Перетащи для выбора';
      this.drawOutlinedText(topTxt, mb.x + mb.w * 0.5, mb.y + 60, '#d8c5a3', 20, 'center');
      this.drawOutlinedText(botTxt, mb.x + mb.w * 0.5, mb.y + 94, '#9c8b70', 17, 'center');
    }

    // 2. Center Big SUMMON Button
    const sb = this.summonBtnRect;
    const cost = this.getSummonCost();
    const canAfford = this.gold >= cost && this.findFreeSlotForSummon() !== -1;

    ctx.fillStyle = '#3b1e08';
    ctx.beginPath();
    ctx.roundRect(sb.x, sb.y + 6, sb.w, sb.h, 30);
    ctx.fill();

    const sGrad = ctx.createLinearGradient(sb.x, sb.y, sb.x, sb.y + sb.h);
    if (canAfford) {
      sGrad.addColorStop(0, '#ffe066');
      sGrad.addColorStop(0.5, '#f59e0b');
      sGrad.addColorStop(1, '#b45309');
    } else {
      sGrad.addColorStop(0, '#6e6252');
      sGrad.addColorStop(1, '#3d362d');
    }
    ctx.fillStyle = sGrad;
    ctx.strokeStyle = canAfford ? '#fff3b0' : '#8c7e6a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(sb.x, sb.y, sb.w, sb.h - 6, 28);
    ctx.fill();
    ctx.stroke();

    const bob = Math.sin(this.totalTime * 4) * 4;
    this.drawSprite(this.assets.eggGlowing, sb.x + 68, sb.y + 72 + bob, 76, 94);
    this.drawOutlinedText('SUMMON', sb.x + 250, sb.y + 66, '#ffffff', 42, 'center');
    this.drawGoldCoin(sb.x + 214, sb.y + 102, 16);
    this.drawOutlinedText(`${cost}`, sb.x + 238, sb.y + 112, canAfford ? '#fff4b8' : '#ff9988', 30, 'left');

    // 6-pip Blessed Egg Meter inside Summon button
    const pipW = 34;
    const pipGap = 8;
    const pipsStartX = sb.x + 128;
    const pipsY = sb.y + 132;
    for (let i = 0; i < BLESSED_SUMMON_INTERVAL; i++) {
      ctx.fillStyle = i < this.blessedCounter ? '#fff275' : 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.roundRect(pipsStartX + i * (pipW + pipGap), pipsY, pipW, 10, 5);
      ctx.fill();
    }

    // 3. Right Contextual Button: Release Altar / Blessed Counter
    const rb = this.releaseBtnRect;
    const draggingActive = Boolean(this.draggingGuardian?.moved);
    const singleSel = this.selectedIds.length === 1 ? this.guardians.find((g) => g.id === this.selectedIds[0]) : null;
    const releaseTarget = draggingActive ? this.draggingGuardian!.guardian : singleSel;

    if (releaseTarget) {
      const refund = this.getDismissRefund(releaseTarget);
      const rGrad = ctx.createLinearGradient(rb.x, rb.y, rb.x, rb.y + rb.h);
      rGrad.addColorStop(0, '#ff6854');
      rGrad.addColorStop(1, '#9e1c20');
      ctx.fillStyle = rGrad;
      ctx.strokeStyle = '#ffd17a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(rb.x, rb.y, rb.w, rb.h, 24);
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText('ОТПУСТИТЬ', rb.x + rb.w * 0.5, rb.y + 54, '#ffffff', 24, 'center');
      this.drawGoldCoin(rb.x + 66, rb.y + 86, 13);
      this.drawOutlinedText(`+${refund} (60%)`, rb.x + 86, rb.y + 94, '#ffe885', 22, 'left');
    } else {
      ctx.fillStyle = 'rgba(26, 20, 15, 0.85)';
      ctx.strokeStyle = '#7a603a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(rb.x, rb.y, rb.w, rb.h, 24);
      ctx.fill();
      ctx.stroke();
      const left = BLESSED_SUMMON_INTERVAL - this.blessedCounter;
      this.drawOutlinedText(`★ БОНУС II: ${left}`, rb.x + rb.w * 0.5, rb.y + 58, '#ffe49e', 23, 'center');
      this.drawOutlinedText(`Слотов: ${this.guardians.length}/${TOTAL_SLOT_COUNT}`, rb.x + rb.w * 0.5, rb.y + 94, '#c7b89d', 19, 'center');
    }

    ctx.restore();
  }

  private drawGoldCoin(x: number, y: number, r: number): void {
    const ctx = this.ctx;
    ctx.save();
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.15, x, y, r);
    grad.addColorStop(0, '#fff7b2');
    grad.addColorStop(0.55, '#ffd038');
    grad.addColorStop(1, '#c96f05');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#6b3d00';
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 245, 175, 0.75)';
    ctx.lineWidth = Math.max(1.5, r * 0.1);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.66, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fff5b8';
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.38);
    ctx.lineTo(x + r * 0.24, y);
    ctx.lineTo(x, y + r * 0.38);
    ctx.lineTo(x - r * 0.24, y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private renderCompactInspector(): void {
    const g = this.guardians.find((item) => item.id === this.selectedIds[0] && item.state === 'active');
    if (!g) return;
    const ctx = this.ctx;
    const selPos = this.getSlotPos(g.slotIndex);
    this.inspectorRect.y = selPos.y > 1180 ? 122 : 1516;
    this.inspectorCloseBtnRect.y = this.inspectorRect.y + 12;
    const r = this.inspectorRect;
    const spec = this.getGuardianSpec(g);
    const stats = this.getGuardianCombatStats(g);
    const haste = this.getNeighborHasteMult(g);
    const lordMult = this.getElementalLordDamageMult(g);
    const dps = spec
      ? getEffectiveDps(spec, g.rank, haste, lordMult)
      : Math.round((stats.damage / (stats.cooldown / haste)) * 10) / 10;

    ctx.save();
    ctx.fillStyle = 'rgba(24, 17, 12, 0.94)';
    ctx.strokeStyle = spec ? spec.color : ELEMENT_COLORS[g.element];
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 22);
    ctx.fill();
    ctx.stroke();

    const cb = this.inspectorCloseBtnRect;
    ctx.fillStyle = '#4a2b1d';
    ctx.strokeStyle = '#d9a452';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cb.x, cb.y, cb.w, cb.h, 12);
    ctx.fill();
    ctx.stroke();
    this.drawOutlinedText('✕', cb.x + cb.w * 0.5, cb.y + cb.h * 0.7, '#ffe6b3', 28, 'center');

    const isPureLord = Boolean(spec && !spec.isHybrid);
    const title = spec
      ? `${isPureLord ? '★ ' : ''}${spec.nameRu} ${RANK_ROMAN[g.rank]}`
      : `Дракончик (${ELEMENT_NAMES_RU[g.element]}) I`;
    this.drawOutlinedText(title, r.x + 28, r.y + 50, '#ffe89c', 30, 'left');

    const lordPct = Math.round((lordMult - 1) * 100);
    const lordTag = lordPct > 0 ? ` (+${lordPct}% Владыка)` : '';
    const locTxt = this.isSlotCombat(g.slotIndex)
      ? `Боевой пост · DPS ${dps}${lordTag} · Радиус ${stats.range}`
      : `Поляна (не атакует) · Перетащите на дорогу`;
    this.drawOutlinedText(locTxt, r.x + 28, r.y + 92, '#9effb3', 21, 'left');

    let abilityTxt: string;
    if (spec && isPureLord) {
      const auraPct = Math.round((ELEMENTAL_LORD_AURA_BONUS[g.rank as 2 | 3 | 4] ?? 0.2) * 100);
      abilityTxt = `★ Владыка (${ELEMENT_NAMES_RU[spec.primaryElement]}): +${auraPct}% урона союзникам · ${spec.shortAbilityRu}`;
    } else if (spec) {
      const nextHint = g.rank < 4 ? ` · Апгрейд: 2× ${spec.shortPickerNameRu} ${RANK_ROMAN[g.rank]}` : '';
      abilityTxt = `${spec.shortAbilityRu}${nextHint}`;
    } else {
      abilityTxt = 'Синтез I→II: 3× одинаковых (Моно +15🪙) или 2+1 (Гибрид, макс. 2 стихии)';
    }
    this.drawOutlinedText(abilityTxt, r.x + 28, r.y + 134, '#f2e4cc', 20, 'left');
    ctx.restore();
  }

  private renderGoldParticles(): void {
    const ctx = this.ctx;
    for (const c of this.goldParticles) {
      const t = Math.min(1, c.t / c.duration);
      const omt = 1 - t;
      const x = omt * omt * c.startX + 2 * omt * t * c.ctrlX + t * t * c.endX;
      const y = omt * omt * c.startY + 2 * omt * t * c.ctrlY + t * t * c.endY;
      ctx.save();
      ctx.fillStyle = '#ffd54a';
      ctx.strokeStyle = '#7a4800';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, c.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderVfxAndFloatingText(): void {
    const ctx = this.ctx;
    for (const v of this.vfx) {
      const p = Math.min(1, v.t / v.duration);
      ctx.save();
      if (v.kind === 'explosion_fire') {
        ctx.globalAlpha = 1 - p * p;
        const s = v.size * (0.6 + p * 0.65);
        this.drawSprite(this.assets.vfxExplosionFire, v.x, v.y, s, s);
      } else if (v.kind === 'splash_water') {
        ctx.globalAlpha = 1 - p;
        const s = v.size * (0.7 + p * 0.5);
        this.drawSprite(this.assets.vfxSplashWater, v.x, v.y, s, s);
      } else if (v.kind === 'beam_fire' || v.kind === 'beam_frost' || v.kind === 'beam_steam') {
        const spr = v.kind === 'beam_fire' ? this.assets.beamFireBreath : this.assets.beamFrostBreath;
        const ang = Math.atan2((v.targetY ?? v.y) - v.y, (v.targetX ?? v.x) - v.x);
        const w = v.size * (0.8 + p * 0.25);
        const h = w * (spr.height / spr.width);
        ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
        this.drawSprite(spr, v.x, v.y, w, h, 0.05, 0.5, false, ang);
      } else if (v.kind === 'beam_sunbloom') {
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = v.secondaryColor ?? '#ffe259';
        ctx.lineWidth = 14 * (1 - p * 0.5);
        ctx.beginPath();
        ctx.moveTo(v.x, v.y);
        ctx.lineTo(v.targetX ?? v.x, v.targetY ?? v.y);
        ctx.stroke();
      } else if (v.kind === 'vortex_lagoon' || v.kind === 'vortex_abyssal') {
        ctx.globalAlpha = 1 - p;
        const r = v.size * (0.45 + p * 0.6);
        ctx.translate(v.x, v.y);
        ctx.rotate(p * Math.PI * 3.5);
        ctx.strokeStyle = v.color ?? '#36b5ff';
        ctx.lineWidth = 8 * (1 - p) + 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.85, 0, Math.PI * 1.45);
        ctx.stroke();
      } else if (v.kind === 'hatch_glow') {
        ctx.globalAlpha = 1 - p;
        const s = v.size * (0.7 + p * 0.4);
        this.drawSprite(this.assets.vfxHatchGlow, v.x, v.y, s, s);
      } else if (v.kind === 'firework_burst') {
        ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
        const s = v.size * (0.4 + p * 0.8);
        this.drawSprite(this.assets.vfxFireworkBurst, v.x, v.y, s, s, 0.5, 0.5, false, v.rotation ?? 0);
      } else if (v.kind === 'light_chain' && v.points && v.points.length >= 2) {
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = v.color ?? '#fff280';
        ctx.lineWidth = v.size;
        ctx.beginPath();
        ctx.moveTo(v.points[0].x, v.points[0].y);
        for (let i = 1; i < v.points.length; i++) ctx.lineTo(v.points[i].x, v.points[i].y);
        ctx.stroke();
      } else if (v.kind === 'ring') {
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = v.color ?? '#ffffff';
        ctx.lineWidth = 6 * (1 - p) + 1;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.size * (0.3 + p * 0.8), 0, Math.PI * 2);
        ctx.stroke();
      } else if (v.kind === 'egg_beam') {
        ctx.globalAlpha = (1 - p) * 0.7;
        const grad = ctx.createLinearGradient(v.x, v.y - 260, v.x, v.y);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(1, v.color ?? '#ffe066');
        ctx.fillStyle = grad;
        ctx.fillRect(v.x - 42, v.y - 260, 84, 260);
      } else if (v.kind === 'confetti' || v.kind === 'shard' || v.kind === 'spark') {
        ctx.globalAlpha = 1 - p;
        ctx.translate(v.x, v.y);
        if (v.rotation) ctx.rotate(v.rotation);
        ctx.fillStyle = v.color ?? '#ffffff';
        ctx.fillRect(-v.size * 0.5, -v.size * 0.5, v.size, v.size * (v.kind === 'confetti' ? 0.55 : 1));
      }
      ctx.restore();
    }

    for (const ft of this.floatingTexts) {
      const p = Math.min(1, ft.t / ft.duration);
      ctx.save();
      ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      this.drawOutlinedText(ft.text, ft.x, ft.y, ft.color, ft.size, 'center');
      ctx.restore();
    }
  }

  private renderIdleHint(): void {
    if (this.status !== 'playing' || this.dragonBookOpen || this.idleTimer < 6.0) return;
    const hint = this.findHintMergePair();
    if (!hint) return;
    const start = this.getSlotPos(hint.fromSlot);
    const end = this.getSlotPos(hint.toSlot);
    const cycle = (this.idleTimer - 6.0) % 1.4;
    const t = Math.min(1, cycle / 0.9);
    const ease = t * t * (3 - 2 * t);
    const hx = start.x + (end.x - start.x) * ease;
    const hy = start.y + (end.y - start.y) * ease;
    this.ctx.save();
    this.ctx.globalAlpha = cycle > 1.1 ? (1.4 - cycle) / 0.3 : Math.min(1, cycle / 0.2);
    this.drawSprite(this.assets.uiPointerHand, hx + 28, hy + 38, 105, 105, 0.3, 0.2);
    this.ctx.restore();
  }

  private drawElementBadge(el: ElementType, x: number, y: number, compact = false): number {
    const ctx = this.ctx;
    const label = ELEMENT_NAMES_RU[el];
    const fontSize = compact ? 17 : 22;
    ctx.save();
    ctx.font = `900 ${fontSize}px Nunito, sans-serif`;
    const tw = ctx.measureText(label).width;
    const iconSize = compact ? 22 : 28;
    const w = iconSize + tw + (compact ? 22 : 30);
    const h = compact ? 30 : 38;
    ctx.fillStyle = 'rgba(20, 14, 10, 0.85)';
    ctx.strokeStyle = ELEMENT_COLORS[el];
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h * 0.5);
    ctx.fill();
    ctx.stroke();
    const icon = this.assets.elementIcons[el];
    if (icon) this.drawSprite(icon, x + iconSize * 0.5 + 8, y + h * 0.5, iconSize, iconSize);
    this.drawOutlinedText(label, x + iconSize + 15, y + h * 0.72, ELEMENT_COLORS[el], fontSize, 'left');
    ctx.restore();
    return w;
  }

  private renderDragonBookModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.86)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    ctx.fillStyle = '#241a14';
    ctx.strokeStyle = '#d4a353';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(38, 96, GAME_WIDTH - 76, 1740, 28);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText('КНИГА ДРАКОНОВ', GAME_WIDTH * 0.5 - 24, 168, '#ffe599', 42, 'center');
    this.drawOutlinedText(
      'Фаза 1 (I→II): 3× Моно (+15🪙 + Аура Владыки) или 2+1 Гибрид · Фаза 2 (II→III→IV): строго 2× одного вида',
      GAME_WIDTH * 0.5 - 24,
      206,
      '#d8c29d',
      17,
      'center'
    );

    const cb = this.bookCloseBtnRect;
    ctx.fillStyle = '#6b221a';
    ctx.strokeStyle = '#f2c166';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(cb.x, cb.y, cb.w, cb.h, 18);
    ctx.fill();
    ctx.stroke();
    this.drawOutlinedText('✕', cb.x + cb.w * 0.5, cb.y + cb.h * 0.68, '#ffffff', 40, 'center');

    const idleSeq = [0, 1, 2, 3, 4, 1];
    const idleFrameIdx = idleSeq[Math.floor(this.totalTime * 7) % idleSeq.length];

    for (const item of this.bookCardRects) {
      const spec = getDragonById(item.id);
      const r = item.rect;
      const isSelected = this.dragonBookSelectedId === spec.id;
      ctx.save();
      ctx.fillStyle = isSelected ? '#3b2b1e' : '#1b1410';
      ctx.strokeStyle = isSelected ? '#ffe55c' : spec.color;
      ctx.lineWidth = isSelected ? 5 : 2.5;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 16);
      ctx.fill();
      ctx.stroke();

      const frames = this.assets.dragonsT2Anim[spec.id];
      const spr = frames?.[idleFrameIdx] ?? frames?.[0];
      if (spr) this.drawGridFrame(spr, r.x + r.w * 0.5, r.y + 148, 152, false);

      this.drawOutlinedText(spec.nameRu, r.x + r.w * 0.5, r.y + 178, '#fff4d4', 19, 'center');
      const [elA, elB] = spec.recipe;
      const recipeTxt = spec.isHybrid ? `2× ${ELEMENT_NAMES_RU[elA]} + 1× ${ELEMENT_NAMES_RU[elB]}` : `★ 3× ${ELEMENT_NAMES_RU[elA]} (+15🪙)`;
      this.drawOutlinedText(recipeTxt, r.x + r.w * 0.5, r.y + 212, spec.isHybrid ? '#e8d7b7' : '#ffe55c', 16, 'center');
      ctx.restore();
    }

    const sel = getDragonById(this.dragonBookSelectedId);
    const fx = 68;
    const fy = 1468;
    const fw = GAME_WIDTH - 136;
    const fh = 336;
    ctx.fillStyle = '#18110c';
    ctx.strokeStyle = sel.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(fx, fy, fw, fh, 20);
    ctx.fill();
    ctx.stroke();

    const selFrames = this.assets.dragonsT2Anim[sel.id];
    if (selFrames?.[idleFrameIdx]) this.drawGridFrame(selFrames[idleFrameIdx], fx + 122, fy + 264, 240, false);

    const dx = fx + 242;
    this.drawOutlinedText(`${sel.isHybrid ? '' : '★ '}${sel.nameRu} (II → III → IV)`, dx, fy + 58, '#ffe794', 30, 'left');
    const [rA, rB] = sel.recipe;
    const wA = this.drawElementBadge(rA, dx, fy + 76, true);
    this.drawOutlinedText('+', dx + wA + 12, fy + 98, '#ffe49e', 20, 'center');
    this.drawElementBadge(rB, dx + wA + 24, fy + 76, true);

    const dps = getEffectiveDps(sel, 2, 1);
    const dps3 = getEffectiveDps(sel, 3, 1);
    const dps4 = getEffectiveDps(sel, 4, 1);
    this.drawOutlinedText(
      `DPS II: ${dps} · III (2×): ${dps3} · IV (2×): ${dps4}`,
      dx,
      fy + 148,
      '#9effb3',
      20,
      'left'
    );
    const roleLine = sel.isHybrid
      ? `Гибрид (${ELEMENT_NAMES_RU[rA]}+${ELEMENT_NAMES_RU[rB]}): получает ауру обоих Владык`
      : `★ Владыка Стихии: +20%/+30%/+45% урона всем союзникам ${ELEMENT_NAMES_RU[rA]} на дороге`;
    this.drawOutlinedText(roleLine, dx, fy + 186, '#ffd27d', 19, 'left');
    this.drawWrappedText(sel.descriptionRu, dx, fy + 224, fw - 270, 30, '#f4e6ce', 20);
    ctx.restore();
  }

  private drawWrappedText(text: string, x: number, y: number, maxWidth: number, lineHeight: number, color: string, size: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `900 ${size}px Nunito, sans-serif`;
    const words = text.split(' ');
    let line = '';
    let currY = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        this.drawOutlinedText(line, x, currY, color, size, 'left');
        line = word;
        currY += lineHeight;
      } else line = test;
    }
    if (line) this.drawOutlinedText(line, x, currY, color, size, 'left');
    ctx.restore();
  }

  private renderPauseModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.drawModalBox(220, 680, 640, 820, 'ПАУЗА');
    this.drawButton(this.modalPrimaryBtnRect, 'Продолжить');
    this.drawButton(this.modalSecondaryBtnRect, 'Начать заново');
    this.drawButton(this.modalBookBtnRect, 'Книга Драконов');
    this.drawButton(this.modalConceptsBtnRect, 'Концепты и GDD');
    this.drawButton(this.modalMusicBtnRect, audioEngine.musicEnabled ? 'Музыка: ВКЛ' : 'Музыка: ВЫКЛ');
    this.drawButton(this.modalSfxBtnRect, audioEngine.sfxEnabled ? 'Звуки: ВКЛ' : 'Звуки: ВЫКЛ');
    ctx.restore();
  }

  private renderVictoryModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.52)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    const t = Math.min(1, this.victoryAnimTimer / 0.55);
    const scale = Math.min(1, t * 1.4);
    const bannerW = 860;
    const bannerH = (this.assets.victoryBanner.height / this.assets.victoryBanner.width) * bannerW;
    ctx.save();
    ctx.translate(GAME_WIDTH * 0.5, 680);
    ctx.scale(scale, scale);
    ctx.drawImage(this.assets.victoryBanner, -bannerW * 0.5, -bannerH * 0.5, bannerW, bannerH);
    ctx.restore();
    this.drawButton(this.modalPrimaryBtnRect, 'Играть снова');
    ctx.restore();
  }

  private renderDefeatModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.78)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.drawModalBox(220, 640, 640, 420, 'ПОРАЖЕНИЕ');
    this.drawOutlinedText(`Волна ${Math.min(this.waveIndex + 1, 10)}/10 · Рекорд: ${Storage.bestWave}/10`, GAME_WIDTH * 0.5, 800, '#ffd98e', 30, 'center');
    this.drawButton(this.modalPrimaryBtnRect, 'Играть снова');
    ctx.restore();
  }

  private drawModalBox(x: number, y: number, w: number, h: number, title: string): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#2b211a';
    ctx.strokeStyle = '#c89b54';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 24);
    ctx.fill();
    ctx.stroke();
    this.drawOutlinedText(title, x + w * 0.5, y + 95, '#ffe399', 52, 'center');
  }

  private drawButton(r: Rect, label: string): void {
    this.ctx.drawImage(this.assets.btnBlueAction.canvas, r.x, r.y, r.w, r.h);
    this.drawOutlinedText(label, r.x + r.w * 0.5, r.y + r.h * 0.62, '#ffffff', 30, 'center');
  }

  private drawOutlinedText(text: string, x: number, y: number, color: string, size: number, align: CanvasTextAlign): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `900 ${size}px Nunito, sans-serif`;
    ctx.textAlign = align;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1b1109';
    ctx.lineWidth = Math.max(4, size * 0.18);
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }
}
