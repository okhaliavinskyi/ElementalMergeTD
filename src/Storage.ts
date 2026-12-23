import type { GameMode } from './types';

const STORAGE_KEY = 'elemental_guardians_save_v1';
const MAX_WAVE = 18;

export type HardRank = 'none' | 'C' | 'B' | 'A' | 'S';

export interface RunResultInput {
  mode: 'casual' | 'hard';
  waveReached: number;
  victory: boolean;
  score?: number;
  rank?: HardRank;
}

export interface SaveDataV3 {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  bestWaveCasual: number;
  bestWaveHard: number;
  victoriesCasual: number;
  victoriesHard: number;
  bestHardScore: number;
  bestHardRank: HardRank;
  unlockedTitans: string[];
  unlockedMutators: boolean;
  ftueCompleted: boolean;
  totalMerges: number;
  totalRuns: number;
  bestReactionCombo: number;
  bestEndlessWaveCasual: number;
  bestEndlessWaveHard: number;
  dailyBestDate: string;
  dailyBestWave: number;
  dailyBestScore: number;
  autoMergeEnabled: boolean;
  citadelBestWave: number;
  citadelMaxLevel: number;
  citadelBestScore: number;
  citadelVictories: number;
  citadelDiscoveredLevels: number[];
}

const HARD_RANK_ORDER: Record<HardRank, number> = {
  none: 0,
  C: 1,
  B: 2,
  A: 3,
  S: 4,
};

function isValidHardRank(value: unknown): value is HardRank {
  return value === 'none' || value === 'C' || value === 'B' || value === 'A' || value === 'S';
}

function clampWave(value: unknown, fallback = 1): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(1, Math.min(MAX_WAVE, Math.floor(value)));
}

function sanitizeCount(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, Math.floor(value));
}

function sanitizeScore(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, Math.round(value));
}

