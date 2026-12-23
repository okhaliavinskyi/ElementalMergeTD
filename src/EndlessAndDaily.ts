import { WAVES } from './constants';
import { ElementType, MutatorId, WaveEntry } from './types';

const ALL_ELEMENTS: readonly ElementType[] = ['fire', 'water', 'nature', 'light', 'dark'];
const DAILY_MUTATORS: readonly MutatorId[] = ['fragile_gate', 'mana_inflation', 'twin_eclipse'];

const DAILY_TITLES_RU: Record<ElementType, readonly string[]> = {
  fire: ['Пепельный Шторм', 'Кузня Игниса', 'Багровый Рассвет'],
  water: ['Прилив Бездны', 'Ледяной Хребет', 'Шторм Борея'],
  nature: ['Гнев Древней Рощи', 'Изумрудная Чаща', 'Корни Иггдрасиля'],
  light: ['Зенит Архимага', 'Солнечный Разлом', 'Лучи Гелиоса'],
  dark: ['Ночь Затмения', 'Зов Пустоты', 'Печать Эреба'],
};

/**
 * Returns wave spawn entries for both story waves (1..18) and Endless waves (19+).
 * Endless waves cycle Vanguard -> Siege -> Cataclysm Boss every 3 waves with smooth exponential scaling.
 */
export function getWaveEntries(waveIndex: number): WaveEntry[] {
  if (waveIndex < WAVES.length) {
    return WAVES[waveIndex];
  }

  const extra = waveIndex - WAVES.length + 1; // 1 for Wave 19, 2 for Wave 20, ...
  const baseScale = 112.0 * Math.pow(1.24, extra);
  const eliteScale = 150.0 * Math.pow(1.24, extra);
  const bossScale = 270.0 * Math.pow(1.24, extra);
  const intervalTighten = Math.max(0.55, Math.pow(0.97, extra));

  const phase = extra % 3;
  if (phase === 1) {
    // Vanguard Surge (W19, W22, W25...) — high-HP fast pack with extra golems for monotonic ramp
    const vanguardScale = Number((baseScale * 1.12).toFixed(2));
    const vanguardElite = Number((eliteScale * 1.3).toFixed(2));
    return [
      { kind: 'imp', count: Math.min(28, 18 + Math.floor(extra / 2)), interval: Number((0.46 * intervalTighten).toFixed(2)), hpScale: vanguardScale },
      { kind: 'shield_knight', count: Math.min(24, 15 + Math.floor(extra / 2)), interval: Number((0.58 * intervalTighten).toFixed(2)), hpScale: vanguardScale },
      { kind: 'stone_golem', count: 2 + Math.floor(extra / 3), interval: 1.9, hpScale: vanguardElite },
    ];
  }

  if (phase === 2) {
    // Siege Wave (W20, W23, W26...)
    const siegeScale = Number((baseScale * 0.96).toFixed(2));
    const siegeElite = Number((eliteScale * 0.98).toFixed(2));
    const siegeBoss = Number((bossScale * 0.85).toFixed(2));
    return [
      { kind: 'slime', count: Math.min(28, 18 + Math.floor(extra / 2)), interval: Number((0.44 * intervalTighten).toFixed(2)), hpScale: siegeScale },
      { kind: 'shield_knight', count: Math.min(26, 16 + Math.floor(extra / 2)), interval: Number((0.56 * intervalTighten).toFixed(2)), hpScale: siegeScale },
      { kind: 'stone_golem', count: 2 + Math.floor(extra / 6), interval: 2.0, hpScale: siegeElite },
      { kind: 'magma_golem', count: 1 + Math.floor(extra / 9), interval: 2.6, hpScale: siegeBoss },
    ];
  }

  // Cataclysm Boss Wave (W21, W24, W27...)
  const catScale = Number((baseScale * 0.82).toFixed(2));
  const catElite = Number((eliteScale * 0.84).toFixed(2));
  const catBoss = Number((bossScale * 0.72).toFixed(2));
  return [
    { kind: 'stone_golem', count: 2 + Math.floor(extra / 6), interval: 1.9, hpScale: catElite },
    { kind: 'shield_knight', count: Math.min(26, 16 + Math.floor(extra / 2)), interval: Number((0.55 * intervalTighten).toFixed(2)), hpScale: catScale },
    { kind: 'imp', count: Math.min(28, 18 + Math.floor(extra / 2)), interval: Number((0.44 * intervalTighten).toFixed(2)), hpScale: catScale },
    { kind: 'magma_golem', count: 2 + Math.floor(extra / 6), interval: 2.5, hpScale: catBoss },
  ];
}

/** Deterministic PRNG (Mulberry32) returning floats in [0, 1). */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function hashStringFNV1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export interface DailyChallengeConfig {
  dateKey: string;
  seed: number;
  titleRu: string;
  starterElement: ElementType;
  dailyMutator: MutatorId;
  baseHp: number;
}

export function getDailyChallengeConfig(dateKey = getTodayDateKey()): DailyChallengeConfig {
  const seed = hashStringFNV1a(`elemental-guardians-daily:${dateKey}`);
  const starterElement = ALL_ELEMENTS[seed % ALL_ELEMENTS.length];
  const dailyMutator = DAILY_MUTATORS[(seed >>> 5) % DAILY_MUTATORS.length];
  const titles = DAILY_TITLES_RU[starterElement];
  const titleRu = titles[(seed >>> 9) % titles.length];
  const baseHp = dailyMutator === 'fragile_gate' ? 5 : 15;
  return {
    dateKey,
    seed,
    titleRu,
    starterElement,
    dailyMutator,
    baseHp,
  };
}
