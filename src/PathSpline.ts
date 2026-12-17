import { ENEMY_PATH_FULL_UV, GAME_HEIGHT, GAME_WIDTH } from './constants';
import { Vec2 } from './types';

export class PathSpline {
  private samples: Vec2[] = [];
  private distances: number[] = [];
  public totalLength = 0;

  constructor() {
    const pts = ENEMY_PATH_FULL_UV.map((uv) => ({
      x: uv.x * GAME_WIDTH,
      y: uv.y * GAME_HEIGHT,
    }));

    const stepsPerSegment = 24;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];

      for (let s = 0; s < stepsPerSegment; s++) {
        const t = s / stepsPerSegment;
        this.samples.push(this.catmullRom(p0, p1, p2, p3, t));
      }
    }
    this.samples.push(pts[pts.length - 1]);

    this.distances = [0];
    let acc = 0;
    for (let i = 1; i < this.samples.length; i++) {
      acc += Math.hypot(
        this.samples[i].x - this.samples[i - 1].x,
        this.samples[i].y - this.samples[i - 1].y
      );
      this.distances.push(acc);
    }
    this.totalLength = acc;
  }

  private catmullRom(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
    const t2 = t * t;
    const t3 = t2 * t;
    return {
      x:
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      y:
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
    };
  }

  getSamples(): readonly Vec2[] {
    return this.samples;
  }

  getPointAtDistance(dist: number): { x: number; y: number; dx: number } {
    if (dist <= 0) {
      const a = this.samples[0];
      const b = this.samples[1];
      return { x: a.x, y: a.y, dx: b.x - a.x };
    }
    if (dist >= this.totalLength) {
      const a = this.samples[this.samples.length - 2];
      const b = this.samples[this.samples.length - 1];
      return { x: b.x, y: b.y, dx: b.x - a.x };
    }

    let lo = 0;
    let hi = this.distances.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (this.distances[mid] <= dist) lo = mid;
      else hi = mid;
    }

    const d0 = this.distances[lo];
    const d1 = this.distances[hi];
    const frac = d1 > d0 ? (dist - d0) / (d1 - d0) : 0;
    const pA = this.samples[lo];
    const pB = this.samples[hi];
    return {
      x: pA.x + (pB.x - pA.x) * frac,
      y: pA.y + (pB.y - pA.y) * frac,
      dx: pB.x - pA.x,
    };
  }
}
