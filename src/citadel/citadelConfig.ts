import type {
  CitadelBlessingDef,
  CitadelDifficulty,
  CitadelLevelSpec,
  CitadelLootSpawnSpec,
  CitadelShopTierSpec,
  CitadelTileBonusKind,
  CitadelWaveDef,
} from './citadelTypes';
import type { EnemyKind } from '../types';

export const CITADEL_WIDTH = 1080;
export const CITADEL_HEIGHT = 1920;

// Square arena geometry (1000x1000 centered horizontally)
export const ARENA_LEFT = 40;
export const ARENA_TOP = 230;
export const ARENA_SIZE = 1000;
export const ARENA_RIGHT = ARENA_LEFT + ARENA_SIZE; // 1040
export const ARENA_BOTTOM = ARENA_TOP + ARENA_SIZE; // 1230

export const ROAD_WIDTH = 145;

export const GRID_COLS = 5;
export const GRID_ROWS = 5;
export const CELL_SIZE = 142;
export const GRID_WIDTH = GRID_COLS * CELL_SIZE; // 710
export const GRID_HEIGHT = GRID_ROWS * CELL_SIZE; // 710
export const GRID_LEFT = ARENA_LEFT + ROAD_WIDTH; // 185
export const GRID_TOP = ARENA_TOP + ROAD_WIDTH; // 375
export const GRID_RIGHT = GRID_LEFT + GRID_WIDTH; // 895
export const GRID_BOTTOM = GRID_TOP + GRID_HEIGHT; // 1085

// Spawn rift (bottom-left corner) & fortified hazard gate flush with grid left edge
export const SPAWN_POS = { x: ARENA_LEFT + ROAD_WIDTH * 0.5, y: ARENA_BOTTOM - ROAD_WIDTH * 0.5 }; // (112.5, 1157.5)
export const BARRIER_RECT = { x: GRID_LEFT, y: GRID_BOTTOM, w: 42, h: ROAD_WIDTH }; // (185, 1085, 42, 145)
export const GATE_IMPACT_POS = { x: BARRIER_RECT.x + BARRIER_RECT.w + 23, y: ARENA_BOTTOM - ROAD_WIDTH * 0.5 }; // (250, 1157.5)

export const CITADEL_MAX_LEVEL = 15;
export const CITADEL_CAMPAIGN_WAVES = 15;
export const CITADEL_START_GOLD = 42;
export const CITADEL_SELL_REFUND = 0.68;
export const CITADEL_BASE_CRIT_CHANCE = 0.12;
export const CITADEL_BLESSING_WAVES = [3, 6, 9, 12] as const;

export const DIFFICULTY_PRESETS: Record<
  CitadelDifficulty,
  {
    labelRu: string;
    shortRu: string;
    gateHp: number;
    enemyHpMult: number;
    enemySpeedMult: number;
    scoreMult: number;
    armorStartWave: number;
    color: string;
  }
> = {
  normal: {
    labelRu: '⚔ КЛАССИКА',
    shortRu: 'КЛАССИКА',
    gateHp: 20,
    enemyHpMult: 1.0,
    enemySpeedMult: 1.0,
    scoreMult: 1.0,
    armorStartWave: 6,
    color: '#73ff9d',
  },
  hard: {
    labelRu: '🔥 КОШМАР',
    shortRu: 'КОШМАР',
    gateHp: 12,
    enemyHpMult: 1.35,
    enemySpeedMult: 1.12,
    scoreMult: 1.5,
    armorStartWave: 4,
    color: '#ff6e4a',
  },
};

export const CITADEL_TILE_META: Record<
  Exclude<CitadelTileBonusKind, 'none'>,
  { nameRu: string; shortRu: string; descRu: string; color: string }
> = {
  throne: {
    nameRu: 'ТРОН ЦИТАДЕЛИ',
    shortRu: 'ТРОН',
    descRu: '+25% урон · +15% дальность',
    color: '#ffd954',
  },
  bastion: {
    nameRu: 'УГЛОВОЙ БАСТИОН',
    shortRu: 'БАСТИОН',
    descRu: '+18% скорость атаки',
    color: '#5effb0',
  },
  forge: {
    nameRu: 'КУЗНЯ КРИТА',
    shortRu: 'КУЗНЯ',
    descRu: '+22% шанс крита (×2)',
    color: '#ff7d5c',
  },
};

