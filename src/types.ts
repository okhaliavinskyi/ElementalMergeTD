import type { DragonT2Id, MergeKey } from './DragonRegistry';

export type ElementType = 'fire' | 'water' | 'nature' | 'light' | 'dark';

export type TileKind = ElementType | 'stone';

export type EnemyKind = 'slime' | 'imp' | 'shield_knight' | 'stone_golem' | 'magma_golem';

export interface Vec2 {
  x: number;
  y: number;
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

export interface Match3Cell {
  row: number;
  col: number;
  kind: TileKind;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  scale: number;
  alpha: number;
  removing: boolean;
}

export interface ManaOrbParticle {
  element: ElementType;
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
  trailTimer: number;
}

export interface Guardian {
  id: number;
  padIndex: number;
  element: ElementType;
  secondaryElement?: ElementType;
  dragonId?: DragonT2Id;
  tier: 1 | 2;
  stars: number; // 0 for T1 or base T2, 1+ for T2★
  state: 'egg' | 'hatching' | 'active';
  stateTimer: number;
  attackCooldown: number;
  attackAnimTimer: number;
  attackAnimDuration: number;
  t2AnticipationDur?: number;
  t2AttackDur?: number;
  t2RecoverDur?: number;
  shotsFired: number;
  idlePhase: number;
  blinkTimer: number;
  blinkRemaining: number;
  flipX: boolean;
  recoil: number;
  victoryJumpPhase: number;
  pendingAttack?: {
    targetId: number;
    damage: number;
    delay: number;
  };
}

export interface MergeVfxEntity {
  id: number;
  padIndex: number;
  mergeKey: MergeKey;
  resultDragonId: DragonT2Id;
  elA: ElementType;
  elB: ElementType;
  stars: number;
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
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  speed: number;
  armor: number;
  baseDamage: number;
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
}

export interface Projectile {
  id: number;
  element: ElementType;
  secondaryElement?: ElementType;
  dragonId?: DragonT2Id;
  tier: 1 | 2;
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
    | 'tile_match_glow'
    | 'ring'
    | 'egg_beam'
    | 'egg_shell_fade'
    | 'confetti'
    | 'shard'
    | 'spark';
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
