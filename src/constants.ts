import { ElementType, Vec2, WaveEntry } from './types';

export const GAME_WIDTH = 1080;
export const GAME_HEIGHT = 1920;

export const TD_ARENA_HEIGHT = 860;
export const HUD_Y = 860;
export const HUD_HEIGHT = 170;
export const BOARD_Y = 1030;

export const BOARD_RECT = {
  x: 120,
  y: 1055,
  w: 840,
  h: 840,
};

export const GRID_COLS = 7;
export const GRID_ROWS = 7;

export const BOARD_CELL_UV = {
  left: 0.078,
  right: 0.922,
  top: 0.112,
  bottom: 0.888,
};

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

// Normalized relative to full 1080x1920 arena background
export const ENEMY_PATH_FULL_UV: Vec2[] = [
  { x: 0.780, y: 0.125 },
  { x: 0.730, y: 0.175 },
  { x: 0.620, y: 0.208 },
  { x: 0.520, y: 0.197 },
  { x: 0.400, y: 0.148 },
  { x: 0.260, y: 0.158 },
  { x: 0.210, y: 0.208 },
  { x: 0.290, y: 0.257 },
  { x: 0.480, y: 0.284 },
  { x: 0.600, y: 0.322 },
  { x: 0.600, y: 0.372 },
  { x: 0.440, y: 0.394 },
  { x: 0.280, y: 0.448 },
  { x: 0.030, y: 0.502 },
];

export const PAD_POSITIONS_FULL_UV: Vec2[] = [
  { x: 0.600, y: 0.142 },
  { x: 0.350, y: 0.193 },
  { x: 0.668, y: 0.248 },
  { x: 0.476, y: 0.328 },
  { x: 0.270, y: 0.376 },
  { x: 0.478, y: 0.435 },
];

export const GUARDIAN_STATS: Record<
  ElementType,
  {
    t1: { damage: number; cooldown: number; range: number };
    t2: { damage: number; cooldown: number; range: number };
  }
> = {
  fire: {
    t1: { damage: 28, cooldown: 1.1, range: 430 },
    t2: { damage: 75, cooldown: 0.9, range: 480 },
  },
  water: {
    t1: { damage: 20, cooldown: 1.0, range: 420 },
    t2: { damage: 55, cooldown: 0.8, range: 470 },
  },
  nature: {
    t1: { damage: 18, cooldown: 0.75, range: 440 },
    t2: { damage: 48, cooldown: 0.65, range: 490 },
  },
  light: {
    t1: { damage: 24, cooldown: 1.0, range: 460 },
    t2: { damage: 65, cooldown: 0.85, range: 520 },
  },
  dark: {
    t1: { damage: 42, cooldown: 1.25, range: 440 },
    t2: { damage: 115, cooldown: 1.0, range: 490 },
  },
};

export const WAVES: WaveEntry[][] = [
  // Wave 1
  [{ kind: 'slime', count: 7, interval: 1.4, hpScale: 1.0 }],
  // Wave 2
  [
    { kind: 'slime', count: 6, interval: 1.2, hpScale: 1.1 },
    { kind: 'imp', count: 4, interval: 1.35, hpScale: 1.0 },
  ],
  // Wave 3
  [
    { kind: 'shield_knight', count: 3, interval: 1.5, hpScale: 1.0 },
    { kind: 'imp', count: 6, interval: 1.05, hpScale: 1.1 },
    { kind: 'slime', count: 6, interval: 0.95, hpScale: 1.2 },
  ],
  // Wave 4 (Stone Golem Boss)
  [
    { kind: 'slime', count: 6, interval: 1.0, hpScale: 1.25 },
    { kind: 'shield_knight', count: 3, interval: 1.3, hpScale: 1.15 },
    { kind: 'stone_golem', count: 1, interval: 2.0, hpScale: 1.0 },
    { kind: 'imp', count: 5, interval: 1.1, hpScale: 1.2 },
  ],
  // Wave 5
  [
    { kind: 'shield_knight', count: 5, interval: 1.25, hpScale: 1.3 },
    { kind: 'imp', count: 9, interval: 0.92, hpScale: 1.3 },
    { kind: 'slime', count: 8, interval: 0.85, hpScale: 1.35 },
  ],
  // Wave 6 (Stone Golem x2)
  [
    { kind: 'stone_golem', count: 1, interval: 2.5, hpScale: 1.35 },
    { kind: 'shield_knight', count: 4, interval: 1.2, hpScale: 1.4 },
    { kind: 'imp', count: 7, interval: 0.9, hpScale: 1.4 },
    { kind: 'stone_golem', count: 1, interval: 2.0, hpScale: 1.35 },
  ],
  // Wave 7
  [
    { kind: 'shield_knight', count: 6, interval: 1.1, hpScale: 1.55 },
    { kind: 'imp', count: 12, interval: 0.78, hpScale: 1.55 },
    { kind: 'slime', count: 10, interval: 0.72, hpScale: 1.6 },
  ],
  // Wave 8 (Final Boss Wave)
  [
    { kind: 'stone_golem', count: 1, interval: 2.5, hpScale: 1.75 },
    { kind: 'shield_knight', count: 5, interval: 1.1, hpScale: 1.7 },
    { kind: 'imp', count: 8, interval: 0.8, hpScale: 1.7 },
    { kind: 'magma_golem', count: 1, interval: 3.0, hpScale: 2.0 },
  ],
];