export function getTileBonus(col: number, row: number): CitadelTileBonusKind {
  if (col === 2 && row === 2) return 'throne';
  if ((col === 0 || col === 4) && (row === 0 || row === 4)) return 'bastion';
  if (col === 2 && (row === 0 || row === 4)) return 'forge';
  return 'none';
}

export const CITADEL_BLESSINGS: CitadelBlessingDef[] = [
  {
    id: 'gold_merchant',
    titleRu: 'Золотой Поток',
    descRu: '+22% золота со всех врагов и сундуков',
    accentColor: '#ffd54f',
    iconGlyph: '★',
  },
  {
    id: 'razor_blades',
    titleRu: 'Острые Серпы',
    descRu: '+35% урона орбитальным клинкам и тесакам',
    accentColor: '#ff4757',
    iconGlyph: '⚔',
  },
  {
    id: 'lucky_summon',
    titleRu: 'Искра Удачи',
    descRu: '+12% к шансу крит-покупки (+1 ур.)',
    accentColor: '#ff9ff3',
    iconGlyph: '✦',
  },
  {
    id: 'storm_haste',
    titleRu: 'Ритм Шторма',
    descRu: '+16% скорости атаки всей армии',
    accentColor: '#54d8ff',
    iconGlyph: '⚡',
  },
  {
    id: 'armor_breaker',
    titleRu: 'Пробитие Брони',
    descRu: 'Игнор 60% брони рыцарей и +12% по боссам',
    accentColor: '#ffa94d',
    iconGlyph: '◆',
  },
  {
    id: 'rich_treasury',
    titleRu: 'Королевский Банк',
    descRu: 'Проценты за волну: 15% и лимит ×1.8',
    accentColor: '#ffe066',
    iconGlyph: '♛',
  },
  {
    id: 'merchant_discount',
    titleRu: 'Скидка Гильдии',
    descRu: 'Все карточки лавки B/A/S дешевле на 15%',
    accentColor: '#73ff9d',
    iconGlyph: '%',
  },
  {
    id: 'frost_grip',
    titleRu: 'Вечная Мерзлота',
    descRu: 'Замедления на +15% сильнее и дольше',
    accentColor: '#38d9ff',
    iconGlyph: '❄',
  },
  {
    id: 'crit_fury',
    titleRu: 'Ярость Критов',
    descRu: '+14% шанса крита и ×2.35 крит-урон',
    accentColor: '#ff6b4a',
    iconGlyph: '▲',
  },
  {
    id: 'fortify_gate',
    titleRu: 'Бастион Врат',
    descRu: '+6 макс. HP барьера и мгновенное лечение',
    accentColor: '#69db7c',
    iconGlyph: '🛡',
  },
  {
    id: 'double_chest',
    titleRu: 'Клад на Дороге',
    descRu: '+45% золота с мешков, сундуков и кристаллов',
    accentColor: '#ffd43b',
    iconGlyph: '◈',
  },
  {
    id: 'merge_echo',
    titleRu: 'Эхо Слияния',
    descRu: 'Каждое слияние даёт золото и +10% заряда Гнева',
    accentColor: '#b197fc',
    iconGlyph: '∞',
  },
];

export const CITADEL_PATH_POINTS = [
  { x: 112.5, y: 1157.5 }, // 0: Spawn rift (BL)
  { x: 112.5, y: 302.5 },  // 1: Top-left corner
  { x: 967.5, y: 302.5 },  // 2: Top-right corner
  { x: 967.5, y: 1157.5 }, // 3: Bottom-right corner
  { x: 250.0, y: 1157.5 }, // 4: Hazard gate impact
] as const;

const SEG_LENGTHS = [
  Math.hypot(CITADEL_PATH_POINTS[1].x - CITADEL_PATH_POINTS[0].x, CITADEL_PATH_POINTS[1].y - CITADEL_PATH_POINTS[0].y),
  Math.hypot(CITADEL_PATH_POINTS[2].x - CITADEL_PATH_POINTS[1].x, CITADEL_PATH_POINTS[2].y - CITADEL_PATH_POINTS[1].y),
  Math.hypot(CITADEL_PATH_POINTS[3].x - CITADEL_PATH_POINTS[2].x, CITADEL_PATH_POINTS[3].y - CITADEL_PATH_POINTS[2].y),
  Math.hypot(CITADEL_PATH_POINTS[4].x - CITADEL_PATH_POINTS[3].x, CITADEL_PATH_POINTS[4].y - CITADEL_PATH_POINTS[3].y),
];

