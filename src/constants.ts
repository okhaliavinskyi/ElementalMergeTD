import { DragonRank, ElementType, MicroQuestDef, Vec2, WaveEntry } from './types';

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

export const RANK_ROMAN: Record<DragonRank, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: 'VII',
};

export const RANK_TITLES_RU: Record<DragonRank, string> = {
  1: 'Малыш I',
  2: 'Юный Страж II',
  3: 'Крылатый Страж III',
  4: 'Высший Страж IV',
  5: 'Старейшина V',
  6: 'Архивладыка VI',
  7: 'Мифический Титан VII',
};

export const RANK_R1_EQUIVALENT: Record<DragonRank, number> = {
  1: 1,
  2: 2,
  3: 4,
  4: 8,
  5: 16,
  6: 32,
  7: 64,
};

export const ALTAR_UPGRADE_COSTS: Record<2 | 3, number> = {
  2: 180,
  3: 380,
};

// Economy, Summon, Interest & Mode constants (GDD v3.1: 2-Merge 64x)
export const STARTING_GOLD = 120;
export const PASSIVE_GOLD_PER_SEC = 1.5;
export const BASE_SUMMON_COST = 25;
export const SUMMON_COST_STEP = 5;
export const MAX_SUMMON_COST = 55;
export const MAX_SUMMON_COST_CASUAL = 55;
export const MAX_SUMMON_COST_HARD = 65;
export const MAX_SUMMON_COST_INFLATION = 80;
export const BLESSED_SUMMON_INTERVAL = 5;
export const BLESSED_SUMMON_INTERVAL_CASUAL = 5;
export const BLESSED_SUMMON_INTERVAL_HARD = 6;
export const DISMISS_REFUND_RATE = 0.65;
export const DISMISS_REFUND_CASUAL = 0.65;
export const DISMISS_REFUND_HARD = 0.60;

export const INTEREST_CAP = 45;
export const INTEREST_THRESHOLDS = [100, 200, 300, 450] as const;
export const EARLY_WAVE_BONUS = 15;
export const CODEX_FIRST_DISCOVERY_BONUS = 30;
export const WAVE_CLEAR_BONUS_BASE = 24;
export const WAVE_CLEAR_BONUS_PER_WAVE = 6;

export const CASUAL_MODE_BASE_HP = 20;
export const HARD_MODE_BASE_HP = 15;
export const HARD_MODE_ENEMY_HP_MULT = 1.38;
export const HARD_MODE_ENEMY_SPEED_MULT = 1.12;
export const PITY_OCCUPIED_THRESHOLD = 11;

export const HARD_BOSS_TELEGRAPH_INTERVAL = 7.0;
export const HARD_BOSS_TELEGRAPH_DURATION = 1.5;
export const HARD_BOSS_TELEGRAPH_RADIUS = 380;
export const HARD_BOSS_SLAM_STUN = 4.0;
export const HARD_PEDESTAL_CRACK_DURATION = 6.0;
export const HARD_PEDESTAL_CRACK_AS_PENALTY = 0.3;
export const HARD_DODGE_SCORE_BONUS = 150;
export const HARD_SHIELD_START_WAVE = 7;
export const HARD_SHIELD_HP_RATIO = 0.28;
export const HARD_SHIELD_SAME_ELEMENT_RESIST = 0.8;
export const COMMANDER_AURA_RADIUS = 160;
export const COMMANDER_HASTE_BONUS = 0.25;
export const COMMANDER_REGEN_PCT = 0.022;

// Combat balance caps, cooldowns & reaction combo scaling (GDD v3.3)
export const MAX_NEIGHBOR_HASTE_BONUS = 0.65;
export const ROT_BURST_COOLDOWN = 1.2;
export const BOSS_FREEZE_COOLDOWN = 3.5;
export const BOSS_PULLBACK_COOLDOWN = 1.6;
export const MAX_SHADOWFLAME_LAKES_PER_GUARDIAN = 2;
export const REACTION_COMBO_BONUS_PER_STACK = 0.05;
export const REACTION_COMBO_MAX_BONUS = 0.25;

