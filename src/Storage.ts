const STORAGE_KEY = 'elemental_guardians_save_v1';

interface SaveData {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  bestWave: number;
  victories: number;
}

const DEFAULT_SAVE: SaveData = {
  musicEnabled: true,
  sfxEnabled: true,
  bestWave: 1,
  victories: 0,
};

class GameStorage {
  private data: SaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SAVE };
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return {
        musicEnabled: parsed.musicEnabled ?? true,
        sfxEnabled: parsed.sfxEnabled ?? true,
        bestWave: typeof parsed.bestWave === 'number' ? parsed.bestWave : 1,
        victories: typeof parsed.victories === 'number' ? parsed.victories : 0,
      };
    } catch {
      return { ...DEFAULT_SAVE };
    }
  }

  private persist(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }

  get musicEnabled(): boolean {
    return this.data.musicEnabled;
  }

  set musicEnabled(val: boolean) {
    this.data.musicEnabled = val;
    this.persist();
  }

  get sfxEnabled(): boolean {
    return this.data.sfxEnabled;
  }

  set sfxEnabled(val: boolean) {
    this.data.sfxEnabled = val;
    this.persist();
  }

  get bestWave(): number {
    return this.data.bestWave;
  }

  recordWave(waveNumber: number): void {
    if (waveNumber > this.data.bestWave) {
      this.data.bestWave = waveNumber;
      this.persist();
    }
  }

  recordVictory(): void {
    this.data.victories += 1;
    this.data.bestWave = 10;
    this.persist();
  }
}

export const Storage = new GameStorage();