export const CITADEL_TOTAL_PATH_LEN = SEG_LENGTHS.reduce((a, b) => a + b, 0);

export interface PathSample {
  x: number;
  y: number;
  dx: number;
  dy: number;
  edge: 0 | 1 | 2 | 3;
}

export function samplePerimeterPath(progress01: number): PathSample {
  const clamped = Math.max(0, Math.min(1, progress01));
  let dist = clamped * CITADEL_TOTAL_PATH_LEN;
  for (let i = 0; i < SEG_LENGTHS.length; i++) {
    const len = SEG_LENGTHS[i];
    if (dist <= len || i === SEG_LENGTHS.length - 1) {
      const a = CITADEL_PATH_POINTS[i];
      const b = CITADEL_PATH_POINTS[i + 1];
      const t = len > 0 ? Math.max(0, Math.min(1, dist / len)) : 0;
      const vx = b.x - a.x;
      const vy = b.y - a.y;
      return {
        x: a.x + vx * t,
        y: a.y + vy * t,
        dx: len > 0 ? vx / len : 0,
        dy: len > 0 ? vy / len : 0,
        edge: i as 0 | 1 | 2 | 3,
      };
    }
    dist -= len;
  }
  const end = CITADEL_PATH_POINTS[4];
  return { x: end.x, y: end.y, dx: -1, dy: 0, edge: 3 };
}

export function getCellCenter(col: number, row: number): { x: number; y: number } {
  return {
    x: GRID_LEFT + col * CELL_SIZE + CELL_SIZE * 0.5,
    y: GRID_TOP + row * CELL_SIZE + CELL_SIZE * 0.5,
  };
}

export function hitGridCell(x: number, y: number): { col: number; row: number } | null {
  if (x < GRID_LEFT || x > GRID_RIGHT || y < GRID_TOP || y > GRID_BOTTOM) return null;
  const col = Math.floor((x - GRID_LEFT) / CELL_SIZE);
  const row = Math.floor((y - GRID_TOP) / CELL_SIZE);
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
  return { col, row };
}

export function formatCompactNum(n: number): string {
  const v = Math.round(n);
  if (v < 1000) return String(v);
  if (v < 1_000_000) {
    const k = v / 1000;
    return k >= 100 ? `${Math.round(k)}K` : `${k.toFixed(k >= 10 ? 0 : 1).replace(/\.0$/, '')}K`;
  }
  const m = v / 1_000_000;
  return `${m.toFixed(m >= 10 ? 1 : 2).replace(/\.0+$/, '').replace(/(\.\d)0$/, '$1')}M`;
}

// Rebalanced ~1.92x geometric growth per merge (plus AoE/chain/orbital blades = ~2.25x real value)
function makeDps(level: number): number {
  return Math.round(14 * Math.pow(1.92, level - 1));
}

