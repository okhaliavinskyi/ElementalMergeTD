import type { DragonT2Id, MergeKey, TitanId } from './DragonRegistry';

export type ElementType = 'fire' | 'water' | 'nature' | 'light' | 'dark';

export type DragonRank = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type SoloRank = 1 | 2 | 3 | 4 | 5 | 6;

export type AltarLevel = 1 | 2 | 3;

export type GameMode = 'casual' | 'hard';

export type MutatorId = 'fragile_gate' | 'mana_inflation' | 'twin_eclipse';

export type ShieldElement = ElementType | null;

export type EnemyKind = 'slime' | 'imp' | 'shield_knight' | 'stone_golem' | 'magma_golem';

export interface Vec2 {
  x: number;
  y: number;
}

export interface PedestalSlamTelegraph {
  slotIndex: number;
  bossId: number;
  x: number;
  y: number;
  t: number;
  duration: number;
}

export interface SpriteAsset {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  anchorX?: number;
  anchorY?: number;
  sourceWidth?: number;
  sourceHeight?: number;
}

export interface GoldCoinParticle {
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;
  t: number;
  duration: number;
  amount: number;
  size: number;
}

export interface Guardian {
  id: number;
  slotIndex: number;
  element: ElementType;
  secondaryElement?: ElementType;
  dragonId?: DragonT2Id;
  titanId?: TitanId;
  rank: DragonRank;
  state: 'egg' | 'hatching' | 'active';
  stateTimer: number;
  stunTimer: number;
  attackCooldown: number;
  attackAnimTimer: number;
  attackAnimDuration: number;
  t2AnticipationDur?: number;
  t2AttackDur?: number;
  t2RecoverDur?: number;
  shotsFired: number;
  idlePhase: number;
  idleOffset: number;
  blinkTimer: number;
  blinkRemaining: number;
  doubleBlinkQueued?: boolean;
  flipX: boolean;
  recoil: number;
  victoryJumpPhase: number;
  investedGold: number;
  totalDamageDealt?: number;
  pendingAttack?: {
    targetId: number;
    damage: number;
    delay: number;
  };
  animScaleX?: number;
  animScaleY?: number;
  swapArc?: { fromX: number; fromY: number; toX: number; toY: number; t: number; duration: number };
  spawnPopTimer?: number;
  idleBlend?: number;
}

export interface MergeVfxEntity {
  id: number;
  slotIndex: number;
  mergeKey: MergeKey;
  resultDragonId: DragonT2Id;
  targetRank: DragonRank;
  elA: ElementType;
  elB: ElementType;
  investedGold: number;
  isTitanRitual?: boolean;
  t: number;
  duration: number;
  peakFlashTriggered: boolean;
  x: number;
  y: number;
}

export interface GroundPuddle {
  x: number;
  y: number;
  radius: number;
  dps: number;
  t: number;
  duration: number;
  color: string;
  secondaryColor: string;
  sourceGuardianId?: number;
  element?: ElementType;
  isTrueDamage?: boolean;
  blocksRegen?: boolean;
}

export interface Enemy {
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
  flipX: boolean;
  slowTimer: number;
  slowStrength: number;
  freezeTimer: number;
  stunTimer: number;
  burnTimer: number;
  burnDps: number;
  poisonTimer: number;
  poisonDps: number;
  poisonLowHpDouble: boolean;
  wildfireDetonateDamage: number;
  hitFlash: number;
  hitRecoilTimer: number;
  idlePauseTimer: number;
  attackTimer: number;
  deathTimer: number;
  bossSlamCooldown: number;
  attackingBase: boolean;
  transformed: boolean;
  walkPhase: number;
  chillStacks?: number;
  brittleTimer?: number;
  poisonStacks?: number;
  rootTimer?: number;
  rootCooldown?: number;
  shockTimer?: number;
  abyssMarkDamage?: number;
  abyssMarkTimer?: number;
  shatterTimer?: number;
  shieldElement?: ShieldElement;
  shieldHp?: number;
  shieldMaxHp?: number;
  isCommander?: boolean;
  commanderAura?: 'haste' | 'regen' | null;
  maxBurnRank?: number;
  waterHitCount?: number;
  freezeBossCooldown?: number;
  healBlockTimer?: number;
  isPoisonSpread?: boolean;
  displayHp?: number;
  displayShieldHp?: number;
  squashTimer?: number;
  rotBurstCooldown?: number;
  pullBackBossCooldown?: number;
  bossCcImmuneToastCd?: number;
}