function sanitizeUnlockedTitans(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

function sanitizeCitadelLevels(value: unknown): number[] {
  const seen = new Set<number>([1]);
  if (Array.isArray(value)) {
    for (const entry of value) {
      if (typeof entry !== 'number' || !Number.isFinite(entry)) continue;
      const lvl = Math.max(1, Math.min(15, Math.floor(entry)));
      seen.add(lvl);
    }
  }
  return Array.from(seen).sort((a, b) => a - b);
}

function createDefaultSave(): SaveDataV3 {
  return {
    musicEnabled: true,
    sfxEnabled: true,
    bestWaveCasual: 1,
    bestWaveHard: 1,
    victoriesCasual: 0,
    victoriesHard: 0,
    bestHardScore: 0,
    bestHardRank: 'none',
    unlockedTitans: [],
    unlockedMutators: false,
    ftueCompleted: false,
    totalMerges: 0,
    totalRuns: 0,
    bestReactionCombo: 0,
    bestEndlessWaveCasual: 0,
    bestEndlessWaveHard: 0,
    dailyBestDate: '',
    dailyBestWave: 0,
    dailyBestScore: 0,
    autoMergeEnabled: false,
    citadelBestWave: 1,
    citadelMaxLevel: 1,
    citadelBestScore: 0,
    citadelVictories: 0,
    citadelDiscoveredLevels: [1],
  };
}

class GameStorage {
  private data: SaveDataV3;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveDataV3 {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return createDefaultSave();
      }
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultSave();

      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return createDefaultSave();
      }

      const rec = parsed as Record<string, unknown>;
      const hasBestWaveCasual = typeof rec.bestWaveCasual === 'number' && Number.isFinite(rec.bestWaveCasual);
      const hasVictoriesCasual = typeof rec.victoriesCasual === 'number' && Number.isFinite(rec.victoriesCasual);

      const bestWaveCasual = hasBestWaveCasual
        ? clampWave(rec.bestWaveCasual, 1)
        : clampWave(rec.bestWave, 1);

      const victoriesCasual = hasVictoriesCasual
        ? sanitizeCount(rec.victoriesCasual, 0)
        : sanitizeCount(rec.victories, 0);

      const victoriesHard = sanitizeCount(rec.victoriesHard, 0);

      return {
        musicEnabled: typeof rec.musicEnabled === 'boolean' ? rec.musicEnabled : true,
        sfxEnabled: typeof rec.sfxEnabled === 'boolean' ? rec.sfxEnabled : true,
        bestWaveCasual,
        bestWaveHard: clampWave(rec.bestWaveHard, 1),
        victoriesCasual,
        victoriesHard,
        bestHardScore: sanitizeScore(rec.bestHardScore, 0),
        bestHardRank: isValidHardRank(rec.bestHardRank) ? rec.bestHardRank : 'none',
        unlockedTitans: sanitizeUnlockedTitans(rec.unlockedTitans),
        unlockedMutators: typeof rec.unlockedMutators === 'boolean' ? rec.unlockedMutators : victoriesHard > 0,
        ftueCompleted: typeof rec.ftueCompleted === 'boolean' ? rec.ftueCompleted : false,
        totalMerges: sanitizeCount(rec.totalMerges, 0),
        totalRuns: sanitizeCount(rec.totalRuns, victoriesCasual + victoriesHard),
        bestReactionCombo: sanitizeCount(rec.bestReactionCombo, 0),
        bestEndlessWaveCasual: sanitizeCount(rec.bestEndlessWaveCasual, 0),
        bestEndlessWaveHard: sanitizeCount(rec.bestEndlessWaveHard, 0),
        dailyBestDate: typeof rec.dailyBestDate === 'string' ? rec.dailyBestDate : '',
        dailyBestWave: sanitizeCount(rec.dailyBestWave, 0),
        dailyBestScore: sanitizeScore(rec.dailyBestScore, 0),
        autoMergeEnabled: typeof rec.autoMergeEnabled === 'boolean' ? rec.autoMergeEnabled : false,
        citadelBestWave: Math.max(1, sanitizeCount(rec.citadelBestWave, 1)),
        citadelMaxLevel: Math.max(1, Math.min(15, sanitizeCount(rec.citadelMaxLevel, 1))),
        citadelBestScore: sanitizeScore(rec.citadelBestScore, 0),
        citadelVictories: sanitizeCount(rec.citadelVictories, 0),
        citadelDiscoveredLevels: sanitizeCitadelLevels(rec.citadelDiscoveredLevels),
      };
    } catch {
      return createDefaultSave();
    }
  }

  private persist(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }

  get musicEnabled(): boolean {
    return this.data.musicEnabled;
  }

  set musicEnabled(val: boolean) {
    this.data.musicEnabled = Boolean(val);
    this.persist();
  }

  get sfxEnabled(): boolean {
    return this.data.sfxEnabled;
  }

  set sfxEnabled(val: boolean) {
    this.data.sfxEnabled = Boolean(val);
    this.persist();
  }

  get bestWaveCasual(): number {
    return this.data.bestWaveCasual;
  }

  get bestWaveHard(): number {
    return this.data.bestWaveHard;
  }

  get victoriesCasual(): number {
    return this.data.victoriesCasual;
  }

  get victoriesHard(): number {
    return this.data.victoriesHard;
  }

  get bestHardScore(): number {
    return this.data.bestHardScore;
  }

  get bestHardRank(): HardRank {
    return this.data.bestHardRank;
  }

  get unlockedTitans(): string[] {
    return [...this.data.unlockedTitans];
  }

  get unlockedMutators(): boolean {
    return this.data.unlockedMutators;
  }

  get ftueCompleted(): boolean {
    return this.data.ftueCompleted;
  }

  get totalMerges(): number {
    return this.data.totalMerges;
  }

  get totalRuns(): number {
    return this.data.totalRuns;
  }

  get bestReactionCombo(): number {
    return this.data.bestReactionCombo;
  }

  get bestEndlessWaveCasual(): number {
    return this.data.bestEndlessWaveCasual;
  }

  get bestEndlessWaveHard(): number {
    return this.data.bestEndlessWaveHard;
  }

  get dailyBestDate(): string {
    return this.data.dailyBestDate;
  }

  get dailyBestWave(): number {
    return this.data.dailyBestWave;
  }

  get dailyBestScore(): number {
    return this.data.dailyBestScore;
  }

  get autoMergeEnabled(): boolean {
    return this.data.autoMergeEnabled;
  }

  set autoMergeEnabled(val: boolean) {
    this.data.autoMergeEnabled = Boolean(val);
    this.persist();
  }

  recordEndlessWave(mode: GameMode, waveNumber: number): void {
    if (!Number.isFinite(waveNumber)) return;
    const w = Math.max(0, Math.floor(waveNumber));
    let changed = false;
    if (mode === 'casual' && w > this.data.bestEndlessWaveCasual) {
      this.data.bestEndlessWaveCasual = w;
      changed = true;
    } else if (mode === 'hard' && w > this.data.bestEndlessWaveHard) {
      this.data.bestEndlessWaveHard = w;
      changed = true;
    }
    if (changed) {
      this.persist();
    }
  }

  recordDailyResult(dateKey: string, waveReached: number, score: number): void {
    if (!dateKey) return;
    const w = Math.max(1, Math.floor(Number.isFinite(waveReached) ? waveReached : 1));
    const s = sanitizeScore(score, 0);
    if (this.data.dailyBestDate !== dateKey) {
      this.data.dailyBestDate = dateKey;
      this.data.dailyBestWave = w;
      this.data.dailyBestScore = s;
      this.persist();
      return;
    }
    let changed = false;
    if (w > this.data.dailyBestWave) {
      this.data.dailyBestWave = w;
      changed = true;
    }
    if (s > this.data.dailyBestScore) {
      this.data.dailyBestScore = s;
      changed = true;
    }
    if (changed) {
      this.persist();
    }
  }

  markFtueCompleted(): void {
    if (!this.data.ftueCompleted) {
      this.data.ftueCompleted = true;
      this.persist();
    }
  }

  recordMerge(): void {
    this.data.totalMerges += 1;
    this.persist();
  }

  recordReactionCombo(combo: number): void {
    if (!Number.isFinite(combo)) return;
    const floored = Math.floor(combo);
    if (floored > this.data.bestReactionCombo) {
      this.data.bestReactionCombo = floored;
      this.persist();
    }
  }

  unlockTitan(id: string): boolean {
    if (typeof id !== 'string') return false;
    const normalized = id.trim();
    if (!normalized) return false;
    if (this.data.unlockedTitans.includes(normalized)) return false;
    this.data.unlockedTitans.push(normalized);
    this.persist();
    return true;
  }

  isTitanUnlocked(id: string): boolean {
    if (typeof id !== 'string') return false;
    const normalized = id.trim();
    return normalized.length > 0 && this.data.unlockedTitans.includes(normalized);
  }

  getUnlockedTitanCount(): number {
    return this.data.unlockedTitans.length;
  }

  recordRunResult(result: RunResultInput): void {
    const rawWave = Number.isFinite(result.waveReached) ? Math.floor(result.waveReached) : 1;
    const clampedWave = Math.max(1, Math.min(MAX_WAVE, result.victory ? MAX_WAVE : rawWave));
    this.data.totalRuns += 1;
    let changed = true;

    if (result.mode === 'casual') {
      if (clampedWave > this.data.bestWaveCasual) {
        this.data.bestWaveCasual = clampedWave;
        changed = true;
      }
      if (result.victory) {
        this.data.victoriesCasual += 1;
        this.data.bestWaveCasual = MAX_WAVE;
        changed = true;
      }
    } else if (result.mode === 'hard') {
      if (clampedWave > this.data.bestWaveHard) {
        this.data.bestWaveHard = clampedWave;
        changed = true;
      }
      if (result.victory) {
        this.data.victoriesHard += 1;
        this.data.bestWaveHard = MAX_WAVE;
        if (!this.data.unlockedMutators) {
          this.data.unlockedMutators = true;
        }
        changed = true;
      }
      if (typeof result.score === 'number' && Number.isFinite(result.score)) {
        const sanitizedScore = Math.max(0, Math.round(result.score));
        if (sanitizedScore > this.data.bestHardScore) {
          this.data.bestHardScore = sanitizedScore;
          changed = true;
        }
      }
      if (result.rank && isValidHardRank(result.rank)) {
        if (HARD_RANK_ORDER[result.rank] > HARD_RANK_ORDER[this.data.bestHardRank]) {
          this.data.bestHardRank = result.rank;
          changed = true;
        }
      }
    }

    if (changed) {
      this.persist();
    }
  }

  get bestWave(): number {
    return Math.min(MAX_WAVE, Math.max(this.data.bestWaveCasual, this.data.bestWaveHard));
  }

  recordWaveProgress(mode: GameMode, waveReached: number): void {
    if (!Number.isFinite(waveReached)) return;
    const clamped = clampWave(waveReached, 1);
    let changed = false;

    if (mode === 'casual') {
      if (clamped > this.data.bestWaveCasual) {
        this.data.bestWaveCasual = clamped;
        changed = true;
      }
    } else if (mode === 'hard') {
      if (clamped > this.data.bestWaveHard) {
        this.data.bestWaveHard = clamped;
        changed = true;
      }
    }

    if (changed) {
      this.persist();
    }
  }

  recordWave(waveNumber: number): void {
    if (!Number.isFinite(waveNumber)) return;
    const clamped = clampWave(waveNumber, 1);
    if (clamped > this.data.bestWaveCasual) {
      this.data.bestWaveCasual = clamped;
      this.persist();
    }
  }

  recordVictory(): void {
    this.data.victoriesCasual += 1;
    this.data.bestWaveCasual = MAX_WAVE;
    this.persist();
  }

  get citadelBestWave(): number {
    return this.data.citadelBestWave;
  }

  get citadelMaxLevel(): number {
    return this.data.citadelMaxLevel;
  }

  get citadelBestScore(): number {
    return this.data.citadelBestScore;
  }

  get citadelVictories(): number {
    return this.data.citadelVictories;
  }

  get citadelDiscoveredLevels(): number[] {
    return [...this.data.citadelDiscoveredLevels];
  }

  recordCitadelLevel(level: number): boolean {
    if (!Number.isFinite(level)) return false;
    const clamped = Math.max(1, Math.min(15, Math.floor(level)));
    let changed = false;
    let isNew = false;
    if (clamped > this.data.citadelMaxLevel) {
      this.data.citadelMaxLevel = clamped;
      changed = true;
    }
    if (!this.data.citadelDiscoveredLevels.includes(clamped)) {
      this.data.citadelDiscoveredLevels.push(clamped);
      this.data.citadelDiscoveredLevels.sort((a, b) => a - b);
      changed = true;
      isNew = true;
    }
    if (changed) {
      this.persist();
    }
    return isNew;
  }

  recordCitadelRun(input: {
    waveReached: number;
    maxLevel: number;
    score: number;
    victory: boolean;
  }): void {
    const wave = Math.max(1, Math.floor(Number.isFinite(input.waveReached) ? input.waveReached : 1));
    const lvl = Math.max(1, Math.min(15, Math.floor(Number.isFinite(input.maxLevel) ? input.maxLevel : 1)));
    const score = sanitizeScore(input.score, 0);
    let changed = false;

    if (wave > this.data.citadelBestWave) {
      this.data.citadelBestWave = wave;
      changed = true;
    }
    if (lvl > this.data.citadelMaxLevel) {
      this.data.citadelMaxLevel = lvl;
      changed = true;
    }
    if (!this.data.citadelDiscoveredLevels.includes(lvl)) {
      this.data.citadelDiscoveredLevels.push(lvl);
      this.data.citadelDiscoveredLevels.sort((a, b) => a - b);
      changed = true;
    }
    if (score > this.data.citadelBestScore) {
      this.data.citadelBestScore = score;
      changed = true;
    }
    if (input.victory) {
      this.data.citadelVictories += 1;
      changed = true;
    }
    if (changed) {
      this.persist();
    }
  }
}

export const Storage = new GameStorage();