export const CITADEL_LEVELS: Record<number, CitadelLevelSpec> = {
  1: {
    level: 1,
    tierLabel: 'B',
    nameRu: 'Искорка',
    roleRu: 'Огненный шар по цели',
    color: '#ff6e3a',
    glowColor: '#ffb36b',
    dps: makeDps(1),
    damage: Math.round(makeDps(1) * 0.85),
    cooldown: 0.85,
    range: 265,
    attackType: 'bolt',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't1',
    spriteKey: 'fire',
    element: 'fire',
    projectileSpeed: 790,
  },
  2: {
    level: 2,
    tierLabel: 'B',
    nameRu: 'Капля',
    roleRu: 'Водяной всплеск + замедление',
    color: '#38b6ff',
    glowColor: '#8be0ff',
    dps: makeDps(2),
    damage: Math.round(makeDps(2) * 0.88),
    cooldown: 0.88,
    range: 280,
    attackType: 'splash',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't1',
    spriteKey: 'water',
    element: 'water',
    splashRadius: 96,
    slowFactor: 0.26,
    slowDuration: 2.2,
    projectileSpeed: 720,
  },
  3: {
    level: 3,
    tierLabel: 'B',
    nameRu: 'Росток',
    roleRu: 'Двойной шип по врагам',
    color: '#46dc64',
    glowColor: '#98ffad',
    dps: makeDps(3),
    damage: Math.round(makeDps(3) * 0.78 * 0.62),
    cooldown: 0.78,
    range: 295,
    attackType: 'multi_thorn',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't1',
    spriteKey: 'nature',
    element: 'nature',
    projectileSpeed: 900,
  },
  4: {
    level: 4,
    tierLabel: 'A',
    nameRu: 'Искра Света',
    roleRu: 'Цепь молний (2 цели)',
    color: '#ffd642',
    glowColor: '#fff19c',
    dps: makeDps(4),
    damage: Math.round(makeDps(4) * 0.82 * 0.74),
    cooldown: 0.82,
    range: 315,
    attackType: 'chain',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't1',
    spriteKey: 'light',
    element: 'light',
    chainCount: 2,
  },
  5: {
    level: 5,
    tierLabel: 'A',
    nameRu: 'Тень Тесака',
    roleRu: 'Бумеранг-тесак со сквозным уроном',
    color: '#b964ff',
    glowColor: '#e2b5ff',
    dps: makeDps(5),
    damage: Math.round(makeDps(5) * 0.92 * 0.76),
    cooldown: 0.92,
    range: 355,
    attackType: 'cleaver',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't1',
    spriteKey: 'dark',
    element: 'dark',
    projectileSpeed: 680,
  },
  6: {
    level: 6,
    tierLabel: 'A',
    nameRu: 'Пламя Дракона',
    roleRu: 'Взрывная сфера AoE + ожог',
    color: '#ff4e26',
    glowColor: '#ff9d5c',
    dps: makeDps(6),
    damage: Math.round(makeDps(6) * 0.9),
    cooldown: 0.9,
    range: 375,
    attackType: 'fire_aoe',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't2',
    spriteKey: 'fire',
    element: 'fire',
    splashRadius: 132,
    burnDpsRatio: 0.28,
    burnDuration: 2.8,
    projectileSpeed: 760,
  },
  7: {
    level: 7,
    tierLabel: 'S',
    nameRu: 'Ледяной Страж',
    roleRu: 'Морозный взрыв · замедл. 36%',
    color: '#2ad4ff',
    glowColor: '#9ef2ff',
    dps: makeDps(7),
    damage: Math.round(makeDps(7) * 0.8),
    cooldown: 0.8,
    range: 400,
    attackType: 'frost_breath',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't2',
    spriteKey: 'water',
    element: 'water',
    splashRadius: 142,
    slowFactor: 0.36,
    slowDuration: 2.9,
    projectileSpeed: 820,
  },
  8: {
    level: 8,
    tierLabel: 'S',
    nameRu: 'Древний Терн',
    roleRu: 'Веер из 4 ядовитых шипов',
    color: '#34eb7a',
    glowColor: '#a2ffbf',
    dps: makeDps(8),
    damage: Math.round(makeDps(8) * 0.72 * 0.44),
    cooldown: 0.72,
    range: 425,
    attackType: 'venom_fan',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't2',
    spriteKey: 'nature',
    element: 'nature',
    projectileSpeed: 960,
  },
  9: {
    level: 9,
    tierLabel: 'S',
    nameRu: 'Буревестник',
    roleRu: 'Штормовая цепь (4 цели)',
    color: '#ffe03d',
    glowColor: '#fff5a3',
    dps: makeDps(9),
    damage: Math.round(makeDps(9) * 0.76 * 0.62),
    cooldown: 0.76,
    range: 455,
    attackType: 'storm_chain',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't2',
    spriteKey: 'light',
    element: 'light',
    chainCount: 4,
  },
  10: {
    level: 10,
    tierLabel: 'SS',
    nameRu: 'Вихрь Клинков',
    roleRu: '3 алых серпа + режущая дуга',
    color: '#ff2442',
    glowColor: '#ff7f8f',
    dps: makeDps(10),
    damage: Math.round(makeDps(10) * 0.44),
    cooldown: 0.72,
    range: 485,
    attackType: 'orbital_blades',
    bladeCount: 3,
    bladeRadius: 205,
    spriteKind: 't2',
    spriteKey: 'fire_dark',
    element: 'fire',
    burnDpsRatio: 0.25,
    burnDuration: 2.5,
  },
  11: {
    level: 11,
    tierLabel: 'SS',
    nameRu: 'Паровой Левиафан',
    roleRu: 'Кипящий гейзер + пар и замедл.',
    color: '#ff8a24',
    glowColor: '#56e8ff',
    dps: makeDps(11),
    damage: Math.round(makeDps(11) * 0.84),
    cooldown: 0.84,
    range: 525,
    attackType: 'steam_geyser',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't2',
    spriteKey: 'fire_water',
    element: 'water',
    splashRadius: 175,
    slowFactor: 0.34,
    slowDuration: 2.6,
    burnDpsRatio: 0.3,
    burnDuration: 3.0,
    projectileSpeed: 860,
  },
  12: {
    level: 12,
    tierLabel: 'SS',
    nameRu: 'Солнечный Феникс',
    roleRu: '4 солнечных серпа + молния',
    color: '#ffb703',
    glowColor: '#fff08a',
    dps: makeDps(12),
    damage: Math.round(makeDps(12) * 0.4),
    cooldown: 0.62,
    range: 565,
    attackType: 'solar_scythes',
    bladeCount: 4,
    bladeRadius: 222,
    spriteKind: 't2',
    spriteKey: 'fire_light',
    element: 'light',
    chainCount: 3,
  },
  13: {
    level: 13,
    tierLabel: 'SSS',
    nameRu: 'Кошмарный Жнец',
    roleRu: '5-лучевой ураган теней',
    color: '#a83eff',
    glowColor: '#5effb7',
    dps: makeDps(13),
    damage: Math.round(makeDps(13) * 0.6 * 0.46),
    cooldown: 0.6,
    range: 620,
    attackType: 'void_hurricane',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't2',
    spriteKey: 'nature_dark',
    element: 'dark',
    projectileSpeed: 1000,
  },
  14: {
    level: 14,
    tierLabel: 'SSS',
    nameRu: 'Затмение Бездны',
    roleRu: '4 клинка затмения + цепь (6)',
    color: '#7c4dff',
    glowColor: '#ffd54f',
    dps: makeDps(14),
    damage: Math.round(makeDps(14) * 0.38),
    cooldown: 0.56,
    range: 680,
    attackType: 'eclipse_blades',
    bladeCount: 4,
    bladeRadius: 242,
    spriteKind: 't2',
    spriteKey: 'light_dark',
    element: 'dark',
    chainCount: 6,
  },
  15: {
    level: 15,
    tierLabel: 'MAX',
    nameRu: 'Владыка Стихий',
    roleRu: '5 небесных клинков + катаклизм',
    color: '#00f0ff',
    glowColor: '#ffe96b',
    dps: makeDps(15),
    damage: Math.round(makeDps(15) * 0.36),
    cooldown: 0.5,
    range: 920,
    attackType: 'apex_cataclysm',
    bladeCount: 5,
    bladeRadius: 270,
    spriteKind: 't2',
    spriteKey: 'water_light',
    element: 'light',
    splashRadius: 215,
    chainCount: 6,
    slowFactor: 0.42,
    slowDuration: 2.8,
  },
};