/** @deprecated Legacy 3-merge bonus kept until Step 3 removes references in Game.ts. */
export const PURE_SYNTHESIS_GOLD_BONUS = 15;

/** @deprecated Legacy Elemental Lord aura table kept until Step 3 removes references in Game.ts. */
export const ELEMENTAL_LORD_AURA_BONUS: Record<number, number> = {
  2: 0.2,
  3: 0.3,
  4: 0.45,
  5: 0.45,
  6: 0.25,
  7: 0.5,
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

// Differentiated Rank I stats (GDD v3.1 Section 1.3)
export const GUARDIAN_T1_STATS: Record<
  ElementType,
  { damage: number; cooldown: number; range: number }
> = {
  fire: { damage: 30, cooldown: 1.05, range: 310 },
  water: { damage: 22, cooldown: 0.95, range: 305 },
  nature: { damage: 19, cooldown: 0.72, range: 365 },
  light: { damage: 22, cooldown: 0.96, range: 430 },
  dark: { damage: 44, cooldown: 1.22, range: 415 },
};

export const WAVES_18: WaveEntry[][] = [
  // ==================== ACT I (Waves 1..6) ====================
  // Wave 1
  [{ kind: 'slime', count: 7, interval: 1.25, hpScale: 1.0 }],
  // Wave 2 (~1.87x W1)
  [
    { kind: 'slime', count: 7, interval: 1.12, hpScale: 1.04 },
    { kind: 'imp', count: 3, interval: 1.22, hpScale: 0.98 },
  ],
  // Wave 3 (~1.66x W2 — gentle armored intro with 2 shield knights)
  [
    { kind: 'slime', count: 5, interval: 1.0, hpScale: 1.08 },
    { kind: 'imp', count: 3, interval: 1.1, hpScale: 1.02 },
    { kind: 'shield_knight', count: 2, interval: 1.35, hpScale: 0.9 },
  ],
  // Wave 4 (~1.51x W3)
  [
    { kind: 'slime', count: 6, interval: 0.92, hpScale: 1.18 },
    { kind: 'imp', count: 4, interval: 1.0, hpScale: 1.1 },
    { kind: 'shield_knight', count: 3, interval: 1.25, hpScale: 1.0 },
  ],
  // Wave 5 (~1.38x W4)
  [
    { kind: 'slime', count: 6, interval: 0.85, hpScale: 1.3 },
    { kind: 'imp', count: 5, interval: 0.92, hpScale: 1.24 },
    { kind: 'shield_knight', count: 4, interval: 1.15, hpScale: 1.12 },
  ],
  // Wave 6 (Act I Mini-Boss: Stone Golem, ~1.30x W5)
  [
    { kind: 'slime', count: 4, interval: 0.9, hpScale: 1.38 },
    { kind: 'stone_golem', count: 1, interval: 2.0, hpScale: 2.35 },
    { kind: 'imp', count: 5, interval: 0.95, hpScale: 1.3 },
  ],

  // ==================== ACT II (Waves 7..12) ====================
  // Wave 7 (Hard Mode: elemental shields start, ~1.31x Cas / ~1.46x Hard)
  [
    { kind: 'imp', count: 7, interval: 0.82, hpScale: 1.6 },
    { kind: 'shield_knight', count: 6, interval: 1.0, hpScale: 1.62 },
  ],
  // Wave 8 (~1.35x W7)
  [
    { kind: 'slime', count: 7, interval: 0.72, hpScale: 1.85 },
    { kind: 'imp', count: 8, interval: 0.76, hpScale: 1.88 },
    { kind: 'shield_knight', count: 6, interval: 0.94, hpScale: 1.82 },
  ],
  // Wave 9 (~1.34x W8)
  [
    { kind: 'stone_golem', count: 1, interval: 2.0, hpScale: 3.0 },
    { kind: 'shield_knight', count: 7, interval: 0.88, hpScale: 1.64 },
    { kind: 'imp', count: 7, interval: 0.72, hpScale: 1.64 },
  ],
  // Wave 10 (~1.35x W9)
  [
    { kind: 'imp', count: 10, interval: 0.66, hpScale: 2.42 },
    { kind: 'shield_knight', count: 9, interval: 0.8, hpScale: 2.38 },
    { kind: 'slime', count: 8, interval: 0.62, hpScale: 2.35 },
  ],
  // Wave 11 (~1.35x W10)
  [
    { kind: 'imp', count: 10, interval: 0.6, hpScale: 2.7 },
    { kind: 'shield_knight', count: 9, interval: 0.74, hpScale: 2.68 },
    { kind: 'stone_golem', count: 1, interval: 1.9, hpScale: 3.6 },
  ],
  // Wave 12 (Act II Boss: Magma Golem, ~1.35x W11)
  [
    { kind: 'magma_golem', count: 1, interval: 2.2, hpScale: 7.6 },
    { kind: 'shield_knight', count: 8, interval: 0.78, hpScale: 2.8 },
    { kind: 'imp', count: 9, interval: 0.62, hpScale: 2.8 },
  ],

  // ==================== ACT III (Waves 13..18) ====================
  // Wave 13 (~1.35x W12)
  [
    { kind: 'imp', count: 13, interval: 0.56, hpScale: 4.45 },
    { kind: 'shield_knight', count: 12, interval: 0.68, hpScale: 4.45 },
    { kind: 'slime', count: 10, interval: 0.52, hpScale: 4.45 },
  ],
  // Wave 14 (~1.35x W13)
  [
    { kind: 'stone_golem', count: 2, interval: 1.9, hpScale: 6.1 },
    { kind: 'slime', count: 12, interval: 0.5, hpScale: 5.15 },
    { kind: 'shield_knight', count: 12, interval: 0.64, hpScale: 5.15 },
  ],
  // Wave 15 (Twin Ancient Golems, ~1.35x W14)
  [
    { kind: 'stone_golem', count: 2, interval: 1.9, hpScale: 8.3 },
    { kind: 'imp', count: 14, interval: 0.52, hpScale: 5.8 },
    { kind: 'shield_knight', count: 12, interval: 0.62, hpScale: 5.8 },
  ],
  // Wave 16 (~1.35x W15)
  [
    { kind: 'imp', count: 15, interval: 0.48, hpScale: 7.98 },
    { kind: 'shield_knight', count: 14, interval: 0.58, hpScale: 7.98 },
    { kind: 'slime', count: 12, interval: 0.46, hpScale: 7.98 },
    { kind: 'stone_golem', count: 1, interval: 1.8, hpScale: 10.25 },
  ],
  // Wave 17 (~1.35x W16)
  [
    { kind: 'stone_golem', count: 2, interval: 1.8, hpScale: 12.5 },
    { kind: 'imp', count: 16, interval: 0.46, hpScale: 9.5 },
    { kind: 'shield_knight', count: 15, interval: 0.56, hpScale: 9.5 },
  ],
  // Wave 18 (Final Boss: Colossus of the Shattered Core, ~1.40x W17)
  [
    { kind: 'stone_golem', count: 2, interval: 2.0, hpScale: 13.4 },
    { kind: 'shield_knight', count: 14, interval: 0.6, hpScale: 9.3 },
    { kind: 'imp', count: 16, interval: 0.48, hpScale: 9.3 },
    { kind: 'magma_golem', count: 1, interval: 2.6, hpScale: 31.5 },
  ],
];

export const WAVES = WAVES_18;

export const MICRO_QUESTS: readonly MicroQuestDef[] = [
  { id: 'wing_r3', title: '🎯 Эволюция: собери Крылатого Стража III ◆', rewardGold: 35 },
  { id: 'altar_lv2', title: '🎯 Мастер Алтаря: прокачай Алтарь до Ур. II', rewardGold: 40 },
  { id: 'titan_r7', title: '🎯 Легенда: пробуди любого Титана VII ✦', rewardGold: 100 },
];
