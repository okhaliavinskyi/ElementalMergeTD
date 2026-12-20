import type { DragonRank, TimeScale } from './types';

export const IDLE_TIMESCALE_DAMP: Record<TimeScale, number> = {
  1: 1.0,
  2: 1.12,
  3: 1.2,
};

export function getIdleStepDt(rawDt: number, timeScale: TimeScale, isCombatSlot: boolean): number {
  return Math.min(Math.max(0, rawDt), 0.05) * IDLE_TIMESCALE_DAMP[timeScale] * (isCombatSlot ? 1.0 : 0.88);
}

export interface RankIdleProfile {
  breathPeriod: number;
  breathAmpY: number;
  breathAmpX: number;
  hoverAmpY: number;
  orbitalSpeed: number;
  crownBobSpeed: number;
  crownBobAmp: number;
  astrolabeOuterSpeed: number;
  astrolabeInnerSpeed: number;
}

export function getRankIdleProfile(rank: DragonRank, isPrimordialAbsolute: boolean): RankIdleProfile {
  let breathPeriod: number;
  let breathAmpY: number;

  if (rank <= 2) {
    breathPeriod = 3.2;
    breathAmpY = 0.013;
  } else if (rank <= 4) {
    breathPeriod = 3.8;
    breathAmpY = 0.011;
  } else if (rank <= 6) {
    breathPeriod = 4.3;
    breathAmpY = 0.009;
  } else {
    breathPeriod = 4.8;
    breathAmpY = 0.008;
  }

  let orbitalSpeed = 0.85;
  if (rank === 6) orbitalSpeed = 0.95;
  else if (rank === 7) orbitalSpeed = 1.05;

  return {
    breathPeriod,
    breathAmpY,
    breathAmpX: -0.55 * breathAmpY,
    hoverAmpY: rank === 7 && isPrimordialAbsolute ? 1.8 : 0,
    orbitalSpeed,
    crownBobSpeed: 1.7,
    crownBobAmp: 2.5,
    astrolabeOuterSpeed: 0.45,
    astrolabeInnerSpeed: -0.62,
  };
}

/**
 * Evaluates a calm breath curve in [0, 1]:
 * - [0.00, 0.38): exhale rest (0)
 * - [0.38, 0.70): inhale cosine eased with power 1.35
 * - [0.70, 1.00): exhale cosine eased with power 1.35
 */
export function evaluateBreathWave(idleClock: number, idleOffset: number, period: number): number {
  const safePeriod = period > 0 ? period : 3.2;
  const u = ((((idleClock + idleOffset) % safePeriod) + safePeriod) % safePeriod) / safePeriod;

  if (u < 0.38) {
    return 0;
  }
  if (u < 0.7) {
    const val = 0.5 - 0.5 * Math.cos(((u - 0.38) / 0.32) * Math.PI);
    return Math.pow(val, 1.35);
  }
  const val = 0.5 + 0.5 * Math.cos(((u - 0.7) / 0.3) * Math.PI);
  return Math.pow(val, 1.35);
}

/**
 * 3-breath macro cycle (9.6s at period = 3.2s) for T1 hatchlings (`4x3` frames 0..3).
 * Frame 2 is a brief curious perk-up on the 3rd breath; frame 3 is blink.
 */
export function resolveT1IdleFrame(
  idleClock: number,
  idleOffset: number,
  blinkRemaining: number
): number {
  const period = 3.2;
  const macro = period * 3;
  const totalU = ((((idleClock + idleOffset) % macro) + macro) % macro) / period;
  const cycleIdx = Math.floor(totalU);
  const u = totalU - cycleIdx;
  const wave = evaluateBreathWave(idleClock, idleOffset, period);

  if (cycleIdx === 2) {
    let frame = 0;
    if (u < 0.3) frame = 0;
    else if (u < 0.54) frame = 1;
    else if (u < 0.7) frame = 2;
    else if (u < 0.88) frame = 1;
    else frame = 0;

    if (blinkRemaining > 0 && frame !== 2) return 3;
    return frame;
  }

  if (blinkRemaining > 0) return 3;
  return wave >= 0.42 ? 1 : 0;
}

/**
 * 3-breath macro cycle for dedicated T2+ dragons (`6x3` frames 0..5).
 * Frame 2 is a brief regal wing-flare on the 3rd breath; frame 5 is blink when available.
 */