export const SHOP_TIERS: Record<1 | 2 | 3 | 4 | 5, CitadelShopTierSpec> = {
  1: {
    tier: 1,
    upgradeCost: 180,
    interestCap: 25,
    cards: {
      B: { level: 1, baseCost: 10, costStep: 1, maxCost: 24 },
      A: { level: 3, baseCost: 42, costStep: 3, maxCost: 78 },
      S: { level: 5, baseCost: 145, costStep: 10, maxCost: 260 },
    },
  },
  2: {
    tier: 2,
    upgradeCost: 550,
    interestCap: 75,
    cards: {
      B: { level: 3, baseCost: 38, costStep: 3, maxCost: 75 },
      A: { level: 5, baseCost: 135, costStep: 8, maxCost: 250 },
      S: { level: 7, baseCost: 420, costStep: 22, maxCost: 740 },
    },
  },
  3: {
    tier: 3,
    upgradeCost: 1650,
    interestCap: 220,
    cards: {
      B: { level: 5, baseCost: 120, costStep: 8, maxCost: 230 },
      A: { level: 7, baseCost: 380, costStep: 20, maxCost: 690 },
      S: { level: 9, baseCost: 1150, costStep: 55, maxCost: 2000 },
    },
  },
  4: {
    tier: 4,
    upgradeCost: 4800,
    interestCap: 600,
    cards: {
      B: { level: 7, baseCost: 340, costStep: 18, maxCost: 640 },
      A: { level: 9, baseCost: 1050, costStep: 50, maxCost: 1850 },
      S: { level: 11, baseCost: 3000, costStep: 140, maxCost: 5200 },
    },
  },
  5: {
    tier: 5,
    upgradeCost: 0,
    interestCap: 1500,
    cards: {
      B: { level: 9, baseCost: 950, costStep: 45, maxCost: 1700 },
      A: { level: 11, baseCost: 2700, costStep: 120, maxCost: 4800 },
      S: { level: 13, baseCost: 7200, costStep: 300, maxCost: 12000 },
    },
  },
};

