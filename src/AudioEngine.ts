import { GAME_WIDTH } from './constants';
import { Storage } from './Storage';

export type MusicTrackKey = 'amb_arena_loop' | 'amb_arena_waterfall' | 'bgm_boss_loop';

export type SfxKey =
  | 'sfx_tile_swap'
  | 'sfx_match_mana_whoosh'
  | 'sfx_booster_create'
  | 'sfx_board_cascade'
  | 'sfx_ice_shatter'
  | 'sfx_egg_crack'
  | 'sfx_dragon_hatch'
  | 'sfx_guardian_aura_chord'
  | 'sfx_summon_pop'
  | 'sfx_guardian_drag'
  | 'sfx_guardian_place'
  | 'sfx_merge_evolve'
  | 'sfx_fireball_cast'
  | 'sfx_explosion_impact'
  | 'sfx_water_splash'
  | 'sfx_water_torrent'
  | 'sfx_frost_breath'
  | 'sfx_chain_lightning'
  | 'sfx_boss_horn'
  | 'sfx_fireworks'
  | 'sfx_victory_fanfare';

export type SoundKey = MusicTrackKey | SfxKey;

export const ALL_SOUND_KEYS: SoundKey[] = [
  'amb_arena_loop',
  'amb_arena_waterfall',
  'bgm_boss_loop',
  'sfx_tile_swap',
  'sfx_match_mana_whoosh',
  'sfx_booster_create',
  'sfx_board_cascade',
  'sfx_ice_shatter',
  'sfx_egg_crack',
  'sfx_dragon_hatch',
  'sfx_guardian_aura_chord',
  'sfx_summon_pop',
  'sfx_guardian_drag',
  'sfx_guardian_place',
  'sfx_merge_evolve',
  'sfx_fireball_cast',
  'sfx_explosion_impact',
  'sfx_water_splash',
  'sfx_water_torrent',
  'sfx_frost_breath',
  'sfx_chain_lightning',
  'sfx_boss_horn',
  'sfx_fireworks',
  'sfx_victory_fanfare',
];

export interface SfxOptions {
  volume?: number;
  playbackRate?: number;
  pitchJitter?: number;
  pan?: number;
  x?: number;
  cooldownMs?: number;
}

const DEFAULT_JITTER_KEYS = new Set<SoundKey>([
  'sfx_fireball_cast',
  'sfx_explosion_impact',
  'sfx_water_splash',
  'sfx_tile_swap',
  'sfx_fireworks',
]);

interface ActiveLoop {
  key: MusicTrackKey;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;

  private rawBuffers = new Map<SoundKey, ArrayBuffer>();
  private buffers = new Map<SoundKey, AudioBuffer>();
  private lastPlayedAt = new Map<SoundKey, number>();

  private activeLoop: ActiveLoop | null = null;
  private desiredTrack: MusicTrackKey | null = 'amb_arena_loop';
  private unlocked = false;
  private preloaded = false;

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();

    // Master limiter / compressor to prevent clipping during dense combat
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.setValueAtTime(-12, this.ctx.currentTime);
    this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
    this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
    this.compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
    this.compressor.release.setValueAtTime(0.15, this.ctx.currentTime);
    this.compressor.connect(this.ctx.destination);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.setValueAtTime(Storage.musicEnabled ? 0.55 : 0, this.ctx.currentTime);
    this.musicBus.connect(this.compressor);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.setValueAtTime(Storage.sfxEnabled ? 0.85 : 0, this.ctx.currentTime);
    this.sfxBus.connect(this.compressor);

