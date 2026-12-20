import { SpriteAsset } from './types';

interface BBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  area: number;
}

export class SpriteSheetAutoSlicer {
  static imageToCanvas(img: HTMLImageElement): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    return c;
  }

  /**
   * Trims transparent borders (alpha <= alphaThreshold) from a sub-region of a source image/canvas.
   */
  static sliceRectWithTrim(
    src: HTMLImageElement | HTMLCanvasElement,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    alphaThreshold = 16,
    baselineAnchorX = 0.5,
    baselineAnchorY = 0.9
  ): SpriteAsset {
    const srcW = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
    const srcH = src instanceof HTMLImageElement ? src.naturalHeight : src.height;

    const sx = Math.max(0, Math.floor(u0 * srcW));
    const sy = Math.max(0, Math.floor(v0 * srcH));
    const sw = Math.max(1, Math.min(srcW - sx, Math.ceil((u1 - u0) * srcW)));
    const sh = Math.max(1, Math.min(srcH - sy, Math.ceil((v1 - v0) * srcH)));

    const temp = document.createElement('canvas');
    temp.width = sw;
    temp.height = sh;
    const tCtx = temp.getContext('2d')!;
    tCtx.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);

    const imgData = tCtx.getImageData(0, 0, sw, sh);
    const data = imgData.data;

    // Strip small disconnected border-bleed components touching any of the 4 cell edges
    let totalOpaque = 0;
    for (let i = 0; i < sw * sh; i++) {
      if (data[i * 4 + 3] > alphaThreshold) totalOpaque++;
    }

    if (totalOpaque > 0) {
      const visited = new Uint8Array(sw * sh);
      const stack = new Int32Array(sw * sh);
      const compPixels = new Int32Array(sw * sh);
      const maxBleedArea = totalOpaque * 0.035;
      let erasedAny = false;

      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          const startIdx = y * sw + x;
          if (visited[startIdx] || data[startIdx * 4 + 3] <= alphaThreshold) continue;

          let sp = 0;
          let cp = 0;
          stack[sp++] = startIdx;
          visited[startIdx] = 1;

          let cMinX = x;
          let cMaxX = x;
          let cMinY = y;
          let cMaxY = y;

          while (sp > 0) {
            const curr = stack[--sp];
            compPixels[cp++] = curr;
            const cy = (curr / sw) | 0;
            const cx = curr - cy * sw;

            if (cx < cMinX) cMinX = cx;
            if (cx > cMaxX) cMaxX = cx;
            if (cy < cMinY) cMinY = cy;
            if (cy > cMaxY) cMaxY = cy;

            if (cx > 0) {
              const n = curr - 1;
              if (!visited[n] && data[n * 4 + 3] > alphaThreshold) {
                visited[n] = 1;
                stack[sp++] = n;
              }
            }
            if (cx + 1 < sw) {
              const n = curr + 1;
              if (!visited[n] && data[n * 4 + 3] > alphaThreshold) {
                visited[n] = 1;
                stack[sp++] = n;
              }
            }
            if (cy > 0) {
              const n = curr - sw;
              if (!visited[n] && data[n * 4 + 3] > alphaThreshold) {
                visited[n] = 1;
                stack[sp++] = n;
              }
            }
            if (cy + 1 < sh) {
              const n = curr + sw;
              if (!visited[n] && data[n * 4 + 3] > alphaThreshold) {
                visited[n] = 1;
                stack[sp++] = n;
              }
            }
          }

          const inThinEdgeStrip =
            (cMinX === 0 && cMaxX <= 18) ||
            (cMaxX === sw - 1 && cMinX >= sw - 19) ||
            (cMinY === 0 && cMaxY <= 14) ||
            (cMaxY === sh - 1 && cMinY >= sh - 15);

          if (cp < maxBleedArea && inThinEdgeStrip) {
            for (let k = 0; k < cp; k++) {
              data[compPixels[k] * 4 + 3] = 0;
            }
            erasedAny = true;
          }
        }
      }

      if (erasedAny) {
        tCtx.putImageData(imgData, 0, 0);
      }
    }

    let minX = sw;
    let minY = sh;
    let maxX = -1;
    let maxY = -1;
    const rowCounts = new Int32Array(sh);

    for (let y = 0; y < sh; y++) {
      const rowOffset = y * sw * 4;
      let count = 0;
      for (let x = 0; x < sw; x++) {
        const a = data[rowOffset + x * 4 + 3];
        if (a > alphaThreshold) {
          count++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
      rowCounts[y] = count;
    }

    if (maxX < minX || maxY < minY) {
      return {
        canvas: temp,
        width: sw,
        height: sh,
        anchorX: baselineAnchorX,
        anchorY: baselineAnchorY,
        sourceWidth: sw,
        sourceHeight: sh,
      };
    }

    // Strip detached tiny border-bleed strips (e.g. 2-4px antler tip from adjacent grid row)
    let yAdjusted = false;
    if (minY <= 2) {
      let y = minY;
      while (y <= maxY && rowCounts[y] > 0) y++;
      const stripH = y - minY;
      let gapStart = y;
      while (y <= maxY && rowCounts[y] === 0) y++;
      if (stripH <= 8 && y - gapStart >= 20 && y <= maxY) {
        minY = y;
        yAdjusted = true;
      }
    }
    if (maxY >= sh - 3) {
      let y = maxY;
      while (y >= minY && rowCounts[y] > 0) y--;
      const stripH = maxY - y;
      let gapEnd = y;
      while (y >= minY && rowCounts[y] === 0) y--;
      if (stripH <= 8 && gapEnd - y >= 20 && y >= minY) {
        maxY = y;
        yAdjusted = true;
      }
    }

    if (yAdjusted) {
      minX = sw;
      maxX = -1;
      for (let y = minY; y <= maxY; y++) {
        if (rowCounts[y] === 0) continue;
        const rowOffset = y * sw * 4;
        for (let x = 0; x < sw; x++) {
          if (data[rowOffset + x * 4 + 3] > alphaThreshold) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
          }
        }
      }
    }

    const pad = 2;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(sw - 1, maxX + pad);
    maxY = Math.min(sh - 1, maxY + pad);

    const outW = maxX - minX + 1;
    const outH = maxY - minY + 1;
    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const oCtx = out.getContext('2d')!;
    oCtx.drawImage(temp, minX, minY, outW, outH, 0, 0, outW, outH);

    const anchorX = (sw * baselineAnchorX - minX) / outW;
    const anchorY = (sh * baselineAnchorY - minY) / outH;
    return {
      canvas: out,
      width: outW,
      height: outH,
      anchorX,
      anchorY,
      sourceWidth: sw,
      sourceHeight: sh,
    };
  }

  /**
   * Slices a regular grid (cols x rows) with alpha-trimming per cell,
   * preserving a consistent baseline anchor (default 0.5, 0.90) inside each grid cell.
   * Returns sprites sorted top-to-bottom, left-to-right.
   */
  static sliceGrid(
    src: HTMLImageElement | HTMLCanvasElement,
    cols: number,
    rows: number,
    alphaThreshold = 16,
    baselineAnchorX = 0.5,
    baselineAnchorY = 0.9
  ): SpriteAsset[] {
    const results: SpriteAsset[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        results.push(
          this.sliceRectWithTrim(
            src,
            c / cols,
            r / rows,
            (c + 1) / cols,
            (r + 1) / rows,
            alphaThreshold,
            baselineAnchorX,
            baselineAnchorY
          )
        );
      }
    }
    return results;
  }

  /**
   * Aligns every frame in `frames` vertically so that the reference frame's bottom foot line
   * (`alpha > 32`) renders at `targetFootYFrac` inside the source cell, unifying ground contact
   * planes across different sprite sheets of the same family.
   */
  static normalizeFootBaseline(
    frames: SpriteAsset[],
    refIdx: number,
    targetFootYFrac: number,
    maxShiftFrac = 0.09,
    baselineAnchorY = 0.9
  ): void {
    const refFrame = frames[refIdx];
    if (!refFrame || refFrame.width <= 0 || refFrame.height <= 0) return;
    const ctx = refFrame.canvas.getContext('2d');
    if (!ctx) return;

    const w = refFrame.width;
    const h = refFrame.height;
    const data = ctx.getImageData(0, 0, w, h).data;
    let maxY = -1;
    for (let y = h - 1; y >= 0 && maxY === -1; y--) {
      const rowOffset = y * w * 4;
      for (let x = 0; x < w; x++) {
        if (data[rowOffset + x * 4 + 3] > 32) {
          maxY = y;
          break;
        }
      }
    }
    if (maxY < 0) return;

    const refSrcH = refFrame.sourceHeight ?? h;
    const refAnchorY = refFrame.anchorY ?? baselineAnchorY;
    const currentOffset = (maxY - h * refAnchorY) / refSrcH;
    const targetOffset = targetFootYFrac - baselineAnchorY;
    const deltaFrac = Math.max(-maxShiftFrac, Math.min(maxShiftFrac, currentOffset - targetOffset));

    for (const frame of frames) {
      if (!frame || frame.height <= 0) continue;
      const srcH = frame.sourceHeight ?? frame.height;
      const origAnchorY = frame.anchorY ?? baselineAnchorY;
      frame.anchorY = origAnchorY + (deltaFrac * srcH) / frame.height;
    }
  }

  /**
   * Aligns idle/walk animation frames so each frame's bottom foot-band centroid sits at the exact
   * same offset from (x, y) as the reference frame (`refIndex`, defaulting to the first valid frame in `idleIndices`).
   * Per-frame adjustments are clamped in source-cell fractions (defaults: X in [-0.09, 0.09], Y in [-0.04, 0.04]).
   */
  static stabilizeIdleAnchors(
    frames: SpriteAsset[],
    idleIndices: number[],
    maxDxSrc = 0.09,
    maxDySrc = 0.04,
    refIndex?: number
  ): void {
    interface FootMetrics {
      footCenterX: number;
      footBottomY: number;
    }

    const measureFoot = (frame: SpriteAsset): FootMetrics | null => {
      const w = frame.width;
      const h = frame.height;
      if (w <= 0 || h <= 0) return null;
      const ctx = frame.canvas.getContext('2d');
      if (!ctx) return null;
      const data = ctx.getImageData(0, 0, w, h).data;

      let minX = w;
      let maxX = -1;
      let minY = h;
      let maxY = -1;

      for (let y = 0; y < h; y++) {
        const rowOffset = y * w * 4;
        for (let x = 0; x < w; x++) {
          if (data[rowOffset + x * 4 + 3] > 32) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxY < minY || maxX < minX) return null;

      const bandHeight = Math.max(4, Math.floor((maxY - minY) * 0.12));
      const bandStartY = Math.max(minY, maxY - bandHeight);
      let sumX = 0;
      let count = 0;

      for (let y = bandStartY; y <= maxY; y++) {
        const rowOffset = y * w * 4;
        for (let x = 0; x < w; x++) {
          if (data[rowOffset + x * 4 + 3] > 48) {
            sumX += x;
            count++;
          }
        }
      }

      const footCenterX = count > 0 ? sumX / count : (minX + maxX) * 0.5;
      return { footCenterX, footBottomY: maxY };
    };

    let refFrame: SpriteAsset | null = null;
    let refMetrics: FootMetrics | null = null;
    const measured: Array<{ frame: SpriteAsset; metrics: FootMetrics }> = [];

    if (refIndex !== undefined && refIndex >= 0 && refIndex < frames.length) {
      const candidate = frames[refIndex];
      if (candidate) {
        const m = measureFoot(candidate);
        if (m) {
          refFrame = candidate;
          refMetrics = m;
        }
      }
    }

    for (const idx of idleIndices) {
      if (idx < 0 || idx >= frames.length) continue;
      const frame = frames[idx];
      if (!frame) continue;
      const metrics = measureFoot(frame);
      if (!metrics) continue;
      if (!refFrame) {
        refFrame = frame;
        refMetrics = metrics;
      }
      measured.push({ frame, metrics });
    }

    if (!refFrame || !refMetrics) return;

    const refSrcW = refFrame.sourceWidth ?? refFrame.width;
    const refSrcH = refFrame.sourceHeight ?? refFrame.height;
    const refOrigAnchorX = refFrame.anchorX ?? 0.5;
    const refOrigAnchorY = refFrame.anchorY ?? 0.9;
    const refFootOffsetFromAnchorX =
      (refMetrics.footCenterX - refFrame.width * refOrigAnchorX) / refSrcW;
    const refFootOffsetFromAnchorY =
      (refMetrics.footBottomY - refFrame.height * refOrigAnchorY) / refSrcH;

    for (const { frame, metrics } of measured) {
      const srcW = frame.sourceWidth ?? frame.width;
      const srcH = frame.sourceHeight ?? frame.height;
      const origAnchorX = frame.anchorX ?? 0.5;
      const origAnchorY = frame.anchorY ?? 0.9;

      const desiredAnchorX = (metrics.footCenterX - refFootOffsetFromAnchorX * srcW) / frame.width;
      const desiredAnchorY = (metrics.footBottomY - refFootOffsetFromAnchorY * srcH) / frame.height;

      const dxSrc = ((desiredAnchorX - origAnchorX) * frame.width) / srcW;
      const dySrc = ((desiredAnchorY - origAnchorY) * frame.height) / srcH;

      const clampedDxSrc = Math.max(-maxDxSrc, Math.min(maxDxSrc, dxSrc));
      const clampedDySrc = Math.max(-maxDySrc, Math.min(maxDySrc, dySrc));

      frame.anchorX = origAnchorX + (clampedDxSrc * srcW) / frame.width;
      frame.anchorY = origAnchorY + (clampedDySrc * srcH) / frame.height;
    }
  }

  /**
   * Connected-components island slicer:
   * Finds opaque pixel islands (alpha > alphaThreshold), merges small sparks/particles within 25px
   * into nearest major sprite, and sorts top-to-bottom by rows then left-to-right.
   */
  static sliceConnectedComponents(
    src: HTMLImageElement | HTMLCanvasElement,
    mergeRadius = 25,
    alphaThreshold = 16
  ): SpriteAsset[] {
    const canvas = src instanceof HTMLImageElement ? this.imageToCanvas(src) : src;
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d')!;
    const data = ctx.getImageData(0, 0, w, h).data;

    const visited = new Uint8Array(w * h);
    const boxes: BBox[] = [];
    const stack = new Int32Array(w * h);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (visited[idx] || data[idx * 4 + 3] <= alphaThreshold) continue;

        let sp = 0;
        stack[sp++] = idx;
        visited[idx] = 1;

        let minX = x;
        let maxX = x;
        let minY = y;
        let maxY = y;
        let area = 0;

        while (sp > 0) {
          const curr = stack[--sp];
          const cy = (curr / w) | 0;
          const cx = curr - cy * w;
          area++;

          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;

          const neighbors = [
            cx > 0 ? curr - 1 : -1,
            cx + 1 < w ? curr + 1 : -1,
            cy > 0 ? curr - w : -1,
            cy + 1 < h ? curr + w : -1,
          ];
          for (const n of neighbors) {
            if (n >= 0 && !visited[n] && data[n * 4 + 3] > alphaThreshold) {
              visited[n] = 1;
              stack[sp++] = n;
            }
          }
        }

        boxes.push({ minX, minY, maxX, maxY, area });
      }
    }

    const major = boxes.filter((b) => b.area >= 400);
    const minor = boxes.filter((b) => b.area < 400);

    for (const m of minor) {
      const mcx = (m.minX + m.maxX) * 0.5;
      const mcy = (m.minY + m.maxY) * 0.5;
      let best: BBox | null = null;
      let bestDist = Infinity;
      for (const M of major) {
        const dx = Math.max(M.minX - mcx, 0, mcx - M.maxX);
        const dy = Math.max(M.minY - mcy, 0, mcy - M.maxY);
        const d = Math.hypot(dx, dy);
        if (d <= mergeRadius && d < bestDist) {
          bestDist = d;
          best = M;
        }
      }
      if (best) {
        best.minX = Math.min(best.minX, m.minX);
        best.minY = Math.min(best.minY, m.minY);
        best.maxX = Math.max(best.maxX, m.maxX);
        best.maxY = Math.max(best.maxY, m.maxY);
        best.area += m.area;
      }
    }

    major.sort((a, b) => a.minY - b.minY);
    const rows: BBox[][] = [];
    for (const b of major) {
      const cy = (b.minY + b.maxY) * 0.5;
      const row = rows.find((r) => {
        const rCy = (r[0].minY + r[0].maxY) * 0.5;
        return Math.abs(cy - rCy) < (b.maxY - b.minY) * 0.6;
      });
      if (row) row.push(b);
      else rows.push([b]);
    }

    const sorted: BBox[] = [];
    for (const row of rows) {
      row.sort((a, b) => a.minX - b.minX);
      sorted.push(...row);
    }

    return sorted.map((b) => {
      const outW = b.maxX - b.minX + 1;
      const outH = b.maxY - b.minY + 1;
      const out = document.createElement('canvas');
      out.width = outW;
      out.height = outH;
      out.getContext('2d')!.drawImage(canvas, b.minX, b.minY, outW, outH, 0, 0, outW, outH);
      return { canvas: out, width: outW, height: outH };
    });
  }
}