function makeEnemyHp(wave: number, mult = 1): number {
  return Math.round(24 * Math.pow(1.88, wave - 1) * mult);
}

function makeEnemyReward(wave: number, mult = 1): number {
  return Math.max(3, Math.round((3.8 + wave * 1.65) * Math.pow(1.24, wave - 1) * mult));
}

function buildLoot(wave: number): CitadelLootSpawnSpec[] {
  const bagHp = Math.max(12, Math.round(14 * Math.pow(1.72, wave - 1)));
  const chestHp = Math.max(36, Math.round(42 * Math.pow(1.76, wave - 1)));
  const bagGold = Math.round(18 + wave * 10 * Math.pow(1.24, wave - 1));
  const chestGold = Math.round(52 + wave * 28 * Math.pow(1.27, wave - 1));

  const loot: CitadelLootSpawnSpec[] = [
    { kind: 'bag', progress: 0.72, hp: bagHp, goldReward: bagGold },
    {
      kind: 'chest',
      progress: 0.87,
      hp: chestHp,
      goldReward: chestGold,
      dropsUnitLevel: wave >= 3 ? Math.min(11, Math.max(2, Math.floor(wave * 0.72))) : undefined,
    },
  ];
  if (wave >= 2) {
    loot.push({
      kind: 'bag',
      progress: 0.48,
      hp: Math.round(bagHp * 1.15),
      goldReward: Math.round(bagGold * 1.15),
    });
  }
  if (wave >= 5) {
    loot.push({
      kind: 'crystal',
      progress: 0.25,
      hp: Math.round(bagHp * 1.6),
      goldReward: Math.round(bagGold * 1.8),
    });
  }
  return loot;
}

const WAVE_TEMPLATES: {
  kinds: EnemyKind[];
  countBase: number;
  interval: number;
  speed: number;
  labelRu?: string;
  boss?: EnemyKind;
}[] = [
  { kinds: ['slime'], countBase: 8, interval: 0.78, speed: 0.056 },
  { kinds: ['slime', 'imp'], countBase: 11, interval: 0.68, speed: 0.060 },
  { kinds: ['imp', 'slime'], countBase: 13, interval: 0.62, speed: 0.064 },
  { kinds: ['slime', 'shield_knight'], countBase: 15, interval: 0.58, speed: 0.062 },
  { kinds: ['imp', 'shield_knight'], countBase: 14, interval: 0.54, speed: 0.065, labelRu: 'СТРАЖ ВРАТ', boss: 'stone_golem' },
  { kinds: ['imp', 'shield_knight'], countBase: 18, interval: 0.50, speed: 0.068 },
  { kinds: ['imp', 'slime', 'shield_knight'], countBase: 20, interval: 0.46, speed: 0.070 },
  { kinds: ['shield_knight', 'stone_golem'], countBase: 18, interval: 0.50, speed: 0.065 },
  { kinds: ['slime', 'imp', 'stone_golem'], countBase: 22, interval: 0.44, speed: 0.072 },
  { kinds: ['shield_knight', 'stone_golem'], countBase: 20, interval: 0.46, speed: 0.068, labelRu: 'ТИТАН ПЛАМЕНИ', boss: 'magma_golem' },
  { kinds: ['imp', 'shield_knight', 'stone_golem'], countBase: 24, interval: 0.40, speed: 0.073 },
  { kinds: ['stone_golem', 'imp', 'shield_knight'], countBase: 26, interval: 0.38, speed: 0.074 },
  { kinds: ['shield_knight', 'stone_golem', 'magma_golem'], countBase: 24, interval: 0.40, speed: 0.071 },
  { kinds: ['imp', 'stone_golem', 'magma_golem'], countBase: 28, interval: 0.36, speed: 0.076 },
  { kinds: ['shield_knight', 'stone_golem', 'magma_golem'], countBase: 26, interval: 0.38, speed: 0.073, labelRu: 'ВЛАДЫКА ОСАДЫ', boss: 'magma_golem' },
];

