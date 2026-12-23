import { GameAssets } from './AssetManager';
import { audioEngine } from './AudioEngine';
import {
  ALTAR_UPGRADE_COSTS,
  BASE_SUMMON_COST,
  BLESSED_SUMMON_INTERVAL_CASUAL,
  BLESSED_SUMMON_INTERVAL_HARD,
  BOSS_FREEZE_COOLDOWN,
  BOSS_PULLBACK_COOLDOWN,
  CASUAL_BOSS_SLAM_STUN,
  CASUAL_MODE_BASE_HP,
  CODEX_FIRST_DISCOVERY_BONUS,
  COMBAT_SLOT_COUNT,
  COMMANDER_AURA_RADIUS,
  COMMANDER_HASTE_BONUS,
  COMMANDER_REGEN_PCT,
  DISMISS_REFUND_CASUAL,
  DISMISS_REFUND_HARD,
  EARLY_WAVE_BONUS,
  ELEMENT_COLORS,
  ELEMENTS,
  ENEMY_BASE_STATS,
  ENEMY_PATH_FULL_UV,
  GAME_HEIGHT,
  GAME_WIDTH,
  HARD_BOSS_SLAM_STUN,
  HARD_BOSS_TELEGRAPH_DURATION,
  HARD_BOSS_TELEGRAPH_INTERVAL,
  HARD_BOSS_TELEGRAPH_RADIUS,
  HARD_DODGE_SCORE_BONUS,
  HARD_MODE_BASE_HP,
  HARD_MODE_ENEMY_HP_MULT,
  HARD_MODE_ENEMY_SPEED_MULT,
  HARD_PEDESTAL_CRACK_AS_PENALTY,
  HARD_PEDESTAL_CRACK_DURATION,
  HARD_SHIELD_HP_RATIO,
  HARD_SHIELD_SAME_ELEMENT_RESIST,
  HARD_SHIELD_START_WAVE,
  INTEREST_CAP,
  INTEREST_THRESHOLDS,
  LIVING_SLOTS,
  MAX_HEAL_PER_WAVE,
  MAX_NEIGHBOR_HASTE_BONUS,
  MAX_SHADOWFLAME_LAKES_PER_GUARDIAN,
  MAX_SUMMON_COST_CASUAL,
  MAX_SUMMON_COST_HARD,
  MAX_SUMMON_COST_INFLATION,
  MICRO_QUESTS,
  PASSIVE_GOLD_PER_SEC,
  PITY_OCCUPIED_THRESHOLD,
  RANK_R1_EQUIVALENT,
  RANK_ROMAN,
  RANK_TITLES_RU,
  REACTION_COMBO_BONUS_PER_STACK,
  REACTION_COMBO_MAX_BONUS,
  ROT_BURST_COOLDOWN,
  STARTING_GOLD,
  SUMMON_COST_STEP,
  TOTAL_SLOT_COUNT,
  WAVE_CLEAR_BONUS_BASE,
  WAVE_CLEAR_BONUS_PER_WAVE,
  WAVES,
} from './constants';
import {
  evaluateBreathWave,
  getIdleStepDt,
  getRankIdleProfile,
  nextBlinkState,
  resolveCodexIdleFrame,
  resolveHybridMergeIdleFrame,
  resolveT1IdleFrame,
  resolveT2IdleFrame,
} from './DragonIdleAnim';
import {
  createSeededRng,
  DailyChallengeConfig,
  getDailyChallengeConfig,
  getWaveEntries,
} from './EndlessAndDaily';
import {
  DragonT2Id,
  ELEMENT_NAMES_RU,
  ELEMENT_ORDER,
  evaluateTwoMerge,
  getEffectiveDps,
  getMergePreviewText,
  getSoloSpec,
  getTitanSpec,
  mergeKeyToDragonId,
  MergeResultInfo,
  normalizeMergeKey,
  SoloDragonSpec,
  TitanId,
  TitanSpec,
} from './DragonRegistry';
import { PathSpline } from './PathSpline';
import { HardRank, Storage } from './Storage';
import {
  AltarLevel,
  DragonRank,
  ElementType,
  Enemy,
  EnemyKind,
  FloatingText,
  FtueStep,
  GameMode,
  GameStatus,
  GoldCoinParticle,
  GroundPuddle,
  Guardian,
  MergeVfxEntity,
  MicroQuestState,
  MutatorId,
  PedestalSlamTelegraph,
  Projectile,
  SoloRank,
  SpriteAsset,
  TimeScale,
  Vec2,
  VfxEffect,
} from './types';

const FRAGILE_GATE_BASE_HP = 1;
const MANA_INFLATION_STEP_INTERVAL = 3;
const HARD_SHIELD_ELEMENTS: ElementType[] = ['fire', 'water', 'dark'];

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface AmbientMistParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  alpha: number;
  isSparkle: boolean;
}

interface AmbientFirefly {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  driftX: number;
  driftY: number;
  speedX: number;
  speedY: number;
  radius: number;
  phase: number;
}

type PairInteraction =
  | {
      kind: 'merge_ready';
      participants: [Guardian, Guardian];
      result: MergeResultInfo;
      glow: 'gold' | 'dual';
    }
  | { kind: 'swap' };

interface AutoMergeCandidate {
  participants: [Guardian, Guardian];
  targetSlot: number;
  consumedSlot: number;
  result: MergeResultInfo;
}

interface AutoMergeTether {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  t: number;
  duration: number;
}

interface EnemyCombatMeta {
  brittleBonus: number;
  spawnWave?: number;
  burnOwnerId?: number;
  poisonOwnerId?: number;
  poisonTrueDamage?: boolean;
  poisonArmorPen?: number;
  poisonLowHpThreshold?: number;
  poisonLowHpMult?: number;
  poisonSpreadOnDeath?: boolean;
  wildfireDetonateRadius?: number;
  wildfireSpreadsStatuses?: boolean;
  abyssMarkShare?: number;
  abyssMarkOwnerId?: number;
  shockCritBonus?: number;
}

interface ProjectileCombatMeta {
  controlMult: number;
  lordMult: number;
  abyssMarkDuration?: number;
  abyssMarkShare?: number;
  shockCritBonus?: number;
  poisonTrueDamage?: boolean;
  poisonLowHpThreshold?: number;
  poisonLowHpMult?: number;
  poisonSpreadOnDeath?: boolean;
  wildfireDetonateRadius?: number;
  wildfireSpreadsStatuses?: boolean;
  puddleTrueDamage?: boolean;
  puddleBlocksRegen?: boolean;
  puddleColor?: string;
  puddleSecondaryColor?: string;
  pullBackBossDist?: number;
  domainExecuteHpThreshold?: number;
  domainExecuteBossHpThreshold?: number;
  ultBonusMult?: number;
  ultAoeRadius?: number;
  ultPullBackDist?: number;
  ultTrueDamage?: number;
}

interface DirectHitOptions {
  triggerRecoil?: boolean;
  bossBonusMult?: number;
  critChance?: number;
  critMult?: number;
  guaranteedCritHighHp?: number;
  guaranteedCritLowHp?: number;
  executeHpThreshold?: number;
  executeCritMult?: number;
  domainExecuteHpThreshold?: number;
  domainExecuteBossHpThreshold?: number;
  autoThermalShock?: boolean;
  armorShredPerHit?: number;
  allowThermalShockShatter?: boolean;
  allowRotBurst?: boolean;
  abyssMarkDuration?: number;
  abyssMarkShare?: number;
  burnDps?: number;
  burnDuration?: number;
  maxBurnRank?: number;
  poisonDps?: number;
  poisonDuration?: number;
  poisonMaxStacks?: number;
  poisonTrueDamage?: boolean;
  poisonLowHpThreshold?: number;
  poisonLowHpMult?: number;
  poisonSpreadOnDeath?: boolean;
  wildfireDetonateDamage?: number;
  wildfireDetonateRadius?: number;
  wildfireSpreadsStatuses?: boolean;
  slowStrength?: number;
  slowDuration?: number;
  freezeChance?: number;
  freezeDuration?: number;
  freezeBossCooldown?: number;
  crystallizeEveryNHits?: number;
  crystallizeFreezeDur?: number;
  crystallizeBrittleDur?: number;
  crystallizeBrittleBonus?: number;
  brittleDuration?: number;
  brittleBonus?: number;
  shockDuration?: number;
  shockCritBonus?: number;
  rootPoisonStacks?: number;
  rootDuration?: number;
  rootCooldown?: number;
  forceRootDuration?: number;
  stunDuration?: number;
  pullBackDist?: number;
  pullBackBossDist?: number;
}

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private assets: GameAssets;
  private spline = new PathSpline();

  private status: GameStatus = 'playing';
  private mode: GameMode = 'casual';
  private modeModalOpen = true;
  private modeModalOpenedMidRun = false;
  private modeBeforeModal: GameMode = 'casual';
  private dailyBeforeModal = false;
  private mutatorsBeforeModal = new Set<MutatorId>();
  private baseHpBeforeModal = CASUAL_MODE_BASE_HP;
  private baseMaxHpBeforeModal = CASUAL_MODE_BASE_HP;
  private activeMutators = new Set<MutatorId>();
  private isEndless = false;
  private isDailyChallenge = false;
  private dailyConfig: DailyChallengeConfig = getDailyChallengeConfig();
  private runRng: () => number = () => Math.random();
  private runRecorded = false;
  private timeScale: TimeScale = 1;
  private ftueStep: FtueStep = Storage.ftueCompleted ? 'done' : 'summon';
  private welcomeToastTimer = 0;
  private lastTapGuardianId: number | null = null;
  private lastTapTimeMs = 0;
  private microQuests: MicroQuestState[] = [];
  private questTransitionTimer = 0;
  private questCompleteToast: { title: string; reward: number; timer: number; duration: number } | null = null;
  private questPillDoneFade = 0;
  private baseHp = CASUAL_MODE_BASE_HP;
  private baseMaxHp = CASUAL_MODE_BASE_HP;

  private gold = STARTING_GOLD;
  private goldTrickleAcc = 0;
  private totalInterestEarned = 0;
  private healedThisWave = 0;
  private altarLevel: AltarLevel = 1;
  private summonCount = 0;
  private blessedCounter = 0;
  private lv3BlessedTriggerCount = 0;
  private elementBag: ElementType[] = [];

  private guardians: Guardian[] = [];
  private activeMergeAnimations: MergeVfxEntity[] = [];
  private groundPuddles: GroundPuddle[] = [];
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private enemyCombatMeta = new Map<number, EnemyCombatMeta>();
  private projectileCombatMeta = new Map<number, ProjectileCombatMeta>();
  private goldParticles: GoldCoinParticle[] = [];
  private vfx: VfxEffect[] = [];
  private floatingTexts: FloatingText[] = [];
  private awardedBossTrophyWaves = new Set<number>();

  // Hard Mode: Boss 1.5s Pedestal Slam Telegraphs, Cracked Pedestals, Shields & Commanders
  private activeTelegraphs: PedestalSlamTelegraph[] = [];
  private pedestalCrackTimer: number[] = Array(TOTAL_SLOT_COUNT).fill(0);
  private bossDodges = 0;
  private bossSlamsTotal = 0;
  private hardShieldCycle = 0;
  private hardKnightSpawnCount = 0;
  private hardCommanderCycle = 0;
  private lastRunResult: {
    score: number;
    rank: HardRank;
    wavesCleared: number;
    hpLeft: number;
    mutatorMult: number;
  } | null = null;

  private nextId = 1;
  private waveIndex = 0;
  private waveGroupIndex = 0;
  private waveSpawnedInGroup = 0;
  private waveSpawnTimer = 1.6;
  private betweenWaveTimer = 0;
  private waitingNextWave = false;
  private bossMusicActive = false;

  private screenShake = 0;
  private cameraZoom = 1.0;
  private cameraZoomVel = 0;
  private cameraFocusX = GAME_WIDTH * 0.5;
  private cameraFocusY = GAME_HEIGHT * 0.5;
  private ascensionCascadeQueue: {
    guardianId: number;
    targetRank: SoloRank;
    delay: number;
    x: number;
    y: number;
  }[] = [];
  private ritualFlashAlpha = 0;
  private titanAwakenedBanner: {
    nameRu: string;
    color: string;
    secondaryColor: string;
    timer: number;
    duration: number;
  } | null = null;
  private ritualSparkTimer = 0;
  private reactionCombo = 0;
  private reactionComboTimer = 0;
  private maxRunReactionCombo = 0;
  private comboBadge: {
    count: number;
    title: string;
    color: string;
    timer: number;
    duration: number;
  } | null = null;
  private projectileTrailTimers = new Map<number, number>();
  private coinTrailTimers = new WeakMap<GoldCoinParticle, number>();
  private ritualSlowMoTimer = 0;
  private hitStopTimer = 0;
  private hitStopCooldown = 0;
  private goldHudScale = 1.0;
  private animScaleVel = new Map<number, { vx: number; vy: number }>();
  private ambientMist: AmbientMistParticle[] = [];
  private ambientFireflies: AmbientFirefly[] = [];
  private idleTimer = 0;
  private totalTime = 0;

  // Input & 2-Merge Selection state
  private draggingGuardian: {
    guardian: Guardian;
    startX: number;
    startY: number;
    x: number;
    y: number;
    visualX: number;
    visualY: number;
    tilt: number;
    lastX: number;
    moved: boolean;
  } | null = null;
  private static readonly HYBRID_MERGE_COMBAT_MAP = [
    15, 16, 17, 16, 15, 17,
    11, 10, 9, 12,
    12, 13, 13, 14,
    14, 15, 16, 17,
  ] as const;

  private selectedId: number | null = null;
  private autoMergeEnabled = false;
  private autoMergeCooldown = 0;
  private autoMergeChainCount = 0;
  private autoMergeChainResetTimer = 0;
  private autoMergeTethers: AutoMergeTether[] = [];
  private dragonBookOpen = false;
  private dragonBookTab: 'titans' | 'solo' = 'titans';
  private dragonBookSelectedId: TitanId = 'fire_water';
  private dragonBookSelectedElement: ElementType = 'fire';
  private dragonBookOpenedFromPause = false;

  // Top Bar UI hitboxes
  private pauseBtnRect: Rect = { x: GAME_WIDTH - 104, y: 18, w: 86, h: 86 };
  private bookBtnRect: Rect = { x: GAME_WIDTH - 202, y: 18, w: 86, h: 86 };
  private conceptsBtnRect: Rect = { x: GAME_WIDTH - 332, y: 18, w: 118, h: 86 };
  private speedBtnRect: Rect = { x: GAME_WIDTH - 434, y: 18, w: 90, h: 86 };
  private treasuryChestRect: Rect = { x: 822, y: 118, w: 242, h: 82 };
  private citadelBadgeRect: Rect = { x: 822, y: 210, w: 242, h: 46 };
  private modeBadgeRect: Rect = { x: 18, y: 116, w: 222, h: 42 };
  private waveTelegraphRect: Rect = { x: 18, y: 168, w: 422, h: 74 };

  // Bottom Action Bar hitboxes
  private mergeBtnRect: Rect = { x: 46, y: 1728, w: 270, h: 132 };
  private summonBtnRect: Rect = { x: 334, y: 1708, w: 412, h: 162 };
  private releaseBtnRect: Rect = { x: 764, y: 1728, w: 270, h: 132 };

  // Compact Inspector Bar (above bottom bar when 1 dragon is selected)
  private inspectorRect: Rect = { x: 46, y: 1500, w: 988, h: 196 };
  private inspectorCloseBtnRect: Rect = { x: 966, y: 1512, w: 52, h: 52 };

  // Modals
  private modalPrimaryBtnRect: Rect = { x: 340, y: 840, w: 400, h: 90 };
  private modalSecondaryBtnRect: Rect = { x: 340, y: 948, w: 400, h: 90 };
  private modalBookBtnRect: Rect = { x: 340, y: 1056, w: 400, h: 90 };
  private modalConceptsBtnRect: Rect = { x: 340, y: 1164, w: 400, h: 90 };
  private modalMusicBtnRect: Rect = { x: 340, y: 1272, w: 400, h: 84 };
  private modalSfxBtnRect: Rect = { x: 340, y: 1372, w: 400, h: 84 };
  private pauseChangeModeBtnRect: Rect = { x: 340, y: 1472, w: 400, h: 86 };
  private pauseCitadelBtnRect: Rect = { x: 340, y: 1572, w: 400, h: 84 };

  private endEndlessBtnRect: Rect = { x: 196, y: 1222, w: 688, h: 84 };
  private endShareBtnRect: Rect = { x: 196, y: 1322, w: 688, h: 82 };
  private endReplayBtnRect: Rect = { x: 196, y: 1420, w: 334, h: 80 };
  private endModeBtnRect: Rect = { x: 550, y: 1420, w: 334, h: 80 };
  private isGeneratingShareCard = false;
  private shareToastText = '';
  private shareToastTimer = 0;

  private modeCasualCardRect: Rect = { x: 104, y: 248, w: 872, h: 210 };
  private modeHardCardRect: Rect = { x: 104, y: 472, w: 872, h: 256 };
  private modeDailyCardRect: Rect = { x: 104, y: 742, w: 872, h: 174 };
  private modeMutatorRects: Record<MutatorId, Rect> = {
    fragile_gate: { x: 104, y: 1020, w: 872, h: 136 },
    mana_inflation: { x: 104, y: 1170, w: 872, h: 136 },
    twin_eclipse: { x: 104, y: 1320, w: 872, h: 136 },
  };
  private modeStartBtnRect: Rect = { x: 240, y: 1492, w: 600, h: 108 };
  private modeContinueBtnRect: Rect = { x: 290, y: 1680, w: 500, h: 62 };

  private bookCloseBtnRect: Rect = { x: 944, y: 104, w: 78, h: 78 };
  private bookTabTitansRect: Rect = { x: 64, y: 208, w: 462, h: 58 };
  private bookTabSoloRect: Rect = { x: 554, y: 208, w: 462, h: 58 };
  private bookShareTitanBtnRect: Rect = { x: 356, y: 1710, w: 360, h: 72 };
  private bookMatrixRects: { id: TitanId; row: number; col: number; rect: Rect }[] = [];
  private bookElementTabRects: { el: ElementType; rect: Rect }[] = [];

  private victoryAnimTimer = 0;
  private fireworkTimer = 0;
  public useBoarForImp = false;
  private goldHudPos: Vec2 = { x: 520, y: 62 };

  private lastTimestamp = 0;
  private rafId: number | null = null;
  private inputAbort = new AbortController();
  private destroyed = false;
  private onOpenCitadel?: () => void;

  constructor(canvas: HTMLCanvasElement, assets: GameAssets, onOpenCitadel?: () => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.assets = assets;
    this.onOpenCitadel = onOpenCitadel;

    this.initAmbientParticles();
    this.computeBookCardRects();
    this.setupInput();
    const isFirstEverVisit = !Storage.ftueCompleted && Storage.totalRuns === 0;
    if (isFirstEverVisit) {
      this.mode = 'casual';
      this.activeMutators.clear();
      this.resetGame(false);
      this.welcomeToastTimer = 4.2;
    } else {
      this.resetGame(true);
    }
  }

  private initAmbientParticles(): void {
    this.ambientMist = [];
    for (let i = 0; i < 14; i++) {
      const isSparkle = i >= 8;
      this.ambientMist.push({
        x: isSparkle ? 40 + Math.random() * 240 : 60 + Math.random() * 180,
        y: isSparkle ? 420 + Math.random() * 140 : 260 + Math.random() * 260,
        vx: isSparkle ? 10 + Math.random() * 14 : 14 + Math.random() * 18,
        vy: isSparkle ? (Math.random() - 0.5) * 8 : 16 + Math.random() * 20,
        radius: isSparkle ? 2.2 + Math.random() * 2.2 : 14 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
        alpha: isSparkle ? 0.4 + Math.random() * 0.4 : 0.1 + Math.random() * 0.12,
        isSparkle,
      });
    }

    this.ambientFireflies = [];
    for (let i = 0; i < 18; i++) {
      const baseX = 90 + Math.random() * 900;
      const baseY = 980 + Math.random() * 700;
      this.ambientFireflies.push({
        x: baseX,
        y: baseY,
        baseX,
        baseY,
        driftX: 24 + Math.random() * 44,
        driftY: 16 + Math.random() * 32,
        speedX: 0.35 + Math.random() * 0.45,
        speedY: 0.45 + Math.random() * 0.5,
        radius: 2.5 + Math.random() * 2.8,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private updateAmbientParticles(dt: number): void {
    const t = this.totalTime;
    for (let i = 0; i < this.ambientMist.length; i++) {
      const m = this.ambientMist[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.isSparkle) {
        if (m.x > 290 || m.y < 410 || m.y > 570) {
          m.x = 36 + (i * 19) % 120;
          m.y = 430 + ((t * 37 + i * 29) % 120);
        }
      } else {
        if (m.x > 270 || m.y > 545) {
          m.x = 52 + (i * 23) % 100;
          m.y = 250 + ((t * 29 + i * 31) % 90);
        }
      }
    }

    for (let i = 0; i < this.ambientFireflies.length; i++) {
      const f = this.ambientFireflies[i];
      f.x = f.baseX + Math.sin(t * f.speedX + f.phase) * f.driftX;
      f.y = f.baseY + Math.cos(t * f.speedY + f.phase * 1.3) * f.driftY;
    }
  }

  private triggerGuardianSpring(g: Guardian, sx: number, sy: number, popDur = 0): void {
    g.animScaleX = sx;
    g.animScaleY = sy;
    this.animScaleVel.set(g.id, { vx: 0, vy: 0 });
    if (popDur > 0) {
      g.spawnPopTimer = Math.max(g.spawnPopTimer ?? 0, popDur);
    }
  }

  private triggerHitStop(durationSec: number): void {
    if (this.hitStopCooldown > 0) return;
    this.hitStopTimer = Math.max(this.hitStopTimer, Math.max(0.035, Math.min(0.055, durationSec)));
    this.hitStopCooldown = 0.22;
  }

  private triggerCameraZoomPunch(
    peakZoom: number,
    focusX = GAME_WIDTH * 0.5,
    focusY = GAME_HEIGHT * 0.5
  ): void {
    const clampedPeak = Math.max(1.0, Math.min(1.055, peakZoom));
    if (clampedPeak >= this.cameraZoom) {
      this.cameraZoom = clampedPeak;
      this.cameraFocusX = focusX;
      this.cameraFocusY = focusY;
      this.cameraZoomVel = Math.max(0, this.cameraZoomVel * 0.2);
    }
  }

  private registerFieldReaction(_label: string, color: string, x: number, y: number): void {
    if (this.reactionComboTimer > 0) {
      this.reactionCombo += 1;
    } else {
      this.reactionCombo = 1;
    }
    this.reactionComboTimer = 3.5;
    this.maxRunReactionCombo = Math.max(this.maxRunReactionCombo, this.reactionCombo);

    if (this.reactionCombo >= 2) {
      const title =
        this.reactionCombo >= 5
          ? 'КАТАКЛИЗМ СТИХИЙ!'
          : this.reactionCombo >= 3
            ? 'СТИХИЙНЫЙ ШТОРМ!'
            : 'СТИХИЙНЫЙ РЕЗОНАНС!';
      this.comboBadge = {
        count: this.reactionCombo,
        title,
        color,
        timer: 0,
        duration: 2.0,
      };
      if (this.vfx.length <= 280) {
        this.vfx.push({
          kind: 'combo_burst',
          x,
          y,
          color,
          secondaryColor: '#ffe55c',
          size: Math.min(220, 120 + this.reactionCombo * 18),
          t: 0,
          duration: 0.45,
        });
      }
      audioEngine.playComboChime(this.reactionCombo, x);
      Storage.recordReactionCombo(this.reactionCombo);
    }
  }

  private getReactionComboMult(): number {
    if (this.reactionCombo <= 1) return 1.0;
    const bonus = Math.min(
      REACTION_COMBO_MAX_BONUS,
      (this.reactionCombo - 1) * REACTION_COMBO_BONUS_PER_STACK
    );
    return 1 + bonus;
  }

  private getGuardianRenderPos(g: Guardian): { x: number; y: number; groundY: number; isArcing: boolean } {
    if (this.draggingGuardian?.guardian.id === g.id && this.draggingGuardian.moved) {
      const dragY = this.draggingGuardian.visualY + 30;
      return { x: this.draggingGuardian.visualX, y: dragY, groundY: dragY + 6, isArcing: false };
    }
    if (g.swapArc) {
      const p = Math.max(0, Math.min(1, g.swapArc.t / g.swapArc.duration));
      const eased = 1 - Math.pow(1 - p, 3);
      const gx = g.swapArc.fromX + (g.swapArc.toX - g.swapArc.fromX) * eased;
      const gy = g.swapArc.fromY + (g.swapArc.toY - g.swapArc.fromY) * eased;
      const lift = Math.sin(Math.PI * eased) * 58;
      return { x: gx, y: gy - lift, groundY: gy, isArcing: true };
    }
    const pos = this.getSlotPos(g.slotIndex);
    return { x: pos.x, y: pos.y, groundY: pos.y, isArcing: false };
  }

  private computeBookCardRects(): void {
    this.bookMatrixRects = [];
    const startX = 142;
    const startY = 336;
    const cellW = 166;
    const cellH = 152;
    const gapX = 10;
    const gapY = 10;

    for (let row = 0; row < ELEMENT_ORDER.length; row++) {
      for (let col = 0; col < ELEMENT_ORDER.length; col++) {
        const key = normalizeMergeKey(ELEMENT_ORDER[row], ELEMENT_ORDER[col]);
        const id = mergeKeyToDragonId(key);
        this.bookMatrixRects.push({
          id,
          row,
          col,
          rect: {
            x: startX + col * (cellW + gapX),
            y: startY + row * (cellH + gapY),
            w: cellW,
            h: cellH,
          },
        });
      }
    }

    this.bookElementTabRects = [];
    const elStartX = 64;
    const elY = 284;
    const elW = 182;
    const elH = 62;
    const elGap = 10;
    for (let i = 0; i < ELEMENT_ORDER.length; i++) {
      this.bookElementTabRects.push({
        el: ELEMENT_ORDER[i],
        rect: {
          x: elStartX + i * (elW + elGap),
          y: elY,
          w: elW,
          h: elH,
        },
      });
    }
  }

  private computeModeBaseHp(): number {
    if (this.isDailyChallenge) return this.dailyConfig.baseHp;
    if (this.mode === 'hard') {
      return this.activeMutators.has('fragile_gate') ? FRAGILE_GATE_BASE_HP : HARD_MODE_BASE_HP;
    }
    return CASUAL_MODE_BASE_HP;
  }

  public resetGame(openModeModal = false): void {
    this.status = 'playing';
    this.modeModalOpen = openModeModal;
    this.modeModalOpenedMidRun = false;
    this.runRecorded = false;
    this.lastRunResult = null;
    this.isEndless = false;
    this.dailyConfig = getDailyChallengeConfig();
    if (this.isDailyChallenge) {
      this.mode = 'hard';
      this.activeMutators = new Set([this.dailyConfig.dailyMutator]);
      this.runRng = createSeededRng(this.dailyConfig.seed);
    } else {
      this.runRng = () => Math.random();
      if (this.mode === 'casual') {
        this.activeMutators.clear();
      }
    }
    this.timeScale = 1;
    this.ftueStep = Storage.ftueCompleted ? 'done' : 'summon';
    this.welcomeToastTimer = 0;
    this.lastTapGuardianId = null;
    this.lastTapTimeMs = 0;
    this.microQuests = MICRO_QUESTS.map((q) => ({
      id: q.id,
      completed: false,
      rewarded: false,
      flashTimer: 0,
    }));
    this.questTransitionTimer = 0;
    this.questCompleteToast = null;
    this.questPillDoneFade = 0;
    this.baseMaxHp = this.computeModeBaseHp();
    this.baseHp = this.baseMaxHp;
    this.gold = STARTING_GOLD;
    this.goldTrickleAcc = 0;
    this.totalInterestEarned = 0;
    this.healedThisWave = 0;
    this.altarLevel = 1;
    this.summonCount = 0;
    this.blessedCounter = 0;
    this.lv3BlessedTriggerCount = 0;
    this.elementBag = [];

    this.guardians = [];
    this.activeMergeAnimations = [];
    this.groundPuddles = [];
    this.enemies = [];
    this.projectiles = [];
    this.enemyCombatMeta.clear();
    this.projectileCombatMeta.clear();
    this.goldParticles = [];
    this.vfx = [];
    this.floatingTexts = [];
    this.awardedBossTrophyWaves.clear();

    this.activeTelegraphs = [];
    this.pedestalCrackTimer = Array(TOTAL_SLOT_COUNT).fill(0);
    this.bossDodges = 0;
    this.bossSlamsTotal = 0;
    this.hardShieldCycle = 0;
    this.hardKnightSpawnCount = 0;
    this.hardCommanderCycle = 0;

    this.waveIndex = 0;
    this.waveGroupIndex = 0;
    this.waveSpawnedInGroup = 0;
    this.waveSpawnTimer = 1.8;
    this.betweenWaveTimer = 0;
    this.waitingNextWave = false;
    this.bossMusicActive = false;
    this.screenShake = 0;
    this.cameraZoom = 1.0;
    this.cameraZoomVel = 0;
    this.cameraFocusX = GAME_WIDTH * 0.5;
    this.cameraFocusY = GAME_HEIGHT * 0.5;
    this.ascensionCascadeQueue = [];
    this.ritualFlashAlpha = 0;
    this.titanAwakenedBanner = null;
    this.ritualSparkTimer = 0;
    this.reactionCombo = 0;
    this.reactionComboTimer = 0;
    this.maxRunReactionCombo = 0;
    this.comboBadge = null;
    this.projectileTrailTimers.clear();
    this.ritualSlowMoTimer = 0;
    this.hitStopTimer = 0;
    this.hitStopCooldown = 0;
    this.goldHudScale = 1.0;
    this.animScaleVel.clear();
    this.idleTimer = 0;
    this.victoryAnimTimer = 0;
    this.fireworkTimer = 0;
    this.selectedId = null;
    this.autoMergeEnabled = this.ftueStep === 'done' ? Storage.autoMergeEnabled : false;
    this.autoMergeCooldown = 0;
    this.autoMergeChainCount = 0;
    this.autoMergeChainResetTimer = 0;
    this.autoMergeTethers = [];
    this.draggingGuardian = null;
    this.dragonBookOpen = false;

    // Seed 1 starter hatchling on Slot 4 (S-bend combat pedestal) so the player sees immediate combat
    const starterEl: ElementType = this.isDailyChallenge ? this.dailyConfig.starterElement : 'fire';
    this.guardians.push(this.createGuardian(starterEl, 4, 1, 'active', undefined, BASE_SUMMON_COST));

    audioEngine.switchMusic('amb_arena_loop', 0.8);
    if (!openModeModal) {
      const waveLabel = this.isDailyChallenge
        ? `📅 ЗАБЕГ ДНЯ · ${this.dailyConfig.titleRu}`
        : this.mode === 'hard'
          ? `🔥 HARD · ВОЛНА 1/${WAVES.length}`
          : `ВОЛНА 1/${WAVES.length}`;
      const labelColor = this.isDailyChallenge ? '#9be7ff' : this.mode === 'hard' ? '#ff9866' : '#ffe885';
      this.addFloatingText(waveLabel, GAME_WIDTH * 0.5, 335, labelColor, this.isDailyChallenge ? 34 : 44);
    }
  }

  private createGuardian(
    el: ElementType,
    slotIndex: number,
    rank: DragonRank = 1,
    state: 'egg' | 'hatching' | 'active' = 'egg',
    dragonId?: DragonT2Id,
    investedGold?: number
  ): Guardian {
    const isTitan = rank === 7;
    const titanSpec = isTitan ? getTitanSpec((dragonId ?? el) as TitanId) : null;
    const primaryEl = titanSpec ? titanSpec.primaryElement : el;
    return {
      id: this.nextId++,
      slotIndex,
      element: primaryEl,
      secondaryElement: titanSpec?.secondaryElement,
      dragonId: titanSpec ? titanSpec.id : rank >= 2 ? el : undefined,
      titanId: titanSpec?.id,
      rank,
      state,
      stateTimer: state === 'egg' ? 0.72 : 0,
      stunTimer: 0,
      attackCooldown: 0.25,
      attackAnimTimer: 0,
      attackAnimDuration: rank <= 2 ? 0.48 : 0.9,
      shotsFired: 0,
      idlePhase: 0,
      idleOffset: Math.random() * 12,
      blinkTimer: 3.8 + Math.random() * 3.0,
      blinkRemaining: 0,
      doubleBlinkQueued: false,
      flipX: false,
      recoil: 0,
      victoryJumpPhase: Math.random() * Math.PI * 2,
      investedGold: investedGold ?? BASE_SUMMON_COST * RANK_R1_EQUIVALENT[rank],
      totalDamageDealt: 0,
      animScaleX: 1,
      animScaleY: 1,
      spawnPopTimer: 0,
      idleBlend: 0,
    };
  }

  public start(): void {
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      if (this.destroyed) return;
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(rawDt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.inputAbort.abort();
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

  private getBlessedSummonInterval(): number {
    return this.mode === 'hard' ? BLESSED_SUMMON_INTERVAL_HARD : BLESSED_SUMMON_INTERVAL_CASUAL;
  }

  private getBlessedInterval(): number {
    return this.getBlessedSummonInterval();
  }

  private getDismissRefundRate(): number {
    return this.mode === 'hard' ? DISMISS_REFUND_HARD : DISMISS_REFUND_CASUAL;
  }

  private getSummonCost(): number {
    const hasInflation = this.mode === 'hard' && this.activeMutators.has('mana_inflation');
    const maxCap = hasInflation
      ? MAX_SUMMON_COST_INFLATION
      : this.mode === 'hard'
        ? MAX_SUMMON_COST_HARD
        : MAX_SUMMON_COST_CASUAL;
    const stepInterval = hasInflation ? MANA_INFLATION_STEP_INTERVAL : 4;
    return Math.min(maxCap, BASE_SUMMON_COST + Math.floor(this.summonCount / stepInterval) * SUMMON_COST_STEP);
  }

  private getMutatorScoreMultiplier(): number {
    if (this.mode !== 'hard') return 1;
    return (
      (this.activeMutators.has('fragile_gate') ? 1.25 : 1) *
      (this.activeMutators.has('mana_inflation') ? 1.2 : 1) *
      (this.activeMutators.has('twin_eclipse') ? 1.3 : 1)
    );
  }

  private computeHardScoreAndRank(victory: boolean): {
    score: number;
    rank: HardRank;
    wavesCleared: number;
    hpLeft: number;
    mutatorMult: number;
  } {
    const wavesCleared = victory ? WAVES.length : this.isEndless ? Math.max(WAVES.length, this.waveIndex) : Math.max(0, this.waveIndex);
    const hpLeft = Math.max(0, this.baseHp);
    const mutatorMult = this.getMutatorScoreMultiplier();
    const score = Math.round(
      (wavesCleared * 1000 + hpLeft * 250 + this.totalInterestEarned * 8 + this.bossDodges * HARD_DODGE_SCORE_BONUS) *
        mutatorMult
    );
    const hpQualifies = this.activeMutators.has('fragile_gate') ? hpLeft >= 1 : hpLeft >= 14;
    const dodgeQualifies = this.bossSlamsTotal === 0 || this.bossDodges / this.bossSlamsTotal >= 0.75;
    const qualifiesS = (victory || this.isEndless) && wavesCleared >= 18 && hpQualifies && this.totalInterestEarned >= 300 && dodgeQualifies;
    const rank: HardRank = qualifiesS ? 'S' : victory || wavesCleared >= 14 ? 'A' : wavesCleared >= 9 ? 'B' : 'C';
    return { score, rank, wavesCleared, hpLeft, mutatorMult };
  }

  public enterEndlessMode(): void {
    this.isEndless = true;
    this.runRecorded = false;
    this.status = 'playing';
    this.waveIndex = WAVES.length;
    this.waveGroupIndex = 0;
    this.waveSpawnedInGroup = 0;
    this.waveSpawnTimer = 1.5;
    this.waitingNextWave = false;
    this.betweenWaveTimer = 0;
    this.selectedId = null;

    this.awardGold(120, GAME_WIDTH * 0.5, 420, true);
    Storage.recordEndlessWave(this.mode, this.waveIndex + 1);
    audioEngine.switchMusic('amb_arena_loop', 0.9);
    audioEngine.playAltarAscendSynth(3, GAME_WIDTH * 0.5);
    this.triggerCameraZoomPunch(1.035, GAME_WIDTH * 0.5, 960);
    this.addFloatingText(
      `♾️ БЕСКОНЕЧНЫЙ РЕЖИМ · ВОЛНА ${this.waveIndex + 1}!`,
      GAME_WIDTH * 0.5,
      260,
      '#e2a3ff',
      38
    );
    this.addFloatingText('+120🪙 Бонус за вход', GAME_WIDTH * 0.5, 320, '#ffe55c', 26);
  }

  private finalizeRun(victory: boolean): void {
    if (this.runRecorded) return;
    this.runRecorded = true;
    this.status = victory ? 'victory' : 'defeat';

    if (this.isEndless && !victory) {
      const endlessWave = this.waveIndex + 1;
      Storage.recordEndlessWave(this.mode, endlessWave);
      if (this.mode === 'hard') {
        const hardRes = this.computeHardScoreAndRank(false);
        this.lastRunResult = hardRes;
        if (this.isDailyChallenge) {
          Storage.recordDailyResult(this.dailyConfig.dateKey, endlessWave, hardRes.score);
        }
      } else {
        this.lastRunResult = null;
      }
      audioEngine.switchMusic('amb_arena_waterfall', 1.0);
      audioEngine.playSfx('sfx_boss_horn', { x: GAME_WIDTH * 0.5, playbackRate: 0.72, volume: 0.95 });
      return;
    }

    const waveReached = Math.min(WAVES.length, victory ? WAVES.length : this.waveIndex + 1);

    if (this.mode === 'hard') {
      const hardRes = this.computeHardScoreAndRank(victory);
      this.lastRunResult = hardRes;
      Storage.recordRunResult({
        mode: 'hard',
        waveReached,
        victory,
        score: hardRes.score,
        rank: hardRes.rank,
      });
      if (this.isDailyChallenge) {
        Storage.recordDailyResult(this.dailyConfig.dateKey, waveReached, hardRes.score);
      }
    } else {
      this.lastRunResult = null;
      Storage.recordRunResult({
        mode: 'casual',
        waveReached,
        victory,
      });
    }

    if (victory) {
      audioEngine.switchMusic('amb_arena_loop', 1.0);
      audioEngine.playSfx('sfx_victory_fanfare', { x: GAME_WIDTH * 0.5, volume: 1.0, cooldownMs: 100 });
    } else {
      audioEngine.switchMusic('amb_arena_waterfall', 1.0);
      audioEngine.playSfx('sfx_boss_horn', { x: GAME_WIDTH * 0.5, playbackRate: 0.72, volume: 0.95 });
    }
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

  // ==================== ALTAR OF SUMMONING & ASCENSION WAVE ====================
  public upgradeAltar(): boolean {
    if (this.altarLevel >= 3) return false;
    const nextLevel = (this.altarLevel + 1) as 2 | 3;
    const cost = ALTAR_UPGRADE_COSTS[nextLevel];
    if (this.gold < cost) {
      this.addFloatingText(`Нужно ${cost}🪙 для Алтаря ${RANK_ROMAN[nextLevel]}!`, GAME_WIDTH * 0.5, 1650, '#ffd466', 26);
      audioEngine.playSfx('sfx_tile_swap', { x: GAME_WIDTH * 0.5, playbackRate: 0.75 });
      return false;
    }

    this.gold -= cost;
    this.altarLevel = nextLevel;

    const fromRank: SoloRank = nextLevel === 2 ? 1 : 2;
    const toRank: SoloRank = nextLevel === 2 ? 2 : 3;
    let promotedCount = 0;

    // Expanding golden shockwave ring & camera zoom-punch from the Altar center
    this.vfx.push({
      kind: 'shockwave_ring',
      x: GAME_WIDTH * 0.5,
      y: 960,
      color: '#ffe55c',
      secondaryColor: '#fffbe6',
      size: 1380,
      t: 0,
      duration: 0.72,
    });
    this.triggerCameraZoomPunch(1.035, GAME_WIDTH * 0.5, 960);

    // Ascension Wave: promote ALL guardians (egg / hatching / active) immediately for safety,
    // and queue visual celebrations in a crisp 60ms radial cascade from the Altar
    const toCelebrate: { guardianId: number; x: number; y: number; dist: number }[] = [];
    for (const g of this.guardians) {
      if (g.rank === fromRank) {
        g.rank = toRank;
        g.dragonId = g.element;
        g.attackAnimDuration = toRank <= 2 ? 0.48 : 0.9;
        g.pendingAttack = undefined;
        promotedCount++;

        const pos = this.getSlotPos(g.slotIndex);
        toCelebrate.push({
          guardianId: g.id,
          x: pos.x,
          y: pos.y,
          dist: Math.hypot(pos.x - GAME_WIDTH * 0.5, pos.y - 960),
        });
      }
    }
    toCelebrate.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < toCelebrate.length; i++) {
      const entry = toCelebrate[i];
      this.ascensionCascadeQueue.push({
        guardianId: entry.guardianId,
        targetRank: toRank,
        delay: i * 0.06,
        x: entry.x,
        y: entry.y,
      });
    }

    for (const m of this.activeMergeAnimations) {
      if (m.targetRank === fromRank) {
        m.targetRank = toRank;
        this.vfx.push({
          kind: 'hatch_glow',
          x: m.x,
          y: m.y - 34,
          size: 230,
          t: 0,
          duration: 0.55,
        });
      }
    }

    audioEngine.playAltarAscendSynth(nextLevel, GAME_WIDTH * 0.5);
    this.screenShake = Math.max(this.screenShake, 6);
    const waveTxt =
      promotedCount > 0
        ? `⬆️ ВОЛНА ВОЗВЫШЕНИЯ! Алтарь ${RANK_ROMAN[nextLevel]} (↑${promotedCount})`
        : `⬆️ АЛТАРЬ ПРИЗЫВА ${RANK_ROMAN[nextLevel]}!`;
    this.addFloatingText(waveTxt, GAME_WIDTH * 0.5, 440, '#ffe55c', 30);
    return true;
  }

  // ==================== SUMMON, 10-CARD PAIR BAG & BOARD-FULLNESS PITY ====================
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

  private hasAnyAvailableMerge(): boolean {
    const active = this.guardians.filter((g) => g.state === 'active' && g.rank < 7);
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        if (evaluateTwoMerge(active[i], active[j]) !== null) return true;
      }
    }
    return false;
  }

  private refillElementBag(): void {
    // 10-Card Pair Bag: 2 copies of each of the 5 elements shuffled via Fisher-Yates
    this.elementBag = [...ELEMENTS, ...ELEMENTS];
    for (let i = this.elementBag.length - 1; i > 0; i--) {
      const j = Math.floor(this.runRng() * (i + 1));
      [this.elementBag[i], this.elementBag[j]] = [this.elementBag[j], this.elementBag[i]];
    }
  }

  private pickSummonElement(): ElementType {
    const occupiedCount = this.guardians.length + this.activeMergeAnimations.length;

    // Board-fullness Pity: at >= 11/14 occupied slots with no active 2-Merge,
    // pick the element of an active unpaired guardian at the minimum active rank (1..5, fallback 6).
    if (occupiedCount >= PITY_OCCUPIED_THRESHOLD && !this.hasAnyAvailableMerge()) {
      const soloActive = this.guardians.filter((g) => g.state === 'active' && g.rank <= 5);
      const pool =
        soloActive.length > 0
          ? soloActive
          : this.guardians.filter((g) => g.state === 'active' && g.rank === 6);
      if (pool.length > 0) {
        let minRank = pool[0].rank;
        for (const g of pool) {
          if (g.rank < minRank) minRank = g.rank;
        }
        const minRankUnits = pool.filter((g) => g.rank === minRank);
        const preferred = minRankUnits.find((g) => this.isSlotCombat(g.slotIndex)) ?? minRankUnits[0];
        const pityEl = preferred.element;
        const bagIdx = this.elementBag.indexOf(pityEl);
        if (bagIdx !== -1) this.elementBag.splice(bagIdx, 1);
        return pityEl;
      }
    }

    if (this.elementBag.length === 0) {
      this.refillElementBag();
    }
    return this.elementBag.pop()!;
  }

  private rollNormalSummonRank(): SoloRank {
    if (this.altarLevel === 1) return 1;
    if (this.altarLevel === 2) return this.runRng() < 0.82 ? 2 : 3;
    return this.runRng() < 0.85 ? 3 : 4;
  }

  /**
   * Smart Mirror Egg selection for Blessed Summons & Boss Trophies:
   * Duplicates an existing unpaired guardian at `targetRank` (or lowest unpaired solo rank)
   * so it immediately forms a 2-Merge pair.
   */
  private pickMirrorElement(targetRank: SoloRank): ElementType {
    const pickUnpairedAtRank = (rank: SoloRank): ElementType | null => {
      const counts = new Map<ElementType, { count: number; onCombat: boolean }>();
      for (const g of this.guardians) {
        if (g.rank !== rank) continue;
        const prev = counts.get(g.element) ?? { count: 0, onCombat: false };
        counts.set(g.element, {
          count: prev.count + 1,
          onCombat: prev.onCombat || this.isSlotCombat(g.slotIndex),
        });
      }
      for (const m of this.activeMergeAnimations) {
        if (m.targetRank !== rank) continue;
        const prev = counts.get(m.elA) ?? { count: 0, onCombat: false };
        counts.set(m.elA, {
          count: prev.count + 1,
          onCombat: prev.onCombat || this.isSlotCombat(m.slotIndex),
        });
      }

      const unpaired = [...counts.entries()]
        .filter(([, info]) => info.count % 2 === 1)
        .sort((a, b) => {
          if (a[1].onCombat !== b[1].onCombat) return a[1].onCombat ? -1 : 1;
          return getEffectiveDps(getSoloSpec(b[0], rank)) - getEffectiveDps(getSoloSpec(a[0], rank));
        });
      return unpaired.length > 0 ? unpaired[0][0] : null;
    };

    const exact = pickUnpairedAtRank(targetRank);
    if (exact) return exact;

    for (let r = 1; r <= 5; r++) {
      const rank = r as SoloRank;
      if (rank === targetRank) continue;
      const candidate = pickUnpairedAtRank(rank);
      if (candidate) return candidate;
    }

    return this.pickSummonElement();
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
    this.welcomeToastTimer = 0;

    const blessedInterval = this.getBlessedInterval();
    const isBlessed = this.blessedCounter >= blessedInterval;
    if (isBlessed) this.blessedCounter = 0;

    const pos = this.getSlotPos(slotIndex);

    if (isBlessed) {
      let blessedRank: SoloRank;
      if (this.altarLevel === 1) {
        blessedRank = 2;
      } else if (this.altarLevel === 2) {
        blessedRank = 3;
      } else {
        this.lv3BlessedTriggerCount++;
        blessedRank = this.lv3BlessedTriggerCount % 3 === 0 ? 5 : 4;
      }

      const mirrorEl = this.pickMirrorElement(blessedRank);
      const spec = getSoloSpec(mirrorEl, blessedRank);
      this.guardians.push(this.createGuardian(mirrorEl, slotIndex, blessedRank, 'egg', mirrorEl, cost));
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
      this.addFloatingText(
        `★ ЗЕРКАЛЬНЫЙ ПРИЗЫВ: ${spec.nameRu} ${RANK_ROMAN[blessedRank]}!`,
        pos.x,
        pos.y - 95,
        '#ffe55c',
        28
      );
      return;
    }

    const el = this.pickSummonElement();
    const rank = this.rollNormalSummonRank();
    this.guardians.push(this.createGuardian(el, slotIndex, rank, 'egg', rank >= 2 ? el : undefined, cost));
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
    if (rank > this.altarLevel) {
      const spec = getSoloSpec(el, rank);
      this.addFloatingText(`✨ УДАЧА! ${spec.nameRu} ${RANK_ROMAN[rank]}!`, pos.x, pos.y - 85, ELEMENT_COLORS[el], 26);
    }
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
    if (amount <= 0) return;
    const allowedByWave = Math.max(0, MAX_HEAL_PER_WAVE - this.healedThisWave);
    if (allowedByWave <= 0) return;
    const prev = this.baseHp;
    this.baseHp = Math.min(this.baseMaxHp, this.baseHp + Math.min(amount, allowedByWave));
    const gained = this.baseHp - prev;
    if (gained > 0) {
      this.healedThisWave += gained;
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

  private updateCameraAndCinematics(rawDt: number): void {
    const clampedRawDt = Math.min(rawDt, 0.05);
    // Spring-damped camera zoom return to 1.0 (runs even during hitstop)
    if (this.cameraZoom !== 1.0 || Math.abs(this.cameraZoomVel) > 0.0001) {
      const k = 120;
      const damp = 18;
      const force = (1.0 - this.cameraZoom) * k - this.cameraZoomVel * damp;
      this.cameraZoomVel += force * clampedRawDt;
      this.cameraZoom += this.cameraZoomVel * clampedRawDt;
      if (this.cameraZoom < 1.0) {
        this.cameraZoom = 1.0;
        this.cameraZoomVel = 0;
      } else if (Math.abs(this.cameraZoom - 1.0) < 0.0004 && Math.abs(this.cameraZoomVel) < 0.004) {
        this.cameraZoom = 1.0;
        this.cameraZoomVel = 0;
      }
    }

    // Decay fullscreen white-gold awakening flash (~0.45s)
    if (this.ritualFlashAlpha > 0) {
      this.ritualFlashAlpha = Math.max(0, this.ritualFlashAlpha - rawDt * (0.82 / 0.45));
    }

    // Decay Rank VII Awakening Banner
    if (this.titanAwakenedBanner) {
      this.titanAwakenedBanner.timer += rawDt;
      if (this.titanAwakenedBanner.timer >= this.titanAwakenedBanner.duration) {
        this.titanAwakenedBanner = null;
      }
    }

    // Decay Field Reaction Combo Badge (reactionComboTimer decays with scaled dt in update())
    if (this.comboBadge) {
      this.comboBadge.timer += rawDt;
      if (this.comboBadge.timer >= this.comboBadge.duration) {
        this.comboBadge = null;
      }
    }
  }

  private update(rawDt: number): void {
    this.totalTime += rawDt;
    this.updateAmbientParticles(rawDt);
    if (this.shareToastTimer > 0) {
      this.shareToastTimer = Math.max(0, this.shareToastTimer - rawDt);
      if (this.shareToastTimer === 0) this.shareToastText = '';
    }

    if (this.status === 'victory') {
      this.victoryAnimTimer += rawDt;
      this.updateCameraAndCinematics(rawDt);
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

    if (this.status !== 'playing' || this.dragonBookOpen || this.modeModalOpen) return;

    const clampedRawDt = Math.min(rawDt, 0.05);
    this.idleTimer += rawDt;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - rawDt * 35);
    if (this.hitStopCooldown > 0) this.hitStopCooldown = Math.max(0, this.hitStopCooldown - rawDt);
    if (this.welcomeToastTimer > 0) {
      this.welcomeToastTimer = Math.max(0, this.welcomeToastTimer - rawDt);
    }
    this.updateCameraAndCinematics(rawDt);
    this.updateMicroQuests(rawDt);

    // Process cascaded 60ms Ascension Wave visuals using rawDt
    if (this.ascensionCascadeQueue.length > 0) {
      for (let i = this.ascensionCascadeQueue.length - 1; i >= 0; i--) {
        const item = this.ascensionCascadeQueue[i];
        item.delay -= rawDt;
        if (item.delay <= 0) {
          this.ascensionCascadeQueue.splice(i, 1);
          const g = this.guardians.find((cand) => cand.id === item.guardianId);
          const pos = g ? this.getSlotPos(g.slotIndex) : { x: item.x, y: item.y };
          if (g) {
            this.triggerGuardianSpring(g, 0.82, 1.24, 0.32);
          }
          this.vfx.push({
            kind: 'hatch_glow',
            x: pos.x,
            y: pos.y - 34,
            size: 230,
            t: 0,
            duration: 0.55,
          });
          this.vfx.push({
            kind: 'shockwave_ring',
            x: pos.x,
            y: pos.y - 18,
            color: '#ffe55c',
            secondaryColor: '#fffbe6',
            size: 165,
            t: 0,
            duration: 0.38,
          });
          if (this.vfx.length <= 280) {
            for (let s = 0; s < 8; s++) {
              const ang = (Math.PI * 2 * s) / 8 + Math.random() * 0.25;
              const spd = 95 + Math.random() * 110;
              this.vfx.push({
                kind: 'spark',
                x: pos.x,
                y: pos.y - 36,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 45,
                color: s % 2 === 0 ? '#ffe55c' : '#fff8d4',
                size: 7 + Math.random() * 4,
                t: 0,
                duration: 0.48 + Math.random() * 0.16,
                rotation: Math.random() * Math.PI,
                rotSpeed: (Math.random() - 0.5) * 10,
              });
            }
          }
        }
      }
    }

    // Smooth damped drag follow + velocity-based horizontal tilt
    if (this.draggingGuardian) {
      const dg = this.draggingGuardian;
      const damp = 1 - Math.exp(-24 * clampedRawDt);
      dg.visualX += (dg.x - dg.visualX) * damp;
      dg.visualY += (dg.y - dg.visualY) * damp;
      const vx = clampedRawDt > 0.0001 ? (dg.visualX - dg.lastX) / clampedRawDt : 0;
      const targetTilt = Math.max(-0.24, Math.min(0.24, vx * 0.00028));
      const tiltDamp = 1 - Math.exp(-16 * clampedRawDt);
      dg.tilt += (targetTilt - dg.tilt) * tiltDamp;
      dg.lastX = dg.visualX;
    }

    // Smoothly decay HUD gold pulse scale
    if (this.goldHudScale > 1.001) {
      this.goldHudScale += (1.0 - this.goldHudScale) * (1 - Math.exp(-14 * clampedRawDt));
    } else {
      this.goldHudScale = 1.0;
    }

    // Flying gold coins (always continue during hitstop)
    for (let i = this.goldParticles.length - 1; i >= 0; i--) {
      const c = this.goldParticles[i];
      c.t += rawDt * 1.25;
      if (c.t >= c.duration) {
        this.gold += c.amount;
        this.goldHudScale = Math.min(1.26, Math.max(this.goldHudScale, 1.22));
        this.goldParticles.splice(i, 1);
      } else {
        const trailT = (this.coinTrailTimers.get(c) ?? 0) + rawDt;
        if (trailT >= 0.032) {
          this.coinTrailTimers.set(c, 0);
          if (this.vfx.length <= 260) {
            const p = Math.min(1, c.t / c.duration);
            const omt = 1 - p;
            const cx = omt * omt * c.startX + 2 * omt * p * c.ctrlX + p * p * c.endX;
            const cy = omt * omt * c.startY + 2 * omt * p * c.ctrlY + p * p * c.endY;
            this.vfx.push({
              kind: 'trail_glow',
              x: cx,
              y: cy,
              color: '#ffd54a',
              secondaryColor: '#fff7c2',
              size: Math.max(10, c.size * 1.25),
              t: 0,
              duration: 0.24,
            });
          }
        } else {
          this.coinTrailTimers.set(c, trailT);
        }
      }
    }

    // Micro-hitstop: briefly pause combat simulation while keeping UI/drag/floating texts alive
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.t += rawDt;
        ft.y += ft.vy * rawDt;
        if (ft.t >= ft.duration) this.floatingTexts.splice(i, 1);
      }
      return;
    }

    let worldScale = 1.0;
    if (this.ritualSlowMoTimer > 0) {
      this.ritualSlowMoTimer = Math.max(0, this.ritualSlowMoTimer - rawDt);
      worldScale = 0.25;
    }

    const dt = rawDt * this.timeScale * worldScale;

    if (this.reactionComboTimer > 0) {
      this.reactionComboTimer = Math.max(0, this.reactionComboTimer - dt);
      if (this.reactionComboTimer <= 0) {
        this.reactionCombo = 0;
      }
    }

    for (let i = 0; i < this.pedestalCrackTimer.length; i++) {
      if (this.pedestalCrackTimer[i] > 0) {
        this.pedestalCrackTimer[i] = Math.max(0, this.pedestalCrackTimer[i] - dt);
      }
    }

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
        const rescueRank = this.altarLevel as SoloRank;
        this.guardians.push(
          this.createGuardian(el, rescueSlot, rescueRank, 'egg', rescueRank >= 2 ? el : undefined, BASE_SUMMON_COST)
        );
        const pos = this.getSlotPos(rescueSlot);
        this.addFloatingText('ДАР ЗАМКА!', pos.x, pos.y - 75, '#73ff9d', 28);
      }
    }

    this.updateWaves(dt);
    this.updateMergeAnimations(dt, rawDt);
    this.updateAutoMerge(clampedRawDt);
    this.updateGuardians(dt, clampedRawDt);
    this.updateBossTelegraphs(dt);
    this.updateProjectiles(dt);
    this.updateGroundPuddles(dt);
    this.updateEnemies(dt);
    this.syncBossMusic();
    this.updateVfxAndText(this.ritualSlowMoTimer > 0 ? rawDt : dt);
  }

  private completeCurrentWaveAndStartNext(isEarlyCall = false): void {
    this.waitingNextWave = false;
    this.betweenWaveTimer = 0;
    const waveNumber = this.waveIndex + 1;

    // Wave-end Interest calculated BEFORE Clear Bonus (includes coins still in flight)
    const pendingGold = this.goldParticles.reduce((sum, c) => sum + c.amount, 0);
    const interestBaseGold = this.gold + pendingGold;
    const interest = Math.min(INTEREST_CAP, Math.floor(interestBaseGold / 10));
    const chests = INTEREST_THRESHOLDS.filter((th) => interestBaseGold >= th).length;
    if (interest > 0) {
      this.gold += interest;
      this.totalInterestEarned += interest;
      this.addFloatingText(`+${interest}🪙 (% Проценты)`, GAME_WIDTH * 0.5, 335, '#ffd94a', 30);
      if (chests > 0) {
        audioEngine.playInterestChime(Math.max(1, chests), GAME_WIDTH * 0.5);
      }
    }

    const clearBonus = WAVE_CLEAR_BONUS_BASE + WAVE_CLEAR_BONUS_PER_WAVE * waveNumber;
    this.awardGold(clearBonus, GAME_WIDTH * 0.5, 420, true);
    this.addFloatingText(`+${clearBonus} ЗОЛОТА`, GAME_WIDTH * 0.5, 390, '#ffe36e', 30);

    if (isEarlyCall) {
      this.gold += EARLY_WAVE_BONUS;
      const pillCx = this.waveTelegraphRect.x + this.waveTelegraphRect.w * 0.5;
      const pillCy = this.waveTelegraphRect.y + this.waveTelegraphRect.h + 24;
      audioEngine.playSfx('sfx_guardian_place', { x: pillCx, playbackRate: 1.22, volume: 0.9 });
      this.addFloatingText(`+${EARLY_WAVE_BONUS}🪙!`, pillCx, pillCy, '#ffe55c', 32);
    }

    const yggdrasilDomain = this.getYggdrasilGlobalDomain();
    if (yggdrasilDomain) {
      if (this.baseHp < this.baseMaxHp) {
        this.healBase(yggdrasilDomain.heal, GAME_WIDTH * 0.5, 455);
        this.addFloatingText('🌿 Домен Иггдрасиля!', GAME_WIDTH * 0.5, 495, '#73ff9d', 24);
      } else {
        this.awardGold(yggdrasilDomain.fullHpGold, GAME_WIDTH * 0.5, 455, true);
        this.addFloatingText(
          `+${yggdrasilDomain.fullHpGold}🪙 (Домен Иггдрасиля)`,
          GAME_WIDTH * 0.5,
          465,
          '#73ff9d',
          26
        );
      }
    }

    this.waveIndex++;
    this.healedThisWave = 0;
    if (!this.isEndless && this.waveIndex >= WAVES.length) {
      this.finalizeRun(true);
      return;
    }
    if (this.isEndless) {
      Storage.recordEndlessWave(this.mode, this.waveIndex + 1);
    } else {
      Storage.recordWaveProgress(this.mode, this.waveIndex + 1);
    }
    this.waveGroupIndex = 0;
    this.waveSpawnedInGroup = 0;
    this.waveSpawnTimer = isEarlyCall ? 0.2 : 1.0;
    const waveBanner = this.isEndless
      ? `♾️ ВОЛНА ${this.waveIndex + 1}`
      : `ВОЛНА ${this.waveIndex + 1}/${WAVES.length}`;
    this.addFloatingText(waveBanner, GAME_WIDTH * 0.5, 335, this.isEndless ? '#e2a3ff' : '#ffe885', 46);
  }

  private updateWaves(dt: number): void {
    if (!this.isEndless && this.waveIndex >= WAVES.length) return;

    if (this.waitingNextWave) {
      if (this.enemies.length === 0) {
        this.betweenWaveTimer -= dt;
        if (this.betweenWaveTimer <= 0) {
          this.completeCurrentWaveAndStartNext(false);
        }
      }
      return;
    }

    const wave = getWaveEntries(this.waveIndex);
    const group = wave[this.waveGroupIndex];
    if (!group) {
      this.waitingNextWave = true;
      this.betweenWaveTimer = this.isEndless || this.waveIndex < WAVES.length - 1 ? 4.5 : 1.2;
      return;
    }

    const waveNumber = this.waveIndex + 1;
    const isTwinEclipseGroup =
      this.mode === 'hard' &&
      this.activeMutators.has('twin_eclipse') &&
      ((waveNumber === 6 && group.kind === 'stone_golem') ||
        (waveNumber === 12 && group.kind === 'magma_golem') ||
        (waveNumber === 18 && group.kind === 'magma_golem'));
    const effectiveCount = isTwinEclipseGroup ? group.count * 2 : group.count;

    this.waveSpawnTimer -= dt;
    if (this.waveSpawnTimer <= 0) {
      this.spawnEnemy(group.kind, group.hpScale ?? 1.0);
      this.waveSpawnedInGroup++;
      if (this.waveSpawnedInGroup >= effectiveCount) {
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
    const base = ENEMY_BASE_STATS[kind];
    let hp = Math.round(base.hp * hpScale);
    let speed = base.speed;
    const armor = base.armor;
    const baseDamage = base.baseDamage;
    const goldReward = base.goldReward;

    if (kind === 'slime') {
      audioEngine.playSfx('sfx_summon_pop', { x: pt.x, volume: 0.45, pitchJitter: 0.06, cooldownMs: 70 });
    } else if (kind === 'imp') {
      audioEngine.playSfx('sfx_summon_pop', { x: pt.x, volume: 0.5, playbackRate: 0.92, cooldownMs: 70 });
    } else if (kind === 'shield_knight') {
      audioEngine.playSfx('sfx_summon_pop', { x: pt.x, volume: 0.55, playbackRate: 0.85, cooldownMs: 70 });
    } else if (kind === 'stone_golem') {
      this.screenShake = Math.max(this.screenShake, 8);
      this.triggerCameraZoomPunch(1.032, pt.x, pt.y);
      audioEngine.playSfx('sfx_boss_horn', { x: pt.x, volume: 1.0, cooldownMs: 120 });
    } else if (kind === 'magma_golem') {
      this.screenShake = Math.max(this.screenShake, 12);
      this.triggerCameraZoomPunch(1.032, pt.x, pt.y);
      audioEngine.playSfx('sfx_boss_horn', { x: pt.x, volume: 1.0, playbackRate: 0.9, cooldownMs: 120 });
    }

    const waveNumber = this.waveIndex + 1;
    const isHard = this.mode === 'hard';
    if (isHard) {
      hp = Math.round(hp * HARD_MODE_ENEMY_HP_MULT);
      speed *= HARD_MODE_ENEMY_SPEED_MULT;
    }

    const isEliteOrBoss = kind === 'shield_knight' || kind === 'stone_golem' || kind === 'magma_golem';
    let shieldElement: ElementType | null = null;
    let shieldMaxHp = 0;
    let shieldHp = 0;
    if (isHard && waveNumber >= HARD_SHIELD_START_WAVE && isEliteOrBoss) {
      shieldElement = HARD_SHIELD_ELEMENTS[this.hardShieldCycle % HARD_SHIELD_ELEMENTS.length];
      this.hardShieldCycle++;
      shieldMaxHp = Math.round(hp * HARD_SHIELD_HP_RATIO);
      shieldHp = shieldMaxHp;
    }

    let isCommander = false;
    let commanderAura: 'haste' | 'regen' | null = null;
    if (isHard && waveNumber >= 4) {
      if (kind === 'stone_golem' || kind === 'magma_golem') {
        isCommander = true;
      } else if (kind === 'shield_knight') {
        this.hardKnightSpawnCount++;
        if (this.hardKnightSpawnCount % 3 === 1) {
          isCommander = true;
        }
      }
      if (isCommander) {
        commanderAura = this.hardCommanderCycle % 2 === 0 ? 'haste' : 'regen';
        this.hardCommanderCycle++;
      }
    }

    const enemyId = this.nextId++;
    this.enemies.push({
      id: enemyId,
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
      slowStrength: 0,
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
      bossSlamCooldown: kind === 'stone_golem' || kind === 'magma_golem' ? (isHard ? 4.5 : 6.5) : 0,
      attackingBase: false,
      transformed: kind === 'magma_golem',
      walkPhase: Math.random(),
      shieldElement,
      shieldHp,
      shieldMaxHp,
      isCommander,
      commanderAura,
      healBlockTimer: 0,
      displayHp: hp,
      displayShieldHp: shieldHp,
      squashTimer: 0,
    });
    this.getEnemyMeta(enemyId).spawnWave = waveNumber;
  }

  // ==================== 2-MERGE & SOLO / TITAN HELPERS ====================
  private getGuardianSoloSpec(g: Guardian): SoloDragonSpec | null {
    if (g.rank >= 7) return null;
    return getSoloSpec(g.element, g.rank as SoloRank);
  }

  private getGuardianTitanSpec(g: Guardian): TitanSpec | null {
    if (g.rank !== 7) return null;
    return getTitanSpec((g.titanId ?? g.dragonId ?? g.element) as TitanId);
  }

  private getGuardianDisplaySpec(g: Guardian): SoloDragonSpec | TitanSpec {
    return this.getGuardianTitanSpec(g) ?? getSoloSpec(g.element, g.rank as SoloRank);
  }

  private getGuardianElements(g: Guardian): ElementType[] {
    const titan = this.getGuardianTitanSpec(g);
    return titan ? titan.elements : [g.element];
  }

  private getGuardianCombatStats(g: Guardian): { damage: number; cooldown: number; range: number } {
    const spec = this.getGuardianDisplaySpec(g);
    const lordMult = this.isSlotCombat(g.slotIndex) ? this.getElementalLordDamageMult(g) : 1;
    const isCracked = this.isSlotCombat(g.slotIndex) && (this.pedestalCrackTimer[g.slotIndex] ?? 0) > 0;
    const crackAsMult = isCracked ? 1 - HARD_PEDESTAL_CRACK_AS_PENALTY : 1;
    return {
      damage: Math.round(spec.damage * lordMult),
      cooldown: spec.cooldown / crackAsMult,
      range: spec.range,
    };
  }

  /**
   * Computes active Road Aura / Domain damage bonuses per element from Rank 6 Archlords (+25%)
   * and Rank 7 Primordial Absolutes (+50%) positioned on Road Combat Pedestals (slots 0..7).
   * Excludes `excludeIds` so units never self-double-dip on their own aura/domain.
   */
  private getActiveLordBonuses(excludeIds?: number | Set<number>): Record<ElementType, number> {
    const bonuses: Record<ElementType, number> = {
      fire: 0,
      water: 0,
      nature: 0,
      light: 0,
      dark: 0,
    };
    const isExcluded = (id: number): boolean =>
      excludeIds === undefined
        ? false
        : typeof excludeIds === 'number'
          ? id === excludeIds
          : excludeIds.has(id);

    for (const g of this.guardians) {
      if (g.state !== 'active' || !this.isSlotCombat(g.slotIndex) || isExcluded(g.id)) continue;
      if (g.rank === 6) {
        const solo = this.getGuardianSoloSpec(g);
        const aura = solo?.roadAuraDamageBonus ?? 0;
        if (aura > bonuses[g.element]) {
          bonuses[g.element] = aura;
        }
      } else if (g.rank === 7) {
        const titan = this.getGuardianTitanSpec(g);
        if (titan?.isPrimordialAbsolute && titan.domainDamageBonus) {
          if (titan.domainDamageBonus > bonuses[titan.primaryElement]) {
            bonuses[titan.primaryElement] = titan.domainDamageBonus;
          }
        }
      }
    }
    return bonuses;
  }

  private getElementalLordDamageMult(g: Guardian): number {
    if (!this.isSlotCombat(g.slotIndex)) return 1;
    const bonuses = this.getActiveLordBonuses(g.id);
    let totalBonus = 0;
    for (const el of this.getGuardianElements(g)) {
      totalBonus += bonuses[el];
    }
    return 1 + totalBonus;
  }

  private areSlotsNeighbors(slotA: number, slotB: number, radius = 345): boolean {
    if (slotA === slotB) return false;
    const a = this.getSlotPos(slotA);
    const b = this.getSlotPos(slotB);
    return Math.hypot(a.x - b.x, a.y - b.y) <= radius;
  }

  private getNeighborHasteMult(g: Guardian): number {
    if (!this.isSlotCombat(g.slotIndex)) return 1;
    let totalNeighborBonus = 0;
    let maxGlobalBonus = 0;
    let coveredByGlobalNeighbor = false;
    for (const other of this.guardians) {
      if (other.id === g.id || other.state !== 'active') continue;
      if (!this.isSlotCombat(other.slotIndex)) continue;
      const spec = this.getGuardianDisplaySpec(other);
      const neighborRadius = 'neighborHasteRadius' in spec ? (spec.neighborHasteRadius ?? 345) : 345;
      const neighborHaste = spec.neighborHasteBonus ?? 0;
      const globalHaste = 'globalHasteBonus' in spec && spec.globalHasteBonus ? spec.globalHasteBonus : 0;
      const isNeighbor = neighborHaste > 0 && this.areSlotsNeighbors(g.slotIndex, other.slotIndex, neighborRadius);
      if (isNeighbor) {
        totalNeighborBonus += neighborHaste;
        if (globalHaste > 0) coveredByGlobalNeighbor = true;
      } else if (globalHaste > maxGlobalBonus) {
        maxGlobalBonus = globalHaste;
      }
    }
    const effectiveGlobal = coveredByGlobalNeighbor ? 0 : maxGlobalBonus;
    return 1 + Math.min(MAX_NEIGHBOR_HASTE_BONUS, totalNeighborBonus + effectiveGlobal);
  }

  private getRoadWaterControlMult(g: Guardian): number {
    if (!this.getGuardianElements(g).includes('water')) return 1;
    let bonus = 0;
    for (const other of this.guardians) {
      if (other.state !== 'active' || !this.isSlotCombat(other.slotIndex) || other.rank !== 6) continue;
      const solo = this.getGuardianSoloSpec(other);
      if (solo?.roadAuraWaterControlBonus && solo.roadAuraWaterControlBonus > bonus) {
        bonus = solo.roadAuraWaterControlBonus;
      }
    }
    return 1 + bonus;
  }

  private hasRoadNaturePoisonTrueDamage(): boolean {
    for (const g of this.guardians) {
      if (g.state !== 'active' || !this.isSlotCombat(g.slotIndex) || g.rank !== 6) continue;
      if (this.getGuardianSoloSpec(g)?.roadAuraPoisonTrueDamage) return true;
    }
    return false;
  }

  private getRoadDarkArmorPenBonus(): number {
    let bonus = 0;
    for (const g of this.guardians) {
      if (g.state !== 'active' || !this.isSlotCombat(g.slotIndex) || g.rank !== 6) continue;
      const pen = this.getGuardianSoloSpec(g)?.roadAuraDarkArmorPen ?? 0;
      if (pen > bonus) bonus = pen;
    }
    return bonus;
  }

  private getIgnisGlobalDomain(): { dps: number; ownerId?: number } {
    for (const g of this.guardians) {
      if (g.state !== 'active' || !this.isSlotCombat(g.slotIndex) || g.rank !== 7) continue;
      const titan = this.getGuardianTitanSpec(g);
      if (titan?.domainGlobalBurnDps) {
        return { dps: titan.domainGlobalBurnDps, ownerId: g.id };
      }
    }
    return { dps: 0 };
  }

  private getBoreasGlobalMinSlow(): number {
    let minSlow = 0;
    for (const g of this.guardians) {
      if (g.state !== 'active' || !this.isSlotCombat(g.slotIndex) || g.rank !== 7) continue;
      const titan = this.getGuardianTitanSpec(g);
      if (titan?.domainGlobalMinSlow && titan.domainGlobalMinSlow > minSlow) {
        minSlow = titan.domainGlobalMinSlow;
      }
    }
    return minSlow;
  }

  private getYggdrasilGlobalDomain(): { heal: number; fullHpGold: number } | null {
    for (const g of this.guardians) {
      if (g.state !== 'active' || !this.isSlotCombat(g.slotIndex) || g.rank !== 7) continue;
      const titan = this.getGuardianTitanSpec(g);
      if (titan?.domainWaveEndHeal) {
        return {
          heal: titan.domainWaveEndHeal,
          fullHpGold: titan.domainWaveEndFullHpGold ?? 25,
        };
      }
    }
    return null;
  }

  private evaluatePairInteraction(dragged: Guardian, occupant: Guardian): PairInteraction {
    const res = evaluateTwoMerge(dragged, occupant);
    if (!res) return { kind: 'swap' };
    const glow = res.targetRank === 7 && res.isHybrid ? 'dual' : 'gold';
    return { kind: 'merge_ready', participants: [dragged, occupant], result: res, glow };
  }

  private chooseTwoMergeTargetSlot(
    a: Guardian,
    b: Guardian
  ): { targetSlot: number; isCombatTarget: boolean; consumesMeadow: boolean } {
    const aCombat = this.isSlotCombat(a.slotIndex);
    const bCombat = this.isSlotCombat(b.slotIndex);
    if (aCombat && !bCombat) {
      return { targetSlot: a.slotIndex, isCombatTarget: true, consumesMeadow: true };
    }
    if (!aCombat && bCombat) {
      return { targetSlot: b.slotIndex, isCombatTarget: true, consumesMeadow: true };
    }
    return {
      targetSlot: Math.min(a.slotIndex, b.slotIndex),
      isCombatTarget: aCombat,
      consumesMeadow: false,
    };
  }

  /**
   * Smart Auto-Merge Engine (`⚡ АВТО-МЕРЖ`):
   * - Scans active solo guardians (`rank 1..5`) ONLY — NEVER auto-merges `Rank 6 + Rank 6 -> Titan VII`,
   *   protecting the player's strategic choice among the 15 Rank VII Titans!
   * - Domino cascade priority: lowest rank first (`R1 -> R2 -> ... -> R5`) so clutter clears rapidly
   *   and spawns exciting chain merges, preferring road combat pedestals as targets and consuming meadow twins first.
   */
  private findAutoMergeCandidate(): AutoMergeCandidate | null {
    const draggedId = this.draggingGuardian?.guardian.id ?? null;
    const soloActive = this.guardians.filter(
      (g) => g.state === 'active' && g.rank <= 5 && g.id !== draggedId
    );
    const candidates: {
      a: Guardian;
      b: Guardian;
      res: MergeResultInfo;
      targetSlot: number;
      consumedSlot: number;
      isCombatTarget: boolean;
      consumesMeadow: boolean;
    }[] = [];

    for (let i = 0; i < soloActive.length; i++) {
      for (let j = i + 1; j < soloActive.length; j++) {
        const res = evaluateTwoMerge(soloActive[i], soloActive[j]);
        if (!res) continue;
        const placement = this.chooseTwoMergeTargetSlot(soloActive[i], soloActive[j]);
        const consumedSlot =
          soloActive[i].slotIndex === placement.targetSlot
            ? soloActive[j].slotIndex
            : soloActive[i].slotIndex;
        candidates.push({
          a: soloActive[i],
          b: soloActive[j],
          res,
          targetSlot: placement.targetSlot,
          consumedSlot,
          isCombatTarget: placement.isCombatTarget,
          consumesMeadow: placement.consumesMeadow,
        });
      }
    }

    if (candidates.length === 0) return null;

    candidates.sort((c1, c2) => {
      if (c1.a.rank !== c2.a.rank) return c1.a.rank - c2.a.rank;
      if (c1.isCombatTarget !== c2.isCombatTarget) return c1.isCombatTarget ? -1 : 1;
      if (c1.consumesMeadow !== c2.consumesMeadow) return c1.consumesMeadow ? -1 : 1;
      return c1.targetSlot - c2.targetSlot;
    });

    const best = candidates[0];
    return {
      participants: [best.a, best.b],
      targetSlot: best.targetSlot,
      consumedSlot: best.consumedSlot,
      result: best.res,
    };
  }

  private countAvailableSoloMerges(): number {
    const soloActive = this.guardians.filter((g) => g.state === 'active' && g.rank <= 5);
    const buckets = new Map<string, number>();
    for (const g of soloActive) {
      const key = `${g.element}_${g.rank}`;
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }
    let pairs = 0;
    for (const count of buckets.values()) {
      pairs += Math.floor(count / 2);
    }
    return pairs;
  }

  private hasReadyTitanSynthesis(): boolean {
    let count = 0;
    for (const g of this.guardians) {
      if (g.state === 'active' && g.rank === 6) {
        count++;
        if (count >= 2) return true;
      }
    }
    return false;
  }

  private toggleAutoMerge(): void {
    this.autoMergeEnabled = !this.autoMergeEnabled;
    Storage.autoMergeEnabled = this.autoMergeEnabled;
    audioEngine.playUiPopSynth(this.autoMergeEnabled ? 1.24 : 0.84);

    const bx = this.mergeBtnRect.x + this.mergeBtnRect.w * 0.5;
    const by = this.mergeBtnRect.y - 22;

    if (this.autoMergeEnabled) {
      this.autoMergeCooldown = 0;
      const mergedImmediately = this.tryExecuteOneAutoMerge();
      if (!mergedImmediately) {
        this.addFloatingText('⚡ АВТО-МЕРЖ ВКЛ', bx, by, '#73ff9d', 24);
      }
    } else {
      this.autoMergeChainCount = 0;
      this.autoMergeChainResetTimer = 0;
      this.addFloatingText('АВТО-МЕРЖ ВЫКЛ', bx, by, '#d8c5a3', 22);
    }
  }

  private tryExecuteOneAutoMerge(): boolean {
    const candidate = this.findAutoMergeCandidate();
    if (!candidate) return false;

    const fromPos = this.getSlotPos(candidate.consumedSlot);
    const toPos = this.getSlotPos(candidate.targetSlot);
    this.autoMergeTethers.push({
      fromX: fromPos.x,
      fromY: fromPos.y - 26,
      toX: toPos.x,
      toY: toPos.y - 26,
      color: ELEMENT_COLORS[candidate.result.elA],
      t: 0,
      duration: 0.34,
    });

    this.autoMergeChainCount++;
    this.autoMergeChainResetTimer = 1.6;
    this.executeMerge(candidate.participants, candidate.targetSlot, candidate.result);

    if (this.autoMergeChainCount >= 2) {
      audioEngine.playComboChime(Math.min(6, this.autoMergeChainCount), toPos.x);
      this.addFloatingText(
        `⚡ КАСКАД ×${this.autoMergeChainCount}!`,
        toPos.x,
        toPos.y - 118,
        '#ffe55c',
        30
      );
    }

    this.autoMergeCooldown = 0.26;
    return true;
  }

  private updateAutoMerge(rawDt: number): void {
    const dt = Math.min(Math.max(0, rawDt), 0.05);
    for (let i = this.autoMergeTethers.length - 1; i >= 0; i--) {
      this.autoMergeTethers[i].t += dt;
      if (this.autoMergeTethers[i].t >= this.autoMergeTethers[i].duration) {
        this.autoMergeTethers.splice(i, 1);
      }
    }

    if (this.autoMergeChainResetTimer > 0) {
      this.autoMergeChainResetTimer = Math.max(0, this.autoMergeChainResetTimer - dt);
      if (this.autoMergeChainResetTimer <= 0) {
        this.autoMergeChainCount = 0;
      }
    }

    if (
      !this.autoMergeEnabled ||
      this.draggingGuardian !== null ||
      this.ritualSlowMoTimer > 0 ||
      this.dragonBookOpen ||
      this.modeModalOpen
    ) {
      return;
    }

    this.autoMergeCooldown = Math.max(0, this.autoMergeCooldown - dt);
    if (this.autoMergeCooldown <= 0) {
      this.tryExecuteOneAutoMerge();
    }
  }

  private findHintMergePair(): { fromSlot: number; toSlot: number } | null {
    const candidate = this.findAutoMergeCandidate();
    if (candidate) {
      return { fromSlot: candidate.consumedSlot, toSlot: candidate.targetSlot };
    }
    const activeRank6 = this.guardians.filter((g) => g.state === 'active' && g.rank === 6);
    if (activeRank6.length >= 2) {
      const placement = this.chooseTwoMergeTargetSlot(activeRank6[0], activeRank6[1]);
      const fromSlot =
        activeRank6[0].slotIndex === placement.targetSlot
          ? activeRank6[1].slotIndex
          : activeRank6[0].slotIndex;
      return { fromSlot, toSlot: placement.targetSlot };
    }
    return null;
  }

  private findBestFreeCombatSlot(): number {
    const priority = [3, 4, 5, 1, 2, 0, 7, 6];
    for (const slot of priority) {
      if (!this.isSlotOccupied(slot)) return slot;
    }
    return -1;
  }

  private completeFtue(fx?: number, fy?: number): void {
    if (this.ftueStep === 'done') return;
    this.ftueStep = 'done';
    this.welcomeToastTimer = 0;
    Storage.markFtueCompleted();
    audioEngine.playUiPopSynth(1.25);
    const sx = fx ?? GAME_WIDTH * 0.5;
    const sy = fy ?? 540;
    if (this.vfx.length < 300) {
      for (let i = 0; i < 10; i++) {
        const ang = (Math.PI * 2 * i) / 10 + Math.random() * 0.25;
        const spd = 95 + Math.random() * 115;
        this.vfx.push({
          kind: 'spark',
          x: sx,
          y: sy - 24,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          color: i % 2 === 0 ? '#ffe55c' : '#73ff9d',
          size: 7 + Math.random() * 4,
          t: 0,
          duration: 0.5 + Math.random() * 0.16,
          rotation: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 10,
        });
      }
    }
    this.addFloatingText('✨ Отлично! В бой!', GAME_WIDTH * 0.5, 420, '#ffe885', 30);
  }

  private getMicroQuestPillRect(): Rect {
    if (this.waitingNextWave && (this.isEndless || this.waveIndex < WAVES.length - 1)) {
      return { x: 18, y: 252, w: 422, h: 56 };
    }
    return { x: 18, y: 168, w: 396, h: 60 };
  }

  private updateMicroQuests(rawDt: number): void {
    if (this.questTransitionTimer > 0) {
      this.questTransitionTimer = Math.max(0, this.questTransitionTimer - rawDt);
    }
    if (this.questPillDoneFade > 0) {
      this.questPillDoneFade = Math.max(0, this.questPillDoneFade - rawDt);
    }
    if (this.questCompleteToast) {
      this.questCompleteToast.timer += rawDt;
      if (this.questCompleteToast.timer >= this.questCompleteToast.duration) {
        this.questCompleteToast = null;
      }
    }

    for (let i = 0; i < MICRO_QUESTS.length; i++) {
      const def = MICRO_QUESTS[i];
      const state = this.microQuests[i];
      if (!state) continue;

      if ((state.flashTimer ?? 0) > 0) {
        state.flashTimer = Math.max(0, (state.flashTimer ?? 0) - rawDt);
      }

      if (state.rewarded) continue;

      let satisfied = false;
      if (def.id === 'wing_r3') {
        satisfied = this.guardians.some((g) => g.rank >= 3);
      } else if (def.id === 'altar_lv2') {
        satisfied = this.altarLevel >= 2;
      } else if (def.id === 'titan_r7') {
        satisfied = this.guardians.some((g) => g.rank === 7);
      }

      if (satisfied) {
        state.completed = true;
        state.rewarded = true;
        state.flashTimer = 1.15;
        this.questTransitionTimer = 1.15;

        const qr = this.getMicroQuestPillRect();
        const px = qr.x + qr.w * 0.5;
        const py = qr.y + qr.h * 0.5;

        this.awardGold(def.rewardGold, px, py, true);
        audioEngine.playQuestCompleteSynth();

        const burstColors = ['#ffe55c', '#73ff9d', '#fff8d4', '#ffaa3b'];
        if (this.vfx.length < 280) {
          for (let c = 0; c < 12; c++) {
            const ang = (Math.PI * 2 * c) / 12 + Math.random() * 0.2;
            const spd = 90 + Math.random() * 145;
            this.vfx.push({
              kind: c % 2 === 0 ? 'confetti' : 'spark',
              x: px,
              y: py,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 50,
              color: burstColors[c % burstColors.length],
              size: c % 2 === 0 ? 10 + Math.random() * 4 : 7 + Math.random() * 3,
              t: 0,
              duration: 0.72 + Math.random() * 0.25,
              rotation: Math.random() * Math.PI,
              rotSpeed: (Math.random() - 0.5) * 12,
            });
          }
        }

        this.questCompleteToast = {
          title: def.title,
          reward: def.rewardGold,
          timer: 0,
          duration: 2.0,
        };

        if (this.microQuests.every((q) => q.rewarded)) {
          this.questPillDoneFade = 2.6;
        }
      }
    }
  }

  private executeMerge(participants: Guardian[], targetSlot: number, res: MergeResultInfo): void {
    Storage.recordMerge();
    this.welcomeToastTimer = 0;
    if (this.ftueStep === 'summon' || this.ftueStep === 'merge') {
      this.ftueStep = 'position';
    }
    const targetPos = this.getSlotPos(targetSlot);
    const totalInvested = participants.reduce((sum, g) => sum + g.investedGold, 0);
    const removeIds = new Set(participants.map((g) => g.id));
    for (const id of removeIds) {
      this.animScaleVel.delete(id);
    }
    this.guardians = this.guardians.filter((g) => !removeIds.has(g.id));
    this.selectedId = null;

    const isTitanRitual = res.targetRank === 7;
    const duration =
      res.targetRank === 7
        ? 1.65
        : res.targetRank === 2
          ? 0.68
          : res.targetRank === 3
            ? 1.12
            : 0.94;
    if (isTitanRitual) {
      this.ritualSlowMoTimer = Math.max(this.ritualSlowMoTimer, 0.55);
    }

    this.activeMergeAnimations.push({
      id: this.nextId++,
      slotIndex: targetSlot,
      mergeKey: res.mergeKey,
      resultDragonId: res.dragonId as TitanId,
      targetRank: res.targetRank,
      elA: res.elA,
      elB: res.elB,
      investedGold: totalInvested,
      isTitanRitual,
      t: 0,
      duration,
      peakFlashTriggered: false,
      x: targetPos.x,
      y: targetPos.y,
    });

    audioEngine.playSfx('sfx_merge_evolve', { x: targetPos.x, volume: 1.0, cooldownMs: 70 });
    const ringColor = res.titanSpec
      ? res.titanSpec.color
      : (res.soloSpec?.color ?? ELEMENT_COLORS[res.elA]);
    this.vfx.push({
      kind: 'ring',
      x: targetPos.x,
      y: targetPos.y - 25,
      color: ringColor,
      size: isTitanRitual ? 220 : 155,
      t: 0,
      duration: isTitanRitual ? 0.65 : 0.55,
    });
  }

  private triggerTransmutationCatalyst(): void {
    // Emergency deadlock breaker at 14/14 when zero 2-merges exist across active Ranks 1..5
    for (const rank of [1, 2, 3, 4, 5] as const) {
      const atRank = this.guardians.filter((g) => g.state === 'active' && g.rank === rank);
      if (atRank.length >= 2) {
        const target = atRank[0];
        const victim = atRank.find((g) => g.id !== target.id && g.element !== target.element);
        if (victim) {
          victim.element = target.element;
          victim.dragonId = rank >= 2 ? target.element : undefined;
          const pos = this.getSlotPos(victim.slotIndex);
          this.vfx.push({ kind: 'hatch_glow', x: pos.x, y: pos.y - 30, size: 220, t: 0, duration: 0.5 });
          this.addFloatingText('✨ ТРАНСМУТАЦИЯ!', pos.x, pos.y - 90, '#ffe55c', 30);
          audioEngine.playSfx('sfx_guardian_aura_chord', { x: pos.x, volume: 0.9 });
          return;
        }
      }
    }
  }

  private getDismissRefund(g: Guardian): number {
    return Math.max(15, Math.round(g.investedGold * this.getDismissRefundRate()));
  }

  private dismissGuardian(g: Guardian): void {
    const idx = this.guardians.indexOf(g);
    if (idx === -1) return;
    const pos = this.getSlotPos(g.slotIndex);
    this.animScaleVel.delete(g.id);
    this.guardians.splice(idx, 1);
    if (this.selectedId === g.id) {
      this.selectedId = null;
    }

    const refund = this.getDismissRefund(g);
    audioEngine.playSfx('sfx_guardian_drag', { x: pos.x, playbackRate: 0.85, volume: 0.8 });
    this.awardGold(refund, pos.x, pos.y - 30, true);
    this.addFloatingText(`+${refund} ЗОЛОТА`, pos.x, pos.y - 80, '#ffe48a', 30);
  }

  private updateMergeAnimations(worldDt: number, rawDt: number): void {
    this.ritualSparkTimer = Math.max(0, this.ritualSparkTimer - rawDt);
    let spawnRitualSparksNow = false;
    if (this.ritualSparkTimer <= 0 && this.activeMergeAnimations.some((m) => m.isTitanRitual && !m.peakFlashTriggered)) {
      this.ritualSparkTimer = 0.032;
      spawnRitualSparksNow = true;
    }

    for (let i = this.activeMergeAnimations.length - 1; i >= 0; i--) {
      const m = this.activeMergeAnimations[i];
      m.t += m.isTitanRitual ? rawDt : worldDt;
      const progress = m.t / m.duration;
      const frameIdx = Math.min(17, Math.floor(progress * 18));

      // Inward-spiraling elemental sparks toward the Rank VII ritual core
      if (m.isTitanRitual && !m.peakFlashTriggered && spawnRitualSparksNow && this.vfx.length <= 260) {
        const titanSpec = getTitanSpec(m.resultDragonId);
        const centerX = m.x;
        const centerY = m.y - 36;
        for (let s = 0; s < 2; s++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 130 + Math.random() * 65;
          const sx = centerX + Math.cos(ang) * dist;
          const sy = centerY + Math.sin(ang) * dist;
          const dur = 0.36 + Math.random() * 0.08;
          // Inward radial velocity + subtle tangential swirl
          const inSpeed = dist / dur;
          const swirlSpeed = 140;
          const vx = -Math.cos(ang) * inSpeed - Math.sin(ang) * swirlSpeed;
          const vy = -Math.sin(ang) * inSpeed + Math.cos(ang) * swirlSpeed;
          this.vfx.push({
            kind: 'spark',
            x: sx,
            y: sy,
            vx,
            vy,
            color: s === 0 ? titanSpec.color : (titanSpec.secondaryColor ?? '#ffe55c'),
            size: 7 + Math.random() * 5,
            t: 0,
            duration: dur,
            rotation: ang,
            rotSpeed: 8,
          });
        }
      }

      const peakTriggered =
        m.targetRank === 2 ? progress >= 0.56 : progress >= 6 / 18 || frameIdx >= 6;
      if (peakTriggered && !m.peakFlashTriggered) {
        m.peakFlashTriggered = true;

        if (m.isTitanRitual) {
          const titanSpec = getTitanSpec(m.resultDragonId);
          this.screenShake = Math.max(this.screenShake, 18);
          this.ritualFlashAlpha = 0.82;
          this.triggerCameraZoomPunch(1.05, m.x, m.y);
          audioEngine.playTitanAwakeningSynth(m.x);
          this.vfx.push({
            kind: 'shockwave_ring',
            x: m.x,
            y: m.y - 32,
            color: '#ffe55c',
            secondaryColor: '#fffbe6',
            size: 980,
            t: 0,
            duration: 0.78,
          });
          this.vfx.push({
            kind: 'god_ray',
            x: m.x,
            y: m.y - 36,
            color: titanSpec.color,
            secondaryColor: titanSpec.secondaryColor ?? '#ffe55c',
            size: 460,
            t: 0,
            duration: 0.85,
            rotation: Math.random() * Math.PI * 0.5,
          });
          this.vfx.push({
            kind: 'ring',
            x: m.x,
            y: m.y - 32,
            color: '#ffe55c',
            size: 460,
            t: 0,
            duration: 0.65,
          });
          this.vfx.push({
            kind: 'hatch_glow',
            x: m.x,
            y: m.y - 46,
            size: 380,
            t: 0,
            duration: 0.58,
          });

          // Rank VII Awakening Shockwave: push all active enemies backward 55px & stun 0.8s
          for (const e of this.enemies) {
            if (!this.isEnemyAlive(e)) continue;
            e.pathDist = Math.max(0, e.pathDist - 55);
            const pt = this.spline.getPointAtDistance(e.pathDist);
            e.x = pt.x;
            e.y = pt.y;
            if (pt.dx < -0.05) e.flipX = true;
            else if (pt.dx > 0.05) e.flipX = false;
            e.stunTimer = Math.max(e.stunTimer, 0.8);
          }
        } else {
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
      }

      if (m.t >= m.duration) {
        this.activeMergeAnimations.splice(i, 1);
        if (m.targetRank === 7) {
          const titanSpec = getTitanSpec(m.resultDragonId);
          const newGuardian = this.createGuardian(
            titanSpec.primaryElement,
            m.slotIndex,
            7,
            'active',
            titanSpec.id,
            m.investedGold
          );
          this.triggerGuardianSpring(newGuardian, 0.76, 1.3, 0.36);
          this.guardians.push(newGuardian);
          this.titanAwakenedBanner = {
            nameRu: titanSpec.nameRu,
            color: titanSpec.color,
            secondaryColor: titanSpec.secondaryColor ?? '#ffe55c',
            timer: 0,
            duration: 2.2,
          };
          this.addFloatingText(`✦ ${titanSpec.nameRu}!`, m.x, m.y - 135, titanSpec.color, 36);

          const isNew = Storage.unlockTitan(m.resultDragonId);
          if (isNew) {
            this.gold += CODEX_FIRST_DISCOVERY_BONUS;
            this.addFloatingText(
              `НОВЫЙ ТИТАН! +${CODEX_FIRST_DISCOVERY_BONUS}🪙`,
              m.x,
              m.y - 190,
              '#ffe55c',
              32
            );
          }
        } else {
          const soloSpec = getSoloSpec(m.elA, m.targetRank as SoloRank);
          const newGuardian = this.createGuardian(
            soloSpec.element,
            m.slotIndex,
            m.targetRank,
            'active',
            soloSpec.element,
            m.investedGold
          );
          this.triggerGuardianSpring(newGuardian, 0.76, 1.3, 0.36);
          this.guardians.push(newGuardian);
          this.addFloatingText(
            `${soloSpec.nameRu} ${RANK_ROMAN[m.targetRank]}!`,
            m.x,
            m.y - 125,
            soloSpec.color,
            34
          );
        }
      }
    }
  }

  private getEnemyMeta(enemyId: number): EnemyCombatMeta {
    let meta = this.enemyCombatMeta.get(enemyId);
    if (!meta) {
      meta = { brittleBonus: 0 };
      this.enemyCombatMeta.set(enemyId, meta);
    }
    return meta;
  }

  private creditGuardianDamage(sourceGuardianId: number | undefined, amount: number): void {
    if (sourceGuardianId === undefined || amount <= 0) return;
    const src = this.guardians.find((g) => g.id === sourceGuardianId);
    if (src) {
      src.totalDamageDealt = (src.totalDamageDealt ?? 0) + amount;
    }
  }

  private applyBrittle(e: Enemy, duration: number, bonus: number): void {
    e.brittleTimer = Math.max(e.brittleTimer ?? 0, duration);
    const meta = this.getEnemyMeta(e.id);
    meta.brittleBonus = Math.max(meta.brittleBonus, bonus);
  }

  private checkAbyssalShatter(e: Enemy): void {
    if (!this.isEnemyAlive(e)) return;
    if ((e.abyssMarkTimer ?? 0) > 0 && ((e.shockTimer ?? 0) > 0 || e.freezeTimer > 0)) {
      const alreadyActive = (e.shatterTimer ?? 0) > 0;
      e.shatterTimer = 4.0;
      if (!alreadyActive) {
        this.addFloatingText('РАСКОЛ!', e.x, e.y - 88, '#d48cff', 28);
        this.registerFieldReaction('РАСКОЛ', '#d48cff', e.x, e.y - 50);
        this.vfx.push({ kind: 'ring', x: e.x, y: e.y, color: '#d48cff', size: 95, t: 0, duration: 0.35 });
      }
    }
  }

  private pushEnemyBack(e: Enemy, dist: number): void {
    if (dist <= 0) return;
    e.pathDist = Math.max(0, e.pathDist - dist);
    const pt = this.spline.getPointAtDistance(e.pathDist);
    e.x = pt.x;
    e.y = pt.y;
    if (pt.dx < -0.05) e.flipX = true;
    else if (pt.dx > 0.05) e.flipX = false;
  }

  private pushGroundPuddle(puddle: GroundPuddle): void {
    if (puddle.blocksRegen && puddle.sourceGuardianId !== undefined) {
      let existingCount = 0;
      let oldestIdx = -1;
      for (let i = 0; i < this.groundPuddles.length; i++) {
        const cur = this.groundPuddles[i];
        if (cur.blocksRegen && cur.sourceGuardianId === puddle.sourceGuardianId) {
          existingCount++;
          if (oldestIdx === -1) oldestIdx = i;
        }
      }
      while (existingCount >= MAX_SHADOWFLAME_LAKES_PER_GUARDIAN && oldestIdx !== -1) {
        this.groundPuddles.splice(oldestIdx, 1);
        existingCount--;
        oldestIdx = this.groundPuddles.findIndex(
          (cur) => cur.blocksRegen && cur.sourceGuardianId === puddle.sourceGuardianId
        );
      }
    }
    this.groundPuddles.push(puddle);
  }

  private updateGroundPuddles(dt: number): void {
    const roadDarkPen = this.getRoadDarkArmorPenBonus();
    for (let i = this.groundPuddles.length - 1; i >= 0; i--) {
      const p = this.groundPuddles[i];
      p.t += dt;
      if (p.t >= p.duration) {
        this.groundPuddles.splice(i, 1);
        continue;
      }
      const pen = p.isTrueDamage ? 1.0 : roadDarkPen;
      const puddleEl = p.element ?? 'fire';
      for (const e of [...this.enemies]) {
        if (!this.isEnemyAlive(e)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= p.radius) {
          if (p.blocksRegen) {
            e.healBlockTimer = Math.max(e.healBlockTimer ?? 0, 0.5);
          }
          if (!p.isTrueDamage && puddleEl === 'fire') {
            e.burnTimer = Math.max(e.burnTimer, 0.4);
            const eMeta = this.getEnemyMeta(e.id);
            if (eMeta.burnOwnerId === undefined && p.sourceGuardianId !== undefined) {
              eMeta.burnOwnerId = p.sourceGuardianId;
            }
          }
          const armorMult = p.isTrueDamage ? 1.0 : 1 - e.armor * (1 - pen);
          const tickDmg = p.dps * armorMult * dt;
          this.applyTickDamageToEnemy(e, tickDmg, puddleEl, p.sourceGuardianId);
        }
      }
    }
  }

  private applyTickDamageToEnemy(
    enemy: Enemy,
    rawTickDmg: number,
    element: ElementType,
    sourceGuardianId?: number
  ): boolean {
    if (!this.isEnemyAlive(enemy) || rawTickDmg <= 0) return false;

    let tickDmg = rawTickDmg;
    if ((enemy.shieldHp ?? 0) > 0 && enemy.shieldElement) {
      const shieldEl = enemy.shieldElement;
      if (element === shieldEl) {
        tickDmg *= 1 - HARD_SHIELD_SAME_ELEMENT_RESIST;
      }
      const absorbed = Math.min(enemy.shieldHp!, tickDmg);
      enemy.shieldHp = Math.max(0, enemy.shieldHp! - absorbed);
      tickDmg -= absorbed;
      this.creditGuardianDamage(sourceGuardianId, absorbed);

      if (enemy.shieldHp <= 0) {
        enemy.shieldHp = 0;
        enemy.shieldElement = null;
        this.vfx.push({
          kind: 'ring',
          x: enemy.x,
          y: enemy.y - 20,
          color: ELEMENT_COLORS[shieldEl],
          size: 95,
          t: 0,
          duration: 0.32,
        });
      }
    }

    if (tickDmg <= 0) return false;

    const prevHp = enemy.hp;
    const hpActual = Math.max(0, Math.min(prevHp, tickDmg));
    enemy.hp -= tickDmg;
    this.creditGuardianDamage(sourceGuardianId, hpActual);
    if ((enemy.abyssMarkTimer ?? 0) > 0 && hpActual > 0) {
      const share = this.enemyCombatMeta.get(enemy.id)?.abyssMarkShare ?? 0.15;
      enemy.abyssMarkDamage = (enemy.abyssMarkDamage ?? 0) + hpActual * share;
    }

    if (enemy.hp <= 0) {
      this.triggerEnemyDeath(enemy, element);
      return true;
    }
    return false;
  }

  private updateGuardians(dt: number, rawDt = dt): void {
    const springDt = Math.min(rawDt, 0.035);
    const arcDt = Math.min(rawDt, 0.05);
    const stiffness = 220;
    const damping = 16;

    for (const g of this.guardians) {
      g.idlePhase += getIdleStepDt(rawDt, this.timeScale, this.isSlotCombat(g.slotIndex));
      if (g.recoil > 0) g.recoil = Math.max(0, g.recoil - dt * 6);
      if (g.attackAnimTimer > 0) g.attackAnimTimer = Math.max(0, g.attackAnimTimer - dt);
      if (g.stunTimer > 0) g.stunTimer = Math.max(0, g.stunTimer - dt);

      if (g.swapArc) {
        g.swapArc.t += arcDt;
        if (g.swapArc.t >= g.swapArc.duration) {
          g.swapArc = undefined;
          this.triggerGuardianSpring(g, 1.18, 0.84);
        }
      }

      if ((g.spawnPopTimer ?? 0) > 0) {
        g.spawnPopTimer = Math.max(0, (g.spawnPopTimer ?? 0) - springDt);
      }

      if (g.attackAnimTimer > 0 || Boolean(g.swapArc) || (g.spawnPopTimer ?? 0) > 0) {
        g.idleBlend = 0;
      } else {
        g.idleBlend = Math.min(1, (g.idleBlend ?? 1) + Math.min(rawDt, 0.05) / 0.35);
      }

      const sx = g.animScaleX ?? 1;
      const sy = g.animScaleY ?? 1;
      let vel = this.animScaleVel.get(g.id);
      if (
        Math.abs(sx - 1) > 0.001 ||
        Math.abs(sy - 1) > 0.001 ||
        (vel && (Math.abs(vel.vx) > 0.001 || Math.abs(vel.vy) > 0.001))
      ) {
        if (!vel) {
          vel = { vx: 0, vy: 0 };
          this.animScaleVel.set(g.id, vel);
        }
        const ax = (1 - sx) * stiffness - vel.vx * damping;
        const ay = (1 - sy) * stiffness - vel.vy * damping;
        vel.vx += ax * springDt;
        vel.vy += ay * springDt;
        const nextX = Math.max(0.55, Math.min(1.55, sx + vel.vx * springDt));
        const nextY = Math.max(0.55, Math.min(1.55, sy + vel.vy * springDt));
        if (
          Math.abs(nextX - 1) < 0.001 &&
          Math.abs(nextY - 1) < 0.001 &&
          Math.abs(vel.vx) < 0.01 &&
          Math.abs(vel.vy) < 0.01
        ) {
          g.animScaleX = 1;
          g.animScaleY = 1;
          this.animScaleVel.delete(g.id);
        } else {
          g.animScaleX = nextX;
          g.animScaleY = nextY;
        }
      }

      if (g.state === 'active') {
        const blink = nextBlinkState(
          g.blinkTimer,
          g.blinkRemaining,
          rawDt,
          Boolean(g.doubleBlinkQueued),
          g.rank >= 3 ? 0.16 : 0.14
        );
        g.blinkTimer = blink.blinkTimer;
        g.blinkRemaining = blink.blinkRemaining;
        g.doubleBlinkQueued = blink.doubleBlinkQueued;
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
          this.triggerGuardianSpring(g, 0.78, 1.28, 0.34);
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
          const soloSpec = this.getGuardianSoloSpec(g);
          if (g.rank === 1 && soloSpec?.healOnHatch) {
            this.healBase(soloSpec.healOnHatch, pos.x, pos.y - 60);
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
            this.fireGuardianAttackForSpec(g, pos.x, pos.y, target, stats.damage);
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
          if (g.rank <= 2) {
            const atkDur = Math.min(0.48, effectiveCooldown * 0.85);
            g.attackAnimDuration = atkDur;
            g.attackAnimTimer = atkDur;
            g.pendingAttack = { targetId: best.id, damage, delay: atkDur * (5 / 8) };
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

  private applyDirectAttackHit(
    enemy: Enemy,
    baseDamage: number,
    element: ElementType,
    armorPen: number,
    sourceGuardianId: number | undefined,
    opts: DirectHitOptions
  ): void {
    if (!this.isEnemyAlive(enemy)) return;

    const isBoss = enemy.kind === 'stone_golem' || enemy.kind === 'magma_golem';
    if (opts.armorShredPerHit) {
      enemy.armor = Math.max(0, enemy.armor - opts.armorShredPerHit);
    }

    const wasChilled = enemy.slowTimer > 0 || (enemy.chillStacks ?? 0) > 0;
    const hadPoisonBeforeHit = enemy.poisonTimer > 0 && enemy.poisonDps > 0;
    const preHitPoisonDps = enemy.poisonDps;
    const preHitPoisonStacks = Math.max(1, enemy.poisonStacks ?? 1);
    const preHitHpRatio = enemy.hp / enemy.maxHp;

    let dmg = baseDamage;
    if (opts.bossBonusMult && isBoss) dmg *= opts.bossBonusMult;

    let effCritMult = opts.critMult && opts.critMult > 1 ? opts.critMult : 1.0;
    let effCritChance = opts.critChance ?? 0;
    if ((enemy.shockTimer ?? 0) > 0) {
      const shockBonus = this.enemyCombatMeta.get(enemy.id)?.shockCritBonus ?? 0.15;
      effCritChance += shockBonus;
      effCritMult = Math.max(effCritMult, 1.5);
    }

    const isGuaranteed =
      (opts.guaranteedCritHighHp !== undefined && preHitHpRatio > opts.guaranteedCritHighHp) ||
      (opts.guaranteedCritLowHp !== undefined && preHitHpRatio < opts.guaranteedCritLowHp);
    const isDarkJudgment =
      opts.executeHpThreshold !== undefined && preHitHpRatio < opts.executeHpThreshold;

    let isCrit = false;
    if (isDarkJudgment) {
      dmg *= opts.executeCritMult ?? 1.6;
      isCrit = true;
    } else if (isGuaranteed || (effCritChance > 0 && effCritMult > 1 && Math.random() < effCritChance)) {
      dmg *= effCritMult;
      isCrit = true;
    }

    if ((enemy.brittleTimer ?? 0) > 0) {
      const meta = this.getEnemyMeta(enemy.id);
      const bBonus = meta.brittleBonus > 0 ? meta.brittleBonus : 0.25;
      dmg *= 1 + bBonus;
      enemy.brittleTimer = 0;
      meta.brittleBonus = 0;
    }

    // Apply DoT/death-trigger statuses before damageEnemy so lethal hits still trigger Spore Explosion,
    // Wildfire VII chain explosions, and Nightshade VII poison spread on death.
    if (opts.burnDps && opts.burnDuration) {
      enemy.burnTimer = Math.max(enemy.burnTimer, opts.burnDuration);
      const meta = this.getEnemyMeta(enemy.id);
      if (opts.burnDps >= enemy.burnDps) {
        enemy.burnDps = opts.burnDps;
        meta.burnOwnerId = sourceGuardianId;
      } else if (meta.burnOwnerId === undefined) {
        meta.burnOwnerId = sourceGuardianId;
      }
      if (opts.maxBurnRank) {
        enemy.maxBurnRank = Math.max(enemy.maxBurnRank ?? 1, opts.maxBurnRank);
      }
    }

    if (opts.poisonDps && opts.poisonDuration) {
      const maxStacks = opts.poisonMaxStacks ?? 3;
      enemy.poisonStacks = Math.min(maxStacks, (enemy.poisonStacks ?? 0) + 1);
      enemy.poisonTimer = Math.max(enemy.poisonTimer, opts.poisonDuration);
      const meta = this.getEnemyMeta(enemy.id);
      if (opts.poisonDps >= enemy.poisonDps) {
        enemy.poisonDps = opts.poisonDps;
        meta.poisonOwnerId = sourceGuardianId;
        meta.poisonArmorPen = armorPen;
      } else if (meta.poisonOwnerId === undefined) {
        meta.poisonOwnerId = sourceGuardianId;
      }
      if (opts.poisonTrueDamage) meta.poisonTrueDamage = true;
      if (opts.poisonLowHpMult) {
        enemy.poisonLowHpDouble = true;
        meta.poisonLowHpThreshold = opts.poisonLowHpThreshold ?? 0.5;
        meta.poisonLowHpMult = opts.poisonLowHpMult;
      }
      if (opts.poisonSpreadOnDeath) meta.poisonSpreadOnDeath = true;
    }

    if (opts.wildfireDetonateDamage) {
      enemy.wildfireDetonateDamage = Math.max(enemy.wildfireDetonateDamage, opts.wildfireDetonateDamage);
      const meta = this.getEnemyMeta(enemy.id);
      if (opts.wildfireDetonateRadius) {
        meta.wildfireDetonateRadius = Math.max(meta.wildfireDetonateRadius ?? 0, opts.wildfireDetonateRadius);
      }
      if (opts.wildfireSpreadsStatuses) meta.wildfireSpreadsStatuses = true;
    }

    this.damageEnemy(enemy, Math.round(dmg), element, armorPen, opts.triggerRecoil ?? true, sourceGuardianId, {
      autoThermalShock: opts.autoThermalShock,
      allowThermalShockShatter: opts.allowThermalShockShatter ?? true,
      isCrit,
    });

    if (isCrit) {
      this.triggerHitStop(0.038);
      if (!isDarkJudgment) {
        this.addFloatingText('КРИТ!', enemy.x, enemy.y - 78, '#ffeb6b', 26);
      }
    }

    if (isDarkJudgment && (enemy.abyssMarkDamage ?? 0) > 0 && this.isEnemyAlive(enemy)) {
      const markBurst = Math.round(enemy.abyssMarkDamage ?? 0);
      enemy.abyssMarkDamage = 0;
      this.addFloatingText(`💀 ПРИГОВОР -${markBurst}`, enemy.x, enemy.y - 96, '#e2a3ff', 28);
      this.damageEnemy(enemy, markBurst, 'dark', 1.0, true, sourceGuardianId, {
        skipAbyssAccum: true,
        skipThermalShock: true,
      });
    }

    if (
      opts.allowRotBurst &&
      element === 'dark' &&
      hadPoisonBeforeHit &&
      (enemy.rotBurstCooldown ?? 0) <= 0 &&
      this.isEnemyAlive(enemy)
    ) {
      const rotBurst = Math.round(
        2.0 * preHitPoisonDps * preHitPoisonStacks * this.getReactionComboMult()
      );
      if (rotBurst > 0) {
        enemy.rotBurstCooldown = ROT_BURST_COOLDOWN;
        this.addFloatingText(`☠️ РАСПАД -${rotBurst}`, enemy.x, enemy.y - 68, '#b05cff', 24);
        this.registerFieldReaction('РАСПАД', '#b05cff', enemy.x, enemy.y - 50);
        this.damageEnemy(enemy, rotBurst, 'dark', armorPen, false, sourceGuardianId, {
          skipAbyssAccum: true,
          skipThermalShock: true,
        });
      }
    }

    if (opts.domainExecuteHpThreshold !== undefined && this.isEnemyAlive(enemy)) {
      const execThresh = isBoss ? (opts.domainExecuteBossHpThreshold ?? 0.06) : opts.domainExecuteHpThreshold;
      if (enemy.hp / enemy.maxHp < execThresh) {
        const execDmg = Math.max(1, Math.ceil(enemy.hp));
        this.addFloatingText('☠️ КАЗНЬ!', enemy.x, enemy.y - 92, '#ff6bff', 30);
        this.vfx.push({ kind: 'ring', x: enemy.x, y: enemy.y, color: '#b05cff', size: 110, t: 0, duration: 0.35 });
        this.damageEnemy(enemy, execDmg, 'dark', 1.0, true, sourceGuardianId, {
          skipAbyssAccum: true,
          skipThermalShock: true,
          bypassShield: true,
        });
      }
    }

    if (!this.isEnemyAlive(enemy)) return;

    if (
      opts.poisonDps &&
      opts.poisonDuration &&
      opts.rootPoisonStacks &&
      (enemy.poisonStacks ?? 0) >= opts.rootPoisonStacks &&
      (enemy.rootCooldown ?? 0) <= 0
    ) {
      enemy.rootTimer = Math.max(enemy.rootTimer ?? 0, opts.rootDuration ?? 0.8);
      enemy.rootCooldown = opts.rootCooldown ?? 4.0;
      this.addFloatingText('🌿 КОРНИ!', enemy.x, enemy.y - 68, '#73ff9d', 24);
    }

    if (opts.slowDuration && opts.slowStrength) {
      enemy.slowTimer = Math.max(enemy.slowTimer, opts.slowDuration);
      enemy.slowStrength = Math.max(enemy.slowStrength, opts.slowStrength);
      enemy.chillStacks = (enemy.chillStacks ?? 0) + 1;
    }

    if (opts.freezeDuration && ((opts.freezeChance ?? 1) >= 1 || Math.random() < (opts.freezeChance ?? 1))) {
      if (isBoss) {
        const bossFreezeCd = opts.freezeBossCooldown ?? BOSS_FREEZE_COOLDOWN;
        if ((enemy.freezeBossCooldown ?? 0) <= 0) {
          enemy.freezeTimer = Math.max(enemy.freezeTimer, opts.freezeDuration);
          enemy.freezeBossCooldown = bossFreezeCd;
        } else if ((enemy.bossCcImmuneToastCd ?? 0) <= 0) {
          enemy.bossCcImmuneToastCd = 1.4;
          this.addFloatingText('🛡️ УСТОЙЧ.', enemy.x, enemy.y - 72, '#b8d4ff', 18);
        }
      } else {
        enemy.freezeTimer = Math.max(enemy.freezeTimer, opts.freezeDuration);
      }
    }

    if (opts.crystallizeEveryNHits && wasChilled) {
      enemy.waterHitCount = (enemy.waterHitCount ?? 0) + 1;
      if (enemy.waterHitCount % opts.crystallizeEveryNHits === 0) {
        if (!isBoss || (enemy.freezeBossCooldown ?? 0) <= 0) {
          enemy.freezeTimer = Math.max(enemy.freezeTimer, opts.crystallizeFreezeDur ?? 0.95);
          if (isBoss) enemy.freezeBossCooldown = BOSS_FREEZE_COOLDOWN;
        } else if ((enemy.bossCcImmuneToastCd ?? 0) <= 0) {
          enemy.bossCcImmuneToastCd = 1.4;
          this.addFloatingText('🛡️ УСТОЙЧ.', enemy.x, enemy.y - 72, '#b8d4ff', 18);
        }
        this.applyBrittle(enemy, opts.crystallizeBrittleDur ?? 2.6, opts.crystallizeBrittleBonus ?? 0.25);
        this.addFloatingText('❄️ КРИСТАЛЛ!', enemy.x, enemy.y - 78, '#9be7ff', 24);
      }
    }

    if (opts.brittleDuration) {
      this.applyBrittle(enemy, opts.brittleDuration, opts.brittleBonus ?? 0.25);
    }

    if (opts.shockDuration) {
      enemy.shockTimer = Math.max(enemy.shockTimer ?? 0, opts.shockDuration);
      if (opts.shockCritBonus !== undefined) {
        const meta = this.getEnemyMeta(enemy.id);
        meta.shockCritBonus = Math.max(meta.shockCritBonus ?? 0, opts.shockCritBonus);
      }
    }

    if (opts.abyssMarkDuration) {
      enemy.abyssMarkTimer = Math.max(enemy.abyssMarkTimer ?? 0, opts.abyssMarkDuration);
      const meta = this.getEnemyMeta(enemy.id);
      meta.abyssMarkShare = Math.max(meta.abyssMarkShare ?? 0, opts.abyssMarkShare ?? 0.15);
      if (sourceGuardianId !== undefined) meta.abyssMarkOwnerId = sourceGuardianId;
    }

    if (opts.forceRootDuration) {
      enemy.rootTimer = Math.max(enemy.rootTimer ?? 0, opts.forceRootDuration);
    }

    if (opts.stunDuration) {
      enemy.stunTimer = Math.max(enemy.stunTimer, opts.stunDuration);
    }

    const pullDist = isBoss
      ? opts.pullBackBossDist !== undefined
        ? opts.pullBackBossDist
        : (opts.pullBackDist ?? 0)
      : (opts.pullBackDist ?? 0);
    if (pullDist > 0) {
      if (isBoss) {
        if ((enemy.pullBackBossCooldown ?? 0) <= 0) {
          this.pushEnemyBack(enemy, pullDist);
          enemy.pullBackBossCooldown = BOSS_PULLBACK_COOLDOWN;
        } else if ((enemy.bossCcImmuneToastCd ?? 0) <= 0) {
          enemy.bossCcImmuneToastCd = 1.4;
          this.addFloatingText('🛡️ УСТОЙЧ.', enemy.x, enemy.y - 72, '#b8d4ff', 18);
        }
      } else {
        this.pushEnemyBack(enemy, pullDist);
      }
    }

    this.checkAbyssalShatter(enemy);
  }

  private buildHitOptionsFromSpec(
    spec: SoloDragonSpec | TitanSpec,
    rank: DragonRank,
    controlMult: number,
    isLagoonWash = false
  ): DirectHitOptions {
    const isTitan = rank === 7;
    const titan = isTitan ? (spec as TitanSpec) : null;
    const solo = !isTitan ? (spec as SoloDragonSpec) : null;
    const primaryEl: ElementType = titan ? titan.primaryElement : (solo as SoloDragonSpec).element;

    return {
      triggerRecoil: rank >= 2,
      bossBonusMult: spec.bossBonusMult,
      critChance: titan?.critChance,
      critMult: titan?.critMult,
      guaranteedCritHighHp: titan?.guaranteedCritHighHp,
      guaranteedCritLowHp: titan?.guaranteedCritLowHp,
      executeHpThreshold: solo?.executeHpThreshold,
      executeCritMult: solo?.executeCritMult,
      domainExecuteHpThreshold: titan?.domainExecuteHpThreshold,
      domainExecuteBossHpThreshold: titan?.domainExecuteBossHpThreshold,
      autoThermalShock: titan?.autoThermalShock,
      armorShredPerHit: titan?.armorShredPerHit,
      allowThermalShockShatter: true,
      allowRotBurst: primaryEl === 'dark' || titan?.attackStyle === 'abyssal_vortex',
      abyssMarkDuration: solo?.abyssMarkDuration,
      abyssMarkShare: solo?.abyssMarkShare,
      burnDps: spec.burnDps,
      burnDuration: spec.burnDuration,
      maxBurnRank: spec.burnDps ? rank : undefined,
      poisonDps: spec.poisonDps,
      poisonDuration: spec.poisonDuration,
      poisonMaxStacks: solo?.poisonMaxStacks ?? 3,
      poisonTrueDamage: titan?.poisonTrueDamage,
      poisonLowHpThreshold: titan?.poisonLowHpThreshold,
      poisonLowHpMult: titan?.poisonLowHpMult,
      poisonSpreadOnDeath: titan?.poisonSpreadOnDeath,
      wildfireDetonateDamage: titan?.wildfireDetonateDamage,
      wildfireDetonateRadius: titan?.wildfireDetonateRadius,
      wildfireSpreadsStatuses: titan?.wildfireSpreadsStatuses,
      slowStrength: spec.slowStrength,
      slowDuration: spec.slowDuration ? spec.slowDuration * controlMult : undefined,
      freezeChance: titan?.freezeChance,
      freezeDuration: titan?.freezeDuration ? titan.freezeDuration * controlMult : undefined,
      freezeBossCooldown: titan?.freezeBossCooldown,
      crystallizeEveryNHits: solo?.crystallizeEveryNHits,
      crystallizeFreezeDur: solo?.crystallizeFreezeDur ? solo.crystallizeFreezeDur * controlMult : undefined,
      crystallizeBrittleDur: solo?.crystallizeBrittleDur,
      crystallizeBrittleBonus: solo?.crystallizeBrittleBonus,
      brittleDuration: titan?.brittleDuration,
      brittleBonus: titan?.brittleBonus,
      shockDuration: solo?.shockDuration,
      shockCritBonus: solo?.shockCritBonus,
      rootPoisonStacks: solo?.rootPoisonStacks,
      rootDuration: solo?.rootDuration,
      rootCooldown: solo?.rootCooldown,
      pullBackDist: titan
        ? titan.attackStyle === 'lagoon_vortex'
          ? isLagoonWash
            ? (titan.pullBackDist ?? 32)
            : 0
          : titan.pullBackDist
        : undefined,
      pullBackBossDist: titan?.pullBackBossDist,
    };
  }

  private fireGuardianAttackForSpec(
    g: Guardian,
    padX: number,
    padY: number,
    target: Enemy,
    damage: number
  ): void {
    const spec = this.getGuardianDisplaySpec(g);
    const primaryEl: ElementType = 'primaryElement' in spec ? spec.primaryElement : spec.element;
    const secondaryEl: ElementType | undefined = 'secondaryElement' in spec ? spec.secondaryElement : undefined;
    const mouthX = padX + (g.flipX ? -54 : 54);
    const mouthY = padY - 46;
    const controlMult = this.getRoadWaterControlMult(g);
    const roadDarkPen = this.getRoadDarkArmorPenBonus();
    const armorPen = Math.min(1.0, (spec.armorPenetration ?? 0) + roadDarkPen);
    const lordMult = this.isSlotCombat(g.slotIndex) ? this.getElementalLordDamageMult(g) : 1;

    g.shotsFired++;
    this.triggerGuardianSpring(g, 1.12, 0.9);

    if (spec.healEveryNShots && g.shotsFired % spec.healEveryNShots === 0) {
      this.healBase(1, mouthX, mouthY - 24);
    }

    if ('goldEveryNShots' in spec && spec.goldEveryNShots && g.shotsFired % spec.goldEveryNShots === 0) {
      const goldAmt = spec.goldEveryNShotsAmount ?? 15;
      this.awardGold(goldAmt, mouthX, mouthY - 24, true);
      this.addFloatingText(`+${goldAmt}🪙`, mouthX, mouthY - 58, '#ffe55c', 26);
    }

    if ('puddleEveryNShots' in spec && spec.puddleEveryNShots && g.shotsFired % spec.puddleEveryNShots === 0) {
      this.pushGroundPuddle({
        x: target.x,
        y: target.y,
        radius: spec.puddleRadius ?? 95,
        dps: spec.puddleDps ?? 75,
        t: 0,
        duration: spec.puddleDuration ?? 2.4,
        color: spec.color,
        secondaryColor: spec.secondaryColor,
        sourceGuardianId: g.id,
        element: primaryEl,
        isTrueDamage: false,
        blocksRegen: false,
      });
    }

    const isLagoonWash = spec.attackStyle === 'lagoon_vortex' && Boolean(spec.healEveryNShots && g.shotsFired % spec.healEveryNShots === 0);
    const hitOpts = this.buildHitOptionsFromSpec(spec, g.rank, controlMult, isLagoonWash);
    const isUltShot = Boolean(spec.ultEveryNShots && g.shotsFired % spec.ultEveryNShots === 0);

    // ==================== RANK 6 & RANK 7 ULTIMATES ====================
    if (isUltShot) {
      // 1. Fire R6 Ult: Meteor Cataclysm (x1.75 in 190px + detonate remaining Burn)
      if (g.rank === 6 && 'ultDetonatesBurn' in spec && spec.ultDetonatesBurn) {
        const ultRadius = spec.ultAoeRadius ?? 190;
        const ultDmg = Math.round(damage * (spec.ultBonusMult ?? 1.75));
        audioEngine.playSfx('sfx_explosion_impact', { x: target.x, volume: 1.0, playbackRate: 0.85, cooldownMs: 55 });
        this.screenShake = Math.max(this.screenShake, 7);
        this.triggerHitStop(0.048);
        this.vfx.push({ kind: 'explosion_fire', x: target.x, y: target.y, size: ultRadius * 1.1, t: 0, duration: 0.45 });
        this.vfx.push({ kind: 'ring', x: target.x, y: target.y, color: '#ffaa3b', size: ultRadius, t: 0, duration: 0.42 });
        this.addFloatingText('☄️ КАТАКЛИЗМ!', target.x, target.y - 88, '#ffd466', 28);

        for (const e of [...this.enemies]) {
          if (!this.isEnemyAlive(e) || Math.hypot(e.x - target.x, e.y - target.y) > ultRadius) continue;
          if (e.burnTimer > 0 && e.burnDps > 0) {
            const detonateDmg = Math.max(1, Math.round(e.burnDps * e.burnTimer));
            e.burnTimer = 0;
            e.burnDps = 0;
            this.damageEnemy(e, detonateDmg, 'fire', 1.0, false, g.id, { skipThermalShock: true });
          }
          if (this.isEnemyAlive(e)) {
            this.applyDirectAttackHit(e, ultDmg, 'fire', armorPen, g.id, hitOpts);
          }
        }
        return;
      }

      // 2. Ignis VII Ult: 3 Meteors (1800 AoE) + Lava Craters (3.5s, 140 DPS)
      if (g.rank === 7 && 'ultMeteorCount' in spec && spec.ultMeteorCount) {
        const ultRadius = spec.ultAoeRadius ?? 180;
        const meteorDmg = Math.round((spec.ultMeteorDamage ?? 1050) * lordMult);
        const aliveSorted = this.enemies
          .filter((e) => this.isEnemyAlive(e))
          .sort((a, b) => b.pathDist - a.pathDist);
        const meteorPoints: Vec2[] = [];
        for (const cand of aliveSorted) {
          if (meteorPoints.every((pt) => Math.hypot(cand.x - pt.x, cand.y - pt.y) >= 110)) {
            meteorPoints.push({ x: cand.x, y: cand.y });
            if (meteorPoints.length >= spec.ultMeteorCount) break;
          }
        }
        const fallbackOffsets = [0, -100, 100];
        let fbIdx = 0;
        while (meteorPoints.length < spec.ultMeteorCount) {
          const d = Math.max(
            0,
            Math.min(this.spline.totalLength - 20, target.pathDist + fallbackOffsets[fbIdx % fallbackOffsets.length])
          );
          const pt = this.spline.getPointAtDistance(d);
          meteorPoints.push({ x: pt.x, y: pt.y });
          fbIdx++;
        }

        audioEngine.playSfx('sfx_explosion_impact', { x: target.x, volume: 1.0, playbackRate: 0.78, cooldownMs: 55 });
        this.screenShake = Math.max(this.screenShake, 10);
        this.triggerHitStop(0.048);
        this.addFloatingText('☄️ МЕТЕОРЫ ИГНИСА!', target.x, target.y - 96, '#ffd147', 30);

        const hitByMeteor = new Set<number>();
        for (const mp of meteorPoints) {
          this.vfx.push({ kind: 'explosion_fire', x: mp.x, y: mp.y, size: ultRadius, t: 0, duration: 0.48 });
          this.vfx.push({ kind: 'ring', x: mp.x, y: mp.y, color: '#ffd147', size: ultRadius, t: 0, duration: 0.45 });
          this.pushGroundPuddle({
            x: mp.x,
            y: mp.y,
            radius: ultRadius,
            dps: spec.ultCraterDps ?? 90,
            t: 0,
            duration: spec.ultCraterDuration ?? 3.5,
            color: spec.color,
            secondaryColor: spec.secondaryColor,
            sourceGuardianId: g.id,
            element: 'fire',
            isTrueDamage: false,
            blocksRegen: false,
          });
          for (const e of [...this.enemies]) {
            if (this.isEnemyAlive(e) && Math.hypot(e.x - mp.x, e.y - mp.y) <= ultRadius) {
              const effMeteorDmg = hitByMeteor.has(e.id) ? Math.round(meteorDmg * 0.4) : meteorDmg;
              hitByMeteor.add(e.id);
              this.applyDirectAttackHit(e, effMeteorDmg, 'fire', armorPen, g.id, hitOpts);
            }
          }
        }
        return;
      }

      // 3. Water R6 Ult: Absolute Zero (225px ring, freeze normal 1.4s, boss 60% slow + brittle 3.2s)
      if (g.rank === 6 && 'ultFreezeDuration' in spec && spec.ultFreezeDuration) {
        const ultRadius = spec.ultAoeRadius ?? 225;
        audioEngine.playSfx('sfx_frost_breath', { x: target.x, volume: 1.0, playbackRate: 0.85, cooldownMs: 55 });
        this.triggerHitStop(0.048);
        this.vfx.push({ kind: 'splash_water', x: target.x, y: target.y, size: ultRadius * 0.9, t: 0, duration: 0.45 });
        this.vfx.push({ kind: 'ring', x: target.x, y: target.y, color: '#9be7ff', size: ultRadius, t: 0, duration: 0.48 });
        this.addFloatingText('❄️ АБСОЛЮТНЫЙ НОЛЬ!', target.x, target.y - 88, '#9be7ff', 28);

        for (const e of [...this.enemies]) {
          if (!this.isEnemyAlive(e) || Math.hypot(e.x - target.x, e.y - target.y) > ultRadius) continue;
          const isBoss = e.kind === 'stone_golem' || e.kind === 'magma_golem';
          this.applyDirectAttackHit(e, damage, 'water', armorPen, g.id, {
            ...hitOpts,
            slowStrength: isBoss
              ? Math.max(spec.slowStrength ?? 0.58, spec.ultBossSlowStrength ?? 0.6)
              : (spec.slowStrength ?? 0.58),
            slowDuration: (spec.slowDuration ?? 3.2) * controlMult,
            freezeChance: isBoss ? 0 : 1.0,
            freezeDuration: isBoss ? 0 : spec.ultFreezeDuration * controlMult,
            brittleDuration: spec.ultBrittleDuration ?? 3.2,
            brittleBonus: 0.25,
          });
        }
        return;
      }

      // 4. Boreas VII Ult: Global Map Freeze (1.5s, bosses 0.75s) + brittle +35%
      if (g.rank === 7 && 'ultGlobalFreezeDuration' in spec && spec.ultGlobalFreezeDuration) {
        audioEngine.playSfx('sfx_frost_breath', { x: GAME_WIDTH * 0.5, volume: 1.0, playbackRate: 0.76, cooldownMs: 55 });
        this.triggerHitStop(0.048);
        this.vfx.push({ kind: 'ring', x: padX, y: padY - 24, color: '#9be7ff', size: 680, t: 0, duration: 0.55 });
        this.addFloatingText('❄️ ВЕЧНАЯ МЕРЗЛОТА!', GAME_WIDTH * 0.5, 420, '#c7f5ff', 32);

        const frostRadius = spec.aoeRadius ?? 170;
        for (const e of [...this.enemies]) {
          if (!this.isEnemyAlive(e)) continue;
          const isBoss = e.kind === 'stone_golem' || e.kind === 'magma_golem';
          const fDur =
            (isBoss ? (spec.ultGlobalFreezeBossDuration ?? 0.75) : spec.ultGlobalFreezeDuration) * controlMult;
          const inPrimaryAoe = Math.hypot(e.x - target.x, e.y - target.y) <= frostRadius;
          if (inPrimaryAoe) {
            this.applyDirectAttackHit(e, damage, 'water', armorPen, g.id, {
              ...hitOpts,
              freezeChance: 1.0,
              freezeDuration: fDur,
              brittleDuration: spec.brittleDuration ?? 3.2,
              brittleBonus: spec.ultBrittleBonus ?? 0.35,
            });
          } else {
            e.slowTimer = Math.max(e.slowTimer, (spec.slowDuration ?? 3.5) * controlMult);
            e.slowStrength = Math.max(e.slowStrength, spec.slowStrength ?? 0.6);
            e.chillStacks = (e.chillStacks ?? 0) + 1;
            e.freezeTimer = Math.max(e.freezeTimer, fDur);
            this.applyBrittle(e, spec.brittleDuration ?? 3.2, spec.ultBrittleBonus ?? 0.35);
            this.checkAbyssalShatter(e);
          }
        }
        return;
      }

      // 5. Nature R6 Ult: Bloom of Life (6 targets x1.5 + root 1.15s + +1 HP)
      if (g.rank === 6 && 'ultTargets' in spec && spec.ultTargets && spec.ultRootDuration) {
        const stats = this.getGuardianCombatStats(g);
        const bloomTargets = this.enemies
          .filter((e) => this.isEnemyAlive(e) && Math.hypot(e.x - padX, e.y - (padY - 30)) <= stats.range)
          .sort((a, b) => b.pathDist - a.pathDist)
          .slice(0, spec.ultTargets);
        const ultDmg = Math.round(damage * (spec.ultBonusMult ?? 1.5));
        audioEngine.playSfx('sfx_guardian_aura_chord', { x: mouthX, volume: 0.9, cooldownMs: 55 });
        this.triggerHitStop(0.048);
        this.addFloatingText('🌸 ЦВЕТЕНИЕ ЖИЗНИ!', mouthX, mouthY - 40, '#9dff73', 28);
        for (const e of bloomTargets) {
          this.vfx.push({ kind: 'ring', x: e.x, y: e.y, color: '#73ff9d', size: 80, t: 0, duration: 0.38 });
          this.applyDirectAttackHit(e, ultDmg, 'nature', armorPen, g.id, {
            ...hitOpts,
            forceRootDuration: spec.ultRootDuration,
          });
        }
        if (spec.ultHealBase) {
          this.healBase(spec.ultHealBase, mouthX, mouthY - 24);
        }
        return;
      }

      // 6. Yggdrasil VII Ult: Root up to 8 leading enemies (1.6s) + burst poison stacks (then still fire thorns)
      if (g.rank === 7 && 'ultRootTargets' in spec && spec.ultRootTargets) {
        const rootTargets = this.enemies
          .filter((e) => this.isEnemyAlive(e))
          .sort((a, b) => b.pathDist - a.pathDist)
          .slice(0, spec.ultRootTargets);
        this.triggerHitStop(0.048);
        this.addFloatingText('🌳 ГНЕВ ИГГДРАСИЛЯ!', mouthX, mouthY - 42, '#9dff73', 28);
        for (const e of rootTargets) {
          e.rootTimer = Math.max(e.rootTimer ?? 0, spec.ultRootDuration ?? 1.6);
          this.vfx.push({ kind: 'ring', x: e.x, y: e.y, color: '#42d65c', size: 95, t: 0, duration: 0.4 });
          if (spec.ultBurstsPoisonStacks && e.poisonTimer > 0 && e.poisonDps > 0) {
            const burstDmg = Math.max(1, Math.round(e.poisonDps * Math.max(1, e.poisonStacks ?? 1)));
            this.addFloatingText(`☠️ -${burstDmg}`, e.x, e.y - 72, '#9dff73', 24);
            this.damageEnemy(e, burstDmg, 'nature', 1.0, true, g.id);
          }
        }
      }

      // 7. Helios VII Ult: Sky Beam 850 dmg to ALL enemies + Shock 3.0s (then still fire chain)
      if (g.rank === 7 && 'ultGlobalDamage' in spec && spec.ultGlobalDamage) {
        const skyDmg = Math.round(spec.ultGlobalDamage * lordMult);
        audioEngine.playSfx('sfx_chain_lightning', { x: GAME_WIDTH * 0.5, volume: 1.0, playbackRate: 0.88, cooldownMs: 55 });
        this.triggerHitStop(0.048);
        this.addFloatingText('☀️ СОЛНЕЧНЫЙ ЗЕНИТ!', GAME_WIDTH * 0.5, 420, '#ffd94a', 32);
        let beamCount = 0;
        for (const e of [...this.enemies]) {
          if (!this.isEnemyAlive(e)) continue;
          if (beamCount < 14) {
            this.vfx.push({
              kind: 'beam_sunbloom',
              x: e.x,
              y: e.y - 260,
              targetX: e.x,
              targetY: e.y,
              color: '#fff6a6',
              secondaryColor: '#ffd94a',
              size: 12,
              t: 0,
              duration: 0.3,
            });
            beamCount++;
          }
          this.applyDirectAttackHit(e, skyDmg, 'light', roadDarkPen, g.id, {
            triggerRecoil: true,
            shockDuration: spec.ultShockDuration ?? 3.0,
          });
        }
      }
    }

    // ==================== STANDARD & SUPER-HYBRID ATTACK STYLES ====================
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
      this.vfx.push({ kind: 'explosion_fire', x: target.x, y: target.y, size: 125, t: 0, duration: 0.36 });
      const radius = spec.aoeRadius ?? 130;
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= radius) {
          this.applyDirectAttackHit(e, damage, 'fire', armorPen, g.id, hitOpts);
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
      const radius = spec.aoeRadius ?? 120;
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= radius) {
          this.applyDirectAttackHit(e, damage, 'water', armorPen, g.id, hitOpts);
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
      const radius = spec.aoeRadius ?? 160;
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= radius) {
          this.applyDirectAttackHit(e, damage, 'fire', armorPen, g.id, hitOpts);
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
        size: (spec.aoeRadius ?? 160) * 1.15,
        t: 0,
        duration: 0.45,
      });
      if (isLagoonWash) {
        this.addFloatingText('🌊 ПРИЛИВ!', target.x, target.y - 78, '#2fd0c8', 26);
      }
      const radius = spec.aoeRadius ?? 160;
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= radius) {
          this.applyDirectAttackHit(e, damage, isAbyss ? 'dark' : 'water', armorPen, g.id, hitOpts);
        }
      }
      return;
    }

    if (spec.attackStyle === 'sunbloom_ray') {
      audioEngine.playSfx('sfx_chain_lightning', { x: mouthX, playbackRate: 1.28, volume: 0.62, cooldownMs: 55 });
      const stats = this.getGuardianCombatStats(g);
      const dx = target.x - mouthX;
      const dy = target.y - mouthY;
      const len = Math.max(1, Math.hypot(dx, dy));
      const ux = dx / len;
      const uy = dy / len;
      const rayLen = Math.max(stats.range + 40, len + 55);
      const endX = mouthX + ux * rayLen;
      const endY = mouthY + uy * rayLen;

      this.vfx.push({
        kind: 'beam_sunbloom',
        x: mouthX,
        y: mouthY,
        targetX: endX,
        targetY: endY,
        color: '#63e26c',
        secondaryColor: '#ffe259',
        size: 12,
        t: 0,
        duration: 0.26,
      });

      for (const e of [...this.enemies]) {
        if (!this.isEnemyAlive(e)) continue;
        const ex = e.x - mouthX;
        const ey = e.y - mouthY;
        const proj = Math.max(0, Math.min(rayLen, ex * ux + ey * uy));
        const cx = mouthX + ux * proj;
        const cy = mouthY + uy * proj;
        if (Math.hypot(e.x - cx, e.y - cy) <= 56) {
          this.applyDirectAttackHit(e, damage, 'nature', armorPen, g.id, hitOpts);
        }
      }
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

      const isLightUlt =
        isUltShot && g.rank === 6 && 'ultChainNoDecay' in spec && Boolean(spec.ultChainNoDecay);
      if (isLightUlt) {
        this.triggerHitStop(0.048);
        this.addFloatingText('⚡ НЕБЕСНЫЙ СУД!', target.x, target.y - 88, '#fff6a6', 28);
      }

      let totalTargets =
        isLightUlt && 'ultTargets' in spec && spec.ultTargets
          ? spec.ultTargets
          : (spec.chainTargets ?? 2);
      let jumpRadius = 'chainJumpRadius' in spec ? (spec.chainJumpRadius ?? 260) : 260;
      const jumpFactor = isLightUlt ? 1.0 : (spec.chainJumpFactor ?? 0.85);

      let superconductTriggered = false;
      const canSuperconduct = primaryEl === 'light';
      const checkSuperconduct = (e: Enemy) => {
        if (canSuperconduct && !superconductTriggered && (e.slowTimer > 0 || e.freezeTimer > 0)) {
          superconductTriggered = true;
          totalTargets += 2;
          jumpRadius = Math.max(jumpRadius, 360);
          this.addFloatingText('СВЕРХПРОВОДНИК!', e.x, e.y - 82, '#7ef0ff', 26);
          this.registerFieldReaction('СВЕРХПРОВОДНИК', '#7ef0ff', e.x, e.y - 50);
        }
      };

      const hitList: Enemy[] = [target];
      const hitIds = new Set<number>([target.id]);
      checkSuperconduct(target);
      let curr: Enemy = target;

      for (let j = 1; j < totalTargets; j++) {
        let next: Enemy | null = null;
        let bestD = jumpRadius;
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
        checkSuperconduct(next);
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

      this.vfx.push({
        kind: 'light_chain',
        x: mouthX,
        y: mouthY,
        points: pts,
        color: chainColor,
        size: g.rank >= 3 ? 9 : 5,
        t: 0,
        duration: 0.28,
      });

      if (spec.attackStyle === 'solar_chain') {
        const expRadius = ('chainExplosionRadius' in spec ? spec.chainExplosionRadius : undefined) ?? 120;
        hitList.forEach((chainPoint, idx) => {
          const falloff = Math.pow(jumpFactor, idx);
          const pointDmg = Math.round(damage * falloff);
          const cx = chainPoint.x;
          const cy = chainPoint.y;
          this.vfx.push({ kind: 'explosion_fire', x: cx, y: cy, size: expRadius, t: 0, duration: 0.34 });
          for (const near of [...this.enemies]) {
            if (this.isEnemyAlive(near) && Math.hypot(near.x - cx, near.y - cy) <= expRadius) {
              this.applyDirectAttackHit(near, pointDmg, 'fire', armorPen, g.id, hitOpts);
            }
          }
        });
      } else {
        hitList.forEach((e, idx) => {
          const falloff = Math.pow(jumpFactor, idx);
          const stunDur = idx === 0 && isLightUlt && 'ultStunDuration' in spec ? spec.ultStunDuration : undefined;
          this.applyDirectAttackHit(e, damage * falloff, primaryEl, armorPen, g.id, {
            ...hitOpts,
            stunDuration: stunDur,
          });
        });
      }
      return;
    }

    if (
      spec.attackStyle === 'multi_thorn' ||
      spec.attackStyle === 'triple_thorn' ||
      spec.attackStyle === 'nightshade_thorn'
    ) {
      audioEngine.playSfx('sfx_tile_swap', { x: mouthX, volume: 0.55, playbackRate: 1.22, cooldownMs: 55 });
      const stats = this.getGuardianCombatStats(g);
      const shots = spec.shotsPerAttack ?? 2;
      const candidates = this.enemies
        .filter((e) => this.isEnemyAlive(e) && Math.hypot(e.x - padX, e.y - (padY - 30)) <= stats.range)
        .sort((a, b) => b.pathDist - a.pathDist);
      for (let s = 0; s < shots; s++) {
        const offset = (s - (shots - 1) * 0.5) * 12;
        const shotTarget = candidates[s] ?? target;
        this.spawnSpecProjectile(
          spec,
          g.rank,
          g.id,
          primaryEl,
          secondaryEl,
          mouthX + offset,
          mouthY + offset * 0.6,
          shotTarget,
          damage,
          controlMult,
          roadDarkPen,
          lordMult,
          false
        );
      }
      return;
    }

    audioEngine.playSfx('sfx_fireball_cast', { x: mouthX, volume: g.rank >= 2 ? 0.75 : 0.55, cooldownMs: 55 });
    const isDarkUlt = isUltShot && spec.attackStyle === 'dark_orb';
    this.spawnSpecProjectile(
      spec,
      g.rank,
      g.id,
      primaryEl,
      secondaryEl,
      mouthX,
      mouthY,
      target,
      damage,
      controlMult,
      roadDarkPen,
      lordMult,
      isDarkUlt
    );
  }

  private spawnSpecProjectile(
    spec: SoloDragonSpec | TitanSpec,
    rank: DragonRank,
    sourceGuardianId: number,
    primaryEl: ElementType,
    secondaryEl: ElementType | undefined,
    sx: number,
    sy: number,
    target: Enemy,
    damage: number,
    controlMult: number,
    roadDarkPen: number,
    lordMult: number,
    isUltimate: boolean
  ): void {
    const dx = target.x - sx;
    const dy = target.y - sy;
    const len = Math.max(1, Math.hypot(dx, dy));
    const speed =
      spec.attackStyle === 'thorn' ||
      spec.attackStyle === 'multi_thorn' ||
      spec.attackStyle === 'triple_thorn' ||
      spec.attackStyle === 'nightshade_thorn'
        ? 720
        : 600;

    const isTitan = rank === 7;
    const titan = isTitan ? (spec as TitanSpec) : null;
    const solo = !isTitan ? (spec as SoloDragonSpec) : null;
    const id = this.nextId++;

    this.projectiles.push({
      id,
      element: primaryEl,
      secondaryElement: secondaryEl,
      dragonId: 'id' in spec ? spec.id : primaryEl,
      titanId: 'id' in spec ? spec.id : undefined,
      sourceGuardianId,
      rank,
      x: sx,
      y: sy,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      speed,
      targetId: target.id,
      damage,
      aoeRadius: 'aoeRadius' in spec ? (spec.aoeRadius ?? 0) : 0,
      slowDuration: spec.slowDuration ? spec.slowDuration * controlMult : 0,
      slowStrength: spec.slowStrength ?? 0,
      freezeChance: 'freezeChance' in spec ? (spec.freezeChance ?? 0) : 0,
      freezeDuration: 'freezeDuration' in spec && spec.freezeDuration ? spec.freezeDuration * controlMult : 0,
      burnDps: spec.burnDps ?? 0,
      burnDuration: spec.burnDuration ?? 0,
      poisonDps: spec.poisonDps ?? 0,
      poisonDuration: spec.poisonDuration ?? 0,
      poisonLowHpDouble: Boolean(titan?.poisonLowHpMult),
      wildfireDetonateDamage: titan?.wildfireDetonateDamage ?? 0,
      armorPenetration: Math.min(1.0, (spec.armorPenetration ?? 0) + roadDarkPen),
      armoredBonusMult: 1.0,
      armorMultGolem: spec.bossBonusMult ?? 1.0,
      pullBackDist: titan?.pullBackDist ?? 0,
      puddleDuration: spec.puddleDuration ?? 0,
      puddleDps: spec.puddleDps ?? 0,
      puddleRadius: spec.puddleRadius ?? 0,
      critChance: titan?.critChance ?? 0,
      critMult: titan?.critMult ?? 1.0,
      rotation: Math.atan2(dy, dx),
      life: 2.6,
      isUltimate,
      maxBurnRank: spec.burnDps ? rank : undefined,
      poisonMaxStacks: solo?.poisonMaxStacks ?? 3,
      executeHpThreshold: solo?.executeHpThreshold,
      executeCritMult: solo?.executeCritMult,
      rootCooldown: solo?.rootCooldown,
      rootDuration: solo?.rootDuration,
      rootPoisonStacks: solo?.rootPoisonStacks,
    });

    this.projectileCombatMeta.set(id, {
      controlMult,
      lordMult,
      abyssMarkDuration: solo?.abyssMarkDuration,
      abyssMarkShare: solo?.abyssMarkShare,
      shockCritBonus: solo?.shockCritBonus,
      poisonTrueDamage: titan?.poisonTrueDamage,
      poisonLowHpThreshold: titan?.poisonLowHpThreshold,
      poisonLowHpMult: titan?.poisonLowHpMult,
      poisonSpreadOnDeath: titan?.poisonSpreadOnDeath,
      wildfireDetonateRadius: titan?.wildfireDetonateRadius,
      wildfireSpreadsStatuses: titan?.wildfireSpreadsStatuses,
      puddleTrueDamage: titan?.puddleTrueDamage,
      puddleBlocksRegen: titan?.puddleBlocksRegen,
      puddleColor: spec.color,
      puddleSecondaryColor: spec.secondaryColor,
      pullBackBossDist: titan?.pullBackBossDist,
      domainExecuteHpThreshold: titan?.domainExecuteHpThreshold,
      domainExecuteBossHpThreshold: titan?.domainExecuteBossHpThreshold,
      ultBonusMult: solo?.ultBonusMult,
      ultAoeRadius: spec.ultAoeRadius,
      ultPullBackDist: spec.ultPullBackDist,
      ultTrueDamage: titan?.ultTrueDamage,
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectileCombatMeta.delete(p.id);
        this.projectileTrailTimers.delete(p.id);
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
          this.projectileTrailTimers.delete(p.id);
          this.projectiles.splice(i, 1);
          continue;
        }
        p.vx = (dx / dist) * p.speed;
        p.vy = (dy / dist) * p.speed;
        p.rotation = Math.atan2(dy, dx);
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Subtle additive glowing trail (throttled ~0.028s per projectile, capped for 60 FPS)
      const prevTrail = (this.projectileTrailTimers.get(p.id) ?? 0) + dt;
      if (prevTrail >= 0.028) {
        this.projectileTrailTimers.set(p.id, 0);
        if (this.vfx.length <= 260) {
          this.vfx.push({
            kind: 'trail_glow',
            x: p.x,
            y: p.y,
            color: ELEMENT_COLORS[p.element],
            secondaryColor: p.secondaryElement ? ELEMENT_COLORS[p.secondaryElement] : '#ffffff',
            size: p.rank >= 3 ? 22 : 16,
            t: 0,
            duration: 0.22,
          });
        }
      } else {
        this.projectileTrailTimers.set(p.id, prevTrail);
      }

      if (!target) {
        const hit = this.enemies.find((e) => this.isEnemyAlive(e) && Math.hypot(e.x - p.x, e.y - p.y) < 30);
        if (hit) {
          this.onProjectileHit(p, hit);
          this.projectileTrailTimers.delete(p.id);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private onProjectileHit(p: Projectile, target: Enemy): void {
    const meta = this.projectileCombatMeta.get(p.id);
    this.projectileCombatMeta.delete(p.id);

    const hitOpts: DirectHitOptions = {
      triggerRecoil: p.rank >= 2,
      bossBonusMult: p.armorMultGolem > 1 ? p.armorMultGolem : undefined,
      critChance: p.critChance > 0 ? p.critChance : undefined,
      critMult: p.critMult > 1 ? p.critMult : undefined,
      executeHpThreshold: p.executeHpThreshold,
      executeCritMult: p.executeCritMult,
      domainExecuteHpThreshold: meta?.domainExecuteHpThreshold,
      domainExecuteBossHpThreshold: meta?.domainExecuteBossHpThreshold,
      allowThermalShockShatter: true,
      allowRotBurst: p.element === 'dark',
      abyssMarkDuration: meta?.abyssMarkDuration,
      abyssMarkShare: meta?.abyssMarkShare,
      burnDps: p.burnDps > 0 ? p.burnDps : undefined,
      burnDuration: p.burnDuration > 0 ? p.burnDuration : undefined,
      maxBurnRank: p.maxBurnRank,
      poisonDps: p.poisonDps > 0 ? p.poisonDps : undefined,
      poisonDuration: p.poisonDuration > 0 ? p.poisonDuration : undefined,
      poisonMaxStacks: p.poisonMaxStacks ?? 3,
      poisonTrueDamage: meta?.poisonTrueDamage,
      poisonLowHpThreshold: meta?.poisonLowHpThreshold,
      poisonLowHpMult: meta?.poisonLowHpMult ?? (p.poisonLowHpDouble ? 2.5 : undefined),
      poisonSpreadOnDeath: meta?.poisonSpreadOnDeath,
      wildfireDetonateDamage: p.wildfireDetonateDamage > 0 ? p.wildfireDetonateDamage : undefined,
      wildfireDetonateRadius: meta?.wildfireDetonateRadius,
      wildfireSpreadsStatuses: meta?.wildfireSpreadsStatuses,
      slowStrength: p.slowStrength > 0 ? p.slowStrength : undefined,
      slowDuration: p.slowDuration > 0 ? p.slowDuration : undefined,
      freezeChance: p.freezeChance > 0 ? p.freezeChance : undefined,
      freezeDuration: p.freezeDuration > 0 ? p.freezeDuration : undefined,
      shockCritBonus: meta?.shockCritBonus,
      rootPoisonStacks: p.rootPoisonStacks,
      rootDuration: p.rootDuration,
      rootCooldown: p.rootCooldown,
      pullBackDist: p.pullBackDist > 0 ? p.pullBackDist : undefined,
      pullBackBossDist: meta?.pullBackBossDist,
    };

    if (p.puddleDuration > 0 && p.puddleRadius > 0) {
      this.pushGroundPuddle({
        x: target.x,
        y: target.y,
        radius: p.puddleRadius,
        dps: p.puddleDps,
        t: 0,
        duration: p.puddleDuration,
        color: meta?.puddleColor ?? '#a24dff',
        secondaryColor: meta?.puddleSecondaryColor ?? '#ff4838',
        sourceGuardianId: p.sourceGuardianId,
        element: meta?.puddleTrueDamage ? 'dark' : p.element,
        isTrueDamage: meta?.puddleTrueDamage ?? false,
        blocksRegen: meta?.puddleBlocksRegen ?? false,
      });
    }

    // Dark R6 & Erebus VII Singularity Ult on impact
    if (p.isUltimate && p.element === 'dark') {
      const ultRadius = meta?.ultAoeRadius ?? (p.titanId === 'dark' ? 185 : 145);
      const pullback = meta?.ultPullBackDist ?? (p.titanId === 'dark' ? 60 : 42);
      const isErebusUlt = Boolean(meta?.ultTrueDamage);
      const ultDmg = isErebusUlt
        ? Math.round((meta?.ultTrueDamage ?? 3200) * (meta?.lordMult ?? 1))
        : Math.round(p.damage * (meta?.ultBonusMult ?? 1.85));

      audioEngine.playSfx('sfx_explosion_impact', { x: target.x, volume: 0.95, playbackRate: 0.72, cooldownMs: 55 });
      this.screenShake = Math.max(this.screenShake, isErebusUlt ? 11 : 7);
      this.triggerHitStop(0.048);
      this.vfx.push({ kind: 'ring', x: target.x, y: target.y, color: '#d48cff', size: ultRadius, t: 0, duration: 0.42 });
      this.addFloatingText('🕳️ СИНГУЛЯРНОСТЬ!', target.x, target.y - 92, '#d48cff', 28);

      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= ultRadius) {
          this.applyDirectAttackHit(e, ultDmg, 'dark', 1.0, p.sourceGuardianId, {
            ...hitOpts,
            bossBonusMult: isErebusUlt ? 1.25 : hitOpts.bossBonusMult,
            pullBackDist: pullback,
            pullBackBossDist: undefined,
          });
          e.squashTimer = Math.max(e.squashTimer ?? 0, 0.14);
        }
      }
      return;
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
          this.applyDirectAttackHit(e, p.damage, p.element, p.armorPenetration, p.sourceGuardianId, hitOpts);
        }
      }
    } else {
      if (p.element === 'dark') {
        this.vfx.push({ kind: 'ring', x: target.x, y: target.y, color: '#b05cff', size: 75, t: 0, duration: 0.28 });
      }
      this.applyDirectAttackHit(target, p.damage, p.element, p.armorPenetration, p.sourceGuardianId, hitOpts);
    }
  }

  private triggerEnemyDeath(enemy: Enemy, element: ElementType): void {
    enemy.hp = 0;
    enemy.deathTimer = 0.3;
    if (enemy.kind === 'stone_golem' || enemy.kind === 'magma_golem') {
      this.triggerHitStop(0.055);
    }
    this.awardGold(enemy.goldReward, enemy.x, enemy.y, true);

    // Boss Trophies: W6 -> Rank 3, W12 -> Rank 4, W15 (first golem) -> Rank 5
    const waveNumber = this.enemyCombatMeta.get(enemy.id)?.spawnWave ?? (this.waveIndex + 1);
    let trophyRank: SoloRank | null = null;
    if (
      waveNumber === 6 &&
      (enemy.kind === 'stone_golem' || enemy.kind === 'magma_golem') &&
      !this.awardedBossTrophyWaves.has(6)
    ) {
      trophyRank = 3;
      this.awardedBossTrophyWaves.add(6);
    } else if (
      waveNumber === 12 &&
      enemy.kind === 'magma_golem' &&
      !this.awardedBossTrophyWaves.has(12)
    ) {
      trophyRank = 4;
      this.awardedBossTrophyWaves.add(12);
    } else if (
      waveNumber === 15 &&
      (enemy.kind === 'stone_golem' || enemy.kind === 'magma_golem') &&
      !this.awardedBossTrophyWaves.has(15)
    ) {
      trophyRank = 5;
      this.awardedBossTrophyWaves.add(15);
    }

    if (trophyRank !== null) {
      const freeSlot = this.findFreeSlotForSummon();
      if (freeSlot !== -1) {
        const mirrorEl = this.pickMirrorElement(trophyRank);
        const spec = getSoloSpec(mirrorEl, trophyRank);
        this.guardians.push(
          this.createGuardian(
            mirrorEl,
            freeSlot,
            trophyRank,
            'egg',
            mirrorEl,
            BASE_SUMMON_COST * RANK_R1_EQUIVALENT[trophyRank]
          )
        );
        const pos = this.getSlotPos(freeSlot);
        this.vfx.push({
          kind: 'egg_beam',
          x: pos.x,
          y: pos.y,
          color: '#ffe55c',
          size: 145,
          t: 0,
          duration: 0.72,
        });
        this.addFloatingText(
          `🏆 ТРОФЕЙ: ${spec.nameRu} ${RANK_ROMAN[trophyRank]}!`,
          pos.x,
          pos.y - 80,
          '#ffe55c',
          26
        );
      } else {
        const fallbackGold = BASE_SUMMON_COST * RANK_R1_EQUIVALENT[trophyRank];
        this.awardGold(fallbackGold, enemy.x, enemy.y - 40, true);
        this.addFloatingText(`🏆 ТРОФЕЙ +${fallbackGold}🪙`, enemy.x, enemy.y - 85, '#ffe55c', 28);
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

    const meta = this.enemyCombatMeta.get(enemy.id);

    // Reaction 3: Spore Explosion (poisonTimer > 0 && burnTimer > 0) & Wildfire VII chain explosion
    const hasSporeReaction = enemy.burnTimer > 0 && enemy.poisonTimer > 0;
    const isWildfireInfected =
      Boolean(meta?.wildfireSpreadsStatuses) &&
      (enemy.burnTimer > 0 || enemy.poisonTimer > 0 || enemy.wildfireDetonateDamage > 0);

    if (hasSporeReaction || isWildfireInfected) {
      const detRadius = Math.max(120, meta?.wildfireDetonateRadius ?? 120);
      const baseSporeDmg = 40 + 25 * (enemy.maxBurnRank ?? 1);
      const detDmgBase = Math.max(baseSporeDmg, enemy.wildfireDetonateDamage);
      const ownerId = meta?.burnOwnerId ?? meta?.poisonOwnerId;
      const spreadPoisonDps = enemy.poisonDps > 0 ? enemy.poisonDps : 8;
      const spreadBurnDps = enemy.burnDps;
      const spreadBurnRank = enemy.maxBurnRank ?? 1;
      const spreadWildfire = Boolean(meta?.wildfireSpreadsStatuses);
      const spreadWildfireDmg = enemy.wildfireDetonateDamage;

      enemy.wildfireDetonateDamage = 0;
      if (meta) meta.wildfireSpreadsStatuses = false;

      this.vfx.push({ kind: 'explosion_fire', x: enemy.x, y: enemy.y, size: detRadius * 1.1, t: 0, duration: 0.42 });
      this.addFloatingText('ВЗРЫВ СПОР!', enemy.x, enemy.y - 72, '#ff8e3b', 28);
      this.registerFieldReaction('ВЗРЫВ СПОР', '#ff8e3b', enemy.x, enemy.y - 50);
      const detDmg = Math.round(detDmgBase * this.getReactionComboMult());
      const affectedNeighbors = this.enemies.filter(
        (near) =>
          near.id !== enemy.id &&
          this.isEnemyAlive(near) &&
          Math.hypot(near.x - enemy.x, near.y - enemy.y) <= detRadius
      );

      for (const near of affectedNeighbors) {
        const nearMeta = this.getEnemyMeta(near.id);
        near.poisonStacks = Math.min(3, (near.poisonStacks ?? 0) + 1);
        near.poisonTimer = Math.max(near.poisonTimer, 3.0);
        if (spreadPoisonDps >= near.poisonDps) {
          near.poisonDps = spreadPoisonDps;
          if (meta?.poisonOwnerId !== undefined) nearMeta.poisonOwnerId = meta.poisonOwnerId;
        }
        if (spreadWildfire) {
          if (spreadBurnDps > 0) {
            near.burnTimer = Math.max(near.burnTimer, 3.5);
            near.burnDps = Math.max(near.burnDps, spreadBurnDps);
            near.maxBurnRank = Math.max(near.maxBurnRank ?? 1, spreadBurnRank);
            if (meta?.burnOwnerId !== undefined) nearMeta.burnOwnerId = meta.burnOwnerId;
          }
          if (spreadWildfireDmg > 0) {
            near.wildfireDetonateDamage = Math.max(near.wildfireDetonateDamage, spreadWildfireDmg);
            nearMeta.wildfireDetonateRadius = detRadius;
            nearMeta.wildfireSpreadsStatuses = true;
          }
        }
      }

      for (const near of affectedNeighbors) {
        if (this.isEnemyAlive(near)) {
          this.damageEnemy(near, detDmg, 'fire', 0, true, ownerId, { skipThermalShock: true });
        }
      }
    }

    // Nightshade VII (nature_dark): spread poison onto nearest living enemy on death
    if (meta?.poisonSpreadOnDeath && enemy.poisonTimer > 0 && enemy.poisonDps > 0) {
      meta.poisonSpreadOnDeath = false;
      let nearest: Enemy | null = null;
      let bestD = 260;
      for (const cand of this.enemies) {
        if (cand.id === enemy.id || !this.isEnemyAlive(cand)) continue;
        const d = Math.hypot(cand.x - enemy.x, cand.y - enemy.y);
        if (d < bestD) {
          bestD = d;
          nearest = cand;
        }
      }
      if (nearest) {
        nearest.poisonTimer = Math.max(nearest.poisonTimer, Math.max(2.5, enemy.poisonTimer));
        nearest.poisonDps = Math.max(nearest.poisonDps, enemy.poisonDps);
        nearest.poisonStacks = Math.min(3, Math.max(nearest.poisonStacks ?? 0, enemy.poisonStacks ?? 1));
        nearest.poisonLowHpDouble = true;
        nearest.isPoisonSpread = true;
        const nearMeta = this.getEnemyMeta(nearest.id);
        nearMeta.poisonOwnerId = meta.poisonOwnerId;
        nearMeta.poisonArmorPen = meta.poisonArmorPen;
        nearMeta.poisonLowHpThreshold = meta.poisonLowHpThreshold ?? 0.5;
        nearMeta.poisonLowHpMult = meta.poisonLowHpMult ?? 2.5;
        nearMeta.poisonSpreadOnDeath = true;
        this.vfx.push({ kind: 'ring', x: nearest.x, y: nearest.y, color: '#36c970', size: 80, t: 0, duration: 0.35 });
        this.addFloatingText('☠️ ПЕРЕНОС ЯДА!', nearest.x, nearest.y - 70, '#58df5e', 24);
      }
    }
  }

  private getCounterElementsForShield(shieldEl: ElementType): ElementType[] {
    if (shieldEl === 'fire') return ['water'];
    if (shieldEl === 'water') return ['fire', 'light'];
    if (shieldEl === 'dark') return ['light', 'nature'];
    return [];
  }

  private damageEnemy(
    enemy: Enemy,
    rawDamage: number,
    element: ElementType,
    armorPenetration: boolean | number,
    triggerRecoil = false,
    sourceGuardianId?: number,
    opts?: {
      skipThermalShock?: boolean;
      autoThermalShock?: boolean;
      allowThermalShockShatter?: boolean;
      skipAbyssAccum?: boolean;
      bypassShield?: boolean;
      isCrit?: boolean;
      isUltimate?: boolean;
    }
  ): void {
    if (!this.isEnemyAlive(enemy)) return;

    let mult = 1.0;
    if (enemy.kind === 'slime' && element === 'fire') mult *= 1.25;
    if (enemy.kind === 'imp' && (element === 'water' || element === 'light')) mult *= 1.25;

    // Reaction 4: Abyssal Shatter (+25% incoming damage from ALL attacks, scaled by combo)
    if ((enemy.shatterTimer ?? 0) > 0) {
      mult *= 1 + 0.25 * this.getReactionComboMult();
    }

    // Reaction 1: Thermal Shock (+35% damage + 95px ice shatter when frozen)
    const canTriggerThermalShock =
      !opts?.skipThermalShock &&
      ((element === 'fire' && (enemy.freezeTimer > 0 || enemy.slowTimer > 0)) || Boolean(opts?.autoThermalShock));
    let shatterIce = false;
    if (canTriggerThermalShock) {
      mult *= 1.35;
      if (enemy.freezeTimer > 0) {
        shatterIce = (opts?.allowThermalShockShatter ?? true);
        enemy.freezeTimer = 0; // Preserve slowTimer!
      }
    }

    const pen =
      typeof armorPenetration === 'boolean'
        ? armorPenetration
          ? 1
          : 0
        : Math.max(0, Math.min(1, armorPenetration));
    const effectiveArmor = enemy.armor * (1 - pen);
    let effective = Math.max(1, Math.round(rawDamage * mult * (1 - effectiveArmor)));
    let absorbedByShield = 0;

    if (!opts?.bypassShield && (enemy.shieldHp ?? 0) > 0 && enemy.shieldElement) {
      const shieldEl = enemy.shieldElement;
      const counters = this.getCounterElementsForShield(shieldEl);
      if (element === shieldEl) {
        effective = Math.max(1, Math.round(effective * (1 - HARD_SHIELD_SAME_ELEMENT_RESIST)));
        const absorbed = Math.min(enemy.shieldHp!, effective);
        enemy.shieldHp = Math.max(0, enemy.shieldHp! - absorbed);
        effective -= absorbed;
        absorbedByShield = absorbed;
      } else if (counters.includes(element)) {
        enemy.shieldHp = 0;
        enemy.shieldElement = null;
        audioEngine.playSfx('sfx_ice_shatter', { x: enemy.x, volume: 0.85, cooldownMs: 55 });
        this.vfx.push({
          kind: 'ring',
          x: enemy.x,
          y: enemy.y - 20,
          color: ELEMENT_COLORS[shieldEl],
          size: 115,
          t: 0,
          duration: 0.38,
        });
        this.addFloatingText('🛡️ РАСКОЛОТ!', enemy.x, enemy.y - 86, ELEMENT_COLORS[shieldEl], 28);
      } else {
        const absorbed = Math.min(enemy.shieldHp!, effective);
        enemy.shieldHp = Math.max(0, enemy.shieldHp! - absorbed);
        effective -= absorbed;
        absorbedByShield = absorbed;
      }

      if (absorbedByShield > 0 && (enemy.shieldHp ?? 0) <= 0) {
        enemy.shieldHp = 0;
        enemy.shieldElement = null;
        this.vfx.push({
          kind: 'ring',
          x: enemy.x,
          y: enemy.y - 20,
          color: ELEMENT_COLORS[shieldEl],
          size: 95,
          t: 0,
          duration: 0.32,
        });
      }
    }

    if (absorbedByShield > 0) {
      enemy.hitFlash = 0.14;
      this.creditGuardianDamage(sourceGuardianId, absorbedByShield);
    }

    if (effective <= 0) {
      if (triggerRecoil || absorbedByShield >= 45) {
        enemy.hitRecoilTimer = Math.max(enemy.hitRecoilTimer, 0.14);
      }
      if (absorbedByShield > 0) {
        this.addFloatingText(
          `🛡️-${absorbedByShield}`,
          enemy.x + (Math.random() - 0.5) * 24,
          enemy.y - 52,
          '#e0f4ff',
          22
        );
      }
      if (shatterIce) {
        audioEngine.playSfx('sfx_ice_shatter', { x: enemy.x, volume: 0.78, cooldownMs: 55 });
        this.vfx.push({ kind: 'splash_water', x: enemy.x, y: enemy.y, size: 95, t: 0, duration: 0.35 });
        this.addFloatingText('ТЕРМОШОК!', enemy.x, enemy.y - 84, '#ffaa3b', 28);
        this.registerFieldReaction('ТЕРМОШОК', '#ffaa3b', enemy.x, enemy.y - 50);
        const shatterDmg = Math.max(1, Math.round(rawDamage * 0.5 * this.getReactionComboMult()));
        for (const near of [...this.enemies]) {
          if (near.id !== enemy.id && this.isEnemyAlive(near) && Math.hypot(near.x - enemy.x, near.y - enemy.y) <= 95) {
            this.damageEnemy(near, shatterDmg, 'water', 0, false, sourceGuardianId, { skipThermalShock: true });
          }
        }
      }
      this.checkAbyssalShatter(enemy);
      return;
    }

    const prevHp = enemy.hp;
    const actualDamage = Math.max(0, Math.min(prevHp, effective));
    enemy.hp -= effective;
    enemy.hitFlash = 0.14;

    this.creditGuardianDamage(sourceGuardianId, actualDamage);

    if (!opts?.skipAbyssAccum && (enemy.abyssMarkTimer ?? 0) > 0 && actualDamage > 0) {
      const share = this.enemyCombatMeta.get(enemy.id)?.abyssMarkShare ?? 0.15;
      enemy.abyssMarkDamage = (enemy.abyssMarkDamage ?? 0) + actualDamage * share;
    }

    if (triggerRecoil || effective >= 45) {
      enemy.hitRecoilTimer = Math.max(enemy.hitRecoilTimer, 0.14);
    }

    const isStrongHit =
      Boolean(opts?.isCrit) ||
      Boolean(opts?.isUltimate) ||
      enemy.kind === 'stone_golem' ||
      enemy.kind === 'magma_golem' ||
      effective >= Math.max(55, enemy.maxHp * 0.14);
    if (isStrongHit) {
      enemy.squashTimer = 0.14;
    }

    this.addFloatingText(
      `-${effective}`,
      enemy.x + (Math.random() - 0.5) * 24,
      enemy.y - 45,
      ELEMENT_COLORS[element],
      24
    );

    if (shatterIce) {
      audioEngine.playSfx('sfx_ice_shatter', { x: enemy.x, volume: 0.78, cooldownMs: 55 });
      this.vfx.push({ kind: 'splash_water', x: enemy.x, y: enemy.y, size: 95, t: 0, duration: 0.35 });
      this.addFloatingText('ТЕРМОШОК!', enemy.x, enemy.y - 84, '#ffaa3b', 28);
      this.registerFieldReaction('ТЕРМОШОК', '#ffaa3b', enemy.x, enemy.y - 50);
      const shatterDmg = Math.max(1, Math.round(rawDamage * 0.5 * this.getReactionComboMult()));
      for (const near of [...this.enemies]) {
        if (near.id !== enemy.id && this.isEnemyAlive(near) && Math.hypot(near.x - enemy.x, near.y - enemy.y) <= 95) {
          this.damageEnemy(near, shatterDmg, 'water', 0, false, sourceGuardianId, { skipThermalShock: true });
        }
      }
    }

    if (
      enemy.kind === 'stone_golem' &&
      !enemy.transformed &&
      enemy.hp > 0 &&
      enemy.hp / enemy.maxHp < 0.4
    ) {
      enemy.transformed = true;
      enemy.kind = 'magma_golem';
      enemy.speed *= 1.35;
      enemy.idlePauseTimer = this.mode === 'hard' ? 0 : 0.42;
      enemy.bossSlamCooldown = this.mode === 'hard' ? Math.min(enemy.bossSlamCooldown, 2.5) : 6.0;
      this.screenShake = Math.max(this.screenShake, 9);
      audioEngine.playSfx('sfx_boss_horn', { x: enemy.x, volume: 1.0, playbackRate: 1.08, cooldownMs: 120 });
      this.vfx.push({ kind: 'explosion_fire', x: enemy.x, y: enemy.y, size: 140, t: 0, duration: 0.45 });
      this.addFloatingText('ЯРОСТЬ!', enemy.x, enemy.y - 75, '#ff4d24', 32);
    }

    if (enemy.hp <= 0) {
      this.triggerEnemyDeath(enemy, element);
    } else {
      this.checkAbyssalShatter(enemy);
    }
  }

  private updateBossTelegraphs(dt: number): void {
    for (let i = this.activeTelegraphs.length - 1; i >= 0; i--) {
      const tl = this.activeTelegraphs[i];
      const bossAlive = this.enemies.some((e) => e.id === tl.bossId && this.isEnemyAlive(e));
      if (!bossAlive) {
        this.activeTelegraphs.splice(i, 1);
        continue;
      }
      tl.t += dt;
      if (tl.t >= tl.duration) {
        this.activeTelegraphs.splice(i, 1);
        this.bossSlamsTotal += 1;
        const occupant = this.guardians.find((g) => g.slotIndex === tl.slotIndex);
        const mergingHere = this.activeMergeAnimations.some((m) => m.slotIndex === tl.slotIndex);
        if (occupant || mergingHere) {
          if (occupant) {
            occupant.stunTimer = Math.max(occupant.stunTimer, HARD_BOSS_SLAM_STUN);
          }
          this.pedestalCrackTimer[tl.slotIndex] = HARD_PEDESTAL_CRACK_DURATION;
          this.screenShake = Math.max(this.screenShake, 14);
          audioEngine.playSfx('sfx_explosion_impact', {
            x: tl.x,
            volume: 0.95,
            playbackRate: 0.68,
            cooldownMs: 80,
          });
          this.vfx.push({ kind: 'explosion_fire', x: tl.x, y: tl.y, size: 150, t: 0, duration: 0.42 });
          this.vfx.push({ kind: 'ring', x: tl.x, y: tl.y, color: '#ff4838', size: 145, t: 0, duration: 0.42 });
          this.addFloatingText('ОГЛУШЕНИЕ 4.0с!', tl.x, tl.y - 95, '#ff6644', 28);
        } else {
          this.bossDodges += 1;
          audioEngine.playSfx('sfx_guardian_place', {
            x: tl.x,
            playbackRate: 1.25,
            volume: 0.85,
            cooldownMs: 60,
          });
          this.vfx.push({ kind: 'ring', x: tl.x, y: tl.y, color: '#ffe55c', size: 130, t: 0, duration: 0.45 });
          this.addFloatingText(`УКЛОНЕНИЕ! +${HARD_DODGE_SCORE_BONUS}`, tl.x, tl.y - 95, '#ffe55c', 30);
        }
      }
    }
  }

  private trySpawnBossTelegraph(boss: Enemy): boolean {
    const telegraphedSlots = new Set(this.activeTelegraphs.map((t) => t.slotIndex));
    let bestSlot = -1;
    let bestDps = -1;
    let bestPos: Vec2 | null = null;

    for (const g of this.guardians) {
      if (g.state !== 'active' || !this.isSlotCombat(g.slotIndex)) continue;
      if (telegraphedSlots.has(g.slotIndex)) continue;
      const pos = this.getSlotPos(g.slotIndex);
      const dist = Math.hypot(pos.x - boss.x, pos.y - boss.y);
      if (dist > HARD_BOSS_TELEGRAPH_RADIUS) continue;

      const spec = this.getGuardianDisplaySpec(g);
      const haste = this.getNeighborHasteMult(g);
      const crackMult = (this.pedestalCrackTimer[g.slotIndex] ?? 0) > 0 ? 1 - HARD_PEDESTAL_CRACK_AS_PENALTY : 1;
      const lordMult = this.getElementalLordDamageMult(g);
      const dps = getEffectiveDps(spec, haste * crackMult, lordMult);
      if (dps > bestDps) {
        bestDps = dps;
        bestSlot = g.slotIndex;
        bestPos = pos;
      }
    }

    if (bestSlot === -1 || !bestPos) return false;

    this.activeTelegraphs.push({
      slotIndex: bestSlot,
      bossId: boss.id,
      x: bestPos.x,
      y: bestPos.y,
      t: 0,
      duration: HARD_BOSS_TELEGRAPH_DURATION,
    });
    boss.attackTimer = 0.42;
    this.screenShake = Math.max(this.screenShake, 7);
    audioEngine.playSfx('sfx_boss_horn', {
      x: bestPos.x,
      playbackRate: 1.18,
      volume: 0.9,
      cooldownMs: 120,
    });
    this.addFloatingText('⚠️ УДАР БОССА!', bestPos.x, bestPos.y - 125, '#ff6644', 26);
    return true;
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
      nearest.stunTimer = Math.max(nearest.stunTimer, CASUAL_BOSS_SLAM_STUN);
      const pos = this.getSlotPos(nearest.slotIndex);
      this.addFloatingText(`ОГЛУШЕН ${CASUAL_BOSS_SLAM_STUN.toFixed(1)}с!`, pos.x, pos.y - 80, '#ff8866', 24);
    }
  }

  private updateEnemies(dt: number): void {
    const ignisDomain = this.getIgnisGlobalDomain();
    const boreasMinSlow = this.getBoreasGlobalMinSlow();
    const poisonTrueDmgAura = this.hasRoadNaturePoisonTrueDamage();
    const roadDarkPen = this.getRoadDarkArmorPenBonus();

    const commanders: Enemy[] = [];
    if (this.mode === 'hard') {
      for (const cmd of this.enemies) {
        if (this.isEnemyAlive(cmd) && cmd.isCommander && cmd.commanderAura) {
          commanders.push(cmd);
        }
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      const dHp = e.displayHp ?? e.hp;
      if (dHp > e.hp) {
        e.displayHp = Math.max(e.hp, dHp - Math.max(e.maxHp * 0.48, (dHp - e.hp) * 4.8) * dt);
      } else {
        e.displayHp = e.hp;
      }
      const curShield = e.shieldHp ?? 0;
      const sMax = Math.max(1, e.shieldMaxHp ?? curShield);
      const dShield = e.displayShieldHp ?? curShield;
      if (dShield > curShield) {
        e.displayShieldHp = Math.max(curShield, dShield - Math.max(sMax * 0.48, (dShield - curShield) * 4.8) * dt);
      } else {
        e.displayShieldHp = curShield;
      }
      if ((e.squashTimer ?? 0) > 0) {
        e.squashTimer = Math.max(0, (e.squashTimer ?? 0) - dt);
      }

      if (e.deathTimer > 0) {
        e.deathTimer -= dt;
        if (e.deathTimer <= 0) {
          this.enemyCombatMeta.delete(e.id);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.attackingBase) {
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          this.enemyCombatMeta.delete(e.id);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.hitRecoilTimer > 0) e.hitRecoilTimer = Math.max(0, e.hitRecoilTimer - dt);
      if (e.slowTimer > 0) {
        e.slowTimer = Math.max(0, e.slowTimer - dt);
        if (e.slowTimer <= 0) {
          e.slowStrength = 0;
          e.chillStacks = 0;
        }
      }
      if (boreasMinSlow > 0) {
        e.slowTimer = Math.max(e.slowTimer, 0.25);
        e.slowStrength = Math.max(e.slowStrength, boreasMinSlow);
      }

      if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
      if (e.attackTimer > 0) e.attackTimer = Math.max(0, e.attackTimer - dt);
      if ((e.rootTimer ?? 0) > 0) e.rootTimer = Math.max(0, (e.rootTimer ?? 0) - dt);
      if ((e.rootCooldown ?? 0) > 0) e.rootCooldown = Math.max(0, (e.rootCooldown ?? 0) - dt);
      if ((e.shockTimer ?? 0) > 0) e.shockTimer = Math.max(0, (e.shockTimer ?? 0) - dt);
      if ((e.shatterTimer ?? 0) > 0) e.shatterTimer = Math.max(0, (e.shatterTimer ?? 0) - dt);
      if ((e.freezeBossCooldown ?? 0) > 0) e.freezeBossCooldown = Math.max(0, (e.freezeBossCooldown ?? 0) - dt);
      if ((e.rotBurstCooldown ?? 0) > 0) e.rotBurstCooldown = Math.max(0, (e.rotBurstCooldown ?? 0) - dt);
      if ((e.pullBackBossCooldown ?? 0) > 0) e.pullBackBossCooldown = Math.max(0, (e.pullBackBossCooldown ?? 0) - dt);
      if ((e.bossCcImmuneToastCd ?? 0) > 0) e.bossCcImmuneToastCd = Math.max(0, (e.bossCcImmuneToastCd ?? 0) - dt);
      if ((e.healBlockTimer ?? 0) > 0) e.healBlockTimer = Math.max(0, (e.healBlockTimer ?? 0) - dt);
      if ((e.brittleTimer ?? 0) > 0) {
        e.brittleTimer = Math.max(0, (e.brittleTimer ?? 0) - dt);
        if (e.brittleTimer <= 0 && this.enemyCombatMeta.has(e.id)) {
          this.enemyCombatMeta.get(e.id)!.brittleBonus = 0;
        }
      }
      if ((e.abyssMarkTimer ?? 0) > 0) {
        e.abyssMarkTimer = Math.max(0, (e.abyssMarkTimer ?? 0) - dt);
        if (e.abyssMarkTimer <= 0) {
          const markBurst = Math.round(e.abyssMarkDamage ?? 0);
          e.abyssMarkDamage = 0;
          if (markBurst > 0 && this.isEnemyAlive(e)) {
            const markMeta = this.enemyCombatMeta.get(e.id);
            this.addFloatingText(`💀 МЕТКА -${markBurst}`, e.x, e.y - 84, '#d48cff', 26);
            this.vfx.push({ kind: 'ring', x: e.x, y: e.y, color: '#b05cff', size: 90, t: 0, duration: 0.34 });
            this.damageEnemy(e, markBurst, 'dark', 1.0, false, markMeta?.abyssMarkOwnerId, {
              skipAbyssAccum: true,
              skipThermalShock: true,
            });
            if (!this.isEnemyAlive(e)) {
              continue;
            }
          }
        }
      }

      if (ignisDomain.dps > 0) {
        const meta = this.getEnemyMeta(e.id);
        if (e.burnTimer <= 0 || e.burnDps <= ignisDomain.dps) {
          meta.burnOwnerId = ignisDomain.ownerId;
        }
        e.burnTimer = Math.max(e.burnTimer, 0.25);
        e.burnDps = Math.max(e.burnDps, ignisDomain.dps);
        e.maxBurnRank = Math.max(e.maxBurnRank ?? 1, 7);
      }

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        const tickDmg = e.burnDps * dt;
        const meta = this.enemyCombatMeta.get(e.id);
        if (this.applyTickDamageToEnemy(e, tickDmg, 'fire', meta?.burnOwnerId)) {
          continue;
        }
        if (e.burnTimer <= 0) {
          e.burnDps = 0;
          e.maxBurnRank = undefined;
          if (meta) meta.burnOwnerId = undefined;
        }
      }

      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt;
        const meta = this.enemyCombatMeta.get(e.id);
        const stacks = Math.max(1, e.poisonStacks ?? 1);
        const lowHpThreshold = meta?.poisonLowHpThreshold ?? 0.5;
        const lowHpMult =
          e.poisonLowHpDouble && e.hp < e.maxHp * lowHpThreshold ? (meta?.poisonLowHpMult ?? 2.5) : 1.0;
        const poisonPen =
          poisonTrueDmgAura || meta?.poisonTrueDamage
            ? 1.0
            : Math.min(1.0, (meta?.poisonArmorPen ?? 0) + roadDarkPen);
        const armorMult = 1 - e.armor * (1 - poisonPen);
        const tickDmg = e.poisonDps * stacks * lowHpMult * armorMult * dt;
        if (this.applyTickDamageToEnemy(e, tickDmg, 'nature', meta?.poisonOwnerId)) {
          continue;
        }
        if (e.poisonTimer <= 0) {
          e.poisonDps = 0;
          e.poisonStacks = 0;
          e.poisonLowHpDouble = false;
          e.isPoisonSpread = false;
          if (meta) {
            meta.poisonOwnerId = undefined;
            meta.poisonTrueDamage = false;
            meta.poisonArmorPen = undefined;
            meta.poisonLowHpThreshold = undefined;
            meta.poisonLowHpMult = undefined;
            meta.poisonSpreadOnDeath = false;
          }
        }
      }

      let hasCommanderHaste = false;
      let hasCommanderRegen = false;
      if (commanders.length > 0) {
        for (const cmd of commanders) {
          if (Math.hypot(e.x - cmd.x, e.y - cmd.y) <= COMMANDER_AURA_RADIUS) {
            if (cmd.commanderAura === 'haste') hasCommanderHaste = true;
            else if (cmd.commanderAura === 'regen') hasCommanderRegen = true;
          }
        }
      }
      if (hasCommanderRegen && (e.healBlockTimer ?? 0) <= 0 && e.hp > 0 && e.hp < e.maxHp) {
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * COMMANDER_REGEN_PCT * dt);
      }

      const isCrowdControlled = e.freezeTimer > 0 || e.stunTimer > 0;
      const isRooted = (e.rootTimer ?? 0) > 0;
      if (!isCrowdControlled && (e.kind === 'stone_golem' || e.kind === 'magma_golem')) {
        if (this.mode === 'hard') {
          if (e.attackTimer <= 0) {
            e.bossSlamCooldown -= dt;
            if (e.bossSlamCooldown <= 0) {
              if (e.pathDist > 80 && e.pathDist < this.spline.totalLength - 100 && this.trySpawnBossTelegraph(e)) {
                e.bossSlamCooldown = HARD_BOSS_TELEGRAPH_INTERVAL;
              } else {
                e.bossSlamCooldown = 0.4;
              }
            }
          }
        } else {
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
      }

      const baseSpeedMult =
        isCrowdControlled || isRooted || e.attackTimer > 0 || e.idlePauseTimer > 0
          ? 0
          : e.slowTimer > 0
            ? Math.max(0.25, 1 - e.slowStrength)
            : 1.0;
      const speedMult = baseSpeedMult * (hasCommanderHaste && baseSpeedMult > 0 ? 1 + COMMANDER_HASTE_BONUS : 1.0);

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
          this.finalizeRun(false);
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
    let adjY = y;
    for (let iter = 0; iter < 4; iter++) {
      const collides = this.floatingTexts.some(
        (ft) => ft.t < 0.45 && Math.abs(ft.x - x) < 72 && Math.abs(ft.y - adjY) < 30
      );
      if (!collides) break;
      adjY -= 30;
    }
    adjY = Math.max(60, adjY);
    this.floatingTexts.push({ text, x, y: adjY, vy: -55, color, size, t: 0, duration: 0.85 });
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
    const sig = this.inputAbort.signal;
    const unlockAudio = () => audioEngine.unlock();
    this.canvas.addEventListener('touchstart', unlockAudio, { passive: true, signal: sig });
    window.addEventListener(
      'keydown',
      (e) => {
        if (
          e.code === 'KeyA' &&
          !e.repeat &&
          this.status === 'playing' &&
          !this.dragonBookOpen &&
          !this.modeModalOpen
        ) {
          audioEngine.unlock();
          this.toggleAutoMerge();
        }
      },
      { signal: sig }
    );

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
        if (this.hitRect(p, this.bookTabTitansRect)) {
          this.dragonBookTab = 'titans';
          audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.08 });
          return;
        }
        if (this.hitRect(p, this.bookTabSoloRect)) {
          this.dragonBookTab = 'solo';
          audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.08 });
          return;
        }
        if (this.dragonBookTab === 'titans') {
          if (
            Storage.isTitanUnlocked(this.dragonBookSelectedId) &&
            this.hitRect(p, this.bookShareTitanBtnRect)
          ) {
            void this.handleShareClick(this.dragonBookSelectedId);
            return;
          }
          for (const item of this.bookMatrixRects) {
            if (this.hitRect(p, item.rect)) {
              this.dragonBookSelectedId = item.id;
              audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.12 });
              return;
            }
          }
        } else {
          for (const item of this.bookElementTabRects) {
            if (this.hitRect(p, item.rect)) {
              this.dragonBookSelectedElement = item.el;
              audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.12 });
              return;
            }
          }
        }
        return;
      }

      if (this.modeModalOpen) {
        if (this.hitRect(p, this.modeCasualCardRect)) {
          this.isDailyChallenge = false;
          this.mode = 'casual';
          this.activeMutators.clear();
          if (!this.modeModalOpenedMidRun) {
            this.baseMaxHp = this.computeModeBaseHp();
            this.baseHp = this.baseMaxHp;
          }
          audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.05 });
          return;
        }
        if (this.hitRect(p, this.modeHardCardRect)) {
          this.isDailyChallenge = false;
          this.mode = 'hard';
          if (!this.modeModalOpenedMidRun) {
            this.baseMaxHp = this.computeModeBaseHp();
            this.baseHp = this.baseMaxHp;
          }
          audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 0.92 });
          return;
        }
        if (this.hitRect(p, this.modeDailyCardRect)) {
          this.isDailyChallenge = true;
          this.mode = 'hard';
          this.dailyConfig = getDailyChallengeConfig();
          this.activeMutators = new Set([this.dailyConfig.dailyMutator]);
          if (!this.modeModalOpenedMidRun) {
            this.baseMaxHp = this.computeModeBaseHp();
            this.baseHp = this.baseMaxHp;
          }
          audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.18 });
          return;
        }
        for (const mutId of ['fragile_gate', 'mana_inflation', 'twin_eclipse'] as const) {
          if (this.hitRect(p, this.modeMutatorRects[mutId])) {
            if (!Storage.unlockedMutators || this.mode !== 'hard' || this.isDailyChallenge) {
              audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 0.68 });
              return;
            }
            if (this.activeMutators.has(mutId)) {
              this.activeMutators.delete(mutId);
            } else {
              this.activeMutators.add(mutId);
            }
            if (!this.modeModalOpenedMidRun) {
              this.baseMaxHp = this.computeModeBaseHp();
              this.baseHp = this.baseMaxHp;
            }
            audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.14 });
            return;
          }
        }
        if (this.hitRect(p, this.modeStartBtnRect)) {
          audioEngine.playSfx('sfx_guardian_aura_chord', { x: p.x, volume: 0.9 });
          this.resetGame(false);
          return;
        }
        if (this.modeModalOpenedMidRun && this.hitRect(p, this.modeContinueBtnRect)) {
          this.mode = this.modeBeforeModal;
          this.isDailyChallenge = this.dailyBeforeModal;
          this.activeMutators = new Set(this.mutatorsBeforeModal);
          this.baseMaxHp = this.baseMaxHpBeforeModal;
          this.baseHp = this.baseHpBeforeModal;
          this.modeModalOpen = false;
          this.modeModalOpenedMidRun = false;
          audioEngine.playUiPopSynth(0.95);
          return;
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
          this.resetGame(false);
        } else if (this.hitRect(p, this.pauseChangeModeBtnRect)) {
          audioEngine.playSfx('sfx_tile_swap', { x: p.x });
          this.resetGame(true);
        } else if (this.onOpenCitadel && this.hitRect(p, this.pauseCitadelBtnRect)) {
          audioEngine.playUiPopSynth(1.08);
          this.onOpenCitadel();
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
        if (this.status === 'victory' && this.hitRect(p, this.endEndlessBtnRect)) {
          this.enterEndlessMode();
        } else if (this.hitRect(p, this.endShareBtnRect)) {
          void this.handleShareClick();
        } else if (this.hitRect(p, this.endReplayBtnRect)) {
          audioEngine.playSfx('sfx_tile_swap', { x: p.x });
          this.resetGame(false);
        } else if (this.hitRect(p, this.endModeBtnRect)) {
          audioEngine.playSfx('sfx_tile_swap', { x: p.x });
          this.resetGame(true);
        }
        return;
      }

      // Top bar buttons
      if (this.hitRect(p, this.pauseBtnRect)) {
        this.selectedId = null;
        this.status = 'paused';
        audioEngine.playSfx('sfx_guardian_drag', { x: p.x, volume: 0.7 });
        audioEngine.switchMusic('amb_arena_waterfall', 0.8);
        return;
      }
      if (this.hitRect(p, this.bookBtnRect)) {
        this.selectedId = null;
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
        this.timeScale = this.timeScale === 1 ? 2 : this.timeScale === 2 ? 3 : 1;
        audioEngine.playUiPopSynth(0.95 + this.timeScale * 0.14);
        return;
      }
      if (this.hitRect(p, this.modeBadgeRect)) {
        audioEngine.playUiPopSynth(1.05);
        this.selectedId = null;
        this.modeBeforeModal = this.mode;
        this.dailyBeforeModal = this.isDailyChallenge;
        this.mutatorsBeforeModal = new Set(this.activeMutators);
        this.baseHpBeforeModal = this.baseHp;
        this.baseMaxHpBeforeModal = this.baseMaxHp;
        this.modeModalOpenedMidRun =
          this.waveIndex > 0 || this.summonCount > 0 || this.enemies.length > 0;
        this.modeModalOpen = true;
        return;
      }
      if (this.onOpenCitadel && this.hitRect(p, this.citadelBadgeRect)) {
        audioEngine.playUiPopSynth(1.08);
        this.onOpenCitadel();
        return;
      }

      // Bottom Action Bar
      if (this.hitRect(p, this.summonBtnRect)) {
        this.handleSummonClick();
        return;
      }
      if (this.hitRect(p, this.mergeBtnRect)) {
        if (
          !this.hasAnyAvailableMerge() &&
          this.guardians.length + this.activeMergeAnimations.length >= TOTAL_SLOT_COUNT
        ) {
          this.triggerTransmutationCatalyst();
        } else {
          this.toggleAutoMerge();
        }
        return;
      }
      if (this.hitRect(p, this.releaseBtnRect)) {
        if (this.selectedId !== null) {
          const sel = this.guardians.find((g) => g.id === this.selectedId && g.state === 'active');
          if (sel) {
            this.dismissGuardian(sel);
            return;
          }
        } else {
          this.upgradeAltar();
        }
        return;
      }

      // Inspector close X
      if (this.selectedId !== null && this.hitRect(p, this.inspectorRect)) {
        if (this.hitRect(p, this.inspectorCloseBtnRect)) {
          this.selectedId = null;
          audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 0.9 });
        }
        return;
      }

      // Wave Telegraph Pill (call next wave early for +15 gold once current wave is cleared)
      if (
        this.waitingNextWave &&
        this.enemies.length === 0 &&
        (this.isEndless || this.waveIndex < WAVES.length - 1) &&
        this.hitRect(p, this.waveTelegraphRect)
      ) {
        this.completeCurrentWaveAndStartNext(true);
        return;
      }

      // Check clicking a dragon on any of the 14 slots
      for (const g of this.guardians) {
        if (g.state !== 'active') continue;
        const pos = this.getSlotPos(g.slotIndex);
        if (Math.hypot(p.x - pos.x, p.y - (pos.y - 34)) < 78) {
          this.draggingGuardian = {
            guardian: g,
            startX: p.x,
            startY: p.y,
            x: p.x,
            y: p.y,
            visualX: pos.x,
            visualY: pos.y - 30,
            tilt: 0,
            lastX: pos.x,
            moved: false,
          };
          audioEngine.playUiPopSynth(1.08);
          audioEngine.playSfx('sfx_guardian_drag', { x: pos.x, volume: 0.85, cooldownMs: 55 });
          return;
        }
      }

      // If 1 dragon is selected, tapping an empty slot moves it there cleanly!
      if (this.selectedId !== null) {
        const sel = this.guardians.find((g) => g.id === this.selectedId && g.state === 'active');
        if (sel) {
          for (let i = 0; i < TOTAL_SLOT_COUNT; i++) {
            if (this.isSlotOccupied(i)) continue;
            const pos = this.getSlotPos(i);
            if (Math.hypot(p.x - pos.x, p.y - (pos.y - 20)) < 76) {
              const prevSlot = sel.slotIndex;
              const fromPos = this.getGuardianRenderPos(sel);
              sel.slotIndex = i;
              sel.pendingAttack = undefined;
              sel.swapArc = {
                fromX: fromPos.x,
                fromY: fromPos.groundY,
                toX: pos.x,
                toY: pos.y,
                t: 0,
                duration: 0.22,
              };
              this.selectedId = null;
              audioEngine.playSwapWhooshSynth(pos.x);
              if (
                this.ftueStep === 'position' &&
                i < COMBAT_SLOT_COUNT &&
                (prevSlot >= COMBAT_SLOT_COUNT ||
                  !this.guardians.some((g) => g.state === 'active' && g.slotIndex >= COMBAT_SLOT_COUNT))
              ) {
                this.completeFtue(pos.x, pos.y);
              }
              return;
            }
          }
        }
      }

      this.selectedId = null;
    }, { signal: sig });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.status !== 'playing' || this.dragonBookOpen || this.modeModalOpen) return;
      if (!this.draggingGuardian) return;
      const p = this.toGameCoords(e.clientX, e.clientY);
      this.draggingGuardian.x = p.x;
      this.draggingGuardian.y = p.y;
      if (!this.draggingGuardian.moved && Math.hypot(p.x - this.draggingGuardian.startX, p.y - this.draggingGuardian.startY) > 14) {
        this.draggingGuardian.moved = true;
        this.selectedId = null;
      }
    }, { signal: sig });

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

      const dropFromX = dragState.visualX;
      const dropFromY = dragState.visualY + 30;

      if (targetSlot !== -1 && targetSlot !== dragged.slotIndex) {
        const slotMerging = this.activeMergeAnimations.some((m) => m.slotIndex === targetSlot);
        const occupant = this.guardians.find((g) => g.slotIndex === targetSlot);
        const targetPos = this.getSlotPos(targetSlot);

        if (slotMerging) {
          this.triggerGuardianSpring(dragged, 1.18, 0.84);
          audioEngine.playUiPopSynth(0.92);
          audioEngine.playSfx('sfx_tile_swap', { x: targetPos.x, playbackRate: 0.78 });
        } else if (!occupant) {
          const oldSlot = dragged.slotIndex;
          dragged.slotIndex = targetSlot;
          dragged.pendingAttack = undefined;
          dragged.swapArc = {
            fromX: dropFromX,
            fromY: dropFromY,
            toX: targetPos.x,
            toY: targetPos.y,
            t: 0,
            duration: 0.22,
          };
          audioEngine.playSwapWhooshSynth(targetPos.x);
          if (
            this.ftueStep === 'position' &&
            targetSlot < COMBAT_SLOT_COUNT &&
            (oldSlot >= COMBAT_SLOT_COUNT ||
              !this.guardians.some((g) => g.state === 'active' && g.slotIndex >= COMBAT_SLOT_COUNT))
          ) {
            this.completeFtue(targetPos.x, targetPos.y);
          }
        } else {
          const interaction = this.evaluatePairInteraction(dragged, occupant);
          if (interaction.kind === 'merge_ready') {
            this.executeMerge(interaction.participants, targetSlot, interaction.result);
          } else {
            // Parabolic Swap Arc for both guardians
            const oldSlot = dragged.slotIndex;
            const oldPos = this.getSlotPos(oldSlot);
            dragged.slotIndex = targetSlot;
            occupant.slotIndex = oldSlot;
            dragged.pendingAttack = undefined;
            occupant.pendingAttack = undefined;
            dragged.swapArc = {
              fromX: dropFromX,
              fromY: dropFromY,
              toX: targetPos.x,
              toY: targetPos.y,
              t: 0,
              duration: 0.22,
            };
            occupant.swapArc = {
              fromX: targetPos.x,
              fromY: targetPos.y,
              toX: oldPos.x,
              toY: oldPos.y,
              t: 0,
              duration: 0.22,
            };
            audioEngine.playSwapWhooshSynth((oldPos.x + targetPos.x) * 0.5);
            if (
              this.ftueStep === 'position' &&
              ((oldSlot >= COMBAT_SLOT_COUNT && targetSlot < COMBAT_SLOT_COUNT) ||
                (oldSlot < COMBAT_SLOT_COUNT && targetSlot >= COMBAT_SLOT_COUNT))
            ) {
              this.completeFtue(targetPos.x, targetPos.y);
            }
          }
        }
      } else {
        this.triggerGuardianSpring(dragged, 1.18, 0.84);
        audioEngine.playUiPopSynth(0.92);
      }
    };

    this.canvas.addEventListener('pointerup', endDrag, { signal: sig });
    this.canvas.addEventListener('pointercancel', endDrag, { signal: sig });
  }

  private handleGuardianTap(tapped: Guardian): void {
    const pos = this.getSlotPos(tapped.slotIndex);
    const nowMs = performance.now();

    // Double-tap auto-deploy from meadow sanctuary onto the best free road combat pedestal
    if (
      tapped.state === 'active' &&
      tapped.slotIndex >= COMBAT_SLOT_COUNT &&
      this.lastTapGuardianId === tapped.id &&
      nowMs - this.lastTapTimeMs <= 340
    ) {
      const bestSlot = this.findBestFreeCombatSlot();
      if (bestSlot !== -1) {
        const toPos = this.getSlotPos(bestSlot);
        tapped.slotIndex = bestSlot;
        tapped.pendingAttack = undefined;
        tapped.swapArc = {
          fromX: pos.x,
          fromY: pos.y,
          toX: toPos.x,
          toY: toPos.y,
          t: 0,
          duration: 0.22,
        };
        this.triggerGuardianSpring(tapped, 1.18, 0.84, 0.26);
        this.selectedId = null;
        this.lastTapGuardianId = null;
        this.lastTapTimeMs = 0;
        audioEngine.playSwapWhooshSynth(toPos.x);
        this.vfx.push({
          kind: 'shockwave_ring',
          x: toPos.x,
          y: toPos.y - 14,
          color: ELEMENT_COLORS[tapped.element],
          secondaryColor: '#fff7c2',
          size: 130,
          t: 0,
          duration: 0.34,
        });
        this.addFloatingText('На боевой пост!', toPos.x, toPos.y - 84, '#ffe885', 24);
        if (this.ftueStep === 'position') {
          this.completeFtue(toPos.x, toPos.y);
        }
        return;
      }
    }
    this.lastTapGuardianId = tapped.id;
    this.lastTapTimeMs = nowMs;

    if (this.selectedId === tapped.id) {
      this.selectedId = null;
      audioEngine.playSfx('sfx_tile_swap', { x: pos.x, playbackRate: 0.92 });
      return;
    }

    if (this.selectedId === null) {
      this.selectedId = tapped.id;
      audioEngine.playSfx('sfx_tile_swap', { x: pos.x, playbackRate: 1.08 });
      return;
    }

    const first = this.guardians.find((g) => g.id === this.selectedId && g.state === 'active');
    if (!first) {
      this.selectedId = tapped.id;
      audioEngine.playSfx('sfx_tile_swap', { x: pos.x, playbackRate: 1.08 });
      return;
    }

    const res = evaluateTwoMerge(first, tapped);
    if (res !== null) {
      this.executeMerge([first, tapped], tapped.slotIndex, res);
      return;
    }

    this.selectedId = tapped.id;
    audioEngine.playSfx('sfx_tile_swap', { x: pos.x, playbackRate: 1.05 });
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

    // World/arena layer with Camera Zoom-Punch (keeps HUD, inspector, modals & pointer hitboxes 1:1)
    ctx.save();
    if (this.cameraZoom > 1.0004) {
      const z = this.cameraZoom;
      const tx = Math.max(GAME_WIDTH * (1 - z), Math.min(0, this.cameraFocusX * (1 - z)));
      const ty = Math.max(GAME_HEIGHT * (1 - z), Math.min(0, this.cameraFocusY * (1 - z)));
      ctx.translate(tx, ty);
      ctx.scale(z, z);
    }

    ctx.drawImage(this.assets.arenaBgFull, 0, 0, GAME_WIDTH, GAME_HEIGHT);

    this.renderLivingBattlefield();
    this.renderVfxAndFloatingText();
    ctx.restore();

    this.renderTopHUD();
    this.renderMicroQuestPill();
    this.renderBottomActionBar();
    this.renderGoldParticles();
    this.renderFtueGuide();
    this.renderIdleHint();
    this.renderWelcomeAndQuestToasts();

    // Fullscreen white-gold awakening flash above world
    if (this.ritualFlashAlpha > 0.004) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, this.ritualFlashAlpha);
      const fGrad = ctx.createRadialGradient(
        GAME_WIDTH * 0.5,
        GAME_HEIGHT * 0.45,
        40,
        GAME_WIDTH * 0.5,
        GAME_HEIGHT * 0.5,
        GAME_HEIGHT * 0.68
      );
      fGrad.addColorStop(0, '#ffffff');
      fGrad.addColorStop(0.55, '#fff4b8');
      fGrad.addColorStop(1, 'rgba(255, 224, 102, 0.85)');
      ctx.fillStyle = fGrad;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      ctx.restore();
    }

    this.renderTitanAwakenedBanner();
    this.renderComboBadge();

    ctx.restore();

    if (
      this.status === 'playing' &&
      !this.dragonBookOpen &&
      !this.modeModalOpen &&
      this.selectedId !== null &&
      !this.draggingGuardian?.moved
    ) {
      this.renderCompactInspector();
    }

    if (this.dragonBookOpen) this.renderDragonBookModal();
    else if (this.modeModalOpen) this.renderModeSelectModal();
    else if (this.status === 'paused') this.renderPauseModal();
    else if (this.status === 'victory') this.renderVictoryModal();
    else if (this.status === 'defeat') this.renderDefeatModal();

    if (this.shareToastTimer > 0 && this.shareToastText) {
      this.renderShareToast();
    }
  }

  private renderTitanAwakenedBanner(): void {
    const b = this.titanAwakenedBanner;
    if (!b) return;
    const ctx = this.ctx;
    const t = b.timer;
    const dur = b.duration;
    const fadeOut = t > dur - 0.38 ? Math.max(0, (dur - t) / 0.38) : 1;
    let slideY = 0;
    let scale = 1;
    if (t < 0.24) {
      const u = t / 0.24;
      const overshoot = 1 + 0.14 * Math.sin(u * Math.PI);
      scale = (0.72 + 0.28 * (1 - Math.pow(1 - u, 3))) * overshoot;
      slideY = -28 * (1 - Math.pow(1 - u, 3));
    }

    const cx = GAME_WIDTH * 0.5;
    const cy = 345 + slideY; // Band y = 285..405
    const w = 880;
    const h = 112;
    const text = `✦ ПРОБУЖДЁН: ${b.nameRu}`;

    ctx.save();
    ctx.globalAlpha = fadeOut;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Additive outer glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(0, 0, 20, 0, 0, w * 0.58);
    glow.addColorStop(0, `${b.secondaryColor}88`);
    glow.addColorStop(0.55, `${b.color}44`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-w * 0.62, -h * 0.95, w * 1.24, h * 1.9);
    ctx.restore();

    // Ornate dark-gold plate
    const bgGrad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
    bgGrad.addColorStop(0, 'rgba(42, 26, 16, 0.96)');
    bgGrad.addColorStop(1, 'rgba(18, 12, 10, 0.96)');
    ctx.fillStyle = bgGrad;
    ctx.strokeStyle = b.secondaryColor;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 24);
    ctx.fill();
    ctx.stroke();

    // Inner elemental accent trim
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5 + 8, -h * 0.5 + 8, w - 16, h - 16, 18);
    ctx.stroke();

    this.drawFittedOutlinedText(text, 0, 12, w - 72, '#fff7d1', 36, 'center');
    ctx.restore();
  }

  private renderComboBadge(): void {
    const cb = this.comboBadge;
    if (!cb) return;
    const ctx = this.ctx;
    const t = cb.timer;
    const dur = cb.duration;
    const fadeOut = t > dur - 0.35 ? Math.max(0, (dur - t) / 0.35) : 1;
    let popScale = 1;
    if (t < 0.18) {
      const u = t / 0.18;
      popScale = u < 0.62 ? 0.58 + (1.24 - 0.58) * (u / 0.62) : 1.24 + (1.0 - 1.24) * ((u - 0.62) / 0.38);
    }

    const cx = GAME_WIDTH * 0.5;
    // Shift safely below titanAwakenedBanner (y=285..405) when both are active
    const cy = this.titanAwakenedBanner ? 448 : 295;
    const bonusPct = Math.round(
      Math.min(REACTION_COMBO_MAX_BONUS, Math.max(0, cb.count - 1) * REACTION_COMBO_BONUS_PER_STACK) * 100
    );
    const bonusTag = bonusPct > 0 ? ` (+${bonusPct}%)` : '';
    const text = `⚡ COMBO ×${cb.count}${bonusTag} · ${cb.title}`;

    ctx.save();
    ctx.globalAlpha = fadeOut;
    ctx.translate(cx, cy);
    ctx.scale(popScale, popScale);
    ctx.font = '900 24px Nunito, sans-serif';
    const tw = ctx.measureText(text).width;
    const w = Math.min(GAME_WIDTH - 64, tw + 68);
    const h = 58;

    // Additive glow backdrop
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(0, 0, 12, 0, 0, w * 0.58);
    glow.addColorStop(0, `${cb.color}66`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-w * 0.65, -h, w * 1.3, h * 2);
    ctx.restore();

    ctx.fillStyle = 'rgba(20, 14, 18, 0.92)';
    ctx.strokeStyle = cb.color;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, h * 0.5);
    ctx.fill();
    ctx.stroke();

    this.drawFittedOutlinedText(text, 0, 9, w - 34, '#fff8d6', 24, 'center');
    ctx.restore();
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

    // Castle Gate breathing arcane purple portal & flickering warm pillar torches
    const gateUv = ENEMY_PATH_FULL_UV[ENEMY_PATH_FULL_UV.length - 1];
    const gateX = gateUv.x * GAME_WIDTH;
    const gateY = gateUv.y * GAME_HEIGHT;
    const gatePulse = 1 + Math.sin(this.totalTime * 2.8) * 0.1;
    const gateGlowAlpha = 0.24 + (Math.sin(this.totalTime * 2.8) * 0.5 + 0.5) * 0.18;
    ctx.save();
    ctx.fillStyle = `rgba(142, 68, 255, ${gateGlowAlpha * 0.55})`;
    ctx.beginPath();
    ctx.ellipse(gateX, gateY - 6, 56 * gatePulse, 64 * gatePulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(210, 130, 255, ${gateGlowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(gateX, gateY - 6, 30 * gatePulse, 40 * gatePulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Twin warm flickering gate pillar torches
    for (let s = -1; s <= 1; s += 2) {
      const tx = gateX + s * 56;
      const ty = gateY + 14;
      const flicker =
        1 +
        Math.sin(this.totalTime * 11.3 + s * 2.1) * 0.12 +
        Math.sin(this.totalTime * 17.7 + s) * 0.06;
      ctx.fillStyle = `rgba(255, 130, 36, ${0.15 * flicker})`;
      ctx.beginPath();
      ctx.arc(tx, ty, 38 * flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 198, 72, ${0.32 * flicker})`;
      ctx.beginPath();
      ctx.arc(tx, ty, 18 * flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 244, 185, ${0.7 * flicker})`;
      ctx.beginPath();
      ctx.arc(tx, ty, 6.5 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pre-allocated waterfall/riverbank mist & sparkles (zero per-frame allocations)
    for (let i = 0; i < this.ambientMist.length; i++) {
      const m = this.ambientMist[i];
      const wave = 0.5 + 0.5 * Math.sin(this.totalTime * (m.isSparkle ? 4.2 : 1.6) + m.phase);
      if (m.isSparkle) {
        ctx.fillStyle = `rgba(225, 248, 255, ${m.alpha * wave})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius * (0.7 + wave * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(210, 240, 255, ${m.alpha * (0.55 + wave * 0.45)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Pre-allocated drifting golden fireflies over lower sunlit meadow
    for (let i = 0; i < this.ambientFireflies.length; i++) {
      const f = this.ambientFireflies[i];
      const glow = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.totalTime * 2.7 + f.phase));
      ctx.fillStyle = `rgba(255, 224, 102, ${0.14 * glow})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius * 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 248, 176, ${0.78 * glow})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius * (0.75 + glow * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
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

    // Cracked combat pedestals (Hard Mode Boss Slam aftermath: -30% AS)
    for (let i = 0; i < COMBAT_SLOT_COUNT; i++) {
      const crackTimer = this.pedestalCrackTimer[i] ?? 0;
      if (crackTimer <= 0) continue;
      const pos = this.getSlotPos(i);
      const fade = Math.min(1, crackTimer / 0.8);
      ctx.save();
      ctx.globalAlpha = 0.9 * fade;
      ctx.fillStyle = 'rgba(28, 10, 6, 0.48)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + 4, 60, 29, 0, 0, Math.PI * 2);
      ctx.fill();
      const crackAngles = [0.22, 1.32, 2.48, 3.82, 5.05];
      for (const ang of crackAngles) {
        const mx = pos.x + Math.cos(ang) * 28;
        const my = pos.y + 4 + Math.sin(ang) * 14;
        const ex = pos.x + Math.cos(ang + 0.16) * 57;
        const ey = pos.y + 4 + Math.sin(ang + 0.16) * 27;
        ctx.strokeStyle = '#180704';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y + 4);
        ctx.lineTo(mx, my);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = '#ff6a33';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y + 4);
        ctx.lineTo(mx, my);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Pulsing crimson/amber target telegraph zones under telegraphed combat pedestals
    for (const tl of this.activeTelegraphs) {
      const p = Math.max(0, Math.min(1, tl.t / tl.duration));
      const pulse = 1 + Math.sin(this.totalTime * 18) * 0.08;
      ctx.save();
      ctx.fillStyle = `rgba(255, 42, 32, ${0.2 + p * 0.24})`;
      ctx.beginPath();
      ctx.ellipse(tl.x, tl.y + 4, 74 * pulse, 36 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 168, 48, 0.36)';
      ctx.beginPath();
      ctx.ellipse(tl.x, tl.y + 4, 72 * p, 35 * p, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ff3b2f';
      ctx.lineWidth = 4.5;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -this.totalTime * 75;
      ctx.beginPath();
      ctx.ellipse(tl.x, tl.y + 4, 74 * pulse, 36 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ground puddles
    for (const p of this.groundPuddles) {
      const ratio = Math.min(1, p.t / p.duration);
      const alpha = ratio > 0.78 ? (1 - ratio) / 0.22 : Math.min(1, p.t / 0.2);
      const pulse = 1 + Math.sin(this.totalTime * 11 + p.x) * 0.06;
      ctx.save();
      ctx.globalAlpha = 0.72 * alpha;
      const grad = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, p.radius * pulse);
      if (p.isTrueDamage) {
        grad.addColorStop(0, 'rgba(255, 72, 92, 0.92)');
        grad.addColorStop(0.52, 'rgba(138, 42, 255, 0.8)');
        grad.addColorStop(1, 'rgba(30, 6, 56, 0)');
      } else {
        grad.addColorStop(0, 'rgba(255, 210, 75, 0.92)');
        grad.addColorStop(0.52, 'rgba(255, 86, 32, 0.8)');
        grad.addColorStop(1, 'rgba(95, 18, 4, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.radius * pulse, p.radius * 0.55 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Hard Mode Commander 160px dashed aura rings
    if (this.mode === 'hard') {
      for (const cmd of this.enemies) {
        if (!this.isEnemyAlive(cmd) || !cmd.isCommander || !cmd.commanderAura) continue;
        const isHaste = cmd.commanderAura === 'haste';
        ctx.save();
        ctx.strokeStyle = isHaste ? 'rgba(255, 200, 72, 0.75)' : 'rgba(84, 240, 128, 0.75)';
        ctx.fillStyle = isHaste ? 'rgba(255, 190, 60, 0.07)' : 'rgba(72, 232, 118, 0.07)';
        ctx.lineWidth = 3;
        ctx.setLineDash([14, 10]);
        ctx.lineDashOffset = -this.totalTime * 36;
        ctx.beginPath();
        ctx.arc(cmd.x, cmd.y, COMMANDER_AURA_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Active focus guardian (on pointerdown, active drag, or tap-selection) for Focus-Dimming 35% & Range
    const activeFocus = this.getActiveFocusGuardian();
    const isIdleNoFocus =
      !activeFocus && this.status === 'playing' && !this.dragonBookOpen && !this.modeModalOpen;

    // Range circle for dragged or single-selected combat dragon
    if (this.draggingGuardian?.moved) {
      const dg = this.draggingGuardian.guardian;
      const stats = this.getGuardianCombatStats(dg);
      const hoverPos = { x: this.draggingGuardian.visualX, y: this.draggingGuardian.visualY + 20 };
      this.renderRangeAndRoadCoverage(hoverPos, stats.range, ELEMENT_COLORS[dg.element]);
    } else if (this.selectedId !== null) {
      const sel = this.guardians.find((g) => g.id === this.selectedId && g.state === 'active');
      if (sel && this.isSlotCombat(sel.slotIndex)) {
        const stats = this.getGuardianCombatStats(sel);
        this.renderRangeAndRoadCoverage(this.getSlotPos(sel.slotIndex), stats.range, ELEMENT_COLORS[sel.element]);

        // If Rank 6 Archlord or Rank 7 Primordial Absolute is selected, draw resonance lines to buffed road allies
        const titanSpec = this.getGuardianTitanSpec(sel);
        if (sel.rank === 6 || titanSpec?.isPrimordialAbsolute) {
          const lordPos = this.getSlotPos(sel.slotIndex);
          for (const ally of this.guardians) {
            if (ally.id === sel.id || ally.state !== 'active' || !this.isSlotCombat(ally.slotIndex)) continue;
            if (this.getGuardianElements(ally).includes(sel.element)) {
              this.drawMagneticTether(lordPos, this.getSlotPos(ally.slotIndex), ELEMENT_COLORS[sel.element]);
            }
          }
        }
      }
    }

    // Focus-Dimming (35%) compatibility map when touching/dragging/selecting any Rank 1..6 guardian
    const compatibleMap = new Map<number, MergeResultInfo>();
    const focusDimActive = Boolean(activeFocus && activeFocus.rank <= 6);
    if (activeFocus && activeFocus.rank <= 6) {
      for (const other of this.guardians) {
        if (other.id === activeFocus.id) continue;
        const res = evaluateTwoMerge(activeFocus, other);
        if (res) compatibleMap.set(other.id, res);
      }
    }

    // Idle Synchronized Glint (2.5s cycle) across all ready-to-merge pairs
    const readyPairIds = new Set<number>();
    let idleGlintPulse = 0;
    if (isIdleNoFocus) {
      const cyclePos = this.totalTime % 2.5;
      idleGlintPulse = cyclePos < 0.65 ? Math.sin((cyclePos / 0.65) * Math.PI) : 0;
      if (idleGlintPulse > 0) {
        const activeMergers = this.guardians.filter((g) => g.state === 'active' && g.rank < 7);
        for (let i = 0; i < activeMergers.length; i++) {
          for (let j = i + 1; j < activeMergers.length; j++) {
            if (evaluateTwoMerge(activeMergers[i], activeMergers[j]) !== null) {
              readyPairIds.add(activeMergers[i].id);
              readyPairIds.add(activeMergers[j].id);
            }
          }
        }
      }
    }

    // Drag hover target & visual feedback (Gold = Solo/Absolute Merge, Rainbow/Dual = Rank 6 Synthesis, Turquoise = Swap, Green = Move)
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
        if (inter?.kind === 'merge_ready' && dg.rank === 6) {
          this.drawRainbowSynthesisRing(pos.x, pos.y + 4, 66 * pulse, 32 * pulse, hoveredSlotIndex === i ? 6 : 4.5);
        } else if (inter?.kind === 'merge_ready' && inter.glow === 'gold') {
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
        } else if (!occ) {
          ctx.strokeStyle = '#73ff9d';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y + 4, 62 * pulse, 30 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // Turquoise Swap ring
          ctx.strokeStyle = hoveredSlotIndex === i ? '#45e6ff' : 'rgba(69, 230, 255, 0.35)';
          ctx.lineWidth = hoveredSlotIndex === i ? 5 : 2.5;
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y + 4, 62 * pulse, 30 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Compatible partner rings & magnetic tether lines on pointerdown / drag / selection of any Rank 1..6
    const focusPartnerHighlights: { guardian: Guardian; result: MergeResultInfo }[] = [];
    if (activeFocus && activeFocus.rank <= 6) {
      const focusOrigin =
        this.draggingGuardian?.guardian.id === activeFocus.id && this.draggingGuardian.moved
          ? { x: this.draggingGuardian.visualX, y: this.draggingGuardian.visualY }
          : this.getSlotPos(activeFocus.slotIndex);

      for (const other of this.guardians) {
        const res = compatibleMap.get(other.id);
        if (!res) continue;
        focusPartnerHighlights.push({ guardian: other, result: res });
        const oPos = this.getSlotPos(other.slotIndex);

        if (!this.draggingGuardian?.moved) {
          ctx.save();
          if (activeFocus.rank === 6) {
            this.drawRainbowSynthesisRing(oPos.x, oPos.y + 4, 70, 34, 5.5);
          } else {
            ctx.strokeStyle = '#ffe55c';
            ctx.lineWidth = 5;
            ctx.shadowColor = '#ffe55c';
            ctx.shadowBlur = 16;
            ctx.beginPath();
            ctx.ellipse(oPos.x, oPos.y + 4, 68, 33, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        const tetherColor =
          activeFocus.rank === 6
            ? res.titanSpec?.color ?? '#ffe55c'
            : '#ffe55c';
        this.drawMagneticTether(
          focusOrigin,
          oPos,
          tetherColor,
          activeFocus.rank === 6
        );
      }
    }

    // Active Smart Auto-Merge energy tether arcs + traveling orb
    for (const tether of this.autoMergeTethers) {
      const p = Math.max(0, Math.min(1, tether.t / tether.duration));
      const fade = 1 - p;
      const mx = (tether.fromX + tether.toX) * 0.5;
      const my = (tether.fromY + tether.toY) * 0.5 - 56;
      const orbX = (1 - p) * (1 - p) * tether.fromX + 2 * (1 - p) * p * mx + p * p * tether.toX;
      const orbY = (1 - p) * (1 - p) * tether.fromY + 2 * (1 - p) * p * my + p * p * tether.toY;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade * 0.85;
      ctx.strokeStyle = tether.color;
      ctx.lineWidth = 10 * fade + 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tether.fromX, tether.fromY);
      ctx.quadraticCurveTo(mx, my, tether.toX, tether.toY);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4 * fade + 1.5;
      ctx.beginPath();
      ctx.moveTo(tether.fromX, tether.fromY);
      ctx.quadraticCurveTo(mx, my, tether.toX, tether.toY);
      ctx.stroke();

      const orbGrad = ctx.createRadialGradient(orbX, orbY, 2, orbX, orbY, 26);
      orbGrad.addColorStop(0, '#ffffff');
      orbGrad.addColorStop(0.45, tether.color);
      orbGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = Math.min(1, fade * 1.25);
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(orbX, orbY, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Sort & draw entities by Y (Titan Rituals render above dark vignette overlay)
    const renderables: { y: number; draw: () => void }[] = [];
    const titanRitualAnimations: MergeVfxEntity[] = [];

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
      if (m.isTitanRitual) {
        titanRitualAnimations.push(m);
      } else {
        renderables.push({ y: m.y + 1, draw: () => this.renderMergeAnimation(m) });
      }
    }

    for (const g of this.guardians) {
      const isDragged = this.draggingGuardian?.guardian.id === g.id && this.draggingGuardian.moved;
      const renderPos = this.getGuardianRenderPos(g);
      const dragTilt = isDragged ? this.draggingGuardian!.tilt : 0;
      const isDimmed =
        focusDimActive &&
        activeFocus !== null &&
        g.id !== activeFocus.id &&
        !compatibleMap.has(g.id);
      const idleGlint = readyPairIds.has(g.id) ? idleGlintPulse : 0;
      renderables.push({
        y: isDragged ? 9999 : renderPos.isArcing ? renderPos.groundY + 120 : renderPos.y,
        draw: () => this.renderGuardian(g, renderPos.x, renderPos.y, isDimmed, idleGlint, isDragged, dragTilt, renderPos.groundY),
      });
    }

    for (const e of this.enemies) {
      renderables.push({ y: e.y, draw: () => this.renderEnemy(e) });
    }

    renderables.sort((a, b) => a.y - b.y);
    for (const r of renderables) r.draw();

    // Subtle dark vignette/dim overlay during Rank VII Awakening Ritual
    if (titanRitualAnimations.length > 0 || this.ritualSlowMoTimer > 0) {
      const focal = titanRitualAnimations[0];
      const wave = focal
        ? Math.sin(Math.min(1, focal.t / focal.duration) * Math.PI)
        : Math.min(1, this.ritualSlowMoTimer / 0.55);
      const vigAlpha = Math.max(0.28, Math.min(0.68, 0.32 + wave * 0.36));
      ctx.save();
      const vig = ctx.createRadialGradient(
        focal?.x ?? GAME_WIDTH * 0.5,
        (focal?.y ?? GAME_HEIGHT * 0.4) - 40,
        90,
        GAME_WIDTH * 0.5,
        GAME_HEIGHT * 0.45,
        GAME_HEIGHT * 0.65
      );
      vig.addColorStop(0, `rgba(10, 6, 22, ${vigAlpha * 0.4})`);
      vig.addColorStop(1, `rgba(6, 4, 14, ${vigAlpha})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      ctx.restore();

      for (const rm of titanRitualAnimations) {
        this.renderMergeAnimation(rm);
      }
    }

    for (const p of this.projectiles) {
      const spr = this.assets.projectiles[p.element];
      const size = p.rank >= 3 ? 66 : 50;
      const aspect = spr.width / spr.height;
      const drawRot =
        p.element === 'dark' ? this.totalTime * 6.5 + p.id : p.rotation + Math.PI * 0.25;
      this.drawSprite(spr, p.x, p.y, size * aspect, size, 0.5, 0.5, false, drawRot);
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

    // Radial countdown arcs for Boss Pedestal Slam Telegraphs & Cracked Pedestal timers
    for (const tl of this.activeTelegraphs) {
      const p = Math.max(0, Math.min(1, tl.t / tl.duration));
      const rem = Math.max(0, tl.duration - tl.t).toFixed(1);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 220, 120, 0.35)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(tl.x, tl.y - 26, 56, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = p > 0.7 ? '#ff3b2f' : '#ffaa3b';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.arc(tl.x, tl.y - 26, 56, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * p);
      ctx.stroke();

      this.drawOutlinedText(`⚠️ ${rem}с`, tl.x, tl.y + 54, '#ff7755', 22, 'center');
      ctx.restore();
    }

    for (let i = 0; i < COMBAT_SLOT_COUNT; i++) {
      const crackTimer = this.pedestalCrackTimer[i] ?? 0;
      if (crackTimer <= 0) continue;
      const pos = this.getSlotPos(i);
      const hasTl = this.activeTelegraphs.some((tl) => tl.slotIndex === i);
      const labelY = hasTl ? pos.y + 78 : pos.y + 52;
      this.drawOutlinedText(`💥 -30% AS ${crackTimer.toFixed(1)}с`, pos.x, labelY, '#ff9a66', 18, 'center');
    }

    // Live Merge / Swap Preview Pill above hovered target
    if (hoveredSlotIndex !== -1 && hoveredInteraction) {
      const pos = this.getSlotPos(hoveredSlotIndex);
      if (hoveredInteraction.kind === 'merge_ready') {
        const res = hoveredInteraction.result;
        const targetSpec =
          res.titanSpec ?? res.soloSpec ?? getSoloSpec(res.elA, res.targetRank as SoloRank);
        const elements = res.titanSpec ? res.titanSpec.elements : [res.elA];
        const excludeSet = new Set([
          hoveredInteraction.participants[0].id,
          hoveredInteraction.participants[1].id,
        ]);
        const lordBonuses = this.getActiveLordBonuses(excludeSet);
        const lordMult = this.isSlotCombat(hoveredSlotIndex)
          ? 1 + elements.reduce((acc, el) => acc + lordBonuses[el], 0)
          : 1;
        const txt = `${getMergePreviewText(res)} · DPS ${getEffectiveDps(targetSpec, 1, lordMult)}`;
        this.renderMergePreviewPill(txt, pos.x, pos.y - 148, targetSpec.color);
      } else {
        this.renderMergePreviewPill('⇄ Обмен позициями', pos.x, pos.y - 148, '#45e6ff');
      }
    }

    // Merge preview capsules above all compatible partners (always shown for Rank 6 targets and unselected/non-hovered partners)
    for (const partner of focusPartnerHighlights) {
      if (hoveredSlotIndex === partner.guardian.slotIndex) continue;
      const pos = this.getSlotPos(partner.guardian.slotIndex);
      const res = partner.result;
      if (res.titanSpec) {
        const label = `✦ ${res.titanSpec.shortNameRu}`;
        this.renderMergePreviewPill(label, pos.x, pos.y - 144, res.titanSpec.color);
      } else {
        const label = `+ → ${RANK_ROMAN[res.targetRank]}`;
        this.renderMergePreviewPill(label, pos.x, pos.y - 128, '#ffe55c');
      }
    }
  }

  private getActiveFocusGuardian(): Guardian | null {
    if (this.draggingGuardian && this.draggingGuardian.guardian.state === 'active') {
      return this.draggingGuardian.guardian;
    }
    if (this.selectedId !== null) {
      return this.guardians.find((g) => g.id === this.selectedId && g.state === 'active') ?? null;
    }
    return null;
  }

  private drawRainbowSynthesisRing(
    x: number,
    y: number,
    rx: number,
    ry: number,
    lineWidth = 4.5
  ): void {
    const ctx = this.ctx;
    const palette = ['#ff5e2b', '#ffd94a', '#42d65c', '#36b5ff', '#b05cff'];
    const segs = 15;
    const rot = this.totalTime * 1.4;
    ctx.save();
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#fff2a6';
    ctx.shadowBlur = 12;
    for (let s = 0; s < segs; s++) {
      const a0 = rot + (s * Math.PI * 2) / segs;
      const a1 = rot + ((s + 1.08) * Math.PI * 2) / segs;
      ctx.strokeStyle = palette[s % palette.length];
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, a0, a1);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawMagneticTether(from: Vec2, to: Vec2, color: string, isRainbow = false): void {
    const ctx = this.ctx;
    ctx.save();
    if (isRainbow) {
      const grad = ctx.createLinearGradient(from.x, from.y - 24, to.x, to.y - 24);
      grad.addColorStop(0, '#ff6b4a');
      grad.addColorStop(0.25, '#ffe55c');
      grad.addColorStop(0.5, '#52e877');
      grad.addColorStop(0.75, '#4ac8ff');
      grad.addColorStop(1, color);
      ctx.strokeStyle = grad;
    } else {
      ctx.strokeStyle = color;
    }
    ctx.lineWidth = isRainbow ? 7 : 6;
    ctx.shadowColor = isRainbow ? '#ffffff' : '#ffe55c';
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

    // Snappy T1 -> Rank 2 hatchling fusion: vortex & flash (frames 0..6), then actual T1 baby pop-in!
    if (m.targetRank === 2) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, 0.45 + progress * 0.55);
      this.drawSprite(this.assets.auraGold, m.x, m.y + 6, 148, 72, 0.5, 0.5);
      ctx.restore();

      if (progress < 0.62) {
        const subP = progress / 0.62;
        const vortexIdx = Math.min(6, Math.floor(subP * 7));
        const sc = 0.94 + subP * 0.16;
        this.drawGridFrame(frames[vortexIdx], m.x, m.y + 14, 186, false, 0, sc, sc);
        return;
      }

      const emergeP = (progress - 0.62) / 0.38;
      const t1Frames = this.assets.guardiansT1Anim[m.elA];
      if (emergeP < 0.85) {
        const glowS = 260 * (1 - emergeP * 0.65);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - emergeP) * 0.85;
        this.drawSprite(this.assets.vfxHatchGlow, m.x, m.y - 42, glowS, glowS);
        ctx.restore();
      }
      if (t1Frames && t1Frames.length === 12) {
        const hatchSeq = [6, 7, 10, 0];
        const t1Idx = hatchSeq[Math.min(3, Math.floor(emergeP * 4))];
        const popScale =
          emergeP < 0.55
            ? 0.72 + (emergeP / 0.55) * 0.36
            : 1.08 - ((emergeP - 0.55) / 0.45) * 0.08;
        this.drawGridFrame(t1Frames[t1Idx], m.x, m.y + 12, 172, false, 0, popScale, popScale);
      }
      return;
    }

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

    if (m.isTitanRitual) {
      const titanSpec = getTitanSpec(m.resultDragonId);
      const rayPulse = Math.sin(progress * Math.PI);
      const rayIntensity = 0.25 + rayPulse * 0.72;
      const rayLen = 250 + rayPulse * 145;
      const rayRot = this.totalTime * 1.15;
      const rayCount = 12;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(m.x, m.y - 36);
      for (let r = 0; r < rayCount; r++) {
        const ang = rayRot + (r * Math.PI * 2) / rayCount;
        const spread = r % 2 === 0 ? 0.14 : 0.08;
        const rGrad = ctx.createLinearGradient(0, 0, Math.cos(ang) * rayLen, Math.sin(ang) * rayLen);
        rGrad.addColorStop(0, '#fff9d6');
        rGrad.addColorStop(0.38, r % 2 === 0 ? '#ffe55c' : titanSpec.color);
        rGrad.addColorStop(1, 'rgba(255, 229, 92, 0)');
        ctx.globalAlpha = rayIntensity * (r % 2 === 0 ? 0.48 : 0.34);
        ctx.fillStyle = rGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang - spread) * rayLen, Math.sin(ang - spread) * rayLen);
        ctx.lineTo(Math.cos(ang + spread) * rayLen, Math.sin(ang + spread) * rayLen);
        ctx.closePath();
        ctx.fill();
      }
      const coreR = 95 + rayPulse * 55;
      const coreGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, coreR);
      coreGrad.addColorStop(0, 'rgba(255, 255, 232, 0.85)');
      coreGrad.addColorStop(0.5, `${titanSpec.secondaryColor ?? '#ffe55c'}66`);
      coreGrad.addColorStop(1, 'rgba(255, 229, 92, 0)');
      ctx.globalAlpha = rayIntensity;
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, coreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.4 + progress * 0.6);
    const auraW = m.isTitanRitual ? 225 : 155;
    const auraH = m.isTitanRitual ? 112 : 78;
    this.drawSprite(this.assets.auraGold, m.x, m.y + 6, auraW, auraH, 0.5, 0.5);
    ctx.restore();

    const cellHMap: Record<number, number> = { 3: 196, 4: 212, 5: 226, 6: 240, 7: 262 };
    const cellH = cellHMap[m.targetRank] ?? 212;
    this.drawGridFrame(frames[frameIdx], m.x, m.y + 16, cellH, false, 0, scale, scaleY);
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
    const titanSpec = this.getGuardianTitanSpec(g);
    const profile = getRankIdleProfile(g.rank, Boolean(titanSpec?.isPrimordialAbsolute));
    const hasBlinkFrame5 = g.rank === 7 && Boolean(titanSpec?.isHybrid);
    return resolveT2IdleFrame(
      g.idlePhase,
      g.idleOffset,
      g.blinkRemaining,
      hasBlinkFrame5,
      profile.breathPeriod
    );
  }

  private resolveGuardianCombatFrame(g: Guardian, t2Idx: number): SpriteAsset | null {
    if (g.rank === 7) {
      const titanSpec = this.getGuardianTitanSpec(g);
      if (titanSpec) {
        if (this.assets.dedicatedT2Ids.has(titanSpec.id)) {
          const dedicatedFrames = this.assets.dragonsT2Anim[titanSpec.id];
          return dedicatedFrames?.[t2Idx] ?? dedicatedFrames?.[0] ?? null;
        }
        if (titanSpec.isHybrid) {
          const mergeFrames = this.assets.mergesAnim[titanSpec.mergeKey];
          if (mergeFrames && mergeFrames.length > 0) {
            const isIdleState = g.attackAnimTimer <= 0 && this.status !== 'victory';
            const mappedIdx = isIdleState
              ? resolveHybridMergeIdleFrame(
                  g.idlePhase,
                  g.idleOffset,
                  getRankIdleProfile(7, false).breathPeriod
                )
              : (Game.HYBRID_MERGE_COMBAT_MAP[t2Idx % Game.HYBRID_MERGE_COMBAT_MAP.length] ?? 15);
            return mergeFrames[Math.min(mergeFrames.length - 1, mappedIdx)] ?? mergeFrames[0];
          }
          const fallbackFrames = this.assets.dragonsT2Anim[titanSpec.id];
          return fallbackFrames?.[t2Idx] ?? fallbackFrames?.[0] ?? null;
        }
        const absFrames = this.assets.dragonsT2Anim[titanSpec.primaryElement];
        return absFrames?.[t2Idx] ?? absFrames?.[0] ?? null;
      }
    }
    const soloFrames = this.assets.dragonsT2Anim[g.element];
    return soloFrames?.[t2Idx] ?? soloFrames?.[0] ?? null;
  }

  private resolveTitanPortraitFrame(spec: TitanSpec, seedOffset = 0): SpriteAsset | null {
    if (this.assets.dedicatedT2Ids.has(spec.id)) {
      const frameIdx = resolveCodexIdleFrame(this.totalTime, false, seedOffset);
      const dedicatedFrames = this.assets.dragonsT2Anim[spec.id];
      return dedicatedFrames?.[frameIdx] ?? dedicatedFrames?.[0] ?? null;
    }
    if (spec.isHybrid) {
      const mergeFrames = this.assets.mergesAnim[spec.mergeKey];
      if (mergeFrames && mergeFrames.length > 0) {
        const mappedIdx = resolveCodexIdleFrame(this.totalTime, true, seedOffset);
        return mergeFrames[Math.min(mergeFrames.length - 1, mappedIdx)] ?? mergeFrames[0];
      }
      const frameIdx = resolveCodexIdleFrame(this.totalTime, false, seedOffset);
      const fallback = this.assets.dragonsT2Anim[spec.id];
      return fallback?.[frameIdx] ?? fallback?.[0] ?? null;
    }
    const frameIdx = resolveCodexIdleFrame(this.totalTime, false, seedOffset);
    const absFrames = this.assets.dragonsT2Anim[spec.primaryElement];
    return absFrames?.[frameIdx] ?? absFrames?.[0] ?? null;
  }

  private drawDarkStonePedestal(
    x: number,
    y: number,
    rx: number,
    ry: number,
    rimColor: string | null
  ): void {
    const ctx = this.ctx;
    ctx.save();
    const grad = ctx.createRadialGradient(x, y - ry * 0.2, rx * 0.15, x, y, rx);
    grad.addColorStop(0, '#443f48');
    grad.addColorStop(0.68, '#28242c');
    grad.addColorStop(1, '#141117');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rimColor ?? '#5f5866';
    ctx.lineWidth = rimColor ? 4 : 2.5;
    if (rimColor) {
      ctx.shadowColor = rimColor;
      ctx.shadowBlur = 10;
    }
    ctx.stroke();

    if (rimColor) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, y, rx * 0.82, ry * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSilverOctagonPedestal(
    x: number,
    y: number,
    rx: number,
    ry: number,
    doubleRuneRing: boolean,
    elementColor: string
  ): void {
    const ctx = this.ctx;
    ctx.save();
    const drawOct = (radX: number, radY: number) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
        const px = x + Math.cos(a) * radX;
        const py = y + Math.sin(a) * radY;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    const grad = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
    grad.addColorStop(0, '#f4f8ff');
    grad.addColorStop(0.5, '#b4c2d4');
    grad.addColorStop(1, '#68798f');
    ctx.fillStyle = grad;
    drawOct(rx, ry);
    ctx.fill();
    ctx.strokeStyle = doubleRuneRing ? elementColor : '#e8f2ff';
    ctx.lineWidth = doubleRuneRing ? 4 : 3;
    if (doubleRuneRing) {
      ctx.shadowColor = elementColor;
      ctx.shadowBlur = 12;
    }
    ctx.stroke();

    if (doubleRuneRing) {
      ctx.shadowBlur = 0;
      // Outer rotating elemental rune ring
      ctx.strokeStyle = elementColor;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -this.totalTime * 28;
      ctx.beginPath();
      ctx.ellipse(x, y, rx * 1.12, ry * 1.14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner crisp silver rune ring
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, rx * 0.78, ry * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawOrbitingCrystal(
    cx: number,
    cy: number,
    size: number,
    primaryColor: string,
    secondaryColor: string,
    isRelic: boolean
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(cx, cy);
    const w = size * 0.56;
    const h = size;

    // Additive glow halo around orbiting crystal
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const haloR = size * (isRelic ? 1.75 : 1.45);
    const halo = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, haloR);
    halo.addColorStop(0, isRelic ? 'rgba(255, 245, 190, 0.55)' : `${secondaryColor}66`);
    halo.addColorStop(0.5, `${primaryColor}44`);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.shadowColor = primaryColor;
    ctx.shadowBlur = isRelic ? 12 : 8;

    // Left illuminated facet
    ctx.fillStyle = secondaryColor;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(-w, -h * 0.15);
    ctx.lineTo(0, h * 0.85);
    ctx.closePath();
    ctx.fill();

    // Right shaded facet
    ctx.fillStyle = primaryColor;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w, -h * 0.15);
    ctx.lineTo(0, h * 0.85);
    ctx.closePath();
    ctx.fill();

    // Outline + relic gold band
    ctx.shadowBlur = 0;
    ctx.strokeStyle = isRelic ? '#ffe57a' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = isRelic ? 2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w, -h * 0.15);
    ctx.lineTo(0, h * 0.85);
    ctx.lineTo(-w, -h * 0.15);
    ctx.closePath();
    ctx.stroke();

    if (isRelic) {
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-w * 0.85, -h * 0.15);
      ctx.lineTo(w * 0.85, -h * 0.15);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawGoldenCrown(
    x: number,
    y: number,
    gemColor: string,
    targetCtx: CanvasRenderingContext2D = this.ctx,
    scale = 1
  ): void {
    const ctx = targetCtx;
    ctx.save();
    ctx.translate(x, y);
    if (scale !== 1) ctx.scale(scale, scale);
    ctx.shadowColor = '#ffe55c';
    ctx.shadowBlur = 14;

    const grad = ctx.createLinearGradient(-22, -22, 22, 10);
    grad.addColorStop(0, '#fff7b2');
    grad.addColorStop(0.5, '#ffd43b');
    grad.addColorStop(1, '#c47b08');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#5a3200';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-22, 8);
    ctx.lineTo(-26, -12);
    ctx.lineTo(-10, -2);
    ctx.lineTo(0, -22);
    ctx.lineTo(10, -2);
    ctx.lineTo(26, -12);
    ctx.lineTo(22, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crown tips + center elemental jewel
    ctx.shadowBlur = 0;
    const tips = [
      { tx: -26, ty: -12, r: 3.5 },
      { tx: 0, ty: -22, r: 4.5 },
      { tx: 26, ty: -12, r: 3.5 },
    ];
    for (const t of tips) {
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(t.tx, t.ty, t.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = gemColor;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawWingedAstrolabe(
    x: number,
    y: number,
    primaryColor: string,
    secondaryColor: string,
    targetCtx: CanvasRenderingContext2D = this.ctx,
    scale = 1
  ): void {
    const ctx = targetCtx;
    ctx.save();
    ctx.translate(x, y);
    if (scale !== 1) ctx.scale(scale, scale);
    const profile = getRankIdleProfile(7, true);
    const pulse = 1 + Math.sin(this.totalTime * 1.6) * 0.035;

    // Additive luminous plasma core & wing glow behind dragon
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 118 * pulse);
    glow.addColorStop(0, 'rgba(255, 252, 224, 0.72)');
    glow.addColorStop(0.45, `${primaryColor}77`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 118 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Symmetric plasma astrolabe wings (left & right)
    for (const dir of [-1, 1] as const) {
      ctx.save();
      ctx.scale(dir, 1);
      for (let f = 0; f < 3; f++) {
        ctx.strokeStyle = f === 0 ? '#fff6bd' : f === 1 ? secondaryColor : primaryColor;
        ctx.globalAlpha = 0.85 - f * 0.16;
        ctx.lineWidth = 5 - f;
        ctx.shadowColor = primaryColor;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(42, -8 + f * 12);
        ctx.quadraticCurveTo(92 + f * 10, -48 + f * 18, 118 - f * 14, -76 + f * 24);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    // Counter-rotating concentric astrolabe rings
    const rotA = this.totalTime * profile.astrolabeOuterSpeed;
    const rotB = this.totalTime * profile.astrolabeInnerSpeed;
    ctx.shadowColor = secondaryColor;
    ctx.shadowBlur = 14;

    ctx.save();
    ctx.rotate(rotA);
    ctx.strokeStyle = '#ffe97d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const a = (Math.PI * 0.5 * k);
      ctx.fillStyle = primaryColor;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 74, Math.sin(a) * 74, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.rotate(rotB);
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 2.8;
    ctx.setLineDash([14, 9]);
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private drawTitanCadenceArc(
    g: Guardian,
    titanSpec: TitanSpec | null,
    x: number,
    y: number
  ): void {
    const ctx = this.ctx;
    const rx = 86;
    const ry = 40;
    const cadence = titanSpec?.ultEveryNShots ?? titanSpec?.healEveryNShots ?? titanSpec?.goldEveryNShots;
    const rot = this.totalTime * 0.75;

    ctx.save();
    if (cadence && cadence > 0) {
      const step = g.shotsFired % cadence;
      const ratio = step / cadence;
      const nextIsUlt = (g.shotsFired + 1) % cadence === 0;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = nextIsUlt ? '#ffffff' : (titanSpec?.secondaryColor ?? '#ffe55c');
      ctx.shadowColor = nextIsUlt ? '#ffe55c' : (titanSpec?.color ?? '#ffd94a');
      ctx.shadowBlur = nextIsUlt ? 16 : 8;
      ctx.lineWidth = nextIsUlt ? 6.5 : 5;
      const sweep = Math.max(0.18, ratio * Math.PI * 2);
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, rot, rot + sweep);
      ctx.stroke();
    } else if (titanSpec) {
      const pulseAlpha = 0.55 + Math.sin(this.totalTime * 4) * 0.28;
      ctx.globalAlpha = pulseAlpha;
      ctx.strokeStyle = titanSpec.color;
      ctx.lineWidth = 4.5;
      ctx.shadowColor = titanSpec.secondaryColor;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, rot, rot + Math.PI * 0.85);
      ctx.stroke();
      ctx.strokeStyle = titanSpec.secondaryColor;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, rot + Math.PI, rot + Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawVectorStar(x: number, y: number, r: number, fill: string, stroke: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.44;
      const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawVectorDiamond(x: number, y: number, rx: number, ry: number, fill: string, stroke: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - ry);
    ctx.lineTo(x + rx, y);
    ctx.lineTo(x, y + ry);
    ctx.lineTo(x - rx, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawPedestalFrontBadge(
    g: Guardian,
    x: number,
    y: number,
    idleGlint: number,
    titanSpec: TitanSpec | null
  ): void {
    const ctx = this.ctx;
    ctx.save();

    if (g.rank === 7) {
      // Rank 7: ✦ MAX badge with NO merge stars!
      const pw = 88;
      const ph = 24;
      ctx.fillStyle = 'rgba(20, 12, 28, 0.94)';
      ctx.strokeStyle = titanSpec?.color ?? '#ffe55c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(x - pw * 0.5, y - ph * 0.5, pw, ph, 11);
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText('✦ MAX', x, y + 6, '#ffe885', 16, 'center');
      ctx.restore();
      return;
    }

    const pw = g.rank === 2 || g.rank === 4 ? 64 : 46;
    const ph = 24;
    ctx.fillStyle = g.rank >= 5 ? 'rgba(54, 34, 8, 0.94)' : g.rank >= 3 ? 'rgba(38, 48, 62, 0.94)' : 'rgba(22, 18, 24, 0.94)';
    ctx.strokeStyle =
      idleGlint > 0
        ? '#fff275'
        : g.rank >= 5
          ? '#ffd54f'
          : g.rank >= 3
            ? '#d8ecff'
            : g.rank === 2
              ? ELEMENT_COLORS[g.element]
              : '#8a8292';
    ctx.lineWidth = idleGlint > 0 ? 3 : 2;
    if (idleGlint > 0) {
      ctx.shadowColor = '#ffe55c';
      ctx.shadowBlur = 12 * idleGlint;
    }
    ctx.beginPath();
    ctx.roundRect(x - pw * 0.5, y - ph * 0.5, pw, ph, 11);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    if (g.rank === 1) {
      this.drawVectorStar(x, y, 8.5, idleGlint > 0 ? '#fff6a6' : '#f0e6d2', '#2b2016');
    } else if (g.rank === 2) {
      this.drawVectorStar(x - 12, y, 8, idleGlint > 0 ? '#fff6a6' : '#ffe48a', '#2b2016');
      this.drawVectorStar(x + 12, y, 8, idleGlint > 0 ? '#fff6a6' : '#ffe48a', '#2b2016');
    } else if (g.rank === 3) {
      this.drawVectorDiamond(x, y, 7.5, 9.5, idleGlint > 0 ? '#fff6a6' : '#b8ebff', '#1c2b3d');
    } else if (g.rank === 4) {
      this.drawVectorDiamond(x - 11, y, 7, 9, idleGlint > 0 ? '#fff6a6' : '#85f0ff', '#1c2b3d');
      this.drawVectorDiamond(x + 11, y, 7, 9, idleGlint > 0 ? '#fff6a6' : '#85f0ff', '#1c2b3d');
    } else if (g.rank === 5) {
      this.drawVectorStar(x, y, 9.5, idleGlint > 0 ? '#ffffff' : '#ffd54f', '#5a3200');
    } else if (g.rank === 6) {
      this.drawOutlinedText('👑', x, y + 6, '#ffe55c', 16, 'center');
    }

    if (idleGlint > 0) {
      ctx.globalAlpha = 0.65 * idleGlint;
      ctx.fillStyle = '#fff9c4';
      ctx.beginPath();
      ctx.ellipse(x, y, pw * 0.42, ph * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderGuardian(
    g: Guardian,
    x: number,
    y: number,
    isDimmed = false,
    idleGlint = 0,
    isDragged = false,
    dragTilt = 0,
    groundY = y
  ): void {
    const ctx = this.ctx;
    const animT1 = this.assets.guardiansT1Anim[g.element];
    const hasT1Anim = Boolean(animT1 && animT1.length === 12);
    const animT2 = this.assets.dragonsT2Anim[g.element];
    const eggFrames = this.getEggAnimFrames(g.element);
    const hasEggAnim = eggFrames && eggFrames.length === 12;

    ctx.save();
    if (isDimmed) {
      ctx.globalAlpha = 0.62;
    }

    if (g.state === 'egg') {
      if (hasEggAnim) {
        const elapsed = Math.max(0, 0.72 - g.stateTimer);
        const fIdx = elapsed < 0.18 ? (elapsed < 0.09 ? 0 : 1) : 2 + Math.floor(Math.min(0.9999, (elapsed - 0.18) / 0.54) * 6);
        if (isDimmed) ctx.filter = 'brightness(0.65)';
        this.drawGridFrame(eggFrames[fIdx], x, y + 6, 158, false);
        ctx.filter = 'none';
      }
      ctx.restore();
      return;
    }

    if (g.state === 'hatching') {
      const p = Math.max(0, Math.min(1, 1 - g.stateTimer / 0.24));
      if (isDimmed) ctx.filter = 'brightness(0.65)';
      this.drawSprite(this.assets.vfxHatchGlow, x, y - 34, 195 + p * 85, 195 + p * 85);
      if (hasEggAnim) this.drawGridFrame(eggFrames[p < 0.5 ? 8 : 9], x, y + 6, 158, false);
      const popY = y - Math.sin(p * Math.PI) * 58;
      const popScale = 0.54 + p * 0.46;
      if (g.rank <= 2 && hasT1Anim) {
        const hatchSeq = [4, 6, 7, 0];
        this.drawGridFrame(animT1[hatchSeq[Math.min(3, Math.floor(p * 4))]], x, popY + 12, 168, g.flipX, 0, popScale, popScale);
      } else {
        const hatchSeq = [7, 10, 14, 0];
        const idx = hatchSeq[Math.min(3, Math.floor(p * 4))];
        const spr = this.resolveGuardianCombatFrame(g, idx) ?? animT2?.[idx];
        if (spr) {
          this.drawGridFrame(spr, x, popY + 14, 200, g.flipX, 0, popScale, popScale);
        }
      }
      ctx.filter = 'none';
      ctx.restore();
      return;
    }

    const titanSpec = this.getGuardianTitanSpec(g);
    const elColor = ELEMENT_COLORS[g.element];
    const isLordOrAbsolute =
      (g.rank === 6 || Boolean(titanSpec?.isPrimordialAbsolute)) && this.isSlotCombat(g.slotIndex);
    const auraScale =
      g.rank === 7 ? 1.44 : g.rank === 6 ? 1.3 : g.rank === 5 ? 1.18 : g.rank >= 3 ? 1.08 : 0.96;

    // Anchor pedestal/rings to the guardian's home/target slot while dragged or arcing
    const isArcing = Boolean(g.swapArc);
    const homePos = this.getSlotPos(g.slotIndex);
    const pedX = isDragged || isArcing ? homePos.x : x;
    const pedY = isDragged || isArcing ? homePos.y : y;

    // 1. Pedestal by Age / Rank ("3 Ages x Star/Diamond" + Rank 7 Titan)
    if (g.rank === 1) {
      this.drawDarkStonePedestal(pedX, pedY + 6, 48, 22, null);
    } else if (g.rank === 2) {
      this.drawDarkStonePedestal(pedX, pedY + 6, 53, 24, elColor);
    } else if (g.rank === 3) {
      this.drawSilverOctagonPedestal(pedX, pedY + 6, 57, 26, false, elColor);
    } else if (g.rank === 4) {
      this.drawSilverOctagonPedestal(pedX, pedY + 6, 61, 28, true, elColor);
    } else if (g.rank === 5) {
      this.drawSprite(this.assets.auraGold, pedX, pedY + 6, 132 * 1.18, 66 * 1.18, 0.5, 0.5);
      ctx.save();
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(pedX, pedY + 6, 64, 29, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (g.rank === 6) {
      this.drawSprite(this.assets.auraGold, pedX, pedY + 6, 132 * 1.3, 66 * 1.3, 0.5, 0.5);
      this.drawRainbowSynthesisRing(pedX, pedY + 6, 74, 34, 4.2);
    } else {
      // Rank 7: Dual-color / Astral Altar (1.44x)
      this.drawSprite(this.assets.auraGold, pedX, pedY + 6, 132 * 1.44, 66 * 1.44, 0.5, 0.5);
      ctx.save();
      ctx.strokeStyle = titanSpec?.color ?? elColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(pedX, pedY + 6, 78, 36, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = titanSpec?.secondaryColor ?? '#ffe55c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(pedX, pedY + 6, 65, 29, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      this.drawTitanCadenceArc(g, titanSpec, pedX, pedY + 6);
    }

    if (isLordOrAbsolute) {
      ctx.save();
      ctx.strokeStyle = elColor;
      ctx.globalAlpha *= 0.78;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -this.totalTime * 35;
      ctx.beginPath();
      ctx.ellipse(pedX, pedY + 6, 72 * auraScale, 34 * auraScale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Idle synchronized 2.5s golden glint pulse around pedestal ring
    if (idleGlint > 0 && !isDimmed) {
      ctx.save();
      ctx.strokeStyle = '#ffe55c';
      ctx.globalAlpha = 0.8 * idleGlint;
      ctx.lineWidth = 4.5;
      ctx.shadowColor = '#ffe55c';
      ctx.shadowBlur = 16 * idleGlint;
      ctx.beginPath();
      ctx.ellipse(pedX, pedY + 6, 62 * auraScale, 29 * auraScale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.selectedId === g.id) {
      ctx.save();
      ctx.strokeStyle = '#ffe55c';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(pedX, pedY + 6, 68, 33, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const isAttacking = g.attackAnimTimer > 0;
    const profile = getRankIdleProfile(g.rank, Boolean(titanSpec?.isPrimordialAbsolute));
    const recoilScale = 1 + g.recoil * 0.05;
    const rawBreathWave =
      isAttacking || isDragged || isArcing
        ? 0
        : evaluateBreathWave(g.idlePhase, g.idleOffset, profile.breathPeriod);
    const blend = Math.max(0, Math.min(1, g.idleBlend ?? 1));
    const smoothBlend = blend * blend * (3 - 2 * blend);
    const breathWave = rawBreathWave * smoothBlend;
    const springSx = g.animScaleX ?? 1;
    const springSy = g.animScaleY ?? 1;
    const dragScale = isDragged ? 1.08 : 1;
    const finalSx = recoilScale * springSx * (1 + breathWave * profile.breathAmpX) * dragScale;
    const finalSy = recoilScale * springSy * (1 + breathWave * profile.breathAmpY) * dragScale;

    const hoverY = !isDragged && !isArcing && profile.hoverAmpY > 0 ? -breathWave * profile.hoverAmpY : 0;
    const jumpY = (this.status === 'victory' ? Math.abs(Math.sin(g.victoryJumpPhase)) * -26 : 0) + hoverY;

    // Detached/dynamic ground contact shadow (shrunk while dragged, projected while arcing, grounded for standing dragons)
    const baseShadowRx = g.rank >= 5 ? 50 : g.rank >= 3 ? 44 : 38;
    const baseShadowRy = g.rank >= 5 ? 20 : g.rank >= 3 ? 17 : 15;
    if (isDragged) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(x, y + 34, baseShadowRx * 0.72, baseShadowRy * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (isArcing) {
      const liftRatio = Math.max(0, Math.min(1, (groundY - y) / 58));
      const arcShadowScale = 1 - liftRatio * 0.28;
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${0.42 - liftRatio * 0.16})`;
      ctx.beginPath();
      ctx.ellipse(x, groundY + 6, baseShadowRx * arcShadowScale, baseShadowRy * arcShadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      const shadowPulse = profile.hoverAmpY > 0 ? 1 - breathWave * 0.05 : 1;
      ctx.save();
      ctx.fillStyle = g.rank >= 3 ? 'rgba(0, 0, 0, 0.32)' : 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x, y + 6, baseShadowRx * shadowPulse, baseShadowRy * shadowPulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Prepare Y-sorted orbitals for Ranks 5 (2 crystals), 6 (3 shards), 7 (4 relic crystals)
    interface OrbitCrystal {
      cx: number;
      cy: number;
      sinVal: number;
      size: number;
      primaryColor: string;
      secondaryColor: string;
      isRelic: boolean;
    }
    const orbitals: OrbitCrystal[] = [];
    if (g.rank >= 5) {
      const count = g.rank === 5 ? 2 : g.rank === 6 ? 3 : 4;
      const rx = g.rank === 5 ? 66 : g.rank === 6 ? 74 : 82;
      const ry = g.rank === 5 ? 21 : g.rank === 6 ? 24 : 27;
      const centerY = (g.rank === 5 ? y - 62 : g.rank === 6 ? y - 68 : y - 74) + jumpY;
      const speed = profile.orbitalSpeed;
      const baseSize = g.rank === 5 ? 13 : g.rank === 6 ? 15 : 17;
      const pColor = titanSpec?.color ?? elColor;
      const sColor = titanSpec?.secondaryColor ?? '#fff3b0';

      for (let k = 0; k < count; k++) {
        const theta = this.totalTime * speed + g.idleOffset + (k * Math.PI * 2) / count;
        const sinVal = Math.sin(theta);
        const cosVal = Math.cos(theta);
        const depthScale = 0.82 + ((sinVal + 1) * 0.5) * 0.28;
        orbitals.push({
          cx: x + cosVal * rx,
          cy: centerY + sinVal * ry,
          sinVal,
          size: baseSize * depthScale,
          primaryColor: g.rank === 7 && k % 2 === 1 ? sColor : pColor,
          secondaryColor: g.rank === 7 && k % 2 === 1 ? pColor : '#fff7cc',
          isRelic: g.rank === 7,
        });
      }
    }

    // Back orbitals (sin(theta) < 0) drawn BEHIND dragon sprite
    for (const orb of orbitals) {
      if (orb.sinVal < 0) {
        this.drawOrbitingCrystal(orb.cx, orb.cy, orb.size, orb.primaryColor, orb.secondaryColor, orb.isRelic);
      }
    }

    // Behind-sprite glows: Rank 3 subtle wing glow, Rank 4 elemental aura, Rank 7 Primordial Winged Astrolabe
    if (!isDimmed) {
      if (g.rank === 3) {
        ctx.save();
        const wg = ctx.createRadialGradient(x, y - 64 + jumpY, 6, x, y - 64 + jumpY, 62);
        wg.addColorStop(0, `${elColor}55`);
        wg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.ellipse(x, y - 64 + jumpY, 66, 46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (g.rank === 4) {
        ctx.save();
        const eg = ctx.createRadialGradient(x, y - 68 + jumpY, 8, x, y - 68 + jumpY, 76);
        eg.addColorStop(0, `${elColor}77`);
        eg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.ellipse(x, y - 68 + jumpY, 78, 56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (g.rank === 7 && titanSpec?.isPrimordialAbsolute) {
        this.drawWingedAstrolabe(
          x,
          y - 78 + jumpY,
          titanSpec.color,
          titanSpec.secondaryColor
        );
      }
    }

    // 3. Draw Dragon Sprite
    ctx.save();
    if (isDimmed) {
      ctx.filter = 'brightness(0.65)';
    } else if (g.rank === 4) {
      ctx.shadowColor = elColor;
      ctx.shadowBlur = 14;
    }

    if (g.rank >= 3) {
      const cellHMap: Record<number, number> = { 3: 196, 4: 212, 5: 226, 6: 240, 7: 262 };
      const cellH = cellHMap[g.rank] ?? 212;
      const fIdx = this.getT2AnimFrameIndex(g);
      const spr = this.resolveGuardianCombatFrame(g, fIdx);
      if (spr) {
        this.drawGridFrame(spr, x, y + 16 + jumpY, cellH, g.flipX, isDragged ? dragTilt : 0, finalSx, finalSy);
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
      } else {
        fIdx = resolveT1IdleFrame(g.idlePhase, g.idleOffset, g.blinkRemaining);
      }

      const cellH = g.rank === 2 ? 172 : 154;
      this.drawGridFrame(animT1[fIdx], x, y + 12 + jumpY, cellH, g.flipX, isDragged ? dragTilt : 0, finalSx, finalSy);
    }
    ctx.restore();

    // Front orbitals (sin(theta) >= 0) drawn IN FRONT of dragon sprite
    for (const orb of orbitals) {
      if (orb.sinVal >= 0) {
        this.drawOrbitingCrystal(orb.cx, orb.cy, orb.size, orb.primaryColor, orb.secondaryColor, orb.isRelic);
      }
    }

    // Rank 6 Floating Golden Crown above head
    if (g.rank === 6) {
      const crownBob = Math.sin(this.totalTime * profile.crownBobSpeed + g.idleOffset) * profile.crownBobAmp;
      this.drawGoldenCrown(x, y - 156 + jumpY + crownBob, elColor);
    }

    // Subtle -35% dark tint overlay on incompatible guardians during Focus-Dimming
    if (isDimmed) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 6, 14, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y - 46 + jumpY, 68, 86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Pedestal front badge ("★", "★★", "◆", "◆◆", gold "★", "👑", "✦ MAX" with NO merge stars!)
    this.drawPedestalFrontBadge(g, pedX, pedY + 22, isDimmed ? 0 : idleGlint, titanSpec);

    // Cooldown bar on combat pedestals (neatly below front badge)
    if (this.isSlotCombat(g.slotIndex)) {
      const stats = this.getGuardianCombatStats(g);
      const haste = this.getNeighborHasteMult(g);
      const cdRatio = Math.max(0, Math.min(1, 1 - g.attackCooldown / (stats.cooldown / haste)));
      const barW = 68;
      const barX = pedX - barW * 0.5;
      const barY = pedY + 36;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(barX, barY, barW, 6);
      ctx.fillStyle = elColor;
      ctx.fillRect(barX + 1, barY + 1, (barW - 2) * cdRatio, 4);
    }

    if (g.stunTimer > 0) {
      const stunY = (g.rank === 7 ? y - 182 : g.rank === 6 ? y - 190 : y - 140) + jumpY;
      this.drawOutlinedText('💫', x, stunY, '#ff8866', 26, 'center');
    }

    ctx.restore();
  }

  private renderEnemy(e: Enemy): void {
    const ctx = this.ctx;
    const frames = this.getEnemyAnimFrames(e.kind);
    const hasAnim12 = frames && frames.length === 12;
    const targetCellH = e.kind === 'slime' ? 122 : e.kind === 'imp' ? 148 : e.kind === 'shield_knight' ? 132 : e.kind === 'stone_golem' ? 178 : 186;
    const hpBarOffsetH = e.kind === 'slime' ? 82 : e.kind === 'imp' ? 94 : e.kind === 'shield_knight' ? 112 : 152;
    const fadeAlpha = e.deathTimer > 0 ? Math.max(0, Math.min(1, e.deathTimer / 0.3)) : 1;
    const hasShield = (e.shieldHp ?? 0) > 0 && Boolean(e.shieldElement);

    if (hasShield && e.shieldElement && e.deathTimer <= 0 && !e.attackingBase) {
      const sColor = ELEMENT_COLORS[e.shieldElement];
      const pulse = 1 + Math.sin(this.totalTime * 6 + e.id) * 0.05;
      const rx = (e.kind.includes('golem') ? 64 : 44) * pulse;
      const ry = (e.kind.includes('golem') ? 54 : 38) * pulse;
      const cy = e.y - targetCellH * 0.36;
      ctx.save();
      ctx.fillStyle = sColor;
      ctx.globalAlpha = 0.14;
      ctx.beginPath();
      ctx.ellipse(e.x, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.88;
      ctx.strokeStyle = sColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(e.x, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Soft elliptical ground contact shadow beneath every enemy (shrinks on slime hop frames)
    const walkFrameIdx = hasAnim12
      ? e.deathTimer > 0 || e.freezeTimer > 0 || e.stunTimer > 0
        ? 11
        : e.hitRecoilTimer > 0
          ? 10
          : e.attackTimer > 0
            ? 9
            : e.idlePauseTimer > 0
              ? 8
              : Math.floor(e.walkPhase * 8) % 8
      : 0;
    const shadowSpec =
      e.kind === 'slime'
        ? { rx: 28, ry: 11 }
        : e.kind === 'imp'
          ? { rx: 34, ry: 12 }
          : e.kind === 'shield_knight'
            ? { rx: 32, ry: 12 }
            : e.kind === 'stone_golem'
              ? { rx: 48, ry: 18 }
              : { rx: 52, ry: 20 };
    const slimeAirScale =
      e.kind === 'slime' && walkFrameIdx >= 1 && walkFrameIdx <= 4 ? 0.72 : 1;
    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(
      e.x,
      e.y + 4,
      shadowSpec.rx * slimeAirScale,
      shadowSpec.ry * slimeAirScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    if (e.freezeTimer > 0) ctx.filter = 'hue-rotate(175deg) brightness(1.25) saturate(1.2)';
    else if (e.slowTimer > 0) ctx.filter = 'hue-rotate(155deg) saturate(1.35)';
    else if (e.hitFlash > 0) ctx.filter = 'brightness(1.75)';

    if (hasAnim12) {
      const frameIdx = walkFrameIdx;

      const squashT = e.squashTimer ?? 0;
      let enemyScaleX = 1;
      let enemyScaleY = 1;
      if (squashT > 0) {
        const sq = Math.sin((squashT / 0.14) * Math.PI);
        enemyScaleX = 1 + sq * 0.14;
        enemyScaleY = 1 - sq * 0.12;
      }
      this.drawGridFrame(frames[frameIdx], e.x, e.y, targetCellH, e.flipX, 0, enemyScaleX, enemyScaleY);
    }
    ctx.restore();

    if (e.deathTimer > 0 || e.attackingBase) return;

    if ((e.abyssMarkTimer ?? 0) > 0) {
      const markPulse = 1 + Math.sin(this.totalTime * 7 + e.id) * 0.1;
      const markCy = e.y - targetCellH * 0.42;
      const mr = (e.kind.includes('golem') ? 22 : 15) * markPulse;
      ctx.save();
      ctx.strokeStyle = '#d48cff';
      ctx.lineWidth = 2.8;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(e.x, markCy - mr);
      ctx.lineTo(e.x + mr * 0.72, markCy);
      ctx.lineTo(e.x, markCy + mr);
      ctx.lineTo(e.x - mr * 0.72, markCy);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    if ((e.rootTimer ?? 0) > 0) {
      ctx.save();
      ctx.strokeStyle = '#42d65c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 4, 34, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const barW = e.kind.includes('golem') ? 104 : 74;
    const barH = 18;
    const barX = e.x - barW * 0.5;
    const barY = e.y - hpBarOffsetH * 0.95 - 14;
    const innerX = barX + barW * 0.12;
    const innerY = barY + barH * 0.3;
    const innerW = barW * 0.77;
    const innerH = barH * 0.4;
    const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
    ctx.fillStyle = 'rgba(20, 14, 10, 0.88)';
    ctx.fillRect(innerX, innerY, innerW, innerH);
    if ((e.displayHp ?? e.hp) > e.hp) {
      const ghostRatio = Math.max(0, Math.min(1, (e.displayHp ?? e.hp) / e.maxHp));
      ctx.fillStyle = 'rgba(255, 250, 235, 0.92)';
      ctx.fillRect(innerX, innerY, innerW * ghostRatio, innerH);
    }
    ctx.fillStyle = ratio > 0.5 ? '#4ce364' : ratio > 0.25 ? '#ffc93c' : '#ff4d4d';
    ctx.fillRect(innerX, innerY, innerW * ratio, innerH);
    ctx.drawImage(this.assets.uiHpBar.canvas, barX, barY, barW, barH);

    if (hasShield && e.shieldElement) {
      const sMax = Math.max(1, e.shieldMaxHp ?? e.shieldHp ?? 1);
      const curShield = e.shieldHp ?? 0;
      const sRatio = Math.max(0, Math.min(1, curShield / sMax));
      const sBarY = barY - 12;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 22, 0.85)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.fillRect(barX + 2, sBarY, barW - 4, 8);
      if ((e.displayShieldHp ?? curShield) > curShield) {
        const ghostSRatio = Math.max(0, Math.min(1, (e.displayShieldHp ?? curShield) / sMax));
        ctx.fillStyle = 'rgba(255, 250, 235, 0.92)';
        ctx.fillRect(barX + 3, sBarY + 1, (barW - 6) * ghostSRatio, 6);
      }
      ctx.fillStyle = ELEMENT_COLORS[e.shieldElement];
      ctx.fillRect(barX + 3, sBarY + 1, (barW - 6) * sRatio, 6);
      ctx.strokeRect(barX + 2, sBarY, barW - 4, 8);
      ctx.restore();
    }

    const statusDots: string[] = [];
    if (e.burnTimer > 0) statusDots.push('#ff5e2b');
    if (e.poisonTimer > 0) statusDots.push('#42d65c');
    if ((e.brittleTimer ?? 0) > 0) statusDots.push('#9be7ff');
    if ((e.shockTimer ?? 0) > 0) statusDots.push('#ffd94a');
    if ((e.abyssMarkTimer ?? 0) > 0) statusDots.push('#b05cff');
    if ((e.shatterTimer ?? 0) > 0) statusDots.push('#ff70ff');
    if (statusDots.length > 0) {
      const spacing = 12;
      const startX = e.x - ((statusDots.length - 1) * spacing) * 0.5;
      const dotY = hasShield ? barY - 20 : barY - 7;
      ctx.save();
      for (let d = 0; d < statusDots.length; d++) {
        ctx.fillStyle = statusDots[d];
        ctx.strokeStyle = '#140c06';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(startX + d * spacing, dotY, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    if ((e.abyssMarkTimer ?? 0) > 0 && (e.abyssMarkDamage ?? 0) >= 20) {
      const markVal = Math.round(e.abyssMarkDamage ?? 0);
      const tagY = (hasShield ? barY - 30 : barY - 17) - (statusDots.length > 0 ? 10 : 0);
      this.drawOutlinedText(`💀${markVal}`, e.x, tagY, '#e2a3ff', 14, 'center');
    }

    if (e.isCommander && e.commanderAura) {
      const badge = e.commanderAura === 'haste' ? '⚡' : '💚';
      const badgeColor = e.commanderAura === 'haste' ? '#ffe55c' : '#6bff95';
      const markOffset = (e.abyssMarkTimer ?? 0) > 0 && (e.abyssMarkDamage ?? 0) >= 20 ? 16 : 0;
      const cmdY = (hasShield ? barY - 14 : barY) - (statusDots.length > 0 ? 18 : 6) - markOffset;
      this.drawOutlinedText(badge, e.x, cmdY, badgeColor, 22, 'center');
    }
  }

  private formatDamage(dmg: number): string {
    const v = Math.max(0, Math.round(dmg));
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
    if (v >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
    return `${v}`;
  }

  private drawFittedOutlinedText(
    text: string,
    x: number,
    y: number,
    maxW: number,
    color: string,
    baseSize: number,
    align: CanvasTextAlign
  ): void {
    const ctx = this.ctx;
    let size = baseSize;
    ctx.save();
    while (size > 11) {
      ctx.font = `900 ${size}px Nunito, sans-serif`;
      if (ctx.measureText(text).width <= maxW) break;
      size -= 1;
    }
    ctx.restore();
    this.drawOutlinedText(text, x, y, color, size, align);
  }

  private drawTreasureChestIcon(x: number, y: number, w: number, h: number, unlocked: boolean): void {
    const ctx = this.ctx;
    ctx.save();
    if (!unlocked) ctx.globalAlpha = 0.52;
    else {
      ctx.shadowColor = '#ffd54a';
      ctx.shadowBlur = 10;
    }

    const left = x - w * 0.5;
    const top = y - h * 0.5;

    // Chest base
    ctx.fillStyle = unlocked ? '#8c4e18' : '#4a3525';
    ctx.strokeStyle = unlocked ? '#ffe066' : '#807060';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(left, top + h * 0.34, w, h * 0.66, 4);
    ctx.fill();
    ctx.stroke();

    // Chest lid
    ctx.fillStyle = unlocked ? '#b8681c' : '#5c4432';
    ctx.beginPath();
    ctx.roundRect(left - 1, top, w + 2, h * 0.44, [6, 6, 2, 2]);
    ctx.fill();
    ctx.stroke();

    // Gold/iron clasp
    ctx.shadowBlur = 0;
    ctx.fillStyle = unlocked ? '#fff394' : '#9c9286';
    ctx.fillRect(x - 3, top + h * 0.28, 6, h * 0.34);

    if (unlocked) {
      ctx.fillStyle = 'rgba(255, 240, 130, 0.8)';
      ctx.fillRect(left + 4, top + h * 0.36, w - 8, 3);
    }
    ctx.restore();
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
    const waveHudText = this.isEndless
      ? `В${this.waveIndex + 1} ∞`
      : `${Math.min(this.waveIndex + 1, WAVES.length)}/${WAVES.length}`;
    this.drawOutlinedText(waveHudText, 256, 70, this.isEndless ? '#e2a3ff' : '#ffd98e', 27, 'left');

    // Glossy Gold Coin Counter
    ctx.save();
    if (this.goldHudScale > 1.001) {
      ctx.translate(456, 61);
      ctx.scale(this.goldHudScale, this.goldHudScale);
      ctx.translate(-456, -61);
    }
    this.drawGoldCoin(415, 60, 20);
    this.drawOutlinedText(`${this.gold}`, 446, 71, '#ffe47a', 32, 'left');
    ctx.restore();

    // x1 / x2 / x3 Speed button
    const sb = this.speedBtnRect;
    ctx.save();
    const speedGrad = ctx.createLinearGradient(sb.x, sb.y, sb.x, sb.y + sb.h);
    let speedStroke = '#7ec8ff';
    let speedTextColor = '#ffffff';
    if (this.timeScale === 1) {
      speedGrad.addColorStop(0, '#3e8ee8');
      speedGrad.addColorStop(1, '#1c4d94');
      speedStroke = '#9be0ff';
      speedTextColor = '#eef9ff';
    } else if (this.timeScale === 2) {
      speedGrad.addColorStop(0, '#ffcb4d');
      speedGrad.addColorStop(1, '#c46c0a');
      speedStroke = '#fff1a6';
      speedTextColor = '#fff7c9';
      ctx.shadowColor = 'rgba(255, 200, 64, 0.72)';
      ctx.shadowBlur = 12;
    } else {
      speedGrad.addColorStop(0, '#ff6d3b');
      speedGrad.addColorStop(1, '#a81c1c');
      speedStroke = '#ffe55c';
      speedTextColor = '#ffe875';
      ctx.shadowColor = 'rgba(255, 86, 44, 0.85)';
      ctx.shadowBlur = 16;
    }
    ctx.fillStyle = speedGrad;
    ctx.strokeStyle = speedStroke;
    ctx.lineWidth = this.timeScale === 3 ? 4 : 3;
    ctx.beginPath();
    ctx.roundRect(sb.x, sb.y, sb.w, sb.h, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    this.drawOutlinedText(`×${this.timeScale}`, sb.x + sb.w * 0.5, sb.y + 54, speedTextColor, 32, 'center');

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

    // Compact clickable Mode Pill below top bar (1:1 with this.modeBadgeRect, never overlaps Boss HP bar at x=270..810)
    const mbadge = this.modeBadgeRect;
    const isDaily = this.isDailyChallenge;
    const isHard = this.mode === 'hard';
    const mutCount = isHard ? this.activeMutators.size : 0;
    const modeTag = isDaily
      ? '📅 ЗАБЕГ ДНЯ ▾'
      : isHard
        ? mutCount > 0
          ? `🔥 HARD +${mutCount}⚡ ▾`
          : '🔥 HARD ▾'
        : '🌟 ХРОНИКИ ▾';
    ctx.fillStyle = isDaily
      ? 'rgba(24, 24, 58, 0.90)'
      : isHard
        ? 'rgba(54, 18, 16, 0.90)'
        : 'rgba(22, 36, 26, 0.88)';
    ctx.strokeStyle = isDaily ? '#7ec8ff' : isHard ? '#ff6a3d' : '#73ff9d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(mbadge.x, mbadge.y, mbadge.w, mbadge.h, 13);
    ctx.fill();
    ctx.stroke();
    this.drawFittedOutlinedText(
      modeTag,
      mbadge.x + mbadge.w * 0.5,
      mbadge.y + mbadge.h * 0.5 + 7,
      mbadge.w - 18,
      isDaily ? '#d4f0ff' : isHard ? '#ffd2a6' : '#c6ffd6',
      18,
      'center'
    );

    // 4 Interest Treasure Chests near Castle Gate (top-right wall, x: 822..1064)
    const tr = this.treasuryChestRect;
    const curInterest = Math.min(INTEREST_CAP, Math.floor(this.gold / 10));
    const litCount = INTEREST_THRESHOLDS.filter((th) => this.gold >= th).length;
    ctx.fillStyle = 'rgba(22, 16, 12, 0.88)';
    ctx.strokeStyle = litCount > 0 ? '#ffd54f' : '#7a603a';
    ctx.lineWidth = litCount > 0 ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(tr.x, tr.y, tr.w, tr.h, 14);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText(
      `КАЗНА: +${curInterest}🪙`,
      tr.x + tr.w * 0.5,
      tr.y + 22,
      curInterest > 0 ? '#ffe55c' : '#b8a88e',
      16,
      'center'
    );

    const chestSpacing = 54;
    const firstChestX = tr.x + 39;
    INTEREST_THRESHOLDS.forEach((th, idx) => {
      const cx = firstChestX + idx * chestSpacing;
      const cy = tr.y + 44;
      const reached = this.gold >= th;
      this.drawTreasureChestIcon(cx, cy, 32, 24, reached);
      this.drawOutlinedText(
        `${th}`,
        cx,
        tr.y + 73,
        reached ? '#ffe57a' : '#8e806c',
        12,
        'center'
      );
    });

    // Side-mode switch pill: Square Citadel 5x5 (Levels 1-15)
    if (this.onOpenCitadel) {
      const cb = this.citadelBadgeRect;
      const cGrad = ctx.createLinearGradient(cb.x, cb.y, cb.x, cb.y + cb.h);
      cGrad.addColorStop(0, '#1e5c34');
      cGrad.addColorStop(1, '#103620');
      ctx.save();
      ctx.fillStyle = cGrad;
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(cb.x, cb.y, cb.w, cb.h, 13);
      ctx.fill();
      ctx.stroke();
      this.drawFittedOutlinedText(
        '✦ ЦИТАДЕЛЬ 5×5 ▸',
        cb.x + cb.w * 0.5,
        cb.y + cb.h * 0.5 + 7,
        cb.w - 20,
        '#ffe885',
        17.5,
        'center'
      );
      ctx.restore();
    }

    // Wave Telegraph Pill (clickable between waves to call next wave early for +15 gold)
    if (this.waitingNextWave && (this.isEndless || this.waveIndex < WAVES.length - 1)) {
      const wp = this.waveTelegraphRect;
      const nextWaveNum = this.waveIndex + 2;
      const nextWave = getWaveEntries(this.waveIndex + 1);
      const hasMagmaBoss = nextWave.some((g) => g.kind === 'magma_golem');
      const hasStoneBoss = nextWave.some((g) => g.kind === 'stone_golem');
      const bossTag = hasMagmaBoss ? '🔥 БОСС · ' : hasStoneBoss ? '👑 БОСС · ' : '';

      const counts: Record<EnemyKind, number> = {
        slime: 0,
        imp: 0,
        shield_knight: 0,
        stone_golem: 0,
        magma_golem: 0,
      };
      for (const entry of nextWave) {
        counts[entry.kind] += entry.count;
      }
      const parts: string[] = [];
      if (counts.slime > 0) parts.push(`Слиз×${counts.slime}`);
      if (counts.imp > 0) parts.push(`Имп×${counts.imp}`);
      if (counts.shield_knight > 0) parts.push(`Рыц×${counts.shield_knight}`);
      if (counts.stone_golem > 0) parts.push(`Голем×${counts.stone_golem}`);
      if (counts.magma_golem > 0) parts.push(`Магма×${counts.magma_golem}`);
      if (this.mode === 'hard' && nextWaveNum >= HARD_SHIELD_START_WAVE) {
        parts.push('🛡️');
      }

      const waveCleared = this.enemies.length === 0;
      const pulseGlow = 0.7 + Math.sin(this.totalTime * 6) * 0.3;
      ctx.save();
      const wGrad = ctx.createLinearGradient(wp.x, wp.y, wp.x, wp.y + wp.h);
      if (waveCleared) {
        wGrad.addColorStop(0, '#2e4a2b');
        wGrad.addColorStop(1, '#1a2b1a');
      } else {
        wGrad.addColorStop(0, '#282522');
        wGrad.addColorStop(1, '#191715');
      }
      ctx.fillStyle = wGrad;
      ctx.strokeStyle = waveCleared ? '#ffe55c' : '#8a7c66';
      ctx.lineWidth = waveCleared ? 3.5 : 2.5;
      if (waveCleared) {
        ctx.shadowColor = `rgba(255, 229, 92, ${pulseGlow})`;
        ctx.shadowBlur = 12;
      }
      ctx.beginPath();
      ctx.roundRect(wp.x, wp.y, wp.w, wp.h, 16);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      this.drawFittedOutlinedText(
        `В${nextWaveNum}: ${bossTag}${parts.join(' ')}`,
        wp.x + 16,
        wp.y + 30,
        wp.w - 32,
        waveCleared ? '#ffe89c' : '#d8ccb4',
        18,
        'left'
      );
      if (waveCleared) {
        this.drawOutlinedText(
          `▶ СЕЙЧАС +${EARLY_WAVE_BONUS}🪙`,
          wp.x + 16,
          wp.y + 58,
          '#73ff9d',
          19,
          'left'
        );
        this.drawOutlinedText(
          `${Math.max(0, this.betweenWaveTimer).toFixed(1)}с`,
          wp.x + wp.w - 16,
          wp.y + 58,
          '#d9e8c5',
          16,
          'right'
        );
      } else {
        this.drawOutlinedText(
          '⏳ Завершите волну…',
          wp.x + 16,
          wp.y + 58,
          '#b8aa94',
          17,
          'left'
        );
        this.drawOutlinedText(
          `${this.enemies.length} в бою`,
          wp.x + wp.w - 16,
          wp.y + 58,
          '#c9b89c',
          15,
          'right'
        );
      }
    }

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

    // 1. Left Contextual Button: Smart Auto-Merge toggle (or emergency 14/14 Transmutation)
    const mb = this.mergeBtnRect;
    const readySoloPairs = this.countAvailableSoloMerges();
    const hasTitanReady = this.hasReadyTitanSynthesis();
    const boardFullNoMerge =
      !this.hasAnyAvailableMerge() &&
      this.guardians.length + this.activeMergeAnimations.length >= TOTAL_SLOT_COUNT;

    if (boardFullNoMerge) {
      ctx.fillStyle = '#2d104f';
      ctx.beginPath();
      ctx.roundRect(mb.x, mb.y + 6, mb.w, mb.h, 26);
      ctx.fill();

      const tGrad = ctx.createLinearGradient(mb.x, mb.y, mb.x, mb.y + mb.h);
      tGrad.addColorStop(0, '#8d43e3');
      tGrad.addColorStop(1, '#531b96');
      ctx.fillStyle = tGrad;
      ctx.strokeStyle = '#ffe55c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(mb.x, mb.y, mb.w, mb.h - 6, 24);
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText('✨ ТРАНСМУТАЦИЯ', mb.x + mb.w * 0.5, mb.y + 58, '#ffffff', 21, 'center');
      this.drawOutlinedText('Открыть слияние', mb.x + mb.w * 0.5, mb.y + 94, '#ffdfff', 18, 'center');
    } else if (this.autoMergeEnabled) {
      // 3D bevel base shadow
      ctx.fillStyle = '#073320';
      ctx.beginPath();
      ctx.roundRect(mb.x, mb.y + 6, mb.w, mb.h, 26);
      ctx.fill();

      const grad = ctx.createLinearGradient(mb.x, mb.y, mb.x, mb.y + mb.h);
      grad.addColorStop(0, '#2fd474');
      grad.addColorStop(0.55, '#13804c');
      grad.addColorStop(1, '#0c5233');
      ctx.save();
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#ffe55c';
      ctx.lineWidth = 4;
      ctx.shadowColor = 'rgba(68, 255, 160, 0.55)';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.roundRect(mb.x, mb.y, mb.w, mb.h - 6, 24);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Subtle orbiting golden shimmer along the active toggle border
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 247, 173, 0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([28, 120]);
      ctx.lineDashOffset = -this.totalTime * 110;
      ctx.beginPath();
      ctx.roundRect(mb.x + 2, mb.y + 2, mb.w - 4, mb.h - 10, 22);
      ctx.stroke();
      ctx.restore();

      // Top status pill ("● ВКЛ")
      const pillW = 86;
      const pillH = 26;
      const pillX = mb.x + mb.w * 0.5 - pillW * 0.5;
      const pillY = mb.y + 12;
      ctx.fillStyle = 'rgba(7, 46, 28, 0.88)';
      ctx.strokeStyle = '#8effbf';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 13);
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText('● ВКЛ', mb.x + mb.w * 0.5, pillY + 19, '#b5ffd6', 15, 'center');

      this.drawFittedOutlinedText(
        '⚡ АВТО-МЕРЖ',
        mb.x + mb.w * 0.5,
        mb.y + 72,
        mb.w - 24,
        '#ffffff',
        22,
        'center'
      );

      let subText = 'Авто I→VI · Активен';
      let subColor = '#c8ffd9';
      if (readySoloPairs > 0 || this.activeMergeAnimations.length > 0) {
        subText = `Каскад… (${Math.max(1, readySoloPairs)} пар)`;
        subColor = '#fff49c';
      } else if (hasTitanReady) {
        subText = '✦ Титан VI+VI вручную';
        subColor = '#ffe55c';
      }
      this.drawFittedOutlinedText(
        subText,
        mb.x + mb.w * 0.5,
        mb.y + 104,
        mb.w - 22,
        subColor,
        16,
        'center'
      );
    } else {
      const invitePulse =
        this.ftueStep === 'merge' || readySoloPairs > 0
          ? 0.5 + 0.5 * Math.sin(this.totalTime * 6.5)
          : 0;

      // 3D bevel base shadow
      ctx.fillStyle = '#120f0c';
      ctx.beginPath();
      ctx.roundRect(mb.x, mb.y + 6, mb.w, mb.h, 26);
      ctx.fill();

      const offGrad = ctx.createLinearGradient(mb.x, mb.y, mb.x, mb.y + mb.h);
      offGrad.addColorStop(0, '#34302b');
      offGrad.addColorStop(1, '#1e1b18');
      ctx.save();
      ctx.fillStyle = offGrad;
      ctx.strokeStyle = invitePulse > 0 ? '#ffe55c' : '#9e8458';
      ctx.lineWidth = invitePulse > 0 ? 3.5 + invitePulse * 2 : 3;
      if (invitePulse > 0) {
        ctx.shadowColor = `rgba(255, 229, 92, ${0.35 + invitePulse * 0.45})`;
        ctx.shadowBlur = 10 + invitePulse * 10;
      }
      ctx.beginPath();
      ctx.roundRect(mb.x, mb.y, mb.w, mb.h - 6, 24);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Top status pill ("ВЫКЛ")
      const pillW = 78;
      const pillH = 26;
      const pillX = mb.x + mb.w * 0.5 - pillW * 0.5;
      const pillY = mb.y + 12;
      ctx.fillStyle = 'rgba(18, 15, 12, 0.85)';
      ctx.strokeStyle = '#6f6252';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 13);
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText('ВЫКЛ', mb.x + mb.w * 0.5, pillY + 19, '#b8ab96', 15, 'center');

      this.drawFittedOutlinedText(
        '🔄 АВТО-МЕРЖ',
        mb.x + mb.w * 0.5,
        mb.y + 72,
        mb.w - 24,
        '#f0e2c6',
        22,
        'center'
      );

      let subText = 'Авто-слияние I→VI';
      let subColor = '#a89a82';
      if (readySoloPairs > 0) {
        const pairWord =
          readySoloPairs === 1 ? 'пару' : readySoloPairs < 5 ? 'пары' : 'пар';
        subText = `Слить ${readySoloPairs} ${pairWord} (I→VI)`;
        subColor = '#ffe885';
      } else if (hasTitanReady) {
        subText = '✦ Титан VI+VI вручную';
        subColor = '#ffe55c';
      }
      this.drawFittedOutlinedText(
        subText,
        mb.x + mb.w * 0.5,
        mb.y + 104,
        mb.w - 22,
        subColor,
        16,
        'center'
      );

      // Circular red-gold notification badge showing ready solo merge count when OFF
      if (readySoloPairs > 0) {
        const badgeX = mb.x + mb.w - 14;
        const badgeY = mb.y + 10;
        const badgeR = 20;
        ctx.save();
        ctx.fillStyle = '#e63946';
        ctx.strokeStyle = '#ffe55c';
        ctx.lineWidth = 3;
        ctx.shadowColor = 'rgba(230, 57, 70, 0.7)';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(badgeX, badgeY, badgeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        this.drawOutlinedText(`${readySoloPairs}`, badgeX, badgeY + 7, '#ffffff', 20, 'center');
      }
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

    // Blessed Mirror Egg Meter inside Summon button (5 pips Casual / 6 pips Hard)
    const blessedInterval = this.getBlessedInterval();
    const totalMeterW = 244;
    const pipGap = 8;
    const pipW = (totalMeterW - pipGap * (blessedInterval - 1)) / blessedInterval;
    const pipsStartX = sb.x + 128;
    const pipsY = sb.y + 132;
    for (let i = 0; i < blessedInterval; i++) {
      ctx.fillStyle = i < this.blessedCounter ? '#fff275' : 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.roundRect(pipsStartX + i * (pipW + pipGap), pipsY, pipW, 10, 5);
      ctx.fill();
    }

    // 3. Right Contextual Button: Release (when selected/dragging) OR Altar Upgrade (when idle)
    const rb = this.releaseBtnRect;
    const draggingActive = Boolean(this.draggingGuardian?.moved);
    const singleSel = this.selectedId !== null ? this.guardians.find((g) => g.id === this.selectedId) : null;
    const releaseTarget = draggingActive ? this.draggingGuardian!.guardian : singleSel;

    if (releaseTarget) {
      const refund = this.getDismissRefund(releaseTarget);
      const refundPct = Math.round(this.getDismissRefundRate() * 100);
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
      this.drawGoldCoin(rb.x + 56, rb.y + 86, 13);
      this.drawOutlinedText(`+${refund} (${refundPct}%)`, rb.x + 76, rb.y + 94, '#ffe885', 21, 'left');
    } else if (this.altarLevel < 3) {
      const nextLevel = (this.altarLevel + 1) as 2 | 3;
      const upgradeCost = ALTAR_UPGRADE_COSTS[nextLevel];
      const canUpgrade = this.gold >= upgradeCost;
      const fromRank = this.altarLevel;
      const ascendCount = this.guardians.filter((g) => g.rank === fromRank).length;

      const aGrad = ctx.createLinearGradient(rb.x, rb.y, rb.x, rb.y + rb.h);
      if (canUpgrade) {
        aGrad.addColorStop(0, '#ffd452');
        aGrad.addColorStop(1, '#b8680a');
      } else {
        aGrad.addColorStop(0, '#36291d');
        aGrad.addColorStop(1, '#211810');
      }
      ctx.fillStyle = aGrad;
      ctx.strokeStyle = canUpgrade ? '#fff1a6' : '#7a603a';
      ctx.lineWidth = canUpgrade ? 4 : 3;
      ctx.beginPath();
      ctx.roundRect(rb.x, rb.y, rb.w, rb.h, 24);
      ctx.fill();
      ctx.stroke();

      this.drawFittedOutlinedText(
        `▲ АЛТАРЬ ${RANK_ROMAN[nextLevel]}`,
        rb.x + rb.w * 0.5,
        rb.y + 42,
        rb.w - 24,
        canUpgrade ? '#ffffff' : '#dfd0b4',
        21,
        'center'
      );
      this.drawGoldCoin(rb.x + rb.w * 0.5 - 38, rb.y + 68, 12);
      this.drawOutlinedText(
        `${upgradeCost}`,
        rb.x + rb.w * 0.5 - 19,
        rb.y + 76,
        canUpgrade ? '#fff4b8' : '#e6cfa3',
        21,
        'left'
      );
      const ascendHint =
        ascendCount > 0
          ? `Возвыш. R${fromRank}→R${nextLevel} (+${ascendCount})`
          : `Волна Возвыш. R${fromRank}→R${nextLevel}`;
      this.drawFittedOutlinedText(
        ascendHint,
        rb.x + rb.w * 0.5,
        rb.y + 108,
        rb.w - 24,
        canUpgrade ? '#fff4b8' : '#9c8b70',
        16,
        'center'
      );
    } else {
      ctx.fillStyle = 'rgba(26, 20, 15, 0.88)';
      ctx.strokeStyle = '#d4a353';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(rb.x, rb.y, rb.w, rb.h, 24);
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText('✦ АЛТАРЬ III MAX', rb.x + rb.w * 0.5, rb.y + 42, '#ffe55c', 19, 'center');

      // Mirror Summon progress pips (blessedCounter / blessedInterval)
      const pipCount = blessedInterval;
      const meterW = rb.w - 48;
      const gap = 7;
      const pW = (meterW - gap * (pipCount - 1)) / pipCount;
      const pStartX = rb.x + 24;
      const pY = rb.y + 58;
      for (let i = 0; i < pipCount; i++) {
        const filled = i < this.blessedCounter;
        ctx.fillStyle = filled ? '#ffe55c' : 'rgba(255, 255, 255, 0.14)';
        ctx.strokeStyle = filled ? '#fff8c9' : '#63533d';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(pStartX + i * (pW + gap), pY, pW, 13, 5);
        ctx.fill();
        ctx.stroke();
      }

      this.drawOutlinedText(
        `Зеркало ${this.blessedCounter}/${blessedInterval}`,
        rb.x + rb.w * 0.5,
        rb.y + 104,
        '#dfd0b4',
        17,
        'center'
      );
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
    const g = this.guardians.find((item) => item.id === this.selectedId && item.state === 'active');
    if (!g) return;
    const ctx = this.ctx;
    const selPos = this.getSlotPos(g.slotIndex);
    this.inspectorRect.y = selPos.y > 1180 ? 116 : 1500;
    this.inspectorCloseBtnRect.y = this.inspectorRect.y + 12;
    const r = this.inspectorRect;
    const spec = this.getGuardianDisplaySpec(g);
    const stats = this.getGuardianCombatStats(g);
    const haste = this.getNeighborHasteMult(g);
    const lordMult = this.getElementalLordDamageMult(g);
    const crackTimer = this.pedestalCrackTimer[g.slotIndex] ?? 0;
    const isCracked = this.isSlotCombat(g.slotIndex) && crackTimer > 0;
    const crackAsMult = isCracked ? 1 - HARD_PEDESTAL_CRACK_AS_PENALTY : 1;
    const dps = getEffectiveDps(spec, haste * crackAsMult, lordMult);

    const teamTotalDmg = this.guardians.reduce((acc, item) => acc + (item.totalDamageDealt ?? 0), 0);
    const myDmg = g.totalDamageDealt ?? 0;
    const sharePct = teamTotalDmg > 0 ? Math.round((myDmg / teamTotalDmg) * 100) : 0;

    ctx.save();
    ctx.fillStyle = 'rgba(24, 17, 12, 0.95)';
    ctx.strokeStyle = spec.color;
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

    const titanSpec = this.getGuardianTitanSpec(g);
    const rankTitle = RANK_TITLES_RU[g.rank];
    const title = titanSpec
      ? `✦ ${titanSpec.nameRu}`
      : `${spec.nameRu} · ${rankTitle}`;
    this.drawFittedOutlinedText(title, r.x + 26, r.y + 44, r.w - 360, '#ffe89c', 26, 'left');

    // Total damage dealt + % share
    const dmgBadge = `⚔️ Урон: ${this.formatDamage(myDmg)} (${sharePct}%)`;
    this.drawOutlinedText(dmgBadge, cb.x - 16, r.y + 44, '#ffd966', 21, 'right');

    const lordPct = Math.round((lordMult - 1) * 100);
    const lordTag = lordPct > 0 ? ` (+${lordPct}% Аура)` : '';
    const crackTag = isCracked ? ` · 💥 Трещина -30% AS (${crackTimer.toFixed(1)}с)` : '';
    const stunTag = g.stunTimer > 0 ? ` · 💫 Оглушён (${g.stunTimer.toFixed(1)}с)` : '';
    const locTxt = this.isSlotCombat(g.slotIndex)
      ? `Боевой пост · DPS ${dps}${lordTag} · Дальн. ${stats.range}${crackTag}${stunTag}`
      : `Поляна (не атакует) · Перетащите на дорогу (⇄ Обмен или Слияние)`;
    this.drawFittedOutlinedText(
      locTxt,
      r.x + 26,
      r.y + 82,
      r.w - 52,
      isCracked || g.stunTimer > 0 ? '#ffb58a' : '#9effb3',
      19,
      'left'
    );

    if (titanSpec) {
      if (titanSpec.isPrimordialAbsolute) {
        this.drawFittedOutlinedText(
          `Домен: ${titanSpec.domainDescRu ?? titanSpec.shortAbilityRu}`,
          r.x + 26,
          r.y + 122,
          r.w - 52,
          '#ffe094',
          18,
          'left'
        );
        this.drawFittedOutlinedText(
          `Ульта (${titanSpec.ultEveryNShots}-й): ${titanSpec.ultNameRu ?? ''} — ${titanSpec.ultDescRu ?? ''}`,
          r.x + 26,
          r.y + 160,
          r.w - 52,
          '#f2e4cc',
          18,
          'left'
        );
      } else {
        this.drawFittedOutlinedText(
          `Навык VII: ${titanSpec.shortAbilityRu}`,
          r.x + 26,
          r.y + 122,
          r.w - 52,
          '#ffe094',
          18,
          'left'
        );
        this.drawFittedOutlinedText(
          titanSpec.descriptionRu,
          r.x + 26,
          r.y + 160,
          r.w - 52,
          '#f2e4cc',
          17,
          'left'
        );
      }
    } else {
      const solo = spec as SoloDragonSpec;
      if (g.rank === 6) {
        this.drawFittedOutlinedText(
          `Аура Дороги: ${solo.auraDescRu ?? solo.shortDescRu}`,
          r.x + 26,
          r.y + 122,
          r.w - 52,
          '#ffe094',
          18,
          'left'
        );
        this.drawFittedOutlinedText(
          `Ульта (${solo.ultEveryNShots}-й): ${solo.ultNameRu ?? ''} — ${solo.ultDescRu ?? ''} · Синтез VII с любым VI`,
          r.x + 26,
          r.y + 160,
          r.w - 52,
          '#f2e4cc',
          17,
          'left'
        );
      } else if (g.rank === 5) {
        this.drawFittedOutlinedText(
          `Талант «${solo.talentNameRu ?? ''}»: ${solo.talentDescRu ?? solo.descriptionRu}`,
          r.x + 26,
          r.y + 122,
          r.w - 52,
          '#ffe094',
          18,
          'left'
        );
        this.drawFittedOutlinedText(
          `${solo.shortDescRu} · Слияние ×2: ${ELEMENT_NAMES_RU[g.element]} V (другой = ⇄ Обмен)`,
          r.x + 26,
          r.y + 160,
          r.w - 52,
          '#f2e4cc',
          17,
          'left'
        );
      } else {
        this.drawFittedOutlinedText(
          solo.descriptionRu,
          r.x + 26,
          r.y + 122,
          r.w - 52,
          '#f2e4cc',
          18,
          'left'
        );
        this.drawFittedOutlinedText(
          `Слияние ×2: ${ELEMENT_NAMES_RU[g.element]} ${RANK_ROMAN[g.rank]} · Перетаскивание на другую стихию = ⇄ Обмен`,
          r.x + 26,
          r.y + 160,
          r.w - 52,
          '#d8c5a3',
          17,
          'left'
        );
      }
    }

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
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 1 - p * p;
        const s = v.size * (0.6 + p * 0.65);
        const coreGrad = ctx.createRadialGradient(v.x, v.y, s * 0.04, v.x, v.y, s * 0.52);
        coreGrad.addColorStop(0, 'rgba(255, 244, 184, 0.72)');
        coreGrad.addColorStop(0.5, 'rgba(255, 138, 43, 0.35)');
        coreGrad.addColorStop(1, 'rgba(255, 64, 0, 0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(v.x, v.y, s * 0.52, 0, Math.PI * 2);
        ctx.fill();
        this.drawSprite(this.assets.vfxExplosionFire, v.x, v.y, s, s);
        ctx.restore();
      } else if (v.kind === 'splash_water') {
        ctx.globalAlpha = 1 - p;
        const s = v.size * (0.7 + p * 0.5);
        this.drawSprite(this.assets.vfxSplashWater, v.x, v.y, s, s);
      } else if (v.kind === 'beam_fire' || v.kind === 'beam_frost' || v.kind === 'beam_steam') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const ang = Math.atan2((v.targetY ?? v.y) - v.y, (v.targetX ?? v.x) - v.x);
        const alpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
        if (v.kind === 'beam_steam') {
          const frostSpr = this.assets.beamFrostBreath;
          const fireSpr = this.assets.beamFireBreath;
          const fw = v.size * (0.8 + p * 0.25);
          const fh = fw * (frostSpr.height / frostSpr.width);
          const ow = v.size * (0.76 + p * 0.22);
          const oh = ow * (fireSpr.height / fireSpr.width);
          ctx.globalAlpha = alpha * 0.9;
          this.drawSprite(frostSpr, v.x, v.y, fw, fh, 0.05, 0.5, false, ang);
          ctx.globalAlpha = alpha * 0.45;
          this.drawSprite(fireSpr, v.x, v.y, ow, oh, 0.05, 0.5, false, ang);
        } else {
          const spr = v.kind === 'beam_fire' ? this.assets.beamFireBreath : this.assets.beamFrostBreath;
          const w = v.size * (0.8 + p * 0.25);
          const h = w * (spr.height / spr.width);
          ctx.globalAlpha = alpha;
          this.drawSprite(spr, v.x, v.y, w, h, 0.05, 0.5, false, ang);
        }
        ctx.restore();
      } else if (v.kind === 'beam_sunbloom') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 1 - p;
        ctx.lineCap = 'round';
        ctx.strokeStyle = v.secondaryColor ?? '#ffe259';
        ctx.lineWidth = 22 * (1 - p * 0.45);
        ctx.globalAlpha = (1 - p) * 0.45;
        ctx.beginPath();
        ctx.moveTo(v.x, v.y);
        ctx.lineTo(v.targetX ?? v.x, v.targetY ?? v.y);
        ctx.stroke();
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = '#fff9d6';
        ctx.lineWidth = 9 * (1 - p * 0.5);
        ctx.beginPath();
        ctx.moveTo(v.x, v.y);
        ctx.lineTo(v.targetX ?? v.x, v.targetY ?? v.y);
        ctx.stroke();
        ctx.restore();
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
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 1 - p;
        const s = v.size * (0.7 + p * 0.4);
        this.drawSprite(this.assets.vfxHatchGlow, v.x, v.y, s, s);
        ctx.restore();
      } else if (v.kind === 'firework_burst') {
        ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
        const s = v.size * (0.4 + p * 0.8);
        this.drawSprite(this.assets.vfxFireworkBurst, v.x, v.y, s, s, 0.5, 0.5, false, v.rotation ?? 0);
      } else if (v.kind === 'light_chain' && v.points && v.points.length >= 2) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = (1 - p) * 0.52;
        ctx.strokeStyle = v.color ?? '#fff280';
        ctx.lineWidth = v.size * 2.4;
        ctx.beginPath();
        ctx.moveTo(v.points[0].x, v.points[0].y);
        for (let i = 1; i < v.points.length; i++) ctx.lineTo(v.points[i].x, v.points[i].y);
        ctx.stroke();

        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2, v.size * 0.62);
        ctx.beginPath();
        ctx.moveTo(v.points[0].x, v.points[0].y);
        for (let i = 1; i < v.points.length; i++) ctx.lineTo(v.points[i].x, v.points[i].y);
        ctx.stroke();
        ctx.restore();
      } else if (v.kind === 'ring') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = v.color ?? '#ffffff';
        ctx.lineWidth = 6 * (1 - p) + 1;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.size * (0.3 + p * 0.8), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (v.kind === 'shockwave_ring') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const easeOut = 1 - Math.pow(1 - p, 3);
        const r = Math.max(8, v.size * (0.08 + easeOut * 0.92));
        const alpha = 1 - p * p;
        ctx.globalAlpha = alpha * 0.45;
        ctx.strokeStyle = v.color ?? '#ffe55c';
        ctx.lineWidth = 22 * (1 - p) + 4;
        ctx.beginPath();
        ctx.arc(v.x, v.y, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.95;
        ctx.strokeStyle = v.secondaryColor ?? '#fffbe0';
        ctx.lineWidth = 7 * (1 - p) + 1.5;
        ctx.beginPath();
        ctx.arc(v.x, v.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (v.kind === 'god_ray') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(v.x, v.y);
        const rot = (v.rotation ?? 0) + p * 0.75;
        const alpha = p < 0.18 ? p / 0.18 : 1 - (p - 0.18) / 0.82;
        const rays = 12;
        const len = v.size * (0.55 + p * 0.65);
        for (let i = 0; i < rays; i++) {
          const ang = rot + (i * Math.PI * 2) / rays;
          const halfSpread = i % 2 === 0 ? 0.13 : 0.075;
          const rGrad = ctx.createLinearGradient(0, 0, Math.cos(ang) * len, Math.sin(ang) * len);
          rGrad.addColorStop(0, '#fff9d6');
          rGrad.addColorStop(0.35, i % 2 === 0 ? (v.color ?? '#ffe55c') : (v.secondaryColor ?? '#ffd147'));
          rGrad.addColorStop(1, 'rgba(255, 229, 92, 0)');
          ctx.globalAlpha = alpha * (i % 2 === 0 ? 0.52 : 0.34);
          ctx.fillStyle = rGrad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang - halfSpread) * len, Math.sin(ang - halfSpread) * len);
          ctx.lineTo(Math.cos(ang + halfSpread) * len, Math.sin(ang + halfSpread) * len);
          ctx.closePath();
          ctx.fill();
        }
        const coreR = v.size * 0.34 * (1 - p * 0.35);
        const cGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(8, coreR));
        cGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        cGrad.addColorStop(0.4, v.color ?? '#ffe55c');
        cGrad.addColorStop(1, 'rgba(255, 229, 92, 0)');
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(8, coreR), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (v.kind === 'combo_burst') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(v.x, v.y);
        const easeOut = 1 - Math.pow(1 - p, 2);
        const r = v.size * (0.2 + easeOut * 0.85);
        const alpha = 1 - p;
        ctx.globalAlpha = alpha * 0.8;
        ctx.strokeStyle = v.color ?? '#ffe55c';
        ctx.lineWidth = 8 * (1 - p) + 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        const spikes = 8;
        ctx.strokeStyle = v.secondaryColor ?? '#ffffff';
        ctx.lineWidth = 4 * (1 - p) + 1;
        ctx.lineCap = 'round';
        for (let s = 0; s < spikes; s++) {
          const ang = (Math.PI * 2 * s) / spikes + p * 0.6;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * r * 0.25, Math.sin(ang) * r * 0.25);
          ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
          ctx.stroke();
        }
        ctx.restore();
      } else if (v.kind === 'trail_glow') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const r = Math.max(2, v.size * (1 - p * 0.65));
        const alpha = (1 - p) * (1 - p) * 0.55;
        const g = ctx.createRadialGradient(v.x, v.y, 0.5, v.x, v.y, r);
        g.addColorStop(0, v.secondaryColor ?? '#ffffff');
        g.addColorStop(0.45, v.color ?? '#ffe55c');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(v.x, v.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (v.kind === 'egg_beam') {
        ctx.globalAlpha = (1 - p) * 0.7;
        const grad = ctx.createLinearGradient(v.x, v.y - 260, v.x, v.y);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(1, v.color ?? '#ffe066');
        ctx.fillStyle = grad;
        ctx.fillRect(v.x - 42, v.y - 260, 84, 260);
      } else if (v.kind === 'confetti' || v.kind === 'shard' || v.kind === 'spark') {
        if (v.kind === 'spark') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 1 - p;
          ctx.translate(v.x, v.y);
          if (v.rotation) ctx.rotate(v.rotation);
          ctx.fillStyle = v.color ?? '#ffe55c';
          ctx.fillRect(-v.size * 0.5, -v.size * 0.5, v.size, v.size);
          ctx.restore();
        } else {
          ctx.globalAlpha = 1 - p;
          ctx.translate(v.x, v.y);
          if (v.rotation) ctx.rotate(v.rotation);
          ctx.fillStyle = v.color ?? '#ffffff';
          ctx.fillRect(-v.size * 0.5, -v.size * 0.5, v.size, v.size * (v.kind === 'confetti' ? 0.55 : 1));
        }
      }
      ctx.restore();
    }

    for (const ft of this.floatingTexts) {
      const p = Math.min(1, ft.t / ft.duration);
      let popScale = 1;
      if (ft.t < 0.14) {
        const u = ft.t / 0.14;
        popScale = u < 0.6 ? 0.45 + (1.24 - 0.45) * (u / 0.6) : 1.24 + (1.0 - 1.24) * ((u - 0.6) / 0.4);
      }
      ctx.save();
      ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      ctx.translate(ft.x, ft.y);
      ctx.scale(popScale, popScale);
      this.drawOutlinedText(ft.text, 0, 0, ft.color, ft.size, 'center');
      ctx.restore();
    }
  }

  private renderMicroQuestPill(): void {
    if (this.status !== 'playing' || this.dragonBookOpen || this.modeModalOpen) return;

    const flashingIdx = this.microQuests.findIndex((q) => (q.flashTimer ?? 0) > 0);
    const activeIdx =
      flashingIdx !== -1 ? flashingIdx : this.microQuests.findIndex((q) => !q.rewarded);

    if (activeIdx === -1 && this.questPillDoneFade <= 0) return;

    const ctx = this.ctx;
    const qr = this.getMicroQuestPillRect();
    const isAllDoneBadge = activeIdx === -1;
    const completedCount = this.microQuests.filter((q) => q.rewarded).length;

    ctx.save();
    if (isAllDoneBadge) {
      ctx.globalAlpha = Math.min(1, this.questPillDoneFade / 0.8);
      ctx.fillStyle = 'rgba(20, 42, 26, 0.90)';
      ctx.strokeStyle = '#73ff9d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(qr.x, qr.y, qr.w, qr.h, 15);
      ctx.fill();
      ctx.stroke();
      this.drawFittedOutlinedText(
        `✦ ${completedCount}/${MICRO_QUESTS.length} Все задания выполнены!`,
        qr.x + qr.w * 0.5,
        qr.y + qr.h * 0.5 + 6,
        qr.w - 24,
        '#c6ffd6',
        17,
        'center'
      );
      ctx.restore();
      return;
    }

    const def = MICRO_QUESTS[activeIdx];
    const state = this.microQuests[activeIdx];
    const isFlashing = (state?.flashTimer ?? 0) > 0;
    const flashPulse = isFlashing ? 0.5 + 0.5 * Math.sin(this.totalTime * 18) : 0;

    const bgGrad = ctx.createLinearGradient(qr.x, qr.y, qr.x, qr.y + qr.h);
    if (isFlashing) {
      bgGrad.addColorStop(0, 'rgba(66, 54, 18, 0.95)');
      bgGrad.addColorStop(1, 'rgba(34, 48, 22, 0.94)');
    } else {
      bgGrad.addColorStop(0, 'rgba(24, 19, 14, 0.88)');
      bgGrad.addColorStop(1, 'rgba(16, 12, 9, 0.88)');
    }
    ctx.fillStyle = bgGrad;
    ctx.strokeStyle = isFlashing ? '#ffe875' : '#c89b54';
    ctx.lineWidth = isFlashing ? 3.5 : 2.5;
    if (isFlashing) {
      ctx.shadowColor = `rgba(255, 229, 92, ${0.45 + flashPulse * 0.5})`;
      ctx.shadowBlur = 12 + flashPulse * 10;
    }
    ctx.beginPath();
    ctx.roundRect(qr.x, qr.y, qr.w, qr.h, 15);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const stepLabel = isFlashing ? '✓' : `${activeIdx + 1}/${MICRO_QUESTS.length}`;
    ctx.save();
    ctx.fillStyle = isFlashing ? '#2c7d41' : 'rgba(200, 155, 84, 0.22)';
    ctx.strokeStyle = isFlashing ? '#73ff9d' : '#c89b54';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(qr.x + 8, qr.y + 10, 46, qr.h - 20, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    this.drawOutlinedText(
      stepLabel,
      qr.x + 31,
      qr.y + qr.h * 0.5 + 6,
      isFlashing ? '#b8ffd0' : '#ffe599',
      17,
      'center'
    );

    const rewardBadgeW = 72;
    const textX = qr.x + 62;
    const textMaxW = qr.w - 62 - rewardBadgeW - 14;
    this.drawFittedOutlinedText(
      isFlashing ? `Выполнено! +${def.rewardGold}` : def.title,
      textX,
      qr.y + qr.h * 0.5 + 6,
      textMaxW,
      isFlashing ? '#b8ffd0' : '#f7ead2',
      16,
      'left'
    );

    const rx = qr.x + qr.w - rewardBadgeW;
    const ry = qr.y + qr.h * 0.5;
    this.drawGoldCoin(rx + 12, ry, 10);
    this.drawOutlinedText(
      `+${def.rewardGold}`,
      rx + 26,
      ry + 6,
      isFlashing ? '#73ff9d' : '#ffe55c',
      17,
      'left'
    );
  }

  private renderWelcomeAndQuestToasts(): void {
    if (this.status !== 'playing' || this.dragonBookOpen || this.modeModalOpen) return;
    const ctx = this.ctx;
    const isBetweenWaves = this.waitingNextWave && (this.isEndless || this.waveIndex < WAVES.length - 1);

    let welcomeBottomY = 0;
    if (this.welcomeToastTimer > 0) {
      const alpha = Math.min(1, this.welcomeToastTimer / 0.75);
      const pw = 620;
      const ph = 56;
      const px = (GAME_WIDTH - pw) * 0.5;
      const py = isBetweenWaves ? 326 : 266;
      welcomeBottomY = py + ph;
      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createLinearGradient(px, py, px, py + ph);
      g.addColorStop(0, 'rgba(34, 48, 28, 0.94)');
      g.addColorStop(1, 'rgba(18, 28, 16, 0.94)');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#ffe55c';
      ctx.lineWidth = 3;
      ctx.shadowColor = 'rgba(255, 229, 92, 0.45)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 20);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = alpha;
      this.drawFittedOutlinedText(
        '🛡️ Защити замок! Нажми SUMMON',
        GAME_WIDTH * 0.5,
        py + 37,
        pw - 36,
        '#ffe885',
        26,
        'center'
      );
      ctx.restore();
    }

    if (this.questCompleteToast) {
      const t = this.questCompleteToast;
      const p = t.timer / t.duration;
      const fadeIn = Math.min(1, t.timer / 0.18);
      const fadeOut = p > 0.72 ? (1 - p) / 0.28 : 1;
      const alpha = Math.max(0, Math.min(1, fadeIn * fadeOut));
      const pop = t.timer < 0.18 ? 0.88 + 0.12 * fadeIn : 1;

      const pw = 650;
      const ph = 64;
      const cx = GAME_WIDTH * 0.5;
      let cy = isBetweenWaves ? 360 : 292;
      if (welcomeBottomY > 0) {
        cy = Math.max(cy, welcomeBottomY + 18 + ph * 0.5);
      }
      if (this.titanAwakenedBanner) {
        cy = Math.max(cy, 452);
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.scale(pop, pop);
      const tg = ctx.createLinearGradient(-pw * 0.5, -ph * 0.5, -pw * 0.5, ph * 0.5);
      tg.addColorStop(0, 'rgba(46, 78, 32, 0.96)');
      tg.addColorStop(1, 'rgba(22, 42, 20, 0.96)');
      ctx.fillStyle = tg;
      ctx.strokeStyle = '#ffe55c';
      ctx.lineWidth = 3.5;
      ctx.shadowColor = 'rgba(255, 229, 92, 0.65)';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.roundRect(-pw * 0.5, -ph * 0.5, pw, ph, 22);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.scale(pop, pop);
      this.drawFittedOutlinedText(
        `✓ ${t.title.replace(/^🎯\s*/, '')}`,
        -46,
        8,
        pw - 150,
        '#d8ffe0',
        21,
        'center'
      );
      this.drawGoldCoin(pw * 0.5 - 102, 0, 14);
      this.drawOutlinedText(`+${t.reward}`, pw * 0.5 - 82, 8, '#ffe875', 24, 'left');
      ctx.restore();
    }
  }

  private drawFtueCaptionPill(text: string, cx: number, cy: number, strokeColor = '#ffe55c'): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = '900 22px Nunito, sans-serif';
    const textW = Math.min(540, Math.ceil(ctx.measureText(text).width));
    const pw = Math.max(240, textW + 44);
    const ph = 48;
    const clampedX = Math.max(16 + pw * 0.5, Math.min(GAME_WIDTH - 16 - pw * 0.5, cx));
    const clampedY = Math.max(120 + ph * 0.5, Math.min(GAME_HEIGHT - 190 - ph * 0.5, cy));
    const rx = clampedX - pw * 0.5;
    const ry = clampedY - ph * 0.5;

    ctx.fillStyle = 'rgba(18, 14, 12, 0.92)';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3;
    ctx.shadowColor = 'rgba(255, 229, 92, 0.45)';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.roundRect(rx, ry, pw, ph, 24);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    this.drawFittedOutlinedText(text, clampedX, clampedY + 8, pw - 28, '#fff7c2', 21, 'center');
  }

  private drawDiegeticArcGuide(fromPos: Vec2, toPos: Vec2, accentColor: string): void {
    const ctx = this.ctx;
    const midX = (fromPos.x + toPos.x) * 0.5;
    const dist = Math.hypot(toPos.x - fromPos.x, toPos.y - fromPos.y);
    const lift = Math.min(130, Math.max(60, dist * 0.34));
    const ctrlX = midX;
    const ctrlY = Math.min(fromPos.y, toPos.y) - lift;

    const cycle = this.totalTime % 1.65;
    const u = Math.min(1, cycle / 1.05);
    const ease = u * u * (3 - 2 * u);
    const omt = 1 - ease;
    const hx = omt * omt * fromPos.x + 2 * omt * ease * ctrlX + ease * ease * toPos.x;
    const hy = omt * omt * fromPos.y + 2 * omt * ease * ctrlY + ease * ease * toPos.y;
    const alpha = cycle > 1.3 ? (1.65 - cycle) / 0.35 : Math.min(1, cycle / 0.2);

    ctx.save();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.setLineDash([14, 12]);
    ctx.lineDashOffset = -this.totalTime * 54;
    ctx.globalAlpha = 0.85;
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(fromPos.x, fromPos.y - 24);
    ctx.quadraticCurveTo(ctrlX, ctrlY - 24, toPos.x, toPos.y - 24);
    ctx.stroke();
    ctx.restore();

    const pulse = 0.6 + 0.4 * Math.sin(this.totalTime * 6.5);
    ctx.save();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.45 + pulse * 0.45;
    ctx.beginPath();
    ctx.ellipse(toPos.x, toPos.y - 12, 54 + pulse * 10, 26 + pulse * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    this.drawSprite(this.assets.uiPointerHand, hx + 24, hy + 18, 108, 108, 0.3, 0.2);
    ctx.restore();
  }

  private renderFtueGuide(): void {
    if (
      this.status !== 'playing' ||
      this.dragonBookOpen ||
      this.modeModalOpen ||
      this.ftueStep === 'done'
    ) {
      return;
    }

    const summonGuide = (caption: string): void => {
      const sb = this.summonBtnRect;
      const cx = sb.x + sb.w * 0.5;
      const bob = Math.sin(this.totalTime * 6) * 10;
      const pulse = 0.5 + 0.5 * Math.sin(this.totalTime * 6);
      const ctx = this.ctx;
      ctx.save();
      ctx.strokeStyle = '#fff3a6';
      ctx.lineWidth = 4 + pulse * 3;
      ctx.shadowColor = `rgba(255, 229, 92, ${0.5 + pulse * 0.4})`;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.roundRect(sb.x - 4, sb.y - 4, sb.w + 8, sb.h + 2, 32);
      ctx.stroke();
      ctx.restore();

      this.drawFtueCaptionPill(caption, cx, sb.y - 54, '#ffe55c');
      this.drawSprite(
        this.assets.uiPointerHand,
        sb.x + sb.w * 0.72,
        sb.y + sb.h * 0.66 + bob,
        104,
        104,
        0.3,
        0.2
      );
    };

    if (this.ftueStep === 'summon') {
      if (this.findHintMergePair() !== null) {
        this.ftueStep = 'merge';
      } else if (this.guardians.length + this.activeMergeAnimations.length < 2) {
        summonGuide('Призови помощника!');
        return;
      } else if (this.guardians.some((g) => g.state === 'egg' || g.state === 'hatching')) {
        return;
      } else {
        summonGuide('Призови пару для слияния!');
        return;
      }
    }

    if (this.ftueStep === 'merge') {
      const hint = this.findHintMergePair();
      if (hint) {
        const fromPos = this.getSlotPos(hint.fromSlot);
        const toPos = this.getSlotPos(hint.toSlot);
        this.drawDiegeticArcGuide(fromPos, toPos, '#ffe55c');
        const capX = (fromPos.x + toPos.x) * 0.5;
        const capY = Math.min(fromPos.y, toPos.y) - 148;
        this.drawFtueCaptionPill('Объедини 1+1 → Сильнее ×2!', capX, capY, '#73ff9d');
        return;
      }
      if (
        this.activeMergeAnimations.length > 0 ||
        this.guardians.some((g) => g.state === 'egg' || g.state === 'hatching')
      ) {
        return;
      }
      summonGuide('Призови пару для слияния!');
      return;
    }

    if (this.ftueStep === 'position') {
      if (
        this.activeMergeAnimations.length > 0 ||
        this.guardians.some((g) => g.state === 'egg' || g.state === 'hatching')
      ) {
        return;
      }
      const hasAnyMeadowGuardian = this.guardians.some((g) => g.slotIndex >= COMBAT_SLOT_COUNT);
      const meadowDragon = this.guardians.find(
        (g) => g.state === 'active' && g.slotIndex >= COMBAT_SLOT_COUNT
      );
      const bestSlot = this.findBestFreeCombatSlot();
      if (meadowDragon && bestSlot !== -1) {
        const fromPos = this.getSlotPos(meadowDragon.slotIndex);
        const toPos = this.getSlotPos(bestSlot);
        this.drawDiegeticArcGuide(fromPos, toPos, '#73ff9d');
        const capX = (fromPos.x + toPos.x) * 0.5;
        const capY = Math.min(fromPos.y, toPos.y) - 148;
        this.drawFtueCaptionPill('Перетащи на дорогу (или 2× тап)!', capX, capY, '#73ff9d');
      } else if (!hasAnyMeadowGuardian || bestSlot === -1) {
        this.completeFtue();
      }
    }
  }

  private renderIdleHint(): void {
    if (
      this.status !== 'playing' ||
      this.dragonBookOpen ||
      this.modeModalOpen ||
      this.ftueStep !== 'done' ||
      this.idleTimer < 6.0
    ) {
      return;
    }
    if (this.autoMergeEnabled && !this.hasReadyTitanSynthesis()) return;
    const hint = this.autoMergeEnabled
      ? (() => {
          const activeRank6 = this.guardians.filter((g) => g.state === 'active' && g.rank === 6);
          if (activeRank6.length < 2) return null;
          const placement = this.chooseTwoMergeTargetSlot(activeRank6[0], activeRank6[1]);
          const fromSlot =
            activeRank6[0].slotIndex === placement.targetSlot
              ? activeRank6[1].slotIndex
              : activeRank6[0].slotIndex;
          return { fromSlot, toSlot: placement.targetSlot };
        })()
      : this.findHintMergePair();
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
    ctx.fillStyle = 'rgba(10, 12, 20, 0.88)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    ctx.fillStyle = '#241a14';
    ctx.strokeStyle = '#d4a353';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(34, 84, GAME_WIDTH - 68, 1762, 28);
    ctx.fill();
    ctx.stroke();

    const unlockedCount = Storage.getUnlockedTitanCount();
    this.drawOutlinedText(
      `КОДЕКС ТИТАНОВ VII (${unlockedCount}/15)`,
      GAME_WIDTH * 0.5 - 24,
      144,
      '#ffe599',
      38,
      'center'
    );
    this.drawOutlinedText(
      '2-Merge (1+1) · Первое пробуждение Титана VII в бою даёт +30🪙',
      GAME_WIDTH * 0.5 - 24,
      182,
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
    this.drawOutlinedText('✕', cb.x + cb.w * 0.5, cb.y + cb.h * 0.68, '#ffffff', 38, 'center');

    // Two-Tab Switcher Bar
    const drawTab = (r: Rect, label: string, active: boolean) => {
      ctx.save();
      ctx.fillStyle = active ? '#47301c' : '#19130f';
      ctx.strokeStyle = active ? '#ffe55c' : '#7a603a';
      ctx.lineWidth = active ? 4 : 2.5;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 16);
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText(label, r.x + r.w * 0.5, r.y + 37, active ? '#ffe894' : '#b8a88e', 21, 'center');
      ctx.restore();
    };
    drawTab(this.bookTabTitansRect, '✦ ТИТАНЫ 5×5', this.dragonBookTab === 'titans');
    drawTab(this.bookTabSoloRect, '🐉 СТИХИИ I–VI & РЕАКЦИИ', this.dragonBookTab === 'solo');

    if (this.dragonBookTab === 'titans') {
      // Column & Row headers for 5x5 Elemental Synthesis Matrix
      for (let i = 0; i < ELEMENT_ORDER.length; i++) {
        const el = ELEMENT_ORDER[i];
        const colX = 142 + i * 176 + 83;
        const icon = this.assets.elementIcons[el];
        if (icon) this.drawSprite(icon, colX - 38, 304, 28, 28);
        this.drawOutlinedText(ELEMENT_NAMES_RU[el], colX + 8, 311, ELEMENT_COLORS[el], 17, 'center');

        const rowY = 336 + i * 162 + 64;
        if (icon) this.drawSprite(icon, 88, rowY, 34, 34);
        this.drawOutlinedText(ELEMENT_NAMES_RU[el], 88, rowY + 34, ELEMENT_COLORS[el], 14, 'center');
      }

      // 5x5 Grid Cells (diagonal = 5 Primordial Absolutes VII; off-diagonal = 10 Super-Hybrids VII)
      for (const cell of this.bookMatrixRects) {
        const spec = getTitanSpec(cell.id);
        const r = cell.rect;
        const isDiagonal = cell.row === cell.col;
        const isSelected = this.dragonBookSelectedId === spec.id;
        const isUnlocked = Storage.isTitanUnlocked(spec.id);

        ctx.save();
        ctx.fillStyle = isSelected
          ? '#3d2c1c'
          : isDiagonal
            ? '#241c13'
            : '#17120e';
        ctx.strokeStyle = isSelected
          ? '#ffe55c'
          : isUnlocked
            ? spec.color
            : isDiagonal
              ? 'rgba(212, 163, 83, 0.55)'
              : 'rgba(120, 105, 86, 0.42)';
        ctx.lineWidth = isSelected ? 4.5 : isDiagonal ? 3 : 2;
        ctx.beginPath();
        ctx.roundRect(r.x, r.y, r.w, r.h, 14);
        ctx.fill();
        ctx.stroke();

        const spr = this.resolveTitanPortraitFrame(spec, cell.row * 1.1 + cell.col * 0.7);
        if (spr) {
          ctx.save();
          if (!isUnlocked) {
            ctx.filter = 'brightness(0.08) contrast(1.3)';
            ctx.globalAlpha = 0.72;
          } else if (isDiagonal) {
            const gGlow = ctx.createRadialGradient(r.x + r.w * 0.5, r.y + 68, 6, r.x + r.w * 0.5, r.y + 68, 52);
            gGlow.addColorStop(0, `${spec.color}44`);
            gGlow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = gGlow;
            ctx.beginPath();
            ctx.arc(r.x + r.w * 0.5, r.y + 68, 52, 0, Math.PI * 2);
            ctx.fill();
          }
          this.drawGridFrame(spr, r.x + r.w * 0.5, r.y + 114, 104, false);
          ctx.restore();
        }

        if (isUnlocked) {
          this.drawFittedOutlinedText(
            spec.shortNameRu,
            r.x + r.w * 0.5,
            r.y + 139,
            r.w - 14,
            '#fff4d4',
            14,
            'center'
          );
          this.drawOutlinedText(isDiagonal ? '✦' : '★', r.x + r.w - 18, r.y + 24, '#ffe55c', 17, 'center');
        } else {
          this.drawOutlinedText('🔒', r.x + r.w - 20, r.y + 26, '#d9c5a0', 18, 'center');
          const elA = ELEMENT_ORDER[cell.row];
          const elB = ELEMENT_ORDER[cell.col];
          ctx.fillStyle = ELEMENT_COLORS[elA];
          ctx.beginPath();
          ctx.arc(r.x + r.w * 0.5 - 10, r.y + 132, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = ELEMENT_COLORS[elB];
          ctx.beginPath();
          ctx.arc(r.x + r.w * 0.5 + 10, r.y + 132, 6, 0, Math.PI * 2);
          ctx.fill();
        }

        if (isDiagonal) {
          this.drawOutlinedText('АБС', r.x + 26, r.y + 22, '#ffd966', 12, 'center');
        }
        ctx.restore();
      }

      // Selected Titan Detail Pane
      const sel = getTitanSpec(this.dragonBookSelectedId);
      const selUnlocked = Storage.isTitanUnlocked(sel.id);
      const fx = 64;
      const fy = 1158;
      const fw = GAME_WIDTH - 128;
      const fh = 656;

      ctx.fillStyle = '#18110c';
      ctx.strokeStyle = sel.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(fx, fy, fw, fh, 20);
      ctx.fill();
      ctx.stroke();

      const selSpr = this.resolveTitanPortraitFrame(sel, 0);
      if (selSpr) {
        ctx.save();
        if (!selUnlocked) {
          ctx.filter = 'brightness(0.08) contrast(1.3)';
          ctx.globalAlpha = 0.78;
        } else if (sel.isPrimordialAbsolute) {
          this.drawWingedAstrolabe(fx + 148, fy + 240, sel.color, sel.secondaryColor);
        }
        this.drawGridFrame(selSpr, fx + 148, fy + 356, 250, false);
        ctx.restore();
        if (!selUnlocked) {
          this.drawOutlinedText('🔒', fx + 148, fy + 240, '#ffe599', 54, 'center');
        }
      }

      const dx = fx + 292;
      const detailW = fw - 318;
      const statusLine = selUnlocked
        ? '✦ ПРОБУЖДЁН В КОДЕКСЕ'
        : `🔒 НЕ ОТКРЫТ · Рецепт для +30🪙 при 1-м синтезе`;
      this.drawFittedOutlinedText(
        statusLine,
        dx,
        fy + 46,
        detailW,
        selUnlocked ? '#73ff9d' : '#ffaa66',
        18,
        'left'
      );

      this.drawFittedOutlinedText(
        `${sel.isPrimordialAbsolute ? '✦ ' : ''}${sel.nameRu}`,
        dx,
        fy + 88,
        detailW,
        '#ffe794',
        27,
        'left'
      );

      const [rA, rB] = sel.recipe;
      const wA = this.drawElementBadge(rA, dx, fy + 108, true);
      this.drawOutlinedText('+', dx + wA + 12, fy + 130, '#ffe49e', 20, 'center');
      const wB = this.drawElementBadge(rB, dx + wA + 24, fy + 108, true);
      this.drawOutlinedText('VI + VI → VII', dx + wA + wB + 36, fy + 130, '#d8c5a3', 16, 'left');

      const dps = getEffectiveDps(sel, 1, 1);
      const shotsTag = sel.shotsPerAttack && sel.shotsPerAttack > 1 ? ` (${sel.damage}×${sel.shotsPerAttack})` : ` (${sel.damage})`;
      this.drawFittedOutlinedText(
        `DPS VII (64×): ${dps}${shotsTag} · КД ${sel.cooldown}с · Дальн. ${sel.range}`,
        dx,
        fy + 178,
        detailW,
        '#9effb3',
        19,
        'left'
      );

      const domainLine = sel.isPrimordialAbsolute
        ? `Домен: ${sel.domainDescRu ?? `+50% урона ${ELEMENT_NAMES_RU[rA]} и гибридам`}`
        : `Гибрид (${ELEMENT_NAMES_RU[rA]} + ${ELEMENT_NAMES_RU[rB]}): получает домены обоих Абсолютов`;
      this.drawWrappedText(domainLine, dx, fy + 220, detailW, 28, '#ffd27d', 18);

      const mechTitle = sel.isPrimordialAbsolute && sel.ultNameRu
        ? `Ульта (${sel.ultEveryNShots}-й залп) «${sel.ultNameRu}»:`
        : 'Уникальная механика Титана VII:';
      this.drawOutlinedText(mechTitle, dx, fy + 302, '#ffe599', 19, 'left');
      this.drawWrappedText(sel.descriptionRu, dx, fy + 336, detailW, 30, '#f4e6ce', 19);

      if (sel.shortAbilityRu) {
        this.drawFittedOutlinedText(
          `Кратко: ${sel.shortAbilityRu}`,
          dx,
          fy + 508,
          detailW,
          '#b8f2ff',
          18,
          'left'
        );
      }

      if (selUnlocked) {
        this.drawShareButton(
          this.bookShareTitanBtnRect,
          this.isGeneratingShareCard ? '⏳ СОЗДАЁМ...' : '📤 ПОДЕЛИТЬСЯ',
          this.isGeneratingShareCard,
          24
        );
      }
    } else {
      // Tab 2: Solo Element Ladders (Ranks I..VI) & 5 Field Reactions
      for (const tab of this.bookElementTabRects) {
        const isSelEl = this.dragonBookSelectedElement === tab.el;
        const r = tab.rect;
        ctx.save();
        ctx.fillStyle = isSelEl ? '#3b291a' : '#18120e';
        ctx.strokeStyle = isSelEl ? ELEMENT_COLORS[tab.el] : '#63533d';
        ctx.lineWidth = isSelEl ? 4 : 2;
        ctx.beginPath();
        ctx.roundRect(r.x, r.y, r.w, r.h, 14);
        ctx.fill();
        ctx.stroke();

        const icon = this.assets.elementIcons[tab.el];
        if (icon) this.drawSprite(icon, r.x + 32, r.y + r.h * 0.5, 34, 34);
        this.drawOutlinedText(
          ELEMENT_NAMES_RU[tab.el],
          r.x + 56,
          r.y + 39,
          isSelEl ? ELEMENT_COLORS[tab.el] : '#d8c5a3',
          20,
          'left'
        );
        ctx.restore();
      }

      // 6 Solo Ranks (2 cols x 3 rows)
      const activeEl = this.dragonBookSelectedElement;
      const colW = 468;
      const rowH = 266;
      const gapX = 16;
      const gapY = 12;
      const startX = 64;
      const startY = 362;
      const rankIcons: Record<SoloRank, string> = {
        1: '★',
        2: '★★',
        3: '◆',
        4: '◆◆',
        5: '★ Золото',
        6: '👑 VI',
      };

      for (let idx = 0; idx < 6; idx++) {
        const rank = (idx + 1) as SoloRank;
        const spec = getSoloSpec(activeEl, rank);
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cx = startX + col * (colW + gapX);
        const cy = startY + row * (rowH + gapY);

        ctx.save();
        ctx.fillStyle = rank >= 5 ? '#261b12' : '#18120e';
        ctx.strokeStyle = rank === 6 ? '#ffe55c' : rank === 5 ? '#d4a353' : ELEMENT_COLORS[activeEl];
        ctx.lineWidth = rank >= 5 ? 3.5 : 2;
        ctx.beginPath();
        ctx.roundRect(cx, cy, colW, rowH, 16);
        ctx.fill();
        ctx.stroke();

        // Sprite preview on left
        if (rank <= 2) {
          const t1 = this.assets.guardiansT1Anim[activeEl];
          const t1FrameIdx = resolveT1IdleFrame(this.totalTime, idx * 1.3, 0);
          const spr = t1?.[t1FrameIdx] ?? t1?.[0];
          if (spr) this.drawGridFrame(spr, cx + 56, cy + 160, rank === 2 ? 124 : 110, false);
        } else {
          const t2 = this.assets.dragonsT2Anim[activeEl];
          const t2FrameIdx = resolveCodexIdleFrame(this.totalTime, false, idx * 1.3);
          const spr = t2?.[t2FrameIdx] ?? t2?.[0];
          if (spr) this.drawGridFrame(spr, cx + 56, cy + 166, rank === 6 ? 140 : 128, false);
        }
        this.drawOutlinedText(
          rankIcons[rank],
          cx + 56,
          cy + 206,
          rank >= 5 ? '#ffe55c' : rank >= 3 ? '#9be7ff' : '#f0e6d2',
          15,
          'center'
        );
        this.drawOutlinedText(
          `${RANK_R1_EQUIVALENT[rank]}× R1`,
          cx + 56,
          cy + 236,
          '#b8a88e',
          14,
          'center'
        );

        const tx = cx + 114;
        const tw = colW - 128;
        this.drawFittedOutlinedText(
          `${spec.nameRu} ${RANK_ROMAN[rank]}`,
          tx,
          cy + 34,
          tw,
          '#ffe794',
          19,
          'left'
        );
        const dps = getEffectiveDps(spec);
        const shotTxt = spec.shotsPerAttack > 1 ? `${spec.damage}×${spec.shotsPerAttack}` : `${spec.damage}`;
        this.drawFittedOutlinedText(
          `DPS ${dps} · Ур ${shotTxt} · КД ${spec.cooldown}с · R ${spec.range}`,
          tx,
          cy + 62,
          tw,
          '#9effb3',
          15,
          'left'
        );

        if (rank === 6) {
          this.drawWrappedText(
            `Аура: ${spec.auraDescRu ?? ''} Ульта (${spec.ultEveryNShots}-й): ${spec.ultNameRu ?? ''} — ${spec.ultDescRu ?? ''}`,
            tx,
            cy + 94,
            tw,
            23,
            '#f4e6ce',
            15
          );
        } else if (rank === 5) {
          this.drawWrappedText(
            `Талант «${spec.talentNameRu ?? ''}»: ${spec.talentDescRu ?? spec.descriptionRu}`,
            tx,
            cy + 94,
            tw,
            23,
            '#f4e6ce',
            15
          );
        } else {
          this.drawWrappedText(spec.descriptionRu, tx, cy + 94, tw, 24, '#f4e6ce', 16);
        }
        ctx.restore();
      }

      // 5 Field Cross-Elemental Reactions Reference Section
      const rxBox = { x: 64, y: 1202, w: 952, h: 614 };
      ctx.fillStyle = '#18110c';
      ctx.strokeStyle = '#d4a353';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(rxBox.x, rxBox.y, rxBox.w, rxBox.h, 18);
      ctx.fill();
      ctx.stroke();

      this.drawOutlinedText(
        '⚡ ПЯТЬ ПОЛЕВЫХ РЕАКЦИЙ СТИХИЙ (Ranks I–VII)',
        GAME_WIDTH * 0.5,
        rxBox.y + 38,
        '#ffe599',
        22,
        'center'
      );

      const reactions: { title: string; desc: string; color: string }[] = [
        {
          title: '🔥+❄️ ТЕРМОШОК',
          desc: 'Удар Огня по Замороженному/Замедленному врагу → +35% урона; при заморозке взрыв осколков 95px (50% урона).',
          color: '#ff8e3b',
        },
        {
          title: '❄️+⚡ СВЕРХПРОВОДИМОСТЬ',
          desc: 'Удар Света по Замедленному/Замороженному врагу → +2 цели цепи и радиус скачка растёт 260px → 360px.',
          color: '#7ef0ff',
        },
        {
          title: '🌿+🔥 ВЗРЫВ СПОР',
          desc: 'Смерть врага с Ожогом и Ядом → AoE-взрыв 120px (40 + 25×ранг ожога) и наложение 1 стака яда соседям.',
          color: '#ff6f42',
        },
        {
          title: '🌑+⚡❄️ РАСКОЛ БЕЗДНЫ',
          desc: 'Метка Бездны + Шок или Заморозка → активирует Раскол на 4.0с (+25% входящего урона от всех атак).',
          color: '#d48cff',
        },
        {
          title: '🌿+🌑 ГНИЛОСТНЫЙ РАСПАД',
          desc: 'Удар Тьмы по отравленному врагу → мгновенный бурст 2.0 × DPS яда × стаки (без снятия яда).',
          color: '#58df5e',
        },
      ];

      reactions.forEach((rx, idx) => {
        const cardY = rxBox.y + 56 + idx * 108;
        ctx.fillStyle = '#221913';
        ctx.strokeStyle = rx.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(rxBox.x + 18, cardY, rxBox.w - 36, 96, 14);
        ctx.fill();
        ctx.stroke();

        this.drawOutlinedText(rx.title, rxBox.x + 36, cardY + 30, rx.color, 18, 'left');
        this.drawWrappedText(rx.desc, rxBox.x + 36, cardY + 58, rxBox.w - 72, 23, '#f2e4cc', 16);
      });
    }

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

  private renderModeSelectModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 10, 18, 0.84)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    ctx.fillStyle = '#241a14';
    ctx.strokeStyle = '#d4a353';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(64, 120, 952, 1680, 28);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText('ELEMENTAL GUARDIANS', GAME_WIDTH * 0.5, 194, '#ffe599', 44, 'center');
    this.drawOutlinedText(
      'Выберите режим сражения · 18 волн + ∞ · Забег дня',
      GAME_WIDTH * 0.5,
      232,
      '#d8c29d',
      20,
      'center'
    );

    // 1. Casual Card
    const cc = this.modeCasualCardRect;
    const casualSelected = this.mode === 'casual' && !this.isDailyChallenge;
    ctx.fillStyle = casualSelected ? '#1f3224' : '#1b1410';
    ctx.strokeStyle = casualSelected ? '#73ff9d' : '#6a563c';
    ctx.lineWidth = casualSelected ? 5 : 2.5;
    ctx.beginPath();
    ctx.roundRect(cc.x, cc.y, cc.w, cc.h, 20);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText('🌟 Хроники Долины (Casual)', cc.x + 28, cc.y + 44, '#a6ffbe', 28, 'left');
    if (casualSelected) {
      this.drawOutlinedText('✓ ВЫБРАН', cc.x + cc.w - 28, cc.y + 44, '#ffe55c', 21, 'right');
    }
    this.drawOutlinedText(
      '❤️ 20 HP замка · Классический баланс и темп врагов',
      cc.x + 28,
      cc.y + 88,
      '#f2e4cc',
      20,
      'left'
    );
    this.drawOutlinedText(
      '✨ Зеркало: каждые 5 · Макс. цена: 55🪙 · Возврат: 65%',
      cc.x + 28,
      cc.y + 128,
      '#e8d5b5',
      19,
      'left'
    );
    const casEndlessSuffix =
      Storage.bestEndlessWaveCasual > WAVES.length ? ` · ∞: В${Storage.bestEndlessWaveCasual}` : '';
    this.drawOutlinedText(
      `Рекорд: В${Storage.bestWaveCasual}/${WAVES.length} · Побед: ${Storage.victoriesCasual}${casEndlessSuffix}`,
      cc.x + 28,
      cc.y + 178,
      '#ffd98e',
      20,
      'left'
    );

    // 2. Hard Card
    const hc = this.modeHardCardRect;
    const hardSelected = this.mode === 'hard' && !this.isDailyChallenge;
    ctx.fillStyle = hardSelected ? '#361c18' : '#1b1410';
    ctx.strokeStyle = hardSelected ? '#ff6a3d' : '#6a563c';
    ctx.lineWidth = hardSelected ? 5 : 2.5;
    ctx.beginPath();
    ctx.roundRect(hc.x, hc.y, hc.w, hc.h, 20);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText('🔥 Испытание Архимага (Hard)', hc.x + 28, hc.y + 44, '#ff9a73', 28, 'left');
    if (hardSelected) {
      this.drawOutlinedText('✓ ВЫБРАН', hc.x + hc.w - 28, hc.y + 44, '#ffe55c', 21, 'right');
    }
    this.drawOutlinedText(
      '❤️ 15 HP · Враги: 1.38× HP, 1.12× скорость · Щиты В7+ · Командиры',
      hc.x + 28,
      hc.y + 86,
      '#f2e4cc',
      19,
      'left'
    );
    this.drawOutlinedText(
      '⚠️ Удар босса по топ-DPS: 1.5с телеграф, 4с стан, трещина -30% AS',
      hc.x + 28,
      hc.y + 124,
      '#ffd2a6',
      18.5,
      'left'
    );
    this.drawOutlinedText(
      '✨ Зеркало: каждые 6 · Макс. цена: 65🪙 · Возврат: 60% · Счёт S/A/B/C',
      hc.x + 28,
      hc.y + 162,
      '#e8d5b5',
      19,
      'left'
    );
    const bestRankLabel = Storage.bestHardRank === 'none' ? '—' : Storage.bestHardRank;
    const hardEndlessSuffix =
      Storage.bestEndlessWaveHard > WAVES.length ? ` · ∞: В${Storage.bestEndlessWaveHard}` : '';
    this.drawOutlinedText(
      `Рекорд: В${Storage.bestWaveHard}/${WAVES.length} · Побед: ${Storage.victoriesHard} · Счёт: ${Storage.bestHardScore} (${bestRankLabel})${hardEndlessSuffix}`,
      hc.x + 28,
      hc.y + 216,
      '#ffd98e',
      18.5,
      'left'
    );

    // 2.5 Daily Challenge Card
    const dc = this.modeDailyCardRect;
    const dailySelected = this.isDailyChallenge;
    const dailyCfg = this.dailyConfig;
    const mutLabelMap: Record<MutatorId, string> = {
      fragile_gate: '💀 Хрупкие врата (5 HP)',
      mana_inflation: '📈 Инфляция маны',
      twin_eclipse: '🌑 Двойное затмение',
    };
    ctx.fillStyle = dailySelected ? '#1a2042' : '#161420';
    ctx.strokeStyle = dailySelected ? '#7ec8ff' : '#58628a';
    ctx.lineWidth = dailySelected ? 5 : 2.5;
    ctx.beginPath();
    ctx.roundRect(dc.x, dc.y, dc.w, dc.h, 20);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText(
      `📅 Забег дня (${dailyCfg.dateKey})`,
      dc.x + 28,
      dc.y + 44,
      '#a8ddff',
      27,
      'left'
    );
    this.drawOutlinedText(
      dailySelected ? '✓ ВЫБРАН' : `СИД #${(dailyCfg.seed % 10000).toString().padStart(4, '0')}`,
      dc.x + dc.w - 28,
      dc.y + 44,
      dailySelected ? '#ffe55c' : '#8cb6e8',
      20,
      'right'
    );
    this.drawFittedOutlinedText(
      `«${dailyCfg.titleRu}» · Старт: ${ELEMENT_NAMES_RU[dailyCfg.starterElement]} · HP: ${dailyCfg.baseHp}`,
      dc.x + 28,
      dc.y + 86,
      dc.w - 56,
      '#f0f4ff',
      20,
      'left'
    );
    this.drawFittedOutlinedText(
      `Мутатор дня: ${mutLabelMap[dailyCfg.dailyMutator]} · Единый порядок призыва`,
      dc.x + 28,
      dc.y + 122,
      dc.w - 56,
      '#c6d8ff',
      18.5,
      'left'
    );
    const dailyRecordText =
      Storage.dailyBestDate === dailyCfg.dateKey
        ? `Сегодняшний рекорд: В${Storage.dailyBestWave} · Счёт: ${Storage.dailyBestScore}`
        : 'Ещё нет попытки сегодня — испытай общий сид дня!';
    this.drawOutlinedText(
      dailyRecordText,
      dc.x + 28,
      dc.y + 156,
      Storage.dailyBestDate === dailyCfg.dateKey ? '#ffe55c' : '#9bb4d9',
      17.5,
      'left'
    );

    // 3. Mutators Section
    const mutUnlocked = Storage.unlockedMutators;
    this.drawOutlinedText('МУТАТОРЫ ИСПЫТАНИЯ (Hard Mode)', GAME_WIDTH * 0.5, 958, '#ffe599', 25, 'center');
    if (dailySelected) {
      this.drawOutlinedText(
        `📅 В забеге дня зафиксирован мутатор: ${mutLabelMap[dailyCfg.dailyMutator]}`,
        GAME_WIDTH * 0.5,
        994,
        '#9fd8ff',
        18.5,
        'center'
      );
    } else if (!mutUnlocked) {
      this.drawOutlinedText(
        '🔒 Откроется после победы в Испытании Архимага',
        GAME_WIDTH * 0.5,
        994,
        '#ff9c7a',
        19,
        'center'
      );
    } else if (!hardSelected) {
      this.drawOutlinedText(
        'Выберите «Испытание Архимага», чтобы активировать мутаторы',
        GAME_WIDTH * 0.5,
        994,
        '#c7b89d',
        18.5,
        'center'
      );
    } else {
      this.drawOutlinedText(
        `Множитель счёта Hard Mode: ×${this.getMutatorScoreMultiplier().toFixed(2)}`,
        GAME_WIDTH * 0.5,
        994,
        '#ffe55c',
        19,
        'center'
      );
    }

    const mutDefs: { id: MutatorId; title: string; desc: string; mult: string }[] = [
      {
        id: 'fragile_gate',
        title: '💀 Хрупкие врата',
        desc: 'Замок начинает с 1 HP вместо 15 · Безупречная защита',
        mult: '×1.25',
      },
      {
        id: 'mana_inflation',
        title: '📈 Инфляция маны',
        desc: 'Шаг цены каждые 3 призыва, макс. кап 80🪙',
        mult: '×1.20',
      },
      {
        id: 'twin_eclipse',
        title: '🌑 Двойное затмение',
        desc: 'Двойные боссы на Волнах 6, 12 и 18',
        mult: '×1.30',
      },
    ];

    for (const m of mutDefs) {
      const mr = this.modeMutatorRects[m.id];
      const canToggle = mutUnlocked && hardSelected;
      const isOn = dailySelected ? dailyCfg.dailyMutator === m.id : canToggle && this.activeMutators.has(m.id);

      ctx.save();
      if (dailySelected && !isOn) ctx.globalAlpha = 0.5;
      else if (!dailySelected && !mutUnlocked) ctx.globalAlpha = 0.6;
      else if (!dailySelected && !hardSelected) ctx.globalAlpha = 0.72;

      ctx.fillStyle = isOn ? (dailySelected ? '#1d2848' : '#3b2416') : '#18120e';
      ctx.strokeStyle = isOn ? (dailySelected ? '#7ec8ff' : '#ffe55c') : canToggle ? '#7d6342' : '#4a3d2e';
      ctx.lineWidth = isOn ? 4 : 2.5;
      ctx.beginPath();
      ctx.roundRect(mr.x, mr.y, mr.w, mr.h, 16);
      ctx.fill();
      ctx.stroke();

      this.drawOutlinedText(`${m.title} (${m.mult})`, mr.x + 26, mr.y + 50, isOn ? (dailySelected ? '#b3e3ff' : '#ffe55c') : '#fff0d4', 24, 'left');
      this.drawOutlinedText(m.desc, mr.x + 26, mr.y + 98, '#d8c5a3', 19, 'left');

      const pillTxt = dailySelected
        ? isOn
          ? '📅 ДНЯ'
          : '—'
        : !mutUnlocked
          ? '🔒 ЗАКРЫТО'
          : !hardSelected
            ? 'HARD ONLY'
            : isOn
              ? '✓ ВКЛ'
              : 'ВЫКЛ';
      const pillColor = isOn ? (dailySelected ? '#7ec8ff' : '#73ff9d') : !mutUnlocked ? '#ff9c7a' : '#b8a890';
      this.drawOutlinedText(pillTxt, mr.x + mr.w - 26, mr.y + 76, pillColor, 21, 'right');
      ctx.restore();
    }

    // 4. Start Button
    const sb = this.modeStartBtnRect;
    const sGrad = ctx.createLinearGradient(sb.x, sb.y, sb.x, sb.y + sb.h);
    if (dailySelected) {
      sGrad.addColorStop(0, '#5a94ff');
      sGrad.addColorStop(1, '#2a3ca8');
    } else if (hardSelected) {
      sGrad.addColorStop(0, '#ff7745');
      sGrad.addColorStop(1, '#a82218');
    } else {
      sGrad.addColorStop(0, '#49db7e');
      sGrad.addColorStop(1, '#1a7a3e');
    }
    ctx.fillStyle = sGrad;
    ctx.strokeStyle = dailySelected ? '#a8ddff' : '#ffe55c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(sb.x, sb.y, sb.w, sb.h, 26);
    ctx.fill();
    ctx.stroke();
    this.drawOutlinedText(
      dailySelected ? 'НАЧАТЬ ЗАБЕГ ДНЯ' : 'НАЧАТЬ БИТВУ',
      sb.x + sb.w * 0.5,
      sb.y + 68,
      '#ffffff',
      dailySelected ? 34 : 38,
      'center'
    );

    const startHp = this.computeModeBaseHp();
    const maxCap =
      this.mode === 'hard' && this.activeMutators.has('mana_inflation')
        ? MAX_SUMMON_COST_INFLATION
        : this.mode === 'hard'
          ? MAX_SUMMON_COST_HARD
          : MAX_SUMMON_COST_CASUAL;
    this.drawOutlinedText(
      `Старт: ${startHp} HP · Макс. цена призыва: ${maxCap}🪙 · Зеркало: ${this.getBlessedSummonInterval()} призывов`,
      GAME_WIDTH * 0.5,
      1644,
      '#e8d5b5',
      19.5,
      'center'
    );

    if (this.modeModalOpenedMidRun) {
      const cb = this.modeContinueBtnRect;
      ctx.fillStyle = 'rgba(42, 34, 28, 0.96)';
      ctx.strokeStyle = '#c8a363';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(cb.x, cb.y, cb.w, cb.h, 20);
      ctx.fill();
      ctx.stroke();
      this.drawFittedOutlinedText(
        '✕ Продолжить текущий бой',
        cb.x + cb.w * 0.5,
        cb.y + cb.h * 0.5 + 8,
        cb.w - 36,
        '#f7e6c4',
        24,
        'center'
      );
    }

    ctx.restore();
  }

  private renderPauseModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.drawModalBox(220, 660, 640, this.onOpenCitadel ? 1026 : 930, 'ПАУЗА');
    const modeLine =
      this.mode === 'hard'
        ? `🔥 Испытание Архимага${this.activeMutators.size > 0 ? ` (+${this.activeMutators.size} мут.)` : ''}`
        : '🌟 Хроники Долины';
    this.drawOutlinedText(modeLine, GAME_WIDTH * 0.5, 804, this.mode === 'hard' ? '#ff9a73' : '#a6ffbe', 22, 'center');
    this.drawButton(this.modalPrimaryBtnRect, 'Продолжить');
    this.drawButton(this.modalSecondaryBtnRect, 'Начать заново');
    this.drawButton(this.modalBookBtnRect, 'Кодекс Титанов');
    this.drawButton(this.modalConceptsBtnRect, 'Концепты и GDD');
    this.drawButton(this.modalMusicBtnRect, audioEngine.musicEnabled ? 'Музыка: ВКЛ' : 'Музыка: ВЫКЛ');
    this.drawButton(this.modalSfxBtnRect, audioEngine.sfxEnabled ? 'Звуки: ВКЛ' : 'Звуки: ВЫКЛ');
    this.drawButton(this.pauseChangeModeBtnRect, 'Сменить режим');
    if (this.onOpenCitadel) {
      this.drawButton(this.pauseCitadelBtnRect, '✦ Цитадель 5×5');
    }
    ctx.restore();
  }

  private getRankBadgeColor(rank: HardRank): string {
    if (rank === 'S') return '#ffe55c';
    if (rank === 'A') return '#6be8ff';
    if (rank === 'B') return '#73ff9d';
    return '#d8c5a3';
  }

  private renderEndMvpPanel(x: number, y: number, w: number, h: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 14, 10, 0.94)';
    ctx.strokeStyle = '#d4a353';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 20);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText('🏆 ТОП-3 MVP ПО УРОНУ', x + w * 0.5, y + 36, '#ffe599', 22, 'center');

    const totalDmg = this.guardians.reduce((acc, g) => acc + (g.totalDamageDealt ?? 0), 0);
    const ranked = [...this.guardians]
      .sort((a, b) => {
        const diff = (b.totalDamageDealt ?? 0) - (a.totalDamageDealt ?? 0);
        if (diff !== 0) return diff;
        return b.rank - a.rank;
      })
      .slice(0, 3);

    if (ranked.length === 0) {
      this.drawOutlinedText('На поле нет стражей', x + w * 0.5, y + h * 0.58, '#b8a88e', 21, 'center');
      ctx.restore();
      return;
    }

    const medals = ['🥇', '🥈', '🥉'];
    const rowH = 68;
    const topDmg = Math.max(1, ranked[0].totalDamageDealt ?? 1);

    ranked.forEach((g, idx) => {
      const ry = y + 54 + idx * (rowH + 8);
      const spec = this.getGuardianDisplaySpec(g);
      const titanSpec = this.getGuardianTitanSpec(g);
      const dmg = g.totalDamageDealt ?? 0;
      const pct = totalDmg > 0 ? Math.round((dmg / totalDmg) * 100) : 0;
      const barRatio = Math.max(0.04, Math.min(1, dmg / topDmg));

      ctx.fillStyle = 'rgba(36, 26, 18, 0.92)';
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x + 20, ry, w - 40, rowH, 12);
      ctx.fill();
      ctx.stroke();

      const badgeLabel = titanSpec
        ? `✦ ${titanSpec.shortNameRu}`
        : `${spec.nameRu} ${RANK_ROMAN[g.rank]}`;
      this.drawFittedOutlinedText(
        `${medals[idx]} ${badgeLabel}`,
        x + 36,
        ry + 30,
        w - 280,
        '#fff4d4',
        19,
        'left'
      );
      this.drawOutlinedText(
        `${this.formatDamage(dmg)} (${pct}%)`,
        x + w - 36,
        ry + 30,
        '#ffe55c',
        19,
        'right'
      );

      // Horizontal damage share bar
      const barX = x + 36;
      const barY = ry + 44;
      const barW = w - 72;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, 12, 6);
      ctx.fill();
      ctx.fillStyle = spec.color;
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(10, barW * barRatio), 12, 6);
      ctx.fill();
    });

    ctx.restore();
  }

  private renderVictoryModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.58)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    const t = Math.min(1, this.victoryAnimTimer / 0.55);
    const scale = Math.min(1, t * 1.4);
    const bannerW = 840;
    const bannerH = (this.assets.victoryBanner.height / this.assets.victoryBanner.width) * bannerW;
    ctx.save();
    ctx.translate(GAME_WIDTH * 0.5, 380);
    ctx.scale(scale, scale);
    ctx.drawImage(this.assets.victoryBanner, -bannerW * 0.5, -bannerH * 0.5, bannerW, bannerH);
    ctx.restore();

    ctx.fillStyle = 'rgba(28, 20, 14, 0.94)';
    ctx.strokeStyle = this.isDailyChallenge ? '#7ec8ff' : this.mode === 'hard' ? '#ff7745' : '#d4a353';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(160, 580, 760, 340, 24);
    ctx.fill();
    ctx.stroke();

    const modeTitle = this.isDailyChallenge
      ? `📅 ЗАБЕГ ДНЯ (${this.dailyConfig.dateKey})`
      : this.mode === 'hard'
        ? '🔥 ИСПЫТАНИЕ АРХИМАГА (HARD)'
        : '🌟 ХРОНИКИ ДОЛИНЫ (CASUAL)';
    this.drawOutlinedText(
      modeTitle,
      GAME_WIDTH * 0.5,
      636,
      this.isDailyChallenge ? '#a8ddff' : this.mode === 'hard' ? '#ff9a73' : '#a6ffbe',
      25,
      'center'
    );

    if (this.mode === 'hard') {
      const res = this.lastRunResult ?? this.computeHardScoreAndRank(true);
      this.drawOutlinedText(
        `Ранг ${res.rank}  ·  Счёт: ${res.score}`,
        GAME_WIDTH * 0.5,
        700,
        this.getRankBadgeColor(res.rank),
        38,
        'center'
      );
      const comboTag = this.maxRunReactionCombo >= 2 ? `  ·  Комбо: ×${this.maxRunReactionCombo}` : '';
      this.drawOutlinedText(
        `Уклонения: ${this.bossDodges}/${this.bossSlamsTotal}  ·  Проценты: +${this.totalInterestEarned}🪙${comboTag}`,
        GAME_WIDTH * 0.5,
        758,
        '#f2e4cc',
        21,
        'center'
      );
      const bestLine = this.isDailyChallenge
        ? `Рекорд дня: В${Storage.dailyBestWave} · Счёт: ${Storage.dailyBestScore}`
        : `HP: ${res.hpLeft}/${this.baseMaxHp}  ·  Рекорд: ${Storage.bestHardScore} (Ранг ${Storage.bestHardRank === 'none' ? '—' : Storage.bestHardRank})`;
      this.drawOutlinedText(bestLine, GAME_WIDTH * 0.5, 812, '#ffd98e', 22, 'center');
      if (this.isDailyChallenge) {
        this.drawOutlinedText(`«${this.dailyConfig.titleRu}» · Пройден!`, GAME_WIDTH * 0.5, 872, '#a8ddff', 22, 'center');
      } else if (Storage.unlockedMutators) {
        this.drawOutlinedText('🔓 Мутаторы Hard Mode доступны!', GAME_WIDTH * 0.5, 872, '#ffe55c', 22, 'center');
      }
    } else {
      this.drawOutlinedText(
        `Победа! Волны: ${WAVES.length}/${WAVES.length}  ·  HP: ${this.baseHp}/${this.baseMaxHp}`,
        GAME_WIDTH * 0.5,
        708,
        '#ffe599',
        28,
        'center'
      );
      const comboTag = this.maxRunReactionCombo >= 2 ? `  ·  Макс. комбо: ×${this.maxRunReactionCombo}` : '';
      this.drawOutlinedText(
        `Проценты за забег: +${this.totalInterestEarned}🪙${comboTag}`,
        GAME_WIDTH * 0.5,
        768,
        '#f2e4cc',
        23,
        'center'
      );
      this.drawOutlinedText(
        `Побед Casual: ${Storage.victoriesCasual}  ·  Рекорд: ${Storage.bestWaveCasual}/${WAVES.length}`,
        GAME_WIDTH * 0.5,
        832,
        '#ffd98e',
        23,
        'center'
      );
    }

    this.renderEndMvpPanel(160, 934, 760, 270);

    // Glowing Endless Mode button (W19+)
    const eb = this.endEndlessBtnRect;
    ctx.save();
    const endlessPulse = 0.5 + 0.5 * Math.sin(this.totalTime * 4.5);
    ctx.shadowColor = `rgba(182, 118, 255, ${(0.35 + endlessPulse * 0.35).toFixed(2)})`;
    ctx.shadowBlur = 16 + endlessPulse * 8;
    const eGrad = ctx.createLinearGradient(eb.x, eb.y, eb.x, eb.y + eb.h);
    eGrad.addColorStop(0, '#7c3aed');
    eGrad.addColorStop(0.55, '#5b21b6');
    eGrad.addColorStop(1, '#3b0764');
    ctx.fillStyle = eGrad;
    ctx.strokeStyle = '#ffe55c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(eb.x, eb.y, eb.w, eb.h, 22);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    this.drawFittedOutlinedText(
      '♾️ БЕСКОНЕЧНЫЙ РЕЖИМ (В19+)',
      eb.x + eb.w * 0.5,
      eb.y + eb.h * 0.5 + 10,
      eb.w - 36,
      '#fff4cc',
      29,
      'center'
    );

    this.drawShareButton(
      this.endShareBtnRect,
      this.isGeneratingShareCard ? '⏳ СОЗДАЁМ КАРТОЧКУ...' : '📤 ПОДЕЛИТЬСЯ',
      this.isGeneratingShareCard,
      30
    );
    this.drawButton(this.endReplayBtnRect, 'Играть снова');
    this.drawButton(this.endModeBtnRect, 'Сменить режим');
    ctx.restore();
  }

  private renderDefeatModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.78)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.drawModalBox(160, 500, 760, 1018, this.isEndless ? 'КОНЕЦ ПОХОДА ∞' : 'ПОРАЖЕНИЕ');

    const modeTitle = this.isDailyChallenge
      ? `📅 ЗАБЕГ ДНЯ (${this.dailyConfig.dateKey})`
      : this.isEndless
        ? this.mode === 'hard'
          ? '♾️ БЕСКОНЕЧНЫЙ HARD'
          : '♾️ БЕСКОНЕЧНЫЙ CASUAL'
        : this.mode === 'hard'
          ? '🔥 ИСПЫТАНИЕ АРХИМАГА (HARD)'
          : '🌟 ХРОНИКИ ДОЛИНЫ (CASUAL)';
    this.drawOutlinedText(
      modeTitle,
      GAME_WIDTH * 0.5,
      650,
      this.isDailyChallenge ? '#a8ddff' : this.isEndless ? '#e2a3ff' : this.mode === 'hard' ? '#ff9a73' : '#a6ffbe',
      24,
      'center'
    );

    const bestEndless = this.mode === 'hard' ? Storage.bestEndlessWaveHard : Storage.bestEndlessWaveCasual;
    const modeBestWave = this.mode === 'hard' ? Storage.bestWaveHard : Storage.bestWaveCasual;
    const waveLine = this.isEndless
      ? `♾️ Бесконечная Волна ${this.waveIndex + 1} · Рекорд ∞: В${Math.max(bestEndless, this.waveIndex + 1)}`
      : `Волна ${Math.min(this.waveIndex + 1, WAVES.length)}/${WAVES.length} · Рекорд: ${modeBestWave}/${WAVES.length}`;
    this.drawFittedOutlinedText(waveLine, GAME_WIDTH * 0.5, 708, 700, '#ffd98e', 26, 'center');

    if (this.mode === 'hard') {
      const res = this.lastRunResult ?? this.computeHardScoreAndRank(false);
      this.drawOutlinedText(
        `Ранг ${res.rank}  ·  Счёт: ${res.score}`,
        GAME_WIDTH * 0.5,
        776,
        this.getRankBadgeColor(res.rank),
        36,
        'center'
      );
      const comboTag = this.maxRunReactionCombo >= 2 ? `  ·  Комбо: ×${this.maxRunReactionCombo}` : '';
      this.drawOutlinedText(
        `Уклонения: ${this.bossDodges}/${this.bossSlamsTotal}  ·  Проценты: +${this.totalInterestEarned}🪙${comboTag}`,
        GAME_WIDTH * 0.5,
        836,
        '#f2e4cc',
        21,
        'center'
      );
      const bestLine = this.isDailyChallenge
        ? `Рекорд дня: В${Storage.dailyBestWave} · Счёт: ${Storage.dailyBestScore}`
        : `Лучший счёт: ${Storage.bestHardScore} (Ранг ${Storage.bestHardRank === 'none' ? '—' : Storage.bestHardRank})`;
      this.drawOutlinedText(bestLine, GAME_WIDTH * 0.5, 894, '#ffd98e', 22, 'center');
    } else {
      this.drawOutlinedText(
        `Проценты за забег: +${this.totalInterestEarned}🪙`,
        GAME_WIDTH * 0.5,
        790,
        '#f2e4cc',
        25,
        'center'
      );
      this.drawOutlinedText(
        this.isEndless
          ? `Рекорд ∞ (Casual): Волна ${Math.max(bestEndless, this.waveIndex + 1)}`
          : `Побед в Хрониках Долины: ${Storage.victoriesCasual}`,
        GAME_WIDTH * 0.5,
        854,
        '#ffd98e',
        24,
        'center'
      );
    }

    this.renderEndMvpPanel(196, 934, 688, 270);
    this.drawShareButton(
      this.endShareBtnRect,
      this.isGeneratingShareCard ? '⏳ СОЗДАЁМ КАРТОЧКУ...' : '📤 ПОДЕЛИТЬСЯ',
      this.isGeneratingShareCard,
      30
    );
    this.drawButton(this.endReplayBtnRect, 'Играть снова');
    this.drawButton(this.endModeBtnRect, 'Сменить режим');
    ctx.restore();
  }

  private drawShareButton(r: Rect, label: string, busy: boolean, fontSize = 28): void {
    const ctx = this.ctx;
    ctx.save();
    const radius = Math.min(24, r.h * 0.3);
    const pulse = busy ? 0 : 0.5 + 0.5 * Math.sin(this.totalTime * 4.2);

    ctx.shadowColor = busy ? 'rgba(0, 0, 0, 0.35)' : `rgba(255, 224, 102, ${(0.3 + pulse * 0.28).toFixed(2)})`;
    ctx.shadowBlur = busy ? 8 : 16 + pulse * 6;
    ctx.shadowOffsetY = 4;

    const bg = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    if (busy) {
      bg.addColorStop(0, '#3e544b');
      bg.addColorStop(1, '#24332d');
    } else {
      bg.addColorStop(0, '#28a06c');
      bg.addColorStop(0.52, '#18754d');
      bg.addColorStop(1, '#0e4d32');
    }

    ctx.fillStyle = bg;
    ctx.strokeStyle = busy ? '#9db0a6' : '#ffe55c';
    ctx.lineWidth = busy ? 3 : 4.5;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, radius);
    ctx.fill();
    ctx.stroke();

    // Subtle top sheen highlight
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    const sheen = ctx.createLinearGradient(r.x, r.y + 4, r.x, r.y + r.h * 0.45);
    sheen.addColorStop(0, 'rgba(255, 250, 214, 0.28)');
    sheen.addColorStop(1, 'rgba(255, 250, 214, 0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.roundRect(r.x + 6, r.y + 4, r.w - 12, r.h * 0.4, Math.max(8, radius - 4));
    ctx.fill();
    ctx.restore();

    this.drawFittedOutlinedText(
      label,
      r.x + r.w * 0.5,
      r.y + r.h * 0.62,
      r.w - 32,
      busy ? '#e2ebe6' : '#fff8d4',
      fontSize,
      'center'
    );
  }

  private showShareToast(text: string, duration = 2.6): void {
    this.shareToastText = text;
    this.shareToastTimer = duration;
  }

  private renderShareToast(): void {
    const ctx = this.ctx;
    const alpha = Math.max(0, Math.min(1, this.shareToastTimer / 0.55));
    const pw = 620;
    const ph = 68;
    const px = (GAME_WIDTH - pw) * 0.5;
    const py = 114;

    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(px, py, px, py + ph);
    g.addColorStop(0, 'rgba(24, 58, 42, 0.97)');
    g.addColorStop(1, 'rgba(12, 26, 20, 0.97)');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#ffe55c';
    ctx.lineWidth = 4;
    ctx.shadowColor = 'rgba(255, 229, 92, 0.55)';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 24);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = alpha;
    this.drawFittedOutlinedText(
      this.shareToastText,
      GAME_WIDTH * 0.5,
      py + 44,
      pw - 40,
      '#fff4cc',
      26,
      'center'
    );
    ctx.restore();
  }

  private pickShareFeaturedGuardian(): Guardian | null {
    if (this.guardians.length === 0) return null;
    const rank7s = this.guardians.filter((g) => g.rank === 7);
    const pool = rank7s.length > 0 ? rank7s : this.guardians;
    const sorted = [...pool].sort((a, b) => {
      const diff = (b.totalDamageDealt ?? 0) - (a.totalDamageDealt ?? 0);
      if (diff !== 0) return diff;
      return b.rank - a.rank;
    });
    return sorted[0] ?? null;
  }

  private async handleShareClick(codexTitanId?: TitanId): Promise<void> {
    if (this.isGeneratingShareCard) return;
    this.isGeneratingShareCard = true;
    audioEngine.playUiPopSynth(1.15);

    try {
      const unlockedCount = Storage.getUnlockedTitanCount();
      const waveReached = this.isEndless
        ? this.waveIndex + 1
        : Math.min(WAVES.length, this.status === 'victory' ? WAVES.length : this.waveIndex + 1);
      const url = 'https://onlineboard.fun/elemental-merge-td/';

      let shareText: string;
      if (codexTitanId) {
        const spec = getTitanSpec(codexTitanId);
        shareText = `✦ Elemental Guardians: пробудил Титана VII «${spec.nameRu}» (64×)! Титанов VII: ${unlockedCount}/15. Играй бесплатно: ${url}`;
      } else if (this.isDailyChallenge) {
        const res = this.lastRunResult ?? this.computeHardScoreAndRank(this.status === 'victory');
        const hero = this.pickShareFeaturedGuardian();
        const heroName = hero ? this.getGuardianDisplaySpec(hero).nameRu : 'Стражи';
        const outcome = this.isEndless
          ? `Endless В${waveReached}`
          : this.status === 'victory'
            ? 'Победа'
            : `Волна ${waveReached}/${WAVES.length}`;
        shareText = `📅 Elemental Guardians (Забег дня ${this.dailyConfig.dateKey}) — ${outcome}, счёт ${res.score}! MVP: ${heroName}. ${url}`;
      } else if (this.mode === 'hard') {
        const res = this.lastRunResult ?? this.computeHardScoreAndRank(this.status === 'victory');
        const hero = this.pickShareFeaturedGuardian();
        const heroName = hero ? this.getGuardianDisplaySpec(hero).nameRu : 'Стражи';
        const outcome = this.isEndless
          ? `Endless В${waveReached}`
          : this.status === 'victory'
            ? 'Победа'
            : `Волна ${waveReached}/${WAVES.length}`;
        shareText = `🔥 Elemental Guardians (HARD) — ${outcome}, Ранг ${res.rank}, счёт ${res.score}! MVP: ${heroName}. Титанов VII: ${unlockedCount}/15. ${url}`;
      } else {
        const hero = this.pickShareFeaturedGuardian();
        const heroName = hero ? this.getGuardianDisplaySpec(hero).nameRu : 'Стражи';
        const outcome = this.isEndless
          ? `Endless В${waveReached}`
          : this.status === 'victory'
            ? 'Победа 18/18!'
            : `Волна ${waveReached}/${WAVES.length}`;
        shareText = `🌟 Elemental Guardians (Casual) — ${outcome} MVP: ${heroName}. Титанов VII: ${unlockedCount}/15. Играй бесплатно: ${url}`;
      }

      const blob = await this.generateShareCardBlob(codexTitanId);
      if (!blob) {
        this.showShareToast('Не удалось создать карточку', 2.6);
        return;
      }

      const file = new File([blob], 'elemental-guardians-run.png', { type: 'image/png' });
      const canNativeShare =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] });

      if (canNativeShare) {
        try {
          await navigator.share({
            files: [file],
            title: 'Elemental Guardians',
            text: shareText,
          });
          this.showShareToast('✨ Карточка отправлена!', 2.2);
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            return;
          }
          // Fall through to PNG download fallback
        }
      }

      const objUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objUrl;
      link.download = 'elemental-guardians-card.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 1500);

      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(shareText).catch(() => {});
      }
      this.showShareToast('📸 Карточка сохранена!', 2.6);
    } finally {
      this.isGeneratingShareCard = false;
    }
  }

  public async generateShareCardBlob(codexTitanId?: TitanId): Promise<Blob | null> {
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      try {
        await Promise.race([
          document.fonts.ready,
          new Promise<void>((resolve) => window.setTimeout(resolve, 300)),
        ]);
      } catch {
        // Proceed with fallback fonts
      }
    }

    const offCanvas = document.createElement('canvas');
    offCanvas.width = GAME_WIDTH;
    offCanvas.height = GAME_HEIGHT;
    const offCtx = offCanvas.getContext('2d');
    if (!offCtx) return null;

    const drawText = (
      text: string,
      x: number,
      y: number,
      color: string,
      size: number,
      align: CanvasTextAlign = 'center'
    ): void => {
      offCtx.save();
      offCtx.font = `900 ${size}px Nunito, system-ui, sans-serif`;
      offCtx.textAlign = align;
      offCtx.lineJoin = 'round';
      offCtx.strokeStyle = '#140c08';
      offCtx.lineWidth = Math.max(4, size * 0.18);
      offCtx.strokeText(text, x, y);
      offCtx.fillStyle = color;
      offCtx.fillText(text, x, y);
      offCtx.restore();
    };

    const drawFittedText = (
      text: string,
      x: number,
      y: number,
      maxW: number,
      color: string,
      baseSize: number,
      align: CanvasTextAlign = 'center'
    ): void => {
      let size = baseSize;
      offCtx.save();
      while (size > 12) {
        offCtx.font = `900 ${size}px Nunito, system-ui, sans-serif`;
        if (offCtx.measureText(text).width <= maxW) break;
        size -= 1;
      }
      offCtx.restore();
      drawText(text, x, y, color, size, align);
    };

    const drawWrapped = (
      text: string,
      x: number,
      y: number,
      maxW: number,
      lineH: number,
      color: string,
      size: number,
      maxLines: number,
      align: CanvasTextAlign = 'left'
    ): number => {
      offCtx.save();
      offCtx.font = `800 ${size}px Nunito, system-ui, sans-serif`;
      const words = text.split(' ');
      const lines: string[] = [];
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (offCtx.measureText(test).width > maxW && line) {
          lines.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      if (line) {
        lines.push(line);
      }
      if (lines.length > maxLines) {
        lines.length = maxLines;
        let last = lines[maxLines - 1];
        while (last.length > 1 && offCtx.measureText(`${last}…`).width > maxW) {
          last = last.slice(0, -1).trimEnd();
        }
        lines[maxLines - 1] = `${last}…`;
      }
      offCtx.restore();
      lines.forEach((l, i) => {
        drawText(l, x, y + i * lineH, color, size, align);
      });
      return y + lines.length * lineH;
    };

    const drawFrameSprite = (spr: SpriteAsset, cx: number, cy: number, targetCellH: number): void => {
      const refCellH = spr.sourceHeight ?? 584;
      const unitScale = targetCellH / refCellH;
      const drawW = spr.width * unitScale;
      const drawH = spr.height * unitScale;
      const ax = spr.anchorX ?? 0.5;
      const ay = spr.anchorY ?? 0.9;
      offCtx.save();
      offCtx.drawImage(spr.canvas, cx - drawW * ax, cy - drawH * ay, drawW, drawH);
      offCtx.restore();
    };

    const drawOffElementBadge = (el: ElementType, x: number, y: number): number => {
      const label = ELEMENT_NAMES_RU[el];
      const fontSize = 20;
      offCtx.save();
      offCtx.font = `900 ${fontSize}px Nunito, system-ui, sans-serif`;
      const tw = offCtx.measureText(label).width;
      const iconSize = 26;
      const bw = iconSize + tw + 30;
      const bh = 38;
      offCtx.fillStyle = 'rgba(18, 13, 10, 0.92)';
      offCtx.strokeStyle = ELEMENT_COLORS[el];
      offCtx.lineWidth = 2.5;
      offCtx.beginPath();
      offCtx.roundRect(x, y, bw, bh, bh * 0.5);
      offCtx.fill();
      offCtx.stroke();
      const icon = this.assets.elementIcons[el];
      if (icon) {
        offCtx.drawImage(
          icon.canvas,
          x + 10,
          y + (bh - iconSize) * 0.5,
          iconSize,
          iconSize
        );
      }
      drawText(label, x + iconSize + 16, y + bh * 0.7, ELEMENT_COLORS[el], fontSize, 'left');
      offCtx.restore();
      return bw;
    };

    // Resolve featured hero
    const isCodexShare = codexTitanId !== undefined;
    const codexSpec = codexTitanId ? getTitanSpec(codexTitanId) : null;
    const featuredGuardian = !codexSpec ? this.pickShareFeaturedGuardian() : null;
    const featuredTitan =
      codexSpec ?? (featuredGuardian ? this.getGuardianTitanSpec(featuredGuardian) : null);
    const featuredSolo =
      !featuredTitan && featuredGuardian
        ? this.getGuardianDisplaySpec(featuredGuardian)
        : !featuredTitan
          ? getSoloSpec('fire', 1)
          : null;

    const heroRank: DragonRank = featuredTitan ? 7 : featuredGuardian ? featuredGuardian.rank : 1;
    const heroElements: ElementType[] = featuredTitan
      ? featuredTitan.elements
      : featuredGuardian
        ? this.getGuardianElements(featuredGuardian)
        : ['fire'];
    const heroColor = featuredTitan
      ? featuredTitan.color
      : featuredSolo?.color ?? ELEMENT_COLORS[heroElements[0]];
    const heroSecondaryColor = featuredTitan
      ? featuredTitan.secondaryColor
      : '#ffe599';
    const heroName = featuredTitan
      ? featuredTitan.nameRu
      : featuredSolo?.nameRu ?? 'Огненный Страж';

    let heroSubtitle = '';
    if (featuredTitan) {
      heroSubtitle = featuredTitan.isPrimordialAbsolute
        ? featuredTitan.domainDescRu ?? featuredTitan.shortAbilityRu ?? ''
        : featuredTitan.shortAbilityRu ?? `Синтез: ${ELEMENT_NAMES_RU[featuredTitan.recipe[0]]} + ${ELEMENT_NAMES_RU[featuredTitan.recipe[1]]}`;
    } else if (featuredGuardian && featuredSolo) {
      heroSubtitle = `${RANK_TITLES_RU[featuredGuardian.rank]} · Урон за забег: ${this.formatDamage(featuredGuardian.totalDamageDealt ?? 0)}`;
    } else {
      heroSubtitle = '2-Merge (1+1) · 15 Мифических Титанов VII';
    }

    let heroSprite: SpriteAsset | null = null;
    if (featuredTitan) {
      heroSprite = this.resolveTitanPortraitFrame(featuredTitan, 0);
    } else if (featuredGuardian) {
      if (featuredGuardian.rank >= 3) {
        heroSprite = this.resolveGuardianCombatFrame(featuredGuardian, 0);
      } else {
        heroSprite = this.assets.guardiansT1Anim[featuredGuardian.element]?.[0] ?? null;
      }
    } else {
      heroSprite = this.assets.guardiansT1Anim.fire?.[0] ?? null;
    }

    // 1. Background & Cinematic Vignette
    offCtx.save();
    offCtx.fillStyle = '#0c0e18';
    offCtx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    if (this.assets.arenaBgFull.complete && this.assets.arenaBgFull.naturalWidth > 0) {
      offCtx.drawImage(this.assets.arenaBgFull, 0, 0, GAME_WIDTH, GAME_HEIGHT);
    }

    const vig = offCtx.createRadialGradient(540, 740, 140, 540, 960, 1260);
    vig.addColorStop(0, 'rgba(10, 12, 22, 0.36)');
    vig.addColorStop(0.55, 'rgba(10, 12, 22, 0.72)');
    vig.addColorStop(1, 'rgba(8, 10, 18, 0.94)');
    offCtx.fillStyle = vig;
    offCtx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    const topShade = offCtx.createLinearGradient(0, 0, 0, 380);
    topShade.addColorStop(0, 'rgba(8, 10, 18, 0.85)');
    topShade.addColorStop(1, 'rgba(8, 10, 18, 0)');
    offCtx.fillStyle = topShade;
    offCtx.fillRect(0, 0, GAME_WIDTH, 380);

    const botShade = offCtx.createLinearGradient(0, 1500, 0, GAME_HEIGHT);
    botShade.addColorStop(0, 'rgba(8, 10, 18, 0)');
    botShade.addColorStop(1, 'rgba(8, 10, 18, 0.92)');
    offCtx.fillStyle = botShade;
    offCtx.fillRect(0, 1500, GAME_WIDTH, GAME_HEIGHT - 1500);

    // Elemental aura wash
    offCtx.save();
    offCtx.globalCompositeOperation = 'lighter';
    const aura = offCtx.createRadialGradient(540, 690, 40, 540, 690, 520);
    aura.addColorStop(0, `${heroColor}44`);
    aura.addColorStop(0.5, `${heroSecondaryColor}1c`);
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    offCtx.fillStyle = aura;
    offCtx.fillRect(0, 160, GAME_WIDTH, 1020);
    offCtx.restore();

    // Ornate double golden border + corner diamonds
    offCtx.strokeStyle = '#d4a353';
    offCtx.lineWidth = 6;
    offCtx.beginPath();
    offCtx.roundRect(24, 24, GAME_WIDTH - 48, GAME_HEIGHT - 48, 34);
    offCtx.stroke();

    offCtx.strokeStyle = 'rgba(255, 229, 153, 0.58)';
    offCtx.lineWidth = 2.5;
    offCtx.beginPath();
    offCtx.roundRect(40, 40, GAME_WIDTH - 80, GAME_HEIGHT - 80, 26);
    offCtx.stroke();

    const corners: Vec2[] = [
      { x: 48, y: 48 },
      { x: GAME_WIDTH - 48, y: 48 },
      { x: 48, y: GAME_HEIGHT - 48 },
      { x: GAME_WIDTH - 48, y: GAME_HEIGHT - 48 },
    ];
    for (const c of corners) {
      offCtx.save();
      offCtx.translate(c.x, c.y);
      offCtx.rotate(Math.PI * 0.25);
      offCtx.fillStyle = '#ffe55c';
      offCtx.strokeStyle = '#4f2c08';
      offCtx.lineWidth = 2;
      offCtx.fillRect(-10, -10, 20, 20);
      offCtx.strokeRect(-10, -10, 20, 20);
      offCtx.restore();
    }

    // Logo near top preserving aspect ratio
    if (this.assets.gameLogo.complete && this.assets.gameLogo.naturalWidth > 0) {
      const maxLogoW = 540;
      const maxLogoH = 186;
      const ratio = this.assets.gameLogo.naturalWidth / this.assets.gameLogo.naturalHeight;
      let lw = maxLogoW;
      let lh = lw / ratio;
      if (lh > maxLogoH) {
        lh = maxLogoH;
        lw = lh * ratio;
      }
      offCtx.drawImage(this.assets.gameLogo, (GAME_WIDTH - lw) * 0.5, 58 + (maxLogoH - lh) * 0.5, lw, lh);
    } else {
      drawText('ELEMENTAL GUARDIANS', 540, 165, '#ffe55c', 56, 'center');
    }
    offCtx.restore();

    // 2. Header Pill
    const unlockedCount = Storage.getUnlockedTitanCount();
    const wReached = this.isEndless
      ? this.waveIndex + 1
      : Math.min(WAVES.length, this.status === 'victory' ? WAVES.length : this.waveIndex + 1);
    const pillX = 82;
    const pillY = 262;
    const pillW = GAME_WIDTH - 164;
    const pillH = 82;
    offCtx.save();
    const pillGrad = offCtx.createLinearGradient(pillX, pillY, pillX, pillY + pillH);
    pillGrad.addColorStop(0, 'rgba(38, 28, 18, 0.94)');
    pillGrad.addColorStop(1, 'rgba(20, 14, 10, 0.94)');
    offCtx.fillStyle = pillGrad;
    offCtx.strokeStyle = isCodexShare
      ? heroColor
      : this.isDailyChallenge
        ? '#7ec8ff'
        : this.isEndless
          ? '#c084fc'
          : this.mode === 'hard'
            ? '#ff7745'
            : '#ffe55c';
    offCtx.lineWidth = 4;
    offCtx.beginPath();
    offCtx.roundRect(pillX, pillY, pillW, pillH, 41);
    offCtx.fill();
    offCtx.stroke();
    offCtx.restore();

    if (isCodexShare) {
      drawFittedText(
        `✦ КОДЕКС ТИТАНОВ VII · ОТКРЫТО ${unlockedCount}/15`,
        540,
        pillY + 51,
        pillW - 56,
        '#ffe894',
        29,
        'center'
      );
    } else if (this.isDailyChallenge) {
      const res = this.lastRunResult ?? this.computeHardScoreAndRank(this.status === 'victory');
      const wLabel = this.isEndless ? `ENDLESS В${wReached}` : `ВОЛНА ${wReached}/${WAVES.length}`;
      drawFittedText(
        `📅 ЗАБЕГ ДНЯ (${this.dailyConfig.dateKey}) · ${wLabel} · СЧЁТ ${res.score}`,
        540,
        pillY + 51,
        pillW - 56,
        '#a8ddff',
        24,
        'center'
      );
    } else if (this.isEndless) {
      const modeTag = this.mode === 'hard' ? 'HARD' : 'CASUAL';
      drawFittedText(
        `♾️ ENDLESS (${modeTag}) · ВОЛНА ${wReached} · ТИТАНОВ: ${unlockedCount}/15`,
        540,
        pillY + 51,
        pillW - 56,
        '#e2a3ff',
        25,
        'center'
      );
    } else if (this.mode === 'hard') {
      const res = this.lastRunResult ?? this.computeHardScoreAndRank(this.status === 'victory');
      drawFittedText(
        `🔥 HARD · РАНГ ${res.rank} · СЧЁТ ${res.score}  ·  ВОЛНА ${wReached}/${WAVES.length}`,
        540,
        pillY + 51,
        pillW - 56,
        this.getRankBadgeColor(res.rank),
        27,
        'center'
      );
    } else {
      const stateLabel = this.status === 'victory' ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ';
      drawFittedText(
        `🌟 ХРОНИКИ ДОЛИНЫ · ${stateLabel}  ·  ВОЛНА ${wReached}/${WAVES.length}`,
        540,
        pillY + 51,
        pillW - 56,
        '#a6ffbe',
        27,
        'center'
      );
    }

    // 3. Center Hero Showcase
    const heroCx = 540;
    const pedCy = 824;

    // Procedural light rays (balanced additive save/restore)
    offCtx.save();
    offCtx.globalCompositeOperation = 'lighter';
    offCtx.translate(heroCx, 650);
    const rayCount = 12;
    for (let i = 0; i < rayCount; i++) {
      const ang = (Math.PI * 2 * i) / rayCount + 0.14;
      offCtx.save();
      offCtx.rotate(ang);
      const rg = offCtx.createLinearGradient(0, 0, 0, -330);
      rg.addColorStop(0, `${heroColor}44`);
      rg.addColorStop(0.55, `${heroSecondaryColor}16`);
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      offCtx.fillStyle = rg;
      offCtx.beginPath();
      offCtx.moveTo(-18, 0);
      offCtx.lineTo(-56, -330);
      offCtx.lineTo(56, -330);
      offCtx.lineTo(18, 0);
      offCtx.closePath();
      offCtx.fill();
      offCtx.restore();
    }
    const coreGlow = offCtx.createRadialGradient(0, 0, 20, 0, 0, 240);
    coreGlow.addColorStop(0, 'rgba(255, 250, 224, 0.42)');
    coreGlow.addColorStop(0.5, `${heroColor}33`);
    coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    offCtx.fillStyle = coreGlow;
    offCtx.beginPath();
    offCtx.arc(0, 0, 240, 0, Math.PI * 2);
    offCtx.fill();
    offCtx.restore();

    // Ornate circular sanctuary pedestal
    offCtx.save();
    const pedShadow = offCtx.createRadialGradient(heroCx, pedCy + 20, 20, heroCx, pedCy + 20, 240);
    pedShadow.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    pedShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    offCtx.fillStyle = pedShadow;
    offCtx.beginPath();
    offCtx.ellipse(heroCx, pedCy + 20, 240, 74, 0, 0, Math.PI * 2);
    offCtx.fill();

    // Outer gilded rim
    const pedGrad = offCtx.createLinearGradient(heroCx, pedCy - 52, heroCx, pedCy + 52);
    pedGrad.addColorStop(0, '#463829');
    pedGrad.addColorStop(0.5, '#221a14');
    pedGrad.addColorStop(1, '#120d0a');
    offCtx.fillStyle = pedGrad;
    offCtx.strokeStyle = '#e5bd6a';
    offCtx.lineWidth = 5;
    offCtx.beginPath();
    offCtx.ellipse(heroCx, pedCy, 212, 54, 0, 0, Math.PI * 2);
    offCtx.fill();
    offCtx.stroke();

    // Inner elemental rune ring
    offCtx.strokeStyle = heroColor;
    offCtx.lineWidth = 3;
    offCtx.setLineDash([16, 10]);
    offCtx.beginPath();
    offCtx.ellipse(heroCx, pedCy - 4, 178, 40, 0, 0, Math.PI * 2);
    offCtx.stroke();
    offCtx.setLineDash([]);
    offCtx.restore();

    // Winged Astrolabe (Rank 7) behind sprite
    if (heroRank === 7) {
      this.drawWingedAstrolabe(heroCx, 636, heroColor, heroSecondaryColor, offCtx, 1.85);
    }

    // Crisp hero sprite portrait
    if (heroSprite) {
      const spriteCellH = heroRank === 7 ? 426 : heroRank === 6 ? 390 : heroRank >= 3 ? 360 : 310;
      offCtx.save();
      offCtx.shadowColor = heroColor;
      offCtx.shadowBlur = 22;
      drawFrameSprite(heroSprite, heroCx, pedCy + 6, spriteCellH);
      offCtx.restore();
    }

    // Golden Crown (Rank 6) above hero head
    if (heroRank === 6) {
      this.drawGoldenCrown(heroCx, 468, heroColor, offCtx, 1.55);
    }

    // Hero Name, Rank/Elements Badge Row & Subtitle
    const namePrefix = featuredTitan?.isPrimordialAbsolute ? '✦ ' : '';
    drawFittedText(`${namePrefix}${heroName}`, heroCx, 916, 940, '#ffe894', 44, 'center');

    // Measure & center rank + element badges row
    offCtx.save();
    const rankChipText = heroRank === 7 ? '✦ ТИТАН VII · 64×' : `РАНГ ${RANK_ROMAN[heroRank]}`;
    offCtx.font = '900 20px Nunito, system-ui, sans-serif';
    const rankChipW = offCtx.measureText(rankChipText).width + 34;
    let totalBadgesW = rankChipW;
    const elWidths: number[] = [];
    for (const el of heroElements) {
      const tw = offCtx.measureText(ELEMENT_NAMES_RU[el]).width;
      const bw = 26 + tw + 30;
      elWidths.push(bw);
      totalBadgesW += 12 + bw;
    }
    let bx = heroCx - totalBadgesW * 0.5;
    const by = 934;
    offCtx.fillStyle = heroRank === 7 ? 'rgba(66, 46, 12, 0.94)' : 'rgba(26, 20, 14, 0.92)';
    offCtx.strokeStyle = heroRank === 7 ? '#ffe55c' : heroColor;
    offCtx.lineWidth = 2.5;
    offCtx.beginPath();
    offCtx.roundRect(bx, by, rankChipW, 38, 19);
    offCtx.fill();
    offCtx.stroke();
    drawText(rankChipText, bx + rankChipW * 0.5, by + 26, heroRank === 7 ? '#ffe875' : '#fff4d4', 20, 'center');
    bx += rankChipW + 12;
    for (let i = 0; i < heroElements.length; i++) {
      const usedW = drawOffElementBadge(heroElements[i], bx, by);
      bx += usedW + 12;
    }
    offCtx.restore();

    if (heroSubtitle) {
      drawWrapped(heroSubtitle, heroCx, 1008, 880, 28, '#f0dec0', 22, 2, 'center');
    }

    // 4. Stats & Top-3 MVP Panel
    const panelX = 76;
    const panelY = 1068;
    const panelW = GAME_WIDTH - 152;
    const panelH = 446;

    offCtx.save();
    offCtx.fillStyle = 'rgba(18, 13, 12, 0.90)';
    offCtx.strokeStyle = isCodexShare ? heroColor : '#d4a353';
    offCtx.lineWidth = 4;
    offCtx.beginPath();
    offCtx.roundRect(panelX, panelY, panelW, panelH, 24);
    offCtx.fill();
    offCtx.stroke();
    offCtx.restore();

    if (isCodexShare && codexSpec) {
      drawText('✦ БОЕВАЯ МОЩЬ · 64× ТИТАН VII', 540, panelY + 48, '#ffe599', 26, 'center');

      const tileGap = 20;
      const tileW = (panelW - 60 - tileGap * 2) / 3;
      const tileH = 114;
      const tileY = panelY + 72;
      const dpsVal = getEffectiveDps(codexSpec, 1, 1);
      const dmgLabel =
        codexSpec.shotsPerAttack && codexSpec.shotsPerAttack > 1
          ? `${codexSpec.damage}×${codexSpec.shotsPerAttack}`
          : `${codexSpec.damage}`;

      const statsCards = [
        { title: 'УРОН (DMG)', value: dmgLabel, sub: `DPS ${dpsVal}`, color: '#ffad75' },
        { title: 'КД (CD)', value: `${codexSpec.cooldown}с`, sub: codexSpec.isPrimordialAbsolute ? `Ульта: ${codexSpec.ultEveryNShots}-й` : 'Гибрид VII', color: '#7be8ff' },
        { title: 'ДАЛЬНОСТЬ', value: `${codexSpec.range}`, sub: codexSpec.aoeRadius ? `AoE ${codexSpec.aoeRadius}px` : 'Прицельный', color: '#8effb2' },
      ];
      statsCards.forEach((sc, idx) => {
        const tx = panelX + 30 + idx * (tileW + tileGap);
        offCtx.save();
        offCtx.fillStyle = 'rgba(34, 24, 18, 0.94)';
        offCtx.strokeStyle = sc.color;
        offCtx.lineWidth = 2.5;
        offCtx.beginPath();
        offCtx.roundRect(tx, tileY, tileW, tileH, 16);
        offCtx.fill();
        offCtx.stroke();
        offCtx.restore();
        drawText(sc.title, tx + tileW * 0.5, tileY + 32, '#d8c5a3', 18, 'center');
        drawFittedText(sc.value, tx + tileW * 0.5, tileY + 74, tileW - 24, sc.color, 36, 'center');
        drawFittedText(sc.sub, tx + tileW * 0.5, tileY + 101, tileW - 24, '#f2e4cc', 17, 'center');
      });

      const mechBoxX = panelX + 30;
      const mechBoxY = panelY + 206;
      const mechBoxW = panelW - 60;
      const mechBoxH = 212;
      offCtx.save();
      offCtx.fillStyle = 'rgba(28, 20, 16, 0.9)';
      offCtx.strokeStyle = 'rgba(255, 229, 153, 0.45)';
      offCtx.lineWidth = 2;
      offCtx.beginPath();
      offCtx.roundRect(mechBoxX, mechBoxY, mechBoxW, mechBoxH, 16);
      offCtx.fill();
      offCtx.stroke();
      offCtx.restore();

      const mechHeader = codexSpec.isPrimordialAbsolute && codexSpec.ultNameRu
        ? `Домен и Ульта «${codexSpec.ultNameRu}»`
        : 'Домен и Уникальная Механика';
      drawText(mechHeader, mechBoxX + 24, mechBoxY + 36, '#ffe599', 22, 'left');
      drawWrapped(codexSpec.descriptionRu, mechBoxX + 24, mechBoxY + 72, mechBoxW - 48, 32, '#f5e8d2', 22, 4, 'left');
    } else {
      drawText('🏆 ТОП-3 MVP ПО УРОНУ', 540, panelY + 48, '#ffe599', 28, 'center');

      const totalDmg = this.guardians.reduce((acc, g) => acc + (g.totalDamageDealt ?? 0), 0);
      const ranked = [...this.guardians]
        .sort((a, b) => {
          const diff = (b.totalDamageDealt ?? 0) - (a.totalDamageDealt ?? 0);
          if (diff !== 0) return diff;
          return b.rank - a.rank;
        })
        .slice(0, 3);

      if (ranked.length === 0) {
        drawText('На поле не осталось стражей', 540, panelY + 240, '#c8b69b', 28, 'center');
      } else {
        const medals = ['🥇', '🥈', '🥉'];
        const topDmg = Math.max(1, ranked[0].totalDamageDealt ?? 1);
        const rowH = 104;
        ranked.forEach((g, idx) => {
          const ry = panelY + 76 + idx * (rowH + 18);
          const spec = this.getGuardianDisplaySpec(g);
          const tSpec = this.getGuardianTitanSpec(g);
          const dmg = g.totalDamageDealt ?? 0;
          const pct = totalDmg > 0 ? Math.round((dmg / totalDmg) * 100) : 0;
          const ratio = Math.max(0.05, Math.min(1, dmg / topDmg));

          offCtx.save();
          offCtx.fillStyle = 'rgba(34, 24, 18, 0.94)';
          offCtx.strokeStyle = spec.color;
          offCtx.lineWidth = 3;
          offCtx.beginPath();
          offCtx.roundRect(panelX + 26, ry, panelW - 52, rowH, 16);
          offCtx.fill();
          offCtx.stroke();

          // Element badge circle
          const icon = this.assets.elementIcons[g.element];
          const badgeCx = panelX + 94;
          const badgeCy = ry + 38;
          offCtx.fillStyle = 'rgba(14, 10, 8, 0.92)';
          offCtx.strokeStyle = ELEMENT_COLORS[g.element];
          offCtx.lineWidth = 2.5;
          offCtx.beginPath();
          offCtx.arc(badgeCx, badgeCy, 22, 0, Math.PI * 2);
          offCtx.fill();
          offCtx.stroke();
          if (icon) {
            offCtx.drawImage(icon.canvas, badgeCx - 16, badgeCy - 16, 32, 32);
          }
          offCtx.restore();

          drawText(medals[idx], panelX + 54, ry + 48, '#ffe55c', 28, 'center');
          const label = tSpec
            ? `✦ ${tSpec.shortNameRu} VII`
            : `${spec.nameRu} ${RANK_ROMAN[g.rank]}`;
          drawFittedText(label, panelX + 128, ry + 46, panelW - 420, '#fff4d4', 27, 'left');
          drawText(`${this.formatDamage(dmg)} (${pct}%)`, panelX + panelW - 48, ry + 46, '#ffe55c', 26, 'right');

          const barX = panelX + 48;
          const barY = ry + 70;
          const barW = panelW - 96;
          offCtx.save();
          offCtx.fillStyle = 'rgba(0, 0, 0, 0.56)';
          offCtx.beginPath();
          offCtx.roundRect(barX, barY, barW, 18, 9);
          offCtx.fill();
          const bGrad = offCtx.createLinearGradient(barX, barY, barX + barW * ratio, barY);
          bGrad.addColorStop(0, spec.color);
          bGrad.addColorStop(1, tSpec ? tSpec.secondaryColor : '#ffe599');
          offCtx.fillStyle = bGrad;
          offCtx.beginPath();
          offCtx.roundRect(barX, barY, Math.max(18, barW * ratio), 18, 9);
          offCtx.fill();
          offCtx.restore();
        });
      }
    }

    // 5. Summary Badges Row
    const maxCombo = Math.max(this.maxRunReactionCombo, Storage.bestReactionCombo);
    const hasMutators = this.mode === 'hard' && this.activeMutators.size > 0;
    const sumGap = 20;
    const sumW = (panelW - sumGap * 2) / 3;
    const sumH = 92;
    const sumY = hasMutators ? 1538 : 1564;

    const comboHighlight = maxCombo >= 2;
    const summaryBadges = [
      {
        title: 'РЕАКЦИИ',
        value: `⚡ COMBO ×${maxCombo}`,
        border: comboHighlight ? '#6be8ff' : '#7f725c',
        valColor: comboHighlight ? '#8cf0ff' : '#f2e4cc',
        glow: comboHighlight,
      },
      {
        title: 'КОДЕКС VII',
        value: `📖 ТИТАНЫ: ${unlockedCount}/15`,
        border: '#ffe55c',
        valColor: '#ffe894',
        glow: false,
      },
      {
        title: 'ПРОЦЕНТЫ',
        value: `+${this.totalInterestEarned}🪙`,
        border: '#73ff9d',
        valColor: '#9effb3',
        glow: false,
      },
    ];

    summaryBadges.forEach((sb, idx) => {
      const sx = panelX + idx * (sumW + sumGap);
      offCtx.save();
      offCtx.fillStyle = 'rgba(22, 16, 12, 0.92)';
      offCtx.strokeStyle = sb.border;
      offCtx.lineWidth = sb.glow ? 4 : 3;
      if (sb.glow) {
        offCtx.shadowColor = '#6be8ff';
        offCtx.shadowBlur = 14;
      }
      offCtx.beginPath();
      offCtx.roundRect(sx, sumY, sumW, sumH, 18);
      offCtx.fill();
      offCtx.stroke();
      offCtx.restore();

      drawText(sb.title, sx + sumW * 0.5, sumY + 30, '#d8c5a3', 16, 'center');
      drawFittedText(sb.value, sx + sumW * 0.5, sumY + 70, sumW - 22, sb.valColor, 26, 'center');
    });

    // Active Hard Mode mutator stamps
    if (hasMutators) {
      const mutLabels: Record<MutatorId, string> = {
        fragile_gate: '💀 Хрупкие врата ×1.25',
        mana_inflation: '📈 Инфляция маны ×1.20',
        twin_eclipse: '🌑 Двойное затмение ×1.30',
      };
      const stamps = (['fragile_gate', 'mana_inflation', 'twin_eclipse'] as MutatorId[])
        .filter((id) => this.activeMutators.has(id))
        .map((id) => mutLabels[id]);
      const stampH = 44;
      const stampY = sumY + sumH + 16;
      const stampGap = 14;
      offCtx.save();
      offCtx.font = '900 18px Nunito, system-ui, sans-serif';
      const widths = stamps.map((s) => offCtx.measureText(s).width + 32);
      const totalW = widths.reduce((a, b) => a + b, 0) + stampGap * (stamps.length - 1);
      let mx = 540 - totalW * 0.5;
      stamps.forEach((s, idx) => {
        const sw = widths[idx];
        offCtx.fillStyle = 'rgba(72, 20, 18, 0.94)';
        offCtx.strokeStyle = '#ff7745';
        offCtx.lineWidth = 2.5;
        offCtx.beginPath();
        offCtx.roundRect(mx, stampY, sw, stampH, 22);
        offCtx.fill();
        offCtx.stroke();
        drawText(s, mx + sw * 0.5, stampY + 29, '#ffd2b8', 18, 'center');
        mx += sw + stampGap;
      });
      offCtx.restore();
    }

    // 6. Footer CTA
    drawText('Сыграй бесплатно в браузере:', 540, 1766, '#f4e6ce', 27, 'center');
    offCtx.save();
    offCtx.shadowColor = 'rgba(255, 229, 92, 0.55)';
    offCtx.shadowBlur = 16;
    drawFittedText('onlineboard.fun/elemental-merge-td/', 540, 1826, 940, '#ffe55c', 40, 'center');
    offCtx.restore();

    try {
      return await new Promise<Blob | null>((resolve) => {
        offCanvas.toBlob((b) => resolve(b), 'image/png');
      });
    } catch {
      return null;
    }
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
    this.drawFittedOutlinedText(label, r.x + r.w * 0.5, r.y + r.h * 0.62, r.w - 30, '#ffffff', 30, 'center');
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