export function resolveT2IdleFrame(
  idleClock: number,
  idleOffset: number,
  blinkRemaining: number,
  hasBlinkFrame5: boolean,
  period: number
): number {
  const safePeriod = period > 0 ? period : 3.8;
  const macro = safePeriod * 3;
  const totalU = ((((idleClock + idleOffset) % macro) + macro) % macro) / safePeriod;
  const cycleIdx = Math.floor(totalU);
  const u = totalU - cycleIdx;
  const wave = evaluateBreathWave(idleClock, idleOffset, safePeriod);

  if (cycleIdx === 2) {
    let frame = 0;
    if (u < 0.34) frame = 0;
    else if (u < 0.52) frame = 1;
    else if (u < 0.67) frame = 2;
    else if (u < 0.85) frame = 3;
    else frame = 0;

    if (hasBlinkFrame5 && blinkRemaining > 0 && frame !== 2) return 5;
    return frame;
  }

  if (hasBlinkFrame5 && blinkRemaining > 0) return 5;
  if (u < 0.38) return 0;
  if (u < 0.72) return wave >= 0.48 ? 1 : 0;
  if (u < 0.9) return 3;
  return 0;
}

/**
 * 3-breath macro cycle for hybrids backed by `mergesAnim` (`frames 15, 16, 17`).
 * Frame 16 is a brief calm weight shift on the 3rd breath.
 */
export function resolveHybridMergeIdleFrame(
  idleClock: number,
  idleOffset: number,
  period: number
): number {
  const safePeriod = period > 0 ? period : 4.0;
  const macro = safePeriod * 3;
  const totalU = ((((idleClock + idleOffset) % macro) + macro) % macro) / safePeriod;
  const cycleIdx = Math.floor(totalU);
  const u = totalU - cycleIdx;
  const wave = evaluateBreathWave(idleClock, idleOffset, safePeriod);

  if (cycleIdx === 2 && u >= 0.54 && u < 0.65) return 16;
  return wave >= 0.52 ? 17 : 15;
}

/**
 * Idle frame helper for the Codex preview cards.
 */
export function resolveCodexIdleFrame(
  totalTime: number,
  isHybridMergeFallback: boolean,
  seedOffset = 0
): number {
  if (isHybridMergeFallback) {
    return resolveHybridMergeIdleFrame(totalTime, seedOffset, 4.0);
  }
  return resolveT2IdleFrame(totalTime, seedOffset, 0, false, 4.0);
}

export interface BlinkUpdateResult {
  blinkTimer: number;
  blinkRemaining: number;
  doubleBlinkQueued: boolean;
}

/**
 * Advances blink timer state with an 18% chance of a natural double-blink.
 * While `doubleBlinkQueued` is true across the first blink and the 0.15s open gap,
 * the second blink clears `doubleBlinkQueued = false` so it never loops indefinitely.
 */
export function nextBlinkState(
  blinkTimer: number,
  blinkRemaining: number,
  rawDt: number,
  doubleBlinkQueued: boolean,
  blinkDur = 0.14
): BlinkUpdateResult {
  const dt = Math.min(Math.max(0, rawDt), 0.05);

  if (blinkRemaining > 0) {
    const nextRem = Math.max(0, blinkRemaining - dt);
    if (nextRem === 0) {
      if (doubleBlinkQueued) {
        return { blinkTimer: 0.15, blinkRemaining: 0, doubleBlinkQueued: true };
      }
      return {
        blinkTimer: 3.8 + Math.random() * 3.0,
        blinkRemaining: 0,
        doubleBlinkQueued: false,
      };
    }
    return { blinkTimer, blinkRemaining: nextRem, doubleBlinkQueued };
  }

  const nextTimer = blinkTimer - dt;
  if (nextTimer <= 0) {
    if (doubleBlinkQueued) {
      return { blinkTimer: 0, blinkRemaining: 0.13, doubleBlinkQueued: false };
    }
    const queueDouble = Math.random() < 0.18;
    return {
      blinkTimer: 0,
      blinkRemaining: queueDouble ? 0.13 : blinkDur,
      doubleBlinkQueued: queueDouble,
    };
  }

  return { blinkTimer: nextTimer, blinkRemaining: 0, doubleBlinkQueued };
}