export function getCitadelWaveDef(waveNumber: number, difficulty: CitadelDifficulty = 'normal'): CitadelWaveDef {
  const diff = DIFFICULTY_PRESETS[difficulty];
  const idx = Math.min(WAVE_TEMPLATES.length - 1, Math.max(0, waveNumber - 1));
  const isEndless = waveNumber > CITADEL_CAMPAIGN_WAVES;
  const tpl = WAVE_TEMPLATES[isEndless ? (waveNumber % 5 === 0 ? 14 : waveNumber % WAVE_TEMPLATES.length) : idx];
  const extraScale = isEndless ? Math.pow(1.22, waveNumber - CITADEL_CAMPAIGN_WAVES) : 1;

  const groups: CitadelWaveDef['groups'] = [];
  const countPerGroup = Math.max(4, Math.ceil((tpl.countBase + (isEndless ? 6 : 0)) / tpl.kinds.length));

  tpl.kinds.forEach((kind, gi) => {
    const kindMult =
      kind === 'magma_golem'
        ? 1.75
        : kind === 'stone_golem'
          ? 1.4
          : kind === 'shield_knight'
            ? 1.15
            : kind === 'imp'
              ? 0.92
              : 1.0;
    const speedMult =
      kind === 'imp' ? 1.16 : kind === 'stone_golem' || kind === 'magma_golem' ? 0.82 : 1.0;
    const armorRatio = kind === 'shield_knight' && waveNumber >= diff.armorStartWave ? 0.3 : 0;
    groups.push({
      kind,
      count: countPerGroup,
      interval: tpl.interval,
      hp: Math.round(makeEnemyHp(waveNumber, kindMult) * extraScale * diff.enemyHpMult),
      speed: tpl.speed * speedMult * diff.enemySpeedMult,
      reward: Math.round(makeEnemyReward(waveNumber, kindMult * 0.94) * (isEndless ? 1.3 : 1)),
      armorRatio,
      isElite:
        waveNumber >= diff.armorStartWave + 2 &&
        gi === tpl.kinds.length - 1 &&
        (kind === 'shield_knight' || kind === 'stone_golem' || kind === 'magma_golem'),
      gateDamage: kind === 'magma_golem' || kind === 'stone_golem' ? 2 : 1,
      scale: kind === 'magma_golem' ? 1.14 : kind === 'stone_golem' ? 1.08 : 1.0,
    });
  });

  if (tpl.boss || (isEndless && waveNumber % 5 === 0)) {
    const bossKind = tpl.boss ?? 'magma_golem';
    const bossHpMult = waveNumber >= 15 ? 8.2 : waveNumber >= 10 ? 6.4 : 4.8;
    groups.push({
      kind: bossKind,
      count: 1,
      interval: 1.0,
      hp: Math.round(makeEnemyHp(waveNumber, bossHpMult) * extraScale * diff.enemyHpMult),
      speed: 0.044 * diff.enemySpeedMult,
      reward: Math.round(makeEnemyReward(waveNumber, 14)),
      armorRatio: difficulty === 'hard' ? 0.22 : 0.12,
      isBoss: true,
      gateDamage: 5,
      scale: 1.52,
    });
  }

  return {
    waveNumber,
    labelRu: isEndless ? `БЕСКОНЕЧНАЯ ВОЛНА ${waveNumber}` : tpl.labelRu,
    clearBonus: Math.round((24 + waveNumber * 18) * Math.pow(1.22, waveNumber - 1)),
    groups,
    loot: buildLoot(waveNumber),
  };
}