export interface Projectile {
  id: number;
  element: ElementType;
  secondaryElement?: ElementType;
  dragonId?: DragonT2Id;
  titanId?: TitanId;
  sourceGuardianId?: number;
  rank: DragonRank;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  targetId: number;
  damage: number;
  aoeRadius: number;
  slowDuration: number;
  slowStrength: number;
  freezeChance: number;
  freezeDuration: number;
  burnDps: number;
  burnDuration: number;
  poisonDps: number;
  poisonDuration: number;
  poisonLowHpDouble: boolean;
  wildfireDetonateDamage: number;
  armorPenetration: number;
  armoredBonusMult: number;
  armorMultGolem: number;
  pullBackDist: number;
  puddleDuration: number;
  puddleDps: number;
  puddleRadius: number;
  critChance: number;
  critMult: number;
  rotation: number;
  life: number;
  isUltimate?: boolean;
  chainJumpRadius?: number;
  chainTargets?: number;
  chainNoDecay?: boolean;
  shockDuration?: number;
  brittleDuration?: number;
  healCastleOnHit?: boolean;
  shatterOnHit?: boolean;
  maxBurnRank?: number;
  poisonMaxStacks?: number;
  executeHpThreshold?: number;
  executeCritMult?: number;
  rootCooldown?: number;
  rootDuration?: number;
  rootPoisonStacks?: number;
  crystallizeEveryNHits?: number;
  crystallizeFreezeDur?: number;
  crystallizeBrittleDur?: number;
}

export interface VfxEffect {
  kind:
    | 'explosion_fire'
    | 'splash_water'
    | 'light_chain'
    | 'beam_fire'
    | 'beam_frost'
    | 'beam_steam'
    | 'beam_sunbloom'
    | 'vortex_lagoon'
    | 'vortex_abyssal'
    | 'firework_burst'
    | 'hatch_glow'
    | 'ring'
    | 'egg_beam'
    | 'egg_shell_fade'
    | 'confetti'
    | 'shard'
    | 'spark'
    | 'god_ray'
    | 'shockwave_ring'
    | 'ambient_firefly'
    | 'ambient_mist'
    | 'combo_burst'
    | 'trail_glow';
  element?: ElementType;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  targetX?: number;
  targetY?: number;
  points?: Vec2[];
  color?: string;
  secondaryColor?: string;
  size: number;
  t: number;
  duration: number;
  rotation?: number;
  rotSpeed?: number;
}

export interface FloatingText {
  text: string;
  x: number;
  y: number;
  vy: number;
  color: string;
  size: number;
  t: number;
  duration: number;
}

export interface WaveEntry {
  kind: EnemyKind;
  count: number;
  interval: number;
  hpScale?: number;
}

export type GameStatus = 'playing' | 'paused' | 'victory' | 'defeat';

export type MicroQuestId = 'wing_r3' | 'altar_lv2' | 'titan_r7';

export interface MicroQuestDef {
  id: MicroQuestId;
  title: string;
  rewardGold: number;
}

export interface MicroQuestState {
  id: MicroQuestId;
  completed: boolean;
  rewarded: boolean;
  flashTimer?: number;
}

export type FtueStep = 'summon' | 'merge' | 'position' | 'done';

export type TimeScale = 1 | 2 | 3;

