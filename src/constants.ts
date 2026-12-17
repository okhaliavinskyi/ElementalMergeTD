import { ElementType, Vec2, WaveEntry } from './types';

export const GAME_WIDTH = 1080;
export const GAME_HEIGHT = 1920;

export const ELEMENTS: ElementType[] = ['fire', 'water', 'nature', 'light', 'dark'];

export const ELEMENT_COLORS: Record<ElementType, string> = {
  fire: '#ff5e2b',
  water: '#36b5ff',
  nature: '#42d65c',
  light: '#ffd94a',
  dark: '#b05cff',
};

export const ELEMENT_LABELS: Record<ElementType, string> = {
  fire: 'Fire',
  water: 'Water',
  nature: 'Nature',
  light: 'Light',
  dark: 'Dark',
};

export const RANK_ROMAN: Record<1 | 2 | 3 | 4, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
};

export const RANK_TITLES_RU: Record<1 | 2 | 3 | 4, string> = {
  1: 'Дракончик I',
  2: 'Страж II',
  3: 'Старейшина III',
  4: 'Древний Владыка IV',
};

// Economy & Summon constants (Model A: Paid Summon, Free 3-Merge)
export const STARTING_GOLD = 125;
export const BASE_SUMMON_COST = 25;
export const SUMMON_COST_STEP = 5;
export const MAX_SUMMON_COST = 60;
export const BLESSED_SUMMON_INTERVAL = 6;
export const DISMISS_REFUND_RATE = 0.6;
export const PASSIVE_GOLD_PER_SEC = 2.0;
export const PURE_SYNTHESIS_GOLD_BONUS = 15;

export const RANK_R1_EQUIVALENT: Record<1 | 2 | 3 | 4, number> = {
  1: 1,
  2: 3,
  3: 6,
  4: 12,
};

export const ELEMENTAL_LORD_AURA_BONUS: Record<2 | 3 | 4, number> = {
  2: 0.2,
  3: 0.3,
  4: 0.45,
};

// Path starts from lower-left forest road and marches UP toward the Magical Castle Gate!
export const ENEMY_PATH_FULL_UV: Vec2[] = [
  { x: 0.030, y: 0.502 },
  { x: 0.280, y: 0.448 },
  { x: 0.440, y: 0.394 },
  { x: 0.600, y: 0.372 },
  { x: 0.600, y: 0.322 },
  { x: 0.480, y: 0.284 },
  { x: 0.290, y: 0.257 },
  { x: 0.210, y: 0.208 },
  { x: 0.260, y: 0.158 },
  { x: 0.400, y: 0.148 },
  { x: 0.520, y: 0.197 },
  { x: 0.620, y: 0.208 },
  { x: 0.730, y: 0.175 },
  { x: 0.780, y: 0.125 },
];

export interface SlotDef {
  index: number;
  uv: Vec2;
  isCombat: boolean;
  label: string;
}

// Concept C — Living Battlefield:
// Slots 0..7 = 8 Tactical Combat Pedestals along the winding road
// Slots 8..13 = 6 Diegetic Meadow Sanctuary Nests in the sunlit lower clearing
export const LIVING_SLOTS: SlotDef[] = [
  { index: 0, uv: { x: 0.600, y: 0.142 }, isCombat: true, label: 'Врата Замка' },
  { index: 1, uv: { x: 0.350, y: 0.193 }, isCombat: true, label: 'Верхний Изгиб' },
  { index: 2, uv: { x: 0.668, y: 0.248 }, isCombat: true, label: 'Восточный Утёс' },
  { index: 3, uv: { x: 0.476, y: 0.328 }, isCombat: true, label: 'Центр Долины' },
  { index: 4, uv: { x: 0.270, y: 0.376 }, isCombat: true, label: 'Западный Поворот' },
  { index: 5, uv: { x: 0.478, y: 0.435 }, isCombat: true, label: 'Нижний Брод' },
  { index: 6, uv: { x: 0.438, y: 0.090 }, isCombat: true, label: 'Северный Холм' },
  { index: 7, uv: { x: 0.295, y: 0.512 }, isCombat: true, label: 'Южный Поворот' },
  { index: 8, uv: { x: 0.340, y: 0.565 }, isCombat: false, label: 'Гнездо I' },
  { index: 9, uv: { x: 0.475, y: 0.625 }, isCombat: false, label: 'Гнездо II' },
  { index: 10, uv: { x: 0.355, y: 0.668 }, isCombat: false, label: 'Гнездо III' },
  { index: 11, uv: { x: 0.535, y: 0.715 }, isCombat: false, label: 'Гнездо IV' },
  { index: 12, uv: { x: 0.375, y: 0.785 }, isCombat: false, label: 'Гнездо V' },
  { index: 13, uv: { x: 0.545, y: 0.810 }, isCombat: false, label: 'Гнездо VI' },
];