    return this.ctx;
  }

  /**
   * Parallel preload of all 24 MP3 assets from public/assets/audio/.
   */
  async preloadAll(): Promise<void> {
    if (this.preloaded) return;
    this.preloaded = true;
    const ctx = this.ensureContext();

    const baseUrl = import.meta.env.BASE_URL || '/';
    await Promise.allSettled(
      ALL_SOUND_KEYS.map(async (key) => {
        const res = await fetch(`${baseUrl}assets/audio/${key}.mp3`);
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${key}.mp3`);
        const arr = await res.arrayBuffer();
        if (ctx) {
          try {
            const decoded = await ctx.decodeAudioData(arr.slice(0));
            this.buffers.set(key, decoded);
            return;
          } catch {
            // Keep raw buffer to retry decode after user gesture unlock
          }
        }
        this.rawBuffers.set(key, arr);
      })
    );
  }

  private async decodePendingBuffers(): Promise<void> {
    if (!this.ctx || this.rawBuffers.size === 0) return;
    const entries = Array.from(this.rawBuffers.entries());
    this.rawBuffers.clear();
    await Promise.allSettled(
      entries.map(async ([key, arr]) => {
        if (!this.ctx || this.buffers.has(key)) return;
        const decoded = await this.ctx.decodeAudioData(arr.slice(0));
        this.buffers.set(key, decoded);
      })
    );
  }

  /**
   * Unlocks Web Audio on first pointerdown/touchstart and fades in ambient arena loop.
   */
  unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const finishUnlock = () => {
      this.unlocked = true;
      this.decodePendingBuffers().then(() => {
        if (this.desiredTrack && !this.activeLoop) {
          this.switchMusic(this.desiredTrack, 0.8);
        }
      });
    };

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(finishUnlock)
        .catch(() => {});
    } else if (!this.unlocked) {
      finishUnlock();
    } else if (this.desiredTrack && !this.activeLoop) {
      this.switchMusic(this.desiredTrack, 0.8);
    }
  }

  get musicEnabled(): boolean {
    return Storage.musicEnabled;
  }

  setMusicEnabled(enabled: boolean): void {
    Storage.musicEnabled = enabled;
    if (this.ctx && this.musicBus) {
      const now = this.ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setValueAtTime(this.musicBus.gain.value, now);
      this.musicBus.gain.linearRampToValueAtTime(enabled ? 0.55 : 0, now + 0.15);
    }
  }

  get sfxEnabled(): boolean {
    return Storage.sfxEnabled;
  }

  setSfxEnabled(enabled: boolean): void {
    Storage.sfxEnabled = enabled;
    if (this.ctx && this.sfxBus) {
      const now = this.ctx.currentTime;
      this.sfxBus.gain.cancelScheduledValues(now);
      this.sfxBus.gain.setValueAtTime(enabled ? 0.85 : 0, now);
    }
  }

  /**
   * Smoothly crossfades background loop tracks over `fadeSec` (default 1.0s).
   */
  switchMusic(track: MusicTrackKey, fadeSec = 1.0): void {
    this.desiredTrack = track;
    if (!this.ctx || !this.musicBus || !this.unlocked) return;
    if (this.activeLoop?.key === track) return;

    const buffer = this.buffers.get(track);
    if (!buffer) return;

    const now = this.ctx.currentTime;

    // Fade out previous loop
    if (this.activeLoop) {
      const old = this.activeLoop;
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueAtTime(old.gain.gain.value, now);
      old.gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
      try {
        old.source.stop(now + fadeSec + 0.05);
      } catch {
        // Already stopped
      }
      this.activeLoop = null;
    }

    // Fade in new loop
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(1.0, now + fadeSec);

    source.connect(gain).connect(this.musicBus);
    source.start(now);

    this.activeLoop = { key: track, source, gain };
  }

  /**
   * Plays a decoded SFX sample with polyphony, stereo panning, pitch jitter, and cooldown anti-clipping.
   */
  playSfx(key: SfxKey, options: SfxOptions = {}): void {
    if (!Storage.sfxEnabled) return;
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;

    const buffer = this.buffers.get(key);
    if (!buffer) return;

    const cooldownMs = options.cooldownMs ?? 55;
    const nowMs = performance.now();
    const prevMs = this.lastPlayedAt.get(key) ?? 0;
    if (nowMs - prevMs < cooldownMs) return;
    this.lastPlayedAt.set(key, nowMs);

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    let rate = options.playbackRate ?? 1.0;
    const jitter = options.pitchJitter ?? (DEFAULT_JITTER_KEYS.has(key) ? 0.055 : 0);
    if (jitter > 0) {
      // Natural variation roughly 0.95..1.06 around base rate
      rate *= 1.0 + (Math.random() * 2 - 1) * jitter;
    }
    source.playbackRate.setValueAtTime(Math.max(0.5, Math.min(2.0, rate)), this.ctx.currentTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(options.volume ?? 0.85, this.ctx.currentTime);

    let pan = options.pan;
    if (pan === undefined && options.x !== undefined) {
      pan = Math.max(-0.6, Math.min(0.6, (options.x / GAME_WIDTH) * 1.2 - 0.6));
    }

    if (pan !== undefined && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), this.ctx.currentTime);
      source.connect(panner).connect(gain).connect(this.sfxBus);
    } else {
      source.connect(gain).connect(this.sfxBus);
    }

    source.start();
  }
}

export const audioEngine = new AudioEngine();
