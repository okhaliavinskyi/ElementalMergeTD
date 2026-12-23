import type { GameAssets } from '../AssetManager';
import {
  ARENA_BOTTOM,
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_SIZE,
  ARENA_TOP,
  BARRIER_RECT,
  CELL_SIZE,
  CITADEL_HEIGHT,
  CITADEL_TILE_META,
  CITADEL_WIDTH,
  GRID_BOTTOM,
  GRID_COLS,
  GRID_HEIGHT,
  GRID_LEFT,
  GRID_RIGHT,
  GRID_ROWS,
  GRID_TOP,
  GRID_WIDTH,
  ROAD_WIDTH,
  SPAWN_POS,
  getTileBonus,
} from './citadelConfig';
import type { CitadelLoot, CitadelRect } from './citadelTypes';

// Deterministic seeded RNG so pre-baked cobblestones/grass always look hand-placed & cohesive
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const BRAZIER_POSITIONS = [
  { x: GRID_LEFT + 2, y: GRID_TOP + 2 },
  { x: GRID_RIGHT - 2, y: GRID_TOP + 2 },
  { x: GRID_LEFT + 2, y: GRID_BOTTOM - 2 },
  { x: GRID_RIGHT - 2, y: GRID_BOTTOM - 2 },
] as const;

export function buildCitadelBackdropCanvas(assets: GameAssets): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CITADEL_WIDTH;
  canvas.height = CITADEL_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(20261223);

  // 1. Hand-painted AA forest + stone deck environment backdrop
  if (assets.citadelBgAa) {
    ctx.drawImage(assets.citadelBgAa, 0, 0, CITADEL_WIDTH, CITADEL_HEIGHT);
    // Warm sunlit top tint & gentle dark bottom deck grounding for UI contrast
    const tint = ctx.createLinearGradient(0, 0, 0, CITADEL_HEIGHT);
    tint.addColorStop(0, 'rgba(10, 26, 14, 0.34)');
    tint.addColorStop(0.14, 'rgba(20, 48, 22, 0.12)');
    tint.addColorStop(0.64, 'rgba(8, 18, 14, 0.18)');
    tint.addColorStop(0.66, 'rgba(10, 14, 22, 0.42)');
    tint.addColorStop(1, 'rgba(8, 10, 18, 0.62)');
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, CITADEL_WIDTH, CITADEL_HEIGHT);
  } else {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, CITADEL_HEIGHT);
    bgGrad.addColorStop(0, '#183e22');
    bgGrad.addColorStop(0.62, '#1d5628');
    bgGrad.addColorStop(0.66, '#1f2633');
    bgGrad.addColorStop(1, '#10141c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CITADEL_WIDTH, CITADEL_HEIGHT);
  }

  // Diagonal warm golden sunbeam shafts from top-left canopy
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beamGrad = ctx.createLinearGradient(0, 0, 900, 1100);
  beamGrad.addColorStop(0, 'rgba(255, 232, 150, 0.14)');
  beamGrad.addColorStop(0.5, 'rgba(255, 225, 130, 0.05)');
  beamGrad.addColorStop(1, 'rgba(255, 225, 130, 0)');
  ctx.fillStyle = beamGrad;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(40 + i * 240, 0);
    ctx.lineTo(180 + i * 240, 0);
    ctx.lineTo(680 + i * 220, 1260);
    ctx.lineTo(440 + i * 220, 1260);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 2. Sculpted bronze-trimmed divider rail separating arena from bottom deck
  ctx.save();
  const railGrad = ctx.createLinearGradient(0, 1234, 0, 1252);
  railGrad.addColorStop(0, '#ffe39c');
  railGrad.addColorStop(0.35, '#a87c38');
  railGrad.addColorStop(0.7, '#4e3514');
  railGrad.addColorStop(1, '#1f1408');
  ctx.fillStyle = railGrad;
  ctx.fillRect(0, 1235, CITADEL_WIDTH, 14);
  ctx.restore();

  // 3. Square Arena outer ambient shadow & carved mossy granite curb
  ctx.save();
  ctx.fillStyle = 'rgba(6, 18, 8, 0.62)';
  ctx.beginPath();
  ctx.roundRect(ARENA_LEFT - 18, ARENA_TOP - 10, ARENA_SIZE + 36, ARENA_SIZE + 40, 34);
  ctx.fill();

  const curbGrad = ctx.createLinearGradient(ARENA_LEFT, ARENA_TOP, ARENA_LEFT, ARENA_BOTTOM);
  curbGrad.addColorStop(0, '#7c8276');
  curbGrad.addColorStop(0.5, '#595f56');
  curbGrad.addColorStop(1, '#363b36');
  ctx.fillStyle = curbGrad;
  ctx.strokeStyle = '#1b1f1b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(ARENA_LEFT - 12, ARENA_TOP - 12, ARENA_SIZE + 24, ARENA_SIZE + 24, 28);
  ctx.fill();
  ctx.stroke();

  // Curb masonry joints
  ctx.strokeStyle = 'rgba(20, 24, 20, 0.45)';
  ctx.lineWidth = 3;
  for (let x = ARENA_LEFT + 28; x < ARENA_RIGHT; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, ARENA_TOP - 11);
    ctx.lineTo(x, ARENA_TOP);
    ctx.moveTo(x, ARENA_BOTTOM);
    ctx.lineTo(x, ARENA_BOTTOM + 11);
    ctx.stroke();
  }
  for (let y = ARENA_TOP + 28; y < ARENA_BOTTOM; y += 64) {
    ctx.beginPath();
    ctx.moveTo(ARENA_LEFT - 11, y);
    ctx.lineTo(ARENA_LEFT, y);
    ctx.moveTo(ARENA_RIGHT, y);
    ctx.lineTo(ARENA_RIGHT + 11, y);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Hand-crafted Golden Sandstone Cobblestone Perimeter Road
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(ARENA_LEFT, ARENA_TOP, ARENA_SIZE, ARENA_SIZE, 20);
  ctx.clip();

  const roadGrad = ctx.createLinearGradient(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT, ARENA_BOTTOM);
  roadGrad.addColorStop(0, '#c8ab6f');
  roadGrad.addColorStop(0.5, '#b89859');
  roadGrad.addColorStop(1, '#9c7d44');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(ARENA_LEFT, ARENA_TOP, ARENA_SIZE, ARENA_SIZE);

  // Subtle procedural flagstones across the entire perimeter road
  const tileW = 48;
  const tileH = 38;
  for (let row = 0; row < Math.ceil(ARENA_SIZE / tileH); row++) {
    const ry = ARENA_TOP + row * tileH;
    const offset = row % 2 === 0 ? 0 : tileW * 0.5;
    for (let col = -1; col < Math.ceil(ARENA_SIZE / tileW) + 1; col++) {
      const rx = ARENA_LEFT + col * tileW + offset;
      // Skip interior covered by the 5x5 courtyard
      if (
        rx + tileW > GRID_LEFT + 10 &&
        rx < GRID_RIGHT - 10 &&
        ry + tileH > GRID_TOP + 10 &&
        ry < GRID_BOTTOM - 10
      ) {
        continue;
      }
      const shade = (rand() - 0.5) * 26;
      const r = Math.min(255, Math.max(0, 212 + shade));
      const g = Math.min(255, Math.max(0, 180 + shade * 0.85));
      const b = Math.min(255, Math.max(0, 114 + shade * 0.6));
      ctx.fillStyle = `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
      ctx.strokeStyle = 'rgba(92, 62, 24, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(rx + 2, ry + 2, tileW - 4, tileH - 4, 7);
      ctx.fill();
      ctx.stroke();

      // Tiny warm bevel highlight along top edge of each cobblestone
      ctx.fillStyle = 'rgba(255, 244, 200, 0.2)';
      ctx.beginPath();
      ctx.roundRect(rx + 5, ry + 4, tileW - 10, 6, 3);
      ctx.fill();
    }
  }

  // Worn golden center cart-track groove
  ctx.strokeStyle = 'rgba(246, 224, 158, 0.34)';
  ctx.lineWidth = 54;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeRect(
    ARENA_LEFT + ROAD_WIDTH * 0.5,
    ARENA_TOP + ROAD_WIDTH * 0.5,
    ARENA_SIZE - ROAD_WIDTH,
    ARENA_SIZE - ROAD_WIDTH
  );

  // Inner subtle edge AO around outer road border
  ctx.strokeStyle = 'rgba(42, 28, 12, 0.36)';
  ctx.lineWidth = 18;
  ctx.strokeRect(ARENA_LEFT + 4, ARENA_TOP + 4, ARENA_SIZE - 8, ARENA_SIZE - 8);

  // Tiny moss tufts near corners
  for (let i = 0; i < 42; i++) {
    const side = i % 4;
    let mx = ARENA_LEFT + rand() * ARENA_SIZE;
    let my = ARENA_TOP + rand() * ARENA_SIZE;
    if (side === 0) my = ARENA_TOP + 6 + rand() * 14;
    else if (side === 1) my = ARENA_BOTTOM - 6 - rand() * 14;
    else if (side === 2) mx = ARENA_LEFT + 6 + rand() * 14;
    else mx = ARENA_RIGHT - 6 - rand() * 14;
    ctx.fillStyle = `rgba(${56 + Math.round(rand() * 35)}, ${128 + Math.round(rand() * 45)}, ${42 + Math.round(rand() * 20)}, 0.58)`;
    ctx.beginPath();
    ctx.arc(mx, my, 4 + rand() * 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 5. Cast shadow + 3D multi-course castle stone retaining wall under the 5x5 courtyard
  ctx.save();
  ctx.fillStyle = 'rgba(48, 28, 10, 0.45)';
  ctx.beginPath();
  ctx.roundRect(GRID_LEFT - 10, GRID_TOP + 12, GRID_WIDTH + 20, GRID_HEIGHT + 28, 20);
  ctx.fill();

  const wallGrad = ctx.createLinearGradient(0, GRID_BOTTOM - 4, 0, GRID_BOTTOM + 24);
  wallGrad.addColorStop(0, '#8d7f6a');
  wallGrad.addColorStop(0.5, '#605240');
  wallGrad.addColorStop(1, '#33281d');
  ctx.fillStyle = wallGrad;
  ctx.strokeStyle = '#1f1710';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(GRID_LEFT - 10, GRID_TOP - 8, GRID_WIDTH + 20, GRID_HEIGHT + 34, 18);
  ctx.fill();
  ctx.stroke();

  // Retaining wall masonry courses on front face
  for (let x = GRID_LEFT - 4; x < GRID_RIGHT + 4; x += 44) {
    ctx.fillStyle = rand() > 0.5 ? '#6d5e49' : '#584b3a';
    ctx.strokeStyle = 'rgba(26, 18, 10, 0.65)';
    ctx.lineWidth = 2;
    ctx.fillRect(x, GRID_BOTTOM + 1, 44, 12);
    ctx.strokeRect(x, GRID_BOTTOM + 1, 44, 12);
    ctx.fillRect(x - 16, GRID_BOTTOM + 13, 44, 11);
    ctx.strokeRect(x - 16, GRID_BOTTOM + 13, 44, 11);
  }
  ctx.restore();

  // 6. Sculpted 5x5 Emerald Flagstone Courtyard with Tactical Rune Inlays
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(GRID_LEFT, GRID_TOP, GRID_WIDTH, GRID_HEIGHT, 10);
  ctx.clip();

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const x = GRID_LEFT + c * CELL_SIZE;
      const y = GRID_TOP + r * CELL_SIZE;
      const isLight = (r + c) % 2 === 0;
      const tileGrad = ctx.createLinearGradient(x, y, x + CELL_SIZE, y + CELL_SIZE);
      if (isLight) {
        tileGrad.addColorStop(0, '#36a648');
        tileGrad.addColorStop(1, '#248135');
      } else {
        tileGrad.addColorStop(0, '#278839');
        tileGrad.addColorStop(1, '#196929');
      }
      ctx.fillStyle = tileGrad;
      ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);

      // Subtle grass blade/moss speckles
      for (let s = 0; s < 14; s++) {
        const sx = x + 10 + rand() * (CELL_SIZE - 20);
        const sy = y + 10 + rand() * (CELL_SIZE - 20);
        ctx.fillStyle =
          rand() > 0.45 ? 'rgba(138, 232, 112, 0.16)' : 'rgba(12, 54, 18, 0.18)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 3 + rand() * 5, 1.5 + rand() * 2.5, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // Carved stone tile bevel rim
      ctx.strokeStyle = isLight ? 'rgba(182, 255, 160, 0.24)' : 'rgba(120, 220, 120, 0.12)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, y + 3, CELL_SIZE - 6, CELL_SIZE - 6);
      ctx.strokeStyle = 'rgba(10, 44, 16, 0.42)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, CELL_SIZE, CELL_SIZE);

      // Bake ornate tactical rune medallion onto Throne / Bastion / Forge tiles!
      const bonus = getTileBonus(c, r);
      if (bonus !== 'none') {
        drawTacticalTileRuneBaked(ctx, x + CELL_SIZE * 0.5, y + CELL_SIZE * 0.5, bonus);
      }
    }
  }

  // Soft inner shadow around courtyard perimeter
  ctx.strokeStyle = 'rgba(8, 36, 14, 0.42)';
  ctx.lineWidth = 14;
  ctx.strokeRect(GRID_LEFT, GRID_TOP, GRID_WIDTH, GRID_HEIGHT);
  ctx.restore();

  // Ornate dark bronze rim around the 5x5 grid
  ctx.save();
  ctx.strokeStyle = '#332411';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(GRID_LEFT - 2, GRID_TOP - 2, GRID_WIDTH + 4, GRID_HEIGHT + 4, 12);
  ctx.stroke();
  ctx.strokeStyle = '#d4a654';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // 7. 4 Corner Brazier Stone Pedestal Bases
  for (const bp of BRAZIER_POSITIONS) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.arc(bp.x, bp.y + 4, 24, 0, Math.PI * 2);
    ctx.fill();

    const pGrad = ctx.createRadialGradient(bp.x - 6, bp.y - 6, 2, bp.x, bp.y, 24);
    pGrad.addColorStop(0, '#9c927d');
    pGrad.addColorStop(0.7, '#584e3e');
    pGrad.addColorStop(1, '#262018');
    ctx.fillStyle = pGrad;
    ctx.strokeStyle = '#c89b4b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1b1410';
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return canvas;
}

function drawTacticalTileRuneBaked(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  bonus: 'throne' | 'bastion' | 'forge'
): void {
  const meta = CITADEL_TILE_META[bonus];
  ctx.save();
  ctx.translate(cx, cy);

  // Dark carved inlay base
  ctx.fillStyle = 'rgba(10, 26, 14, 0.42)';
  ctx.strokeStyle = meta.color;
  ctx.lineWidth = bonus === 'throne' ? 4 : 3;
  ctx.beginPath();
  ctx.arc(0, 0, bonus === 'throne' ? 54 : 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (bonus === 'throne') {
    // 8-point golden Crown Star inlay
    ctx.fillStyle = 'rgba(255, 217, 84, 0.25)';
    ctx.strokeStyle = '#ffe585';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const rad = i % 2 === 0 ? 44 : 22;
      const a = (Math.PI * 2 * i) / 16 - Math.PI * 0.5;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (bonus === 'bastion') {
    // Emerald octagonal shield ring
    ctx.strokeStyle = '#5effb0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
      const r = 34;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.stroke();
  } else {
    // Ruby-amber crit forge diamond
    ctx.fillStyle = 'rgba(255, 110, 74, 0.24)';
    ctx.strokeStyle = '#ff9975';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(30, 0);
    ctx.lineTo(0, 34);
    ctx.lineTo(-30, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Crisp subtle short bonus tag tucked along bottom of tile
  ctx.font = '900 13px Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(10, 18, 10, 0.9)';
  ctx.lineWidth = 3.5;
  const tag = bonus === 'throne' ? '+25% УРН' : bonus === 'bastion' ? '+18% СКР' : '+22% КРИТ';
  ctx.strokeText(tag, 0, 62);
  ctx.fillStyle = meta.color;
  ctx.fillText(tag, 0, 62);
  ctx.restore();
}

export function drawAnimatedBraziers(ctx: CanvasRenderingContext2D, totalTime: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < BRAZIER_POSITIONS.length; i++) {
    const bp = BRAZIER_POSITIONS[i];
    const flick = Math.sin(totalTime * 11 + i * 2.1) * 0.14 + Math.cos(totalTime * 17 + i) * 0.08;
    const glowR = 68 + flick * 44;
    const grad = ctx.createRadialGradient(bp.x, bp.y - 4, 2, bp.x, bp.y - 4, glowR);
    grad.addColorStop(0, 'rgba(255, 195, 70, 0.55)');
    grad.addColorStop(0.45, 'rgba(255, 110, 25, 0.22)');
    grad.addColorStop(1, 'rgba(255, 80, 10, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bp.x, bp.y - 4, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Inner flame tongue
    ctx.fillStyle = '#ff922b';
    ctx.beginPath();
    ctx.moveTo(bp.x - 10, bp.y + 2);
    ctx.quadraticCurveTo(bp.x - 8, bp.y - 16, bp.x + flick * 18, bp.y - 26 - flick * 14);
    ctx.quadraticCurveTo(bp.x + 10, bp.y - 14, bp.x + 10, bp.y + 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff3a1';
    ctx.beginPath();
    ctx.arc(bp.x + flick * 5, bp.y - 5, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawArcaneSpawnRift(ctx: CanvasRenderingContext2D, totalTime: number): void {
  const x = SPAWN_POS.x;
  const y = SPAWN_POS.y;
  const pulse = 1 + Math.sin(totalTime * 4.2) * 0.06;

  ctx.save();
  ctx.translate(x, y);

  // Carved obsidian crater stone ring
  const stoneGrad = ctx.createRadialGradient(0, 4, 18, 0, 4, 64);
  stoneGrad.addColorStop(0, '#14081c');
  stoneGrad.addColorStop(0.62, '#3a2a47');
  stoneGrad.addColorStop(1, '#261e26');
  ctx.fillStyle = stoneGrad;
  ctx.strokeStyle = '#140c1a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 4, 58, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Abyssal glowing violet vortex core
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const riftGrad = ctx.createRadialGradient(0, 2, 4, 0, 2, 44 * pulse);
  riftGrad.addColorStop(0, 'rgba(235, 160, 255, 0.92)');
  riftGrad.addColorStop(0.45, 'rgba(145, 52, 255, 0.65)');
  riftGrad.addColorStop(1, 'rgba(60, 10, 120, 0)');
  ctx.fillStyle = riftGrad;
  ctx.beginPath();
  ctx.ellipse(0, 2, 46 * pulse, 28 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rotating arcane swirl arc
  ctx.strokeStyle = 'rgba(220, 175, 255, 0.78)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 2, 34, 19, 0, totalTime * 2.8, totalTime * 2.8 + Math.PI * 1.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 2, 22, 12, 0, -totalTime * 3.6, -totalTime * 3.6 + Math.PI * 1.15);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export function drawFortifiedHazardGate(
  ctx: CanvasRenderingContext2D,
  hpRatio: number,
  flashTimer: number,
  totalTime: number
): void {
  const r = BARRIER_RECT;
  ctx.save();

  // Cast shadow
  ctx.fillStyle = 'rgba(20, 12, 6, 0.42)';
  ctx.beginPath();
  ctx.roundRect(r.x - 10, r.y + 4, r.w + 16, r.h, 8);
  ctx.fill();

  // Shimmering arcane shield field just behind the hazard barrier
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const shieldA = 0.24 + 0.14 * Math.sin(totalTime * 5.2);
  ctx.fillStyle =
    flashTimer > 0
      ? `rgba(255, 70, 70, ${0.55})`
      : hpRatio > 0.4
        ? `rgba(72, 232, 148, ${shieldA})`
        : `rgba(255, 110, 72, ${shieldA + 0.12})`;
  ctx.fillRect(r.x - 12, r.y + 6, 14, r.h - 12);
  ctx.restore();

  // Metallic yellow/black hazard beams
  ctx.beginPath();
  ctx.roundRect(r.x, r.y + 6, r.w, r.h - 12, 6);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = flashTimer > 0 ? '#ff5454' : '#f7c51e';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = '#1c1816';
  for (let y = r.y - 36; y < r.y + r.h + 36; y += 28) {
    ctx.beginPath();
    ctx.moveTo(r.x - 4, y);
    ctx.lineTo(r.x + r.w + 4, y + 18);
    ctx.lineTo(r.x + r.w + 4, y + 31);
    ctx.lineTo(r.x - 4, y + 13);
    ctx.closePath();
    ctx.fill();
  }
  // Vertical metallic specular sheen
  const sheen = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0.34)');
  sheen.addColorStop(0.4, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = sheen;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.restore();

  ctx.strokeStyle = flashTimer > 0 ? '#ff9b9b' : '#261a0a';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Top & Bottom Heavy Riveted Iron-Bronze Gate Pillars
  for (const py of [r.y - 4, r.y + r.h - 14]) {
    const pGrad = ctx.createLinearGradient(r.x - 6, py, r.x + r.w + 6, py + 18);
    pGrad.addColorStop(0, '#ffd47a');
    pGrad.addColorStop(0.5, '#9d7232');
    pGrad.addColorStop(1, '#3d280e');
    ctx.fillStyle = pGrad;
    ctx.strokeStyle = '#1c1208';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(r.x - 6, py, r.w + 12, 18, 5);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawGildedTreasureLoot(
  ctx: CanvasRenderingContext2D,
  l: CitadelLoot,
  totalTime: number,
  drawCoin: (x: number, y: number, r: number) => void
): void {
  const bob = Math.sin(l.bobPhase) * 3.5;
  const wob = Math.sin(totalTime * 38) * l.wobble * 0.15;

  ctx.save();
  ctx.translate(l.x, l.y + bob);
  ctx.rotate(wob);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 28, l.kind === 'chest' ? 38 : 30, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  if (l.kind === 'chest') {
    // Rotating golden aura rays behind royal chest
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.24 + 0.12 * Math.sin(totalTime * 4 + l.id);
    const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
    aura.addColorStop(0, '#ffe875');
    aura.addColorStop(1, 'rgba(255, 200, 50, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Rich wooden body
    const wood = ctx.createLinearGradient(0, -24, 0, 28);
    wood.addColorStop(0, l.hitFlash > 0.2 ? '#fff6cf' : '#e08924');
    wood.addColorStop(0.45, l.hitFlash > 0.2 ? '#ffe599' : '#a85710');
    wood.addColorStop(1, '#5a2b06');
    ctx.fillStyle = wood;
    ctx.strokeStyle = '#2d1504';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-36, -24, 72, 52, 10);
    ctx.fill();
    ctx.stroke();

    // Gold reinforcement bands
    const gold = ctx.createLinearGradient(0, -24, 0, 28);
    gold.addColorStop(0, '#fff29e');
    gold.addColorStop(0.5, '#f5b82e');
    gold.addColorStop(1, '#9e660c');
    ctx.fillStyle = gold;
    ctx.fillRect(-36, -5, 72, 11);
    ctx.fillRect(-36, -24, 11, 52);
    ctx.fillRect(25, -24, 11, 52);

    // Ruby clasp
    ctx.fillStyle = '#ff384c';
    ctx.strokeStyle = '#331204';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-10, -10, 20, 20, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff9ea8';
    ctx.beginPath();
    ctx.arc(-3, -3, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Royal Crown Emblem on lid
    ctx.fillStyle = '#ffe866';
    ctx.strokeStyle = '#3b2104';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-17, -23);
    ctx.lineTo(-11, -37);
    ctx.lineTo(0, -27);
    ctx.lineTo(11, -37);
    ctx.lineTo(17, -23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (l.kind === 'crystal') {
    // Mythic Cyan-Gold Fever Crystal!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cAura = ctx.createRadialGradient(0, -2, 6, 0, -2, 54);
    cAura.addColorStop(0, 'rgba(90, 240, 255, 0.72)');
    cAura.addColorStop(0.5, 'rgba(0, 190, 255, 0.28)');
    cAura.addColorStop(1, 'rgba(0, 120, 255, 0)');
    ctx.fillStyle = cAura;
    ctx.beginPath();
    ctx.arc(0, -2, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const cGrad = ctx.createLinearGradient(-22, -32, 22, 28);
    cGrad.addColorStop(0, l.hitFlash > 0.2 ? '#ffffff' : '#d6ffff');
    cGrad.addColorStop(0.45, '#26d9ff');
    cGrad.addColorStop(1, '#0b5eb8');
    ctx.fillStyle = cGrad;
    ctx.strokeStyle = '#07224a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(22, -8);
    ctx.lineTo(14, 24);
    ctx.lineTo(-14, 24);
    ctx.lineTo(-22, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner specular facet
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, -29);
    ctx.lineTo(9, -6);
    ctx.lineTo(-4, 14);
    ctx.lineTo(-12, -8);
    ctx.closePath();
    ctx.fill();
  } else {
    // Rich Leather Gold Sack with spilled coins at base
    drawCoin(-19, 24, 7.5);
    drawCoin(20, 23, 7);
    const bagGrad = ctx.createRadialGradient(-8, -4, 4, 0, 6, 30);
    bagGrad.addColorStop(0, l.hitFlash > 0.2 ? '#fff4c2' : '#f2b857');
    bagGrad.addColorStop(0.65, l.hitFlash > 0.2 ? '#ffdf80' : '#c77f24');
    bagGrad.addColorStop(1, '#6e3d0b');
    ctx.fillStyle = bagGrad;
    ctx.strokeStyle = '#3d2007';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 6, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tied pouch top
    ctx.fillStyle = '#e8b354';
    ctx.beginPath();
    ctx.moveTo(-14, -18);
    ctx.lineTo(0, -29);
    ctx.lineTo(14, -18);
    ctx.lineTo(8, -10);
    ctx.lineTo(-8, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crimson tie cord
    ctx.strokeStyle = '#b82424';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-9, -12);
    ctx.lineTo(9, -12);
    ctx.stroke();
    drawCoin(0, 6, 12);
  }

  ctx.restore();
}

export function drawOrnatePanel(
  ctx: CanvasRenderingContext2D,
  r: CitadelRect,
  opts: {
    radius?: number;
    bgTop?: string;
    bgBot?: string;
    rimColor?: string;
    shadow?: boolean;
    rivets?: boolean;
  } = {}
): void {
  const rad = opts.radius ?? 20;
  const rim = opts.rimColor ?? '#d4a654';
  ctx.save();
  if (opts.shadow !== false) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.roundRect(r.x, r.y + 5, r.w, r.h, rad);
    ctx.fill();
  }
  const grad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  grad.addColorStop(0, opts.bgTop ?? '#2f271e');
  grad.addColorStop(1, opts.bgBot ?? '#17120e');
  ctx.fillStyle = grad;
  ctx.strokeStyle = rim;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, rad);
  ctx.fill();
  ctx.stroke();

  // Inner subtle highlight bevel
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8, Math.max(4, rad - 4));
  ctx.stroke();

  if (opts.rivets) {
    ctx.fillStyle = rim;
    const inset = 11;
    for (const [rx, ry] of [
      [r.x + inset, r.y + inset],
      [r.x + r.w - inset, r.y + inset],
      [r.x + inset, r.y + r.h - inset],
      [r.x + r.w - inset, r.y + r.h - inset],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawOrnateButtonBase(
  ctx: CanvasRenderingContext2D,
  r: CitadelRect,
  topColor: string,
  botColor: string,
  rimColor: string,
  radius = 18,
  glowColor?: string
): void {
  ctx.save();
  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 16;
  }
  // Extruded lower lip (3D tactile depth)
  ctx.fillStyle = 'rgba(8, 8, 10, 0.65)';
  ctx.beginPath();
  ctx.roundRect(r.x, r.y + 5, r.w, r.h, radius);
  ctx.fill();

  const grad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  grad.addColorStop(0, topColor);
  grad.addColorStop(1, botColor);
  ctx.fillStyle = grad;
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, radius);
  ctx.fill();
  ctx.stroke();

  // Top glossy sheen band
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.roundRect(r.x + 8, r.y + 5, r.w - 16, Math.max(10, r.h * 0.34), Math.max(4, radius - 6));
  ctx.fill();
  ctx.restore();
}
