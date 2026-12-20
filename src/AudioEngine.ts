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
  private lastUiPopAt = 0;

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

  private createPannedSfxTarget(
    ctx: AudioContext,
    sfxBus: GainNode,
    x?: number
  ): { target: AudioNode; panner: StereoPannerNode | null } {
    if (x !== undefined && Number.isFinite(x) && typeof ctx.createStereoPanner === 'function') {
      const pan = Math.max(-0.6, Math.min(0.6, (x / GAME_WIDTH) * 1.2 - 0.6));
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, ctx.currentTime);
      panner.connect(sfxBus);
      return { target: panner, panner };
    }
    return { target: sfxBus, panner: null };
  }

  private scheduleSynthTone(
    ctx: AudioContext,
    target: AudioNode,
    type: OscillatorType,
    startFreq: number,
    endFreq: number | null,
    freqRampDuration: number,
    startTime: number,
    attackSec: number,
    peakGain: number,
    totalDuration: number,
    onDone?: () => void
  ): void {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== null && endFreq > 0 && freqRampDuration > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + freqRampDuration);
    }

    const gain = ctx.createGain();
    const safeAttack = Math.max(0.004, Math.min(attackSec, totalDuration * 0.5));
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + safeAttack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + totalDuration);

    osc.connect(gain).connect(target);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
      onDone?.();
    };
    osc.start(startTime);
    osc.stop(startTime + totalDuration + 0.02);
  }

  /**
   * Procedural Titan Rank VII awakening fanfare: 95 -> 38 Hz sub-bass drop + 4-voice crystal chord.
   */
  playTitanAwakeningSynth(x?: number): void {
    if (!Storage.sfxEnabled) return;
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const { target, panner } = this.createPannedSfxTarget(ctx, this.sfxBus, x);

    const chordFreqs = [523.25, 659.25, 783.99, 1046.5];
    let pending = 1 + chordFreqs.length * 2;
    const releasePanner = () => {
      pending -= 1;
      if (pending <= 0 && panner) {
        try {
          panner.disconnect();
        } catch {
          // Ignore already-disconnected panner
        }
      }
    };

    // Sub-bass drop: sine 95 -> 38 Hz over 0.55s
    this.scheduleSynthTone(ctx, target, 'sine', 95, 38, 0.55, now, 0.025, 0.42, 0.6, releasePanner);

    // 4-voice major crystal chord with staggered shimmer overtones
    chordFreqs.forEach((freq, i) => {
      const t0 = now + 0.03 + i * 0.03;
      this.scheduleSynthTone(ctx, target, 'triangle', freq, null, 0, t0, 0.035, 0.13, 0.95, releasePanner);
      this.scheduleSynthTone(ctx, target, 'sine', freq * 2, null, 0, t0, 0.045, 0.045, 0.78, releasePanner);
    });
  }

  /**
   * Procedural ascending runic chord for Altar upgrade (Lv. 2 / Lv. 3) and Ascension Wave.
   */
  playAltarAscendSynth(level: 2 | 3, x?: number): void {
    if (!Storage.sfxEnabled) return;
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const { target, panner } = this.createPannedSfxTarget(ctx, this.sfxBus, x);

    const notes = level === 3 ? [440.0, 554.37, 659.25, 880.0, 1108.73] : [392.0, 493.88, 587.33, 783.99];
    const baseFreq = level === 3 ? 220.0 : 196.0;
    const stepSec = level === 3 ? 0.05 : 0.055;
    const baseDur = level === 3 ? 0.64 : 0.52;
    const peakGain = level === 3 ? 0.13 : 0.12;
    const shimmerCount = level === 3 ? notes.length : 1;

    let pending = 1 + notes.length + shimmerCount;
    const releasePanner = () => {
      pending -= 1;
      if (pending <= 0 && panner) {
        try {
          panner.disconnect();
        } catch {
          // Ignore already-disconnected panner
        }
      }
    };

    // Warm runic foundation tone
    this.scheduleSynthTone(ctx, target, 'sine', baseFreq, null, 0, now, 0.03, 0.18, 0.62, releasePanner);

    notes.forEach((freq, i) => {
      const t0 = now + i * stepSec;
      const isFinal = i === notes.length - 1;
      const dur = isFinal ? baseDur + 0.2 : baseDur;
      this.scheduleSynthTone(ctx, target, 'triangle', freq, null, 0, t0, 0.02, peakGain, dur, releasePanner);
      if (level === 3 || isFinal) {
        this.scheduleSynthTone(ctx, target, 'sine', freq * 2, null, 0, t0, 0.025, 0.045, dur * 0.85, releasePanner);
      }
    });
  }

  /**
   * Procedural 1..4 cascading bell chimes (880 -> 1318 Hz, 45ms step) for wave Interest bonus.
   */
  playInterestChime(chests: number, x?: number): void {
    if (!Storage.sfxEnabled) return;
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;
    if (!Number.isFinite(chests) || chests <= 0) return;

    const count = Math.max(1, Math.min(4, Math.floor(chests)));
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const { target, panner } = this.createPannedSfxTarget(ctx, this.sfxBus, x);

    const bellFreqs = [880, 987.77, 1174.66, 1318.51];
    let pending = count * 2;
    const releasePanner = () => {
      pending -= 1;
      if (pending <= 0 && panner) {
        try {
          panner.disconnect();
        } catch {
          // Ignore already-disconnected panner
        }
      }
    };

    for (let i = 0; i < count; i += 1) {
      const t0 = now + i * 0.045;
      const freq = bellFreqs[i];
      this.scheduleSynthTone(ctx, target, 'sine', freq, null, 0, t0, 0.008, 0.15, 0.34, releasePanner);
      this.scheduleSynthTone(ctx, target, 'sine', freq * 2, null, 0, t0, 0.006, 0.05, 0.22, releasePanner);
    }
  }

  /**
   * Procedural ascending crystal arpeggio chime whose pitch rises across combo counts 2..8.
   */
  playComboChime(comboCount: number, x?: number): void {
    if (!Storage.sfxEnabled) return;
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;
    if (!Number.isFinite(comboCount)) return;

    const clamped = Math.max(2, Math.min(8, Math.floor(comboCount)));
    const step = clamped - 2; // 0..6
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
    const notes = [scale[step], scale[step + 1], scale[step + 2]];

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const { target, panner } = this.createPannedSfxTarget(ctx, this.sfxBus, x);

    let pending = notes.length * 2;
    const releasePanner = () => {
      pending -= 1;
      if (pending <= 0 && panner) {
        try {
          panner.disconnect();
        } catch {
          // Ignore already-disconnected panner
        }
      }
    };

    notes.forEach((freq, i) => {
      const t0 = now + i * 0.038;
      const dur = i === notes.length - 1 ? 0.38 : 0.24;
      this.scheduleSynthTone(ctx, target, 'triangle', freq, null, 0, t0, 0.007, 0.12, dur, releasePanner);
      this.scheduleSynthTone(ctx, target, 'sine', freq * 2, null, 0, t0, 0.006, 0.048, dur * 0.82, releasePanner);
    });
  }

  /**
   * Soft tactile click-pop (~45-70ms) for buttons, quests, and drag pickup/drop.
   */
  playUiPopSynth(pitch = 1.0): void {
    if (!Storage.sfxEnabled) return;
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;

    const nowMs = performance.now();
    if (nowMs - this.lastUiPopAt < 25) return;
    this.lastUiPopAt = nowMs;

    const safePitch = Number.isFinite(pitch) ? Math.max(0.5, Math.min(2.0, pitch)) : 1.0;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const target = this.sfxBus;

    this.scheduleSynthTone(ctx, target, 'sine', 340 * safePitch, 680 * safePitch, 0.04, now, 0.004, 0.14, 0.06);
    this.scheduleSynthTone(
      ctx,
      target,
      'triangle',
      780 * safePitch,
      520 * safePitch,
      0.03,
      now,
      0.004,
      0.045,
      0.048
    );
  }

  /**
   * Short airy whoosh (~180ms) with smooth frequency sweep and filtered breath for Swap flight arcs.
   */
  playSwapWhooshSynth(x?: number): void {
    if (!Storage.sfxEnabled) return;
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const duration = 0.18;
    const { target, panner } = this.createPannedSfxTarget(ctx, this.sfxBus, x);

    let pending = 2;
    const releasePanner = () => {
      pending -= 1;
      if (pending <= 0 && panner) {
        try {
          panner.disconnect();
        } catch {
          // Ignore already-disconnected panner
        }
      }
    };

    // Soft airy harmonic sweep underneath the breath
    this.scheduleSynthTone(ctx, target, 'sine', 280, 740, duration * 0.85, now, 0.025, 0.065, duration, releasePanner);

    // Filtered noise breath sweep
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.6, now);
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1850, now + duration * 0.45);
    filter.frequency.exponentialRampToValueAtTime(620, now + duration);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(0.16, now + 0.045);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noiseSource.connect(filter).connect(noiseGain).connect(target);
    noiseSource.onended = () => {
      try {
        noiseSource.disconnect();
        filter.disconnect();
        noiseGain.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
      releasePanner();
    };
    noiseSource.start(now);
    noiseSource.stop(now + duration + 0.02);
  }

  /**
   * Joyful 3-note major fanfare arpeggio/chord (C5 -> E5 -> G5/C6) with warm shimmer for micro-quest completion.
   */
  playQuestCompleteSynth(): void {
    if (!Storage.sfxEnabled) return;
    if (!this.ctx || !this.sfxBus || this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const target = this.sfxBus;

    const sequence: Array<{ freq: number; delay: number; dur: number; peak: number; shimmer: boolean }> = [
      { freq: 523.25, delay: 0.0, dur: 0.34, peak: 0.14, shimmer: true },
      { freq: 659.25, delay: 0.095, dur: 0.36, peak: 0.14, shimmer: true },
      { freq: 783.99, delay: 0.19, dur: 0.62, peak: 0.13, shimmer: true },
      { freq: 1046.5, delay: 0.19, dur: 0.68, peak: 0.15, shimmer: true },
    ];

    for (const note of sequence) {
      const t0 = now + note.delay;
      this.scheduleSynthTone(ctx, target, 'triangle', note.freq, null, 0, t0, 0.015, note.peak, note.dur);
      if (note.shimmer) {
        this.scheduleSynthTone(
          ctx,
          target,
          'sine',
          note.freq * 2,
          null,
          0,
          t0,
          0.02,
          note.peak * 0.35,
          note.dur * 0.85
        );
      }
    }
  }
}

export const audioEngine = new AudioEngine();
