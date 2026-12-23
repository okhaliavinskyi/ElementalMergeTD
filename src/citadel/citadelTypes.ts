import type { DragonT2Id } from '../DragonRegistry';
import type { ElementType, EnemyKind, Vec2 } from '../types';

export type CitadelCardTier = 'B' | 'A' | 'S';

export type CitadelTierBadge = 'B' | 'A' | 'S' | 'SS' | 'SSS' | 'MAX';

export type CitadelDifficulty = 'normal' | 'hard';

export type CitadelTileBonusKind = 'none' | 'throne' | 'bastion' | 'forge';

export type CitadelBlessingId =
  | 'gold_merchant'
  | 'razor_blades'
  | 'lucky_summon'
  | 'storm_haste'
  | 'armor_breaker'
  | 'rich_treasury'
  | 'merchant_discount'
  | 'frost_grip'
  | 'crit_fury'
  | 'fortify_gate'
  | 'double_chest'
  | 'merge_echo';

export interface CitadelBlessingDef {
  id: CitadelBlessingId;
  titleRu: string;
  descRu: string;
  accentColor: string;
  iconGlyph: string;
}

export type CitadelAttackType =
  | 'bolt'
  | 'splash'
  | 'multi_thorn'
  | 'chain'
  | 'cleaver'
  | 'fire_aoe'
  | 'frost_breath'
  | 'venom_fan'
  | 'storm_chain'
  | 'orbital_blades'
  | 'steam_geyser'
  | 'solar_scythes'
  | 'void_hurricane'
  | 'eclipse_blades'
  | 'apex_cataclysm';

export type CitadelStatus = 'playing' | 'paused' | 'victory' | 'defeat';

export interface CitadelLevelSpec {
  level: number;
  tierLabel: CitadelTierBadge;
  nameRu: string;
  roleRu: string;
  color: string;
  glowColor: string;
  dps: number;
  damage: number;
  cooldown: number;
  range: number;
  attackType: CitadelAttackType;
  bladeCount: number;
  bladeRadius: number;
  spriteKind: 't1' | 't2';
  spriteKey: ElementType | DragonT2Id;
  element: ElementType;
  splashRadius?: number;
  chainCount?: number;
  slowFactor?: number;
  slowDuration?: number;
  burnDpsRatio?: number;
  burnDuration?: number;
  projectileSpeed?: number;
}

export interface CitadelShopCardSpec {
  level: number;
  baseCost: number;
  costStep: number;
  maxCost: number;
}

export interface CitadelShopTierSpec {
  tier: 1 | 2 | 3 | 4 | 5;
  upgradeCost: number;
  interestCap: number;
  cards: Record<CitadelCardTier, CitadelShopCardSpec>;
}

export interface CitadelUnit {
  id: number;
  col: number;
  row: number;
  level: number;
  attackCooldown: number;
  bladeAngle: number;
  bladeHitCooldowns: Map<number, number>;
  springScaleX: number;
  springScaleY: number;
  springVelX: number;
  springVelY: number;
  recoil: number;
  idleClock: number;
  idleOffset: number;
  blinkTimer: number;
  blinkRemaining: number;
  doubleBlinkQueued: boolean;
  investedGold: number;
  totalDamage: number;
  swapAnim?: { fromX: number; fromY: number; t: number; dur: number };
  spawnFlash: number;
  flipX: boolean;
}

export interface CitadelEnemy {
  id: number;
  kind: EnemyKind;
  isBoss: boolean;
  isElite: boolean;
  progress: number;
  lapCount: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  armorRatio: number;
  enraged: boolean;
  speed: number;
  reward: number;
  gateDamage: number;
  hitFlash: number;
  slowTimer: number;
  slowFactor: number;
  burnTimer: number;
  burnDps: number;
  animTime: number;
  scale: number;
}

export interface CitadelLoot {
  id: number;
  kind: 'bag' | 'chest' | 'crystal';
  progress: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  goldReward: number;
  dropsUnitLevel?: number;
  hitFlash: number;
  wobble: number;
  bobPhase: number;
}

export interface CitadelProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetEnemyId: number | null;
  targetLootId: number | null;
  damage: number;
  isCrit: boolean;
  element: ElementType;
  color: string;
  glowColor: string;
  radius: number;
  speed: number;
  life: number;
  maxLife: number;
  kind: 'bolt' | 'bomb' | 'cleaver' | 'thorn' | 'hurricane' | 'meteor';
  sourceUnitId: number;
  splashRadius: number;
  slowFactor: number;
  slowDuration: number;
  burnDps: number;
  burnDuration: number;
  spinAngle: number;
  returning: boolean;
  pierceLeft: number;
  hitIds: Set<number>;
}

export interface CitadelChainArc {
  points: Vec2[];
  color: string;
  glowColor: string;
  width: number;
  life: number;
  maxLife: number;
}

export interface CitadelSlashArc {
  x: number;
  y: number;
  radius: number;
  angle: number;
  sweep: number;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface CitadelExplosionVfx {
  x: number;
  y: number;
  size: number;
  kind: 'fire' | 'water' | 'glow';
  life: number;
  maxLife: number;
  rotation: number;
}

export interface CitadelParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  additive: boolean;
  ring?: boolean;
}

export interface CitadelFloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  strokeColor: string;
  fontSize: number;
  life: number;
  maxLife: number;
  scale: number;
}

export interface CitadelCoinFly {
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;
  t: number;
  dur: number;
  amount: number;
}

export interface CitadelWaveSpawnGroup {
  kind: EnemyKind;
  count: number;
  interval: number;
  hp: number;
  speed: number;
  reward: number;
  armorRatio?: number;
  isBoss?: boolean;
  isElite?: boolean;
  gateDamage?: number;
  scale?: number;
}

export interface CitadelLootSpawnSpec {
  kind: 'bag' | 'chest' | 'crystal';
  progress: number;
  hp: number;
  goldReward: number;
  dropsUnitLevel?: number;
}

export interface CitadelWaveDef {
  waveNumber: number;
  labelRu?: string;
  clearBonus: number;
  groups: CitadelWaveSpawnGroup[];
  loot: CitadelLootSpawnSpec[];
}

export interface CitadelCallbacks {
  onSwitchToClassic: () => void;
}

export interface CitadelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