export const COMBAT_SLOT_COUNT = 8;
export const TOTAL_SLOT_COUNT = LIVING_SLOTS.length;

// Differentiated Rank I stats so positioning & range matter immediately
export const GUARDIAN_T1_STATS: Record<
  ElementType,
  { damage: number; cooldown: number; range: number }
> = {
  fire: { damage: 28, cooldown: 1.05, range: 310 },
  water: { damage: 20, cooldown: 0.95, range: 300 },
  nature: { damage: 18, cooldown: 0.72, range: 365 },
  light: { damage: 24, cooldown: 0.98, range: 430 },
  dark: { damage: 42, cooldown: 1.22, range: 415 },
};

export const WAVES: WaveEntry[][] = [
  // Wave 1
  [{ kind: 'slime', count: 7, interval: 1.35, hpScale: 1.0 }],
  // Wave 2
  [
    { kind: 'slime', count: 6, interval: 1.15, hpScale: 1.1 },
    { kind: 'imp', count: 4, interval: 1.3, hpScale: 1.0 },
  ],
  // Wave 3
  [
    { kind: 'shield_knight', count: 3, interval: 1.45, hpScale: 1.0 },
    { kind: 'imp', count: 6, interval: 1.05, hpScale: 1.1 },
    { kind: 'slime', count: 6, interval: 0.92, hpScale: 1.2 },
  ],
  // Wave 4
  [
    { kind: 'slime', count: 8, interval: 0.9, hpScale: 1.25 },
    { kind: 'shield_knight', count: 4, interval: 1.25, hpScale: 1.15 },
    { kind: 'imp', count: 6, interval: 1.0, hpScale: 1.2 },
  ],
  // Wave 5 (Mid-Boss: Stone Golem)
  [
    { kind: 'slime', count: 6, interval: 0.95, hpScale: 1.3 },
    { kind: 'stone_golem', count: 1, interval: 2.0, hpScale: 1.0 },
    { kind: 'imp', count: 6, interval: 0.95, hpScale: 1.28 },
  ],
  // Wave 6
  [
    { kind: 'shield_knight', count: 6, interval: 1.15, hpScale: 1.38 },
    { kind: 'imp', count: 10, interval: 0.85, hpScale: 1.38 },
  ],
  // Wave 7
  [
    { kind: 'slime', count: 12, interval: 0.68, hpScale: 1.5 },
    { kind: 'shield_knight', count: 5, interval: 1.1, hpScale: 1.48 },
    { kind: 'imp', count: 8, interval: 0.82, hpScale: 1.48 },
  ],
  // Wave 8 (Stone Golem x2)
  [
    { kind: 'stone_golem', count: 1, interval: 2.2, hpScale: 1.35 },
    { kind: 'shield_knight', count: 5, interval: 1.1, hpScale: 1.55 },
    { kind: 'imp', count: 8, interval: 0.85, hpScale: 1.55 },
    { kind: 'stone_golem', count: 1, interval: 2.0, hpScale: 1.35 },
  ],
  // Wave 9
  [
    { kind: 'shield_knight', count: 8, interval: 0.95, hpScale: 1.72 },
    { kind: 'imp', count: 14, interval: 0.72, hpScale: 1.72 },
    { kind: 'slime', count: 10, interval: 0.68, hpScale: 1.75 },
  ],
  // Wave 10 (Final Boss: Magma Golem)
  [
    { kind: 'stone_golem', count: 1, interval: 2.4, hpScale: 1.7 },
    { kind: 'shield_knight', count: 6, interval: 1.0, hpScale: 1.8 },
    { kind: 'imp', count: 10, interval: 0.78, hpScale: 1.8 },
    { kind: 'magma_golem', count: 1, interval: 2.8, hpScale: 2.5 },
  ],
];
