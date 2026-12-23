import type {
  CitadelLevelSpec,
  CitadelLootSpawnSpec,
  CitadelShopTierSpec,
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

// Spawn burrow (bottom-left corner) & vertical yellow/black hazard gate flush with grid left edge
export const SPAWN_POS = { x: ARENA_LEFT + ROAD_WIDTH * 0.5, y: ARENA_BOTTOM - ROAD_WIDTH * 0.5 }; // (112.5, 1157.5)
export const BARRIER_RECT = { x: GRID_LEFT, y: GRID_BOTTOM, w: 40, h: ROAD_WIDTH }; // (185, 1085, 40, 145)
export const GATE_IMPACT_POS = { x: BARRIER_RECT.x + BARRIER_RECT.w + 23, y: ARENA_BOTTOM - ROAD_WIDTH * 0.5 }; // (248, 1157.5)

export const CITADEL_MAX_LEVEL = 15;
export const CITADEL_CAMPAIGN_WAVES = 15;
export const CITADEL_START_GOLD = 35;
export const CITADEL_START_GATE_HP = 20;
export const CITADEL_SELL_REFUND = 0.65;
export const CITADEL_CRIT_CHANCE = 0.12;

export const CITADEL_PATH_POINTS = [
  { x: 112.5, y: 1157.5 }, // 0: Spawn burrow (BL)
  { x: 112.5, y: 302.5 },  // 1: Top-left corner
  { x: 967.5, y: 302.5 },  // 2: Top-right corner
  { x: 967.5, y: 1157.5 }, // 3: Bottom-right corner
  { x: 248.0, y: 1157.5 }, // 4: Hazard gate impact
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

function makeDps(level: number): number {
  return Math.round(14 * Math.pow(2.22, level - 1));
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
    range: 255,
    attackType: 'bolt',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't1',
    spriteKey: 'fire',
    projectileSpeed: 760,
  },
  2: {
    level: 2,
    tierLabel: 'B',
    nameRu: 'Капля',
    roleRu: 'Водяной всплеск + замедление',
    color: '#38b6ff',
    glowColor: '#8be0ff',
    dps: makeDps(2),
    damage: Math.round(makeDps(2) * 0.9),
    cooldown: 0.9,
    range: 270,
    attackType: 'splash',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't1',
    spriteKey: 'water',
    splashRadius: 92,
    slowFactor: 0.24,
    slowDuration: 2.0,
    projectileSpeed: 700,
  },
  3: {
    level: 3,
    tierLabel: 'B',
    nameRu: 'Росток',
    roleRu: 'Двойной шип по врагам',
    color: '#46dc64',
    glowColor: '#98ffad',
    dps: makeDps(3),
    damage: Math.round(makeDps(3) * 0.78 * 0.6),
    cooldown: 0.78,
    range: 285,
    attackType: 'multi_thorn',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't1',
    spriteKey: 'nature',
    projectileSpeed: 880,
  },
  4: {
    level: 4,
    tierLabel: 'A',
    nameRu: 'Искра Света',
    roleRu: 'Цепь молний (2 цели)',
    color: '#ffd642',
    glowColor: '#fff19c',
    dps: makeDps(4),
    damage: Math.round(makeDps(4) * 0.85 * 0.72),
    cooldown: 0.85,
    range: 305,
    attackType: 'chain',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't1',
    spriteKey: 'light',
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
    damage: Math.round(makeDps(5) * 0.95 * 0.72),
    cooldown: 0.95,
    range: 340,
    attackType: 'cleaver',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't1',
    spriteKey: 'dark',
    projectileSpeed: 640,
  },
  6: {
    level: 6,
    tierLabel: 'A',
    nameRu: 'Пламя Дракона',
    roleRu: 'Взрывная сфера AoE + ожог',
    color: '#ff4e26',
    glowColor: '#ff9d5c',
    dps: makeDps(6),
    damage: Math.round(makeDps(6) * 0.92),
    cooldown: 0.92,
    range: 360,
    attackType: 'fire_aoe',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't2',
    spriteKey: 'fire',
    splashRadius: 125,
    burnDpsRatio: 0.25,
    burnDuration: 2.6,
    projectileSpeed: 740,
  },
  7: {
    level: 7,
    tierLabel: 'S',
    nameRu: 'Ледяной Страж',
    roleRu: 'Морозный взрыв · замедл. 35%',
    color: '#2ad4ff',
    glowColor: '#9ef2ff',
    dps: makeDps(7),
    damage: Math.round(makeDps(7) * 0.82),
    cooldown: 0.82,
    range: 385,
    attackType: 'frost_breath',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't2',
    spriteKey: 'water',
    splashRadius: 135,
    slowFactor: 0.35,
    slowDuration: 2.8,
    projectileSpeed: 800,
  },
  8: {
    level: 8,
    tierLabel: 'S',
    nameRu: 'Древний Терн',
    roleRu: 'Веер из 4 ядовитых шипов',
    color: '#34eb7a',
    glowColor: '#a2ffbf',
    dps: makeDps(8),
    damage: Math.round(makeDps(8) * 0.72 * 0.42),
    cooldown: 0.72,
    range: 410,
    attackType: 'venom_fan',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't2',
    spriteKey: 'nature',
    projectileSpeed: 940,
  },
  9: {
    level: 9,
    tierLabel: 'S',
    nameRu: 'Буревестник',
    roleRu: 'Штормовая цепь (4 цели)',
    color: '#ffe03d',
    glowColor: '#fff5a3',
    dps: makeDps(9),
    damage: Math.round(makeDps(9) * 0.78 * 0.6),
    cooldown: 0.78,
    range: 440,
    attackType: 'storm_chain',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't2',
    spriteKey: 'light',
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
    damage: Math.round(makeDps(10) * 0.42),
    cooldown: 0.75,
    range: 470,
    attackType: 'orbital_blades',
    bladeCount: 3,
    bladeRadius: 198,
    spriteKind: 't2',
    spriteKey: 'fire_dark',
    burnDpsRatio: 0.22,
    burnDuration: 2.2,
  },
  11: {
    level: 11,
    tierLabel: 'SS',
    nameRu: 'Паровой Левиафан',
    roleRu: 'Кипящий гейзер + пар и замедл.',
    color: '#ff8a24',
    glowColor: '#56e8ff',
    dps: makeDps(11),
    damage: Math.round(makeDps(11) * 0.85),
    cooldown: 0.85,
    range: 510,
    attackType: 'steam_geyser',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't2',
    spriteKey: 'fire_water',
    splashRadius: 170,
    slowFactor: 0.32,
    slowDuration: 2.4,
    burnDpsRatio: 0.28,
    burnDuration: 3.0,
    projectileSpeed: 840,
  },
  12: {
    level: 12,
    tierLabel: 'SS',
    nameRu: 'Солнечный Феникс',
    roleRu: '4 солнечных серпа + молния',
    color: '#ffb703',
    glowColor: '#fff08a',
    dps: makeDps(12),
    damage: Math.round(makeDps(12) * 0.38),
    cooldown: 0.65,
    range: 550,
    attackType: 'solar_scythes',
    bladeCount: 4,
    bladeRadius: 218,
    spriteKind: 't2',
    spriteKey: 'fire_light',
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
    damage: Math.round(makeDps(13) * 0.62 * 0.44),
    cooldown: 0.62,
    range: 600,
    attackType: 'void_hurricane',
    bladeCount: 0,
    bladeRadius: 0,
    spriteKind: 't2',
    spriteKey: 'nature_dark',
    projectileSpeed: 980,
  },
  14: {
    level: 14,
    tierLabel: 'SSS',
    nameRu: 'Затмение Бездны',
    roleRu: '4 клинка затмения + цепь (6)',
    color: '#7c4dff',
    glowColor: '#ffd54f',
    dps: makeDps(14),
    damage: Math.round(makeDps(14) * 0.36),
    cooldown: 0.58,
    range: 660,
    attackType: 'eclipse_blades',
    bladeCount: 4,
    bladeRadius: 238,
    spriteKind: 't2',
    spriteKey: 'light_dark',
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
    damage: Math.round(makeDps(15) * 0.34),
    cooldown: 0.52,
    range: 920,
    attackType: 'apex_cataclysm',
    bladeCount: 5,
    bladeRadius: 268,
    spriteKind: 't2',
    spriteKey: 'water_light',
    splashRadius: 205,
    chainCount: 6,
    slowFactor: 0.42,
    slowDuration: 2.8,
  },
};

export const SHOP_TIERS: Record<1 | 2 | 3 | 4, CitadelShopTierSpec> = {
  1: {
    tier: 1,
    upgradeCost: 240,
    cards: {
      B: { level: 1, baseCost: 10, costStep: 1, maxCost: 25 },
      A: { level: 4, baseCost: 90, costStep: 5, maxCost: 150 },
      S: { level: 7, baseCost: 280, costStep: 15, maxCost: 450 },
    },
  },
  2: {
    tier: 2,
    upgradeCost: 850,
    cards: {
      B: { level: 3, baseCost: 35, costStep: 3, maxCost: 80 },
      A: { level: 6, baseCost: 190, costStep: 10, maxCost: 320 },
      S: { level: 9, baseCost: 560, costStep: 25, maxCost: 900 },
    },
  },
  3: {
    tier: 3,
    upgradeCost: 2600,
    cards: {
      B: { level: 5, baseCost: 100, costStep: 8, maxCost: 220 },
      A: { level: 8, baseCost: 460, costStep: 20, maxCost: 750 },
      S: { level: 11, baseCost: 1250, costStep: 55, maxCost: 1950 },
    },
  },
  4: {
    tier: 4,
    upgradeCost: 0,
    cards: {
      B: { level: 7, baseCost: 240, costStep: 15, maxCost: 480 },
      A: { level: 10, baseCost: 1050, costStep: 45, maxCost: 1650 },
      S: { level: 12, baseCost: 2500, costStep: 95, maxCost: 3800 },
    },
  },
};

function makeEnemyHp(wave: number, mult = 1): number {
  return Math.round(18 * Math.pow(1.52, wave - 1) * mult);
}

function makeEnemyReward(wave: number, mult = 1): number {
  return Math.max(2, Math.round((3 + wave * 1.45) * Math.pow(1.13, wave - 1) * mult));
}

function buildLoot(wave: number): CitadelLootSpawnSpec[] {
  const bagHp = Math.max(10, Math.round(10 * Math.pow(1.42, wave - 1)));
  const chestHp = Math.max(30, Math.round(30 * Math.pow(1.48, wave - 1)));
  const bagGold = Math.round(12 + wave * 8 * Math.pow(1.09, wave - 1));
  const chestGold = Math.round(35 + wave * 20 * Math.pow(1.12, wave - 1));

  const loot: CitadelLootSpawnSpec[] = [
    { kind: 'bag', progress: 0.72, hp: bagHp, goldReward: bagGold },
    { kind: 'chest', progress: 0.87, hp: chestHp, goldReward: chestGold, dropsUnitLevel: wave >= 4 ? Math.min(10, Math.floor(wave * 0.55)) : undefined },
  ];
  if (wave >= 2) {
    loot.push({ kind: 'bag', progress: 0.48, hp: Math.round(bagHp * 1.15), goldReward: Math.round(bagGold * 1.15) });
  }
  return loot;
}

const WAVE_TEMPLATES: { kinds: EnemyKind[]; countBase: number; interval: number; speed: number; labelRu?: string; boss?: EnemyKind }[] = [
  { kinds: ['slime'], countBase: 8, interval: 0.78, speed: 0.056 },
  { kinds: ['slime', 'imp'], countBase: 11, interval: 0.68, speed: 0.060 },
  { kinds: ['imp', 'slime'], countBase: 13, interval: 0.62, speed: 0.064 },
  { kinds: ['slime', 'shield_knight'], countBase: 15, interval: 0.58, speed: 0.062 },
  { kinds: ['imp', 'shield_knight'], countBase: 14, interval: 0.54, speed: 0.066, labelRu: 'МИНИ-БОСС', boss: 'stone_golem' },
  { kinds: ['imp', 'shield_knight'], countBase: 18, interval: 0.50, speed: 0.068 },
  { kinds: ['imp', 'slime', 'shield_knight'], countBase: 20, interval: 0.46, speed: 0.070 },
  { kinds: ['shield_knight', 'stone_golem'], countBase: 18, interval: 0.52, speed: 0.065 },
  { kinds: ['slime', 'imp', 'stone_golem'], countBase: 22, interval: 0.44, speed: 0.072 },
  { kinds: ['shield_knight', 'stone_golem'], countBase: 20, interval: 0.46, speed: 0.068, labelRu: 'БОСС ВОЛНЫ 10', boss: 'magma_golem' },
  { kinds: ['imp', 'shield_knight', 'stone_golem'], countBase: 24, interval: 0.40, speed: 0.073 },
  { kinds: ['stone_golem', 'imp', 'shield_knight'], countBase: 26, interval: 0.38, speed: 0.074 },
  { kinds: ['shield_knight', 'stone_golem', 'magma_golem'], countBase: 24, interval: 0.40, speed: 0.071 },
  { kinds: ['imp', 'stone_golem', 'magma_golem'], countBase: 28, interval: 0.36, speed: 0.076 },
  { kinds: ['shield_knight', 'stone_golem', 'magma_golem'], countBase: 26, interval: 0.38, speed: 0.073, labelRu: 'ВЛАДЫКА ОСАДЫ', boss: 'magma_golem' },
];

export function getCitadelWaveDef(waveNumber: number): CitadelWaveDef {
  const idx = Math.min(WAVE_TEMPLATES.length - 1, Math.max(0, waveNumber - 1));
  const isEndless = waveNumber > CITADEL_CAMPAIGN_WAVES;
  const tpl = WAVE_TEMPLATES[isEndless ? (waveNumber % 5 === 0 ? 14 : (waveNumber % WAVE_TEMPLATES.length)) : idx];
  const extraScale = isEndless ? Math.pow(1.15, waveNumber - CITADEL_CAMPAIGN_WAVES) : 1;

  const groups: CitadelWaveDef['groups'] = [];
  const countPerGroup = Math.max(4, Math.ceil((tpl.countBase + (isEndless ? 6 : 0)) / tpl.kinds.length));

  tpl.kinds.forEach((kind, gi) => {
    const kindMult = kind === 'magma_golem' ? 1.8 : kind === 'stone_golem' ? 1.45 : kind === 'shield_knight' ? 1.18 : kind === 'imp' ? 0.94 : 1.0;
    const speedMult = kind === 'imp' ? 1.16 : kind === 'stone_golem' || kind === 'magma_golem' ? 0.82 : 1.0;
    groups.push({
      kind,
      count: countPerGroup,
      interval: tpl.interval,
      hp: Math.round(makeEnemyHp(waveNumber, kindMult) * extraScale),
      speed: tpl.speed * speedMult,
      reward: Math.round(makeEnemyReward(waveNumber, kindMult * 0.92) * (isEndless ? 1.25 : 1)),
      isElite: waveNumber >= 7 && gi === tpl.kinds.length - 1 && (kind === 'shield_knight' || kind === 'stone_golem' || kind === 'magma_golem'),
      gateDamage: kind === 'magma_golem' || kind === 'stone_golem' ? 2 : 1,
      scale: kind === 'magma_golem' ? 1.12 : kind === 'stone_golem' ? 1.08 : 1.0,
    });
  });

  if (tpl.boss || (isEndless && waveNumber % 5 === 0)) {
    const bossKind = tpl.boss ?? 'magma_golem';
    const bossHpMult = waveNumber >= 15 ? 9.5 : waveNumber >= 10 ? 7.5 : 5.8;
    groups.push({
      kind: bossKind,
      count: 1,
      interval: 1.0,
      hp: Math.round(makeEnemyHp(waveNumber, bossHpMult) * extraScale),
      speed: 0.044,
      reward: Math.round(makeEnemyReward(waveNumber, 12)),
      isBoss: true,
      gateDamage: 5,
      scale: 1.48,
    });
  }

  return {
    waveNumber,
    labelRu: isEndless ? `БЕСКОНЕЧНАЯ ВОЛНА ${waveNumber}` : tpl.labelRu,
    clearBonus: Math.round((18 + waveNumber * 12) * Math.pow(1.08, waveNumber - 1)),
    groups,
    loot: buildLoot(waveNumber),
  };
}
