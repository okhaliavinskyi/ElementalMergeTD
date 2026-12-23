import { audioEngine } from './AudioEngine';
import { ELEMENT_COLORS } from './constants';
import {
  ALL_MERGE_KEYS,
  ALL_T2_IDS,
  DragonT2Id,
  HYBRID_T2_IDS,
  MergeKey,
  MONO_T2_IDS,
} from './DragonRegistry';
import { SpriteSheetAutoSlicer } from './SpriteSheetAutoSlicer';
import { ElementType, EnemyKind, SpriteAsset } from './types';

export interface GameAssets {
  arenaBgFull: HTMLImageElement;
  citadelBgAa: HTMLImageElement | null;
  stonePedestal: SpriteAsset;
  gameLogo: HTMLImageElement;
  victoryBanner: HTMLImageElement;

  elementIcons: Record<ElementType, SpriteAsset>;
  hudEggs: Record<ElementType, SpriteAsset>;
  hudEggsCharged: Record<ElementType, SpriteAsset>;

  eggGlowing: SpriteAsset;
  eggHatched: SpriteAsset;

  guardiansT1: Record<ElementType, SpriteAsset>;
  guardiansT2: Record<ElementType, SpriteAsset>;
  guardiansT1Atk: Record<ElementType, SpriteAsset>;
  guardiansT2Atk: Record<ElementType, SpriteAsset>;

  // Multi-frame 4x3 animation sheets (12 frames each, baseline anchor 0.5, 0.90)
  guardiansT1Anim: Record<ElementType, SpriteAsset[]>;
  eggsAnim: Record<ElementType, SpriteAsset[]>;
  eggUniversalAnim: SpriteAsset[];
  enemiesAnim: Record<EnemyKind, SpriteAsset[]>;
  enemyBoarAnimFrames: SpriteAsset[];

  // Multi-frame 6x3 animation sheets (18 frames each, baseline anchor 0.5, 0.88)
  dragonsT2Anim: Record<DragonT2Id, SpriteAsset[]>;
  dedicatedT2Ids: Set<DragonT2Id>;
  mergesAnim: Record<MergeKey, SpriteAsset[]>;

  enemies: Record<EnemyKind, SpriteAsset>;
  enemiesWalk2: Partial<Record<EnemyKind, SpriteAsset>>;

  projectiles: Record<ElementType, SpriteAsset>;
  vfxExplosionFire: SpriteAsset;
  vfxSplashWater: SpriteAsset;
  auraGreen: SpriteAsset;
  auraGold: SpriteAsset;

  beamFireBreath: SpriteAsset;
  beamFrostBreath: SpriteAsset;
  beamLightChain: SpriteAsset;
  vfxFireworkBurst: SpriteAsset;
  vfxHatchGlow: SpriteAsset;
  vfxTileMatchGlow: SpriteAsset;

  hudManaPanel: SpriteAsset;
  uiHpBar: SpriteAsset;
  iconHeart: SpriteAsset;
  iconSkull: SpriteAsset;
  btnPause: SpriteAsset;
  btnBlueAction: SpriteAsset;
  btnRedDismiss: SpriteAsset;
  uiPointerHand: SpriteAsset;
}

const BASE_URL = import.meta.env.BASE_URL || '/';

function assetUrl(relPath: string): string {
  return `${BASE_URL}${relPath.replace(/^\/+/, '')}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error(`Failed to load ${src}: ${e}`));
    img.src = assetUrl(src);
  });
}

function tryLoadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = assetUrl(src);
  });
}

async function tryLoadImageWithFallback(baseNoExt: string): Promise<HTMLImageElement | null> {
  return (await tryLoadImage(`${baseNoExt}.webp`)) ?? (await tryLoadImage(`${baseNoExt}.png`));
}

/**
 * Generates a stylized red dismiss button sprite matching the HUD button aesthetics.
 */
function createRedDismissButtonSprite(): SpriteAsset {
  const w = 320;
  const h = 92;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Outer dark gold / bronze rim
  ctx.fillStyle = '#4a1812';
  ctx.beginPath();
  ctx.roundRect(2, 6, w - 4, h - 8, 22);
  ctx.fill();

  const grad = ctx.createLinearGradient(0, 4, 0, h - 6);
  grad.addColorStop(0, '#ff6854');
  grad.addColorStop(0.45, '#d62828');
  grad.addColorStop(1, '#8c1218');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#ffd17a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(4, 4, w - 8, h - 12, 20);
  ctx.fill();
  ctx.stroke();

  // Top glossy highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.roundRect(14, 10, w - 28, (h - 24) * 0.42, 12);
  ctx.fill();

  return { canvas, width: w, height: h, anchorX: 0.5, anchorY: 0.5, sourceWidth: w, sourceHeight: h };
}

/**
 * Punches out the opaque green/dark track baked into `uiHpBar` (08_ui_hud_sheet) so live
 * enemy HP fills and white trailing ghost bars render cleanly inside the ornate bronze bezel.
 */
function punchOutHpBarTrack(asset: SpriteAsset): SpriteAsset {
  const ctx = asset.canvas.getContext('2d');
  if (!ctx) return asset;
  const w = asset.width;
  const h = asset.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    if (ny < 0.3 || ny > 0.69) continue;
    const cornerInset = Math.abs(ny - 0.495) * 0.08;
    const minNx = 0.116 + cornerInset;
    const maxNx = 0.9 - cornerInset;
    const rowOffset = y * w * 4;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      if (nx >= minNx && nx <= maxNx) {
        data[rowOffset + x * 4 + 3] = 0;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return asset;
}

/**
 * Programmatic 18-frame mono-merge fallback when `merge_<el>_<el>_6x3.png` is missing on disk:
 * - Frames 0..6: two T1 dragons spiral inward in an elemental vortex + peak vfx_hatch_glow on frame 6
 * - Frames 7..17: smooth emergence and landing from the loaded `t2_<el>_anim_6x3.png` sheet
 */
function buildProceduralMonoMergeFrames(
  el: ElementType,
  t1Frames: SpriteAsset[],
  t2Frames: SpriteAsset[],
  hatchGlow: SpriteAsset
): SpriteAsset[] {
  const cellW = 453;
  const cellH = 510;
  const anchorX = 0.5;
  const anchorY = 0.88;
  const color = ELEMENT_COLORS[el];
  const t1Base = t1Frames[0];
  const frames: SpriteAsset[] = [];

  for (let i = 0; i < 18; i++) {
    const canvas = document.createElement('canvas');
    canvas.width = cellW;
    canvas.height = cellH;
    const ctx = canvas.getContext('2d')!;
    const cx = cellW * 0.5;
    const cy = cellH * 0.54;

    if (i <= 6) {
      const p = i / 6;
      const radius = (1 - p) * 105;
      const angle = p * Math.PI * 2.2;
      const scale = 1 - p * 0.42;

      // Swirling elemental vortex rings
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.35 + p * 0.55;
      ctx.lineWidth = 8 + p * 10;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(22, radius + 35), angle, angle + Math.PI * 1.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(14, radius + 16), angle + Math.PI, angle + Math.PI * 2.45);
      ctx.stroke();
      ctx.restore();

      // Two T1 dragons orbiting inward
      if (t1Base && i < 6) {
        const drawH = 190 * scale;
        const drawW = (t1Base.width / t1Base.height) * drawH;
        const ax = cx + Math.cos(angle) * radius;
        const ay = cy + Math.sin(angle) * radius * 0.65;
        const bx = cx - Math.cos(angle) * radius;
        const by = cy - Math.sin(angle) * radius * 0.65;

        ctx.save();
        ctx.globalAlpha = Math.max(0.2, 1 - p * 0.75);
        ctx.drawImage(t1Base.canvas, ax - drawW * 0.5, ay - drawH * 0.5, drawW, drawH);
        ctx.translate(bx, by);
        ctx.scale(-1, 1);
        ctx.drawImage(t1Base.canvas, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        ctx.restore();
      }

      // Peak flash on frame 5..6
      if (i >= 5) {
        const glowS = i === 6 ? 390 : 250;
        ctx.save();
        ctx.globalAlpha = i === 6 ? 1.0 : 0.7;
        ctx.drawImage(hatchGlow.canvas, cx - glowS * 0.5, cy - glowS * 0.5, glowS, glowS);
        ctx.restore();
      }
    } else {
      // Frames 7..17: emerge -> descend -> land -> victorious roar -> idle 0
      const emergeP = (i - 7) / 10;
      const t2Map = [7, 8, 9, 10, 11, 12, 11, 10, 14, 15, 0];
      const srcIdx = t2Map[Math.min(t2Map.length - 1, i - 7)];
      const t2Spr = t2Frames[srcIdx] ?? t2Frames[0];

      if (i <= 9) {
        const glowS = 340 * (1 - (i - 7) * 0.25);
        ctx.save();
        ctx.globalAlpha = 0.85 - (i - 7) * 0.25;
        ctx.drawImage(hatchGlow.canvas, cx - glowS * 0.5, cy - glowS * 0.5, glowS, glowS);
        ctx.restore();
      }

      if (t2Spr) {
        const liftY = i <= 11 ? (11 - i) * -14 : 0;
        const sc = 0.72 + Math.min(1, emergeP * 1.4) * 0.28;
        const refH = t2Spr.sourceHeight ?? cellH;
        const unit = (cellH / refH) * sc;
        const dw = t2Spr.width * unit;
        const dh = t2Spr.height * unit;
        const ax = t2Spr.anchorX ?? 0.5;
        const ay = t2Spr.anchorY ?? 0.88;
        ctx.save();
        ctx.globalAlpha = Math.min(1, 0.45 + emergeP * 1.2);
        ctx.drawImage(t2Spr.canvas, cellW * anchorX - dw * ax, cellH * anchorY + liftY - dh * ay, dw, dh);
        ctx.restore();
      }
    }

    frames.push({
      canvas,
      width: cellW,
      height: cellH,
      anchorX,
      anchorY,
      sourceWidth: cellW,
      sourceHeight: cellH,
    });
  }

  return frames;
}

/**
 * Derives an 18-frame combat/idle animation sheet from the second half (frames 9..17)
 * of a hybrid merge sheet when a dedicated `t2_<pair>_anim_6x3.png` file is not present on disk.
 * Frame layout matches the T2 state machine:
 * - 0..5: idle breathing + blink pose
 * - 6..9: anticipation crouch -> lift -> rear -> head prep
 * - 10..13: active elemental roar/breath burst
 * - 14..17: recover wings -> standing stance
 */
function buildCombatFramesFromMergeSheet(mergeFrames: SpriteAsset[]): SpriteAsset[] {
  const f = (idx: number) => mergeFrames[Math.min(mergeFrames.length - 1, Math.max(0, idx))];
  return [
    // 0..5 idle (standing frames 15..17)
    f(15),
    f(16),
    f(17),
    f(16),
    f(15),
    f(17),
    // 6..9 anticipation (crouch -> lift -> rear -> open prep)
    f(11),
    f(10),
    f(9),
    f(12),
    // 10..13 attack (roar / elemental breath burst -> smoke exhale)
    f(12),
    f(13),
    f(13),
    f(14),
    // 14..17 recover (settle wings -> idle)
    f(14),
    f(15),
    f(16),
    f(17),
  ];
}

/**
 * Extracts a clean hand-painted stone pedestal from Pad 1 of arenaBgFull (cx=378, cy=373)
 * and applies an elliptical radial feather mask so it blends seamlessly onto any grass patch.
 */
function extractFeatheredPedestal(arenaBgFull: HTMLImageElement): SpriteAsset {
  const w = 152;
  const h = 104;
  const srcX = 378 - w * 0.5;
  const srcY = 373 - h * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(arenaBgFull, srcX, srcY, w, h, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const rx = w * 0.49;
  const ry = h * 0.48;
  const cx = w * 0.5;
  const cy = h * 0.5;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const normDist = Math.hypot(dx, dy);
      if (normDist >= 1.0) {
        data[(y * w + x) * 4 + 3] = 0;
      } else if (normDist > 0.78) {
        const alphaScale = 1 - (normDist - 0.78) / 0.22;
        const idx = (y * w + x) * 4 + 3;
        data[idx] = Math.round(data[idx] * alphaScale * alphaScale);
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return { canvas, width: w, height: h, anchorX: 0.5, anchorY: 0.5, sourceWidth: w, sourceHeight: h };
}

export async function loadAllAssets(): Promise<GameAssets> {
  const [
    arenaBgFull,
    sheet04,
    sheet05,
    sheet06,
    sheet07,
    sheet08,
    gameLogo,
    victoryBanner,
    sheet11,
    sheet12,
    sheet13,
    sheet14,
    sheetDragonFire,
    sheetDragonWater,
    sheetDragonNature,
    sheetDragonLight,
    sheetDragonDark,
    sheetEggUniversal,
    sheetEggFire,
    sheetEggWater,
    sheetEggNature,
    sheetEggLight,
    sheetEggDark,
    sheetEnemySlime,
    sheetEnemyImp,
    sheetEnemyBoar,
    sheetEnemyKnight,
    sheetEnemyStoneGolem,
    sheetEnemyMagmaGolem,
    t2RawImages,
    mergeRawImages,
    citadelBgAa,
  ] = await Promise.all([
    loadImage('assets/01_td_arena_bg_full.webp'),
    loadImage('assets/04_guardians_tier1_sheet.webp'),
    loadImage('assets/05_enemies_sheet.webp'),
    loadImage('assets/06_guardians_tier2_sheet.webp'),
    loadImage('assets/07_vfx_projectiles_sheet.webp'),
    loadImage('assets/08_ui_hud_sheet.webp'),
    loadImage('assets/09_game_logo.webp'),
    loadImage('assets/10_victory_banner.webp'),
    loadImage('assets/11_hud_mana_eggs_sheet.webp'),
    loadImage('assets/12_guardians_anim_sheet.webp'),
    loadImage('assets/13_enemies_extra_sheet.webp'),
    loadImage('assets/14_vfx_beams_and_celebration_sheet.webp'),
    loadImage('assets/dragon_fire_anim_4x3.webp'),
    loadImage('assets/dragon_water_anim_4x3.webp'),
    loadImage('assets/dragon_nature_anim_4x3.webp'),
    loadImage('assets/dragon_light_anim_4x3.webp'),
    loadImage('assets/dragon_dark_anim_4x3.webp'),
    loadImage('assets/egg_00_universal_anim_4x3.webp'),
    loadImage('assets/egg_01_fire_anim_4x3.webp'),
    loadImage('assets/egg_02_water_anim_4x3.webp'),
    loadImage('assets/egg_03_nature_anim_4x3.webp'),
    loadImage('assets/egg_04_light_anim_4x3.webp'),
    loadImage('assets/egg_05_dark_anim_4x3.webp'),
    loadImage('assets/enemy_01_slime_anim_4x3.webp'),
    loadImage('assets/enemy_02a_imp_demon_anim_4x3.webp'),
    loadImage('assets/enemy_02b_boar_2d_anim_4x3.webp'),
    loadImage('assets/enemy_03_shield_knight_anim_4x3.webp'),
    loadImage('assets/enemy_04_stone_golem_anim_4x3.webp'),
    loadImage('assets/enemy_05_magma_golem_anim_4x3.webp'),
    Promise.all(ALL_T2_IDS.map((id) => tryLoadImageWithFallback(`assets/dragons_t2/t2_${id}_anim_6x3`))),
    Promise.all(ALL_MERGE_KEYS.map((key) => tryLoadImageWithFallback(`assets/merges/merge_${key}_6x3`))),
    tryLoadImageWithFallback('assets/citadel_bg_aa'),
    audioEngine.preloadAll(),
  ]);

  // 11_hud_mana_eggs_sheet.png (5x2)
  const s11 = SpriteSheetAutoSlicer.sliceGrid(sheet11, 5, 2, 10);
  const hudEggs: Record<ElementType, SpriteAsset> = {
    fire: s11[0],
    water: s11[1],
    nature: s11[2],
    light: s11[3],
    dark: s11[4],
  };
  const elementIcons = hudEggs;
  const hudEggsCharged: Record<ElementType, SpriteAsset> = {
    fire: s11[5],
    water: s11[6],
    nature: s11[7],
    light: s11[8],
    dark: s11[9],
  };

  // 04_guardians_tier1_sheet.png (3x2)
  const g1 = SpriteSheetAutoSlicer.sliceGrid(sheet04, 3, 2);
  const eggGlowing = g1[0];
  const guardiansT1: Record<ElementType, SpriteAsset> = {
    fire: g1[1],
    water: g1[2],
    nature: g1[3],
    light: g1[4],
    dark: g1[5],
  };

  // 06_guardians_tier2_sheet.png (3x2)
  const g2 = SpriteSheetAutoSlicer.sliceGrid(sheet06, 3, 2);
  const eggHatched = g2[0];
  const guardiansT2: Record<ElementType, SpriteAsset> = {
    fire: g2[1],
    water: g2[2],
    nature: g2[3],
    light: g2[4],
    dark: g2[5],
  };

  // 12_guardians_anim_sheet.png (5x2)
  const s12 = SpriteSheetAutoSlicer.sliceGrid(sheet12, 5, 2, 12);
  const guardiansT1Atk: Record<ElementType, SpriteAsset> = {
    fire: s12[0],
    water: s12[1],
    nature: s12[2],
    light: s12[3],
    dark: s12[4],
  };
  const guardiansT2Atk: Record<ElementType, SpriteAsset> = {
    fire: s12[5],
    water: s12[6],
    nature: s12[7],
    light: s12[8],
    dark: s12[9],
  };

  // Uniform 4x3 (12-frame) sprite sheet slicing with consistent baseline anchor (0.5, 0.90)
  const guardiansT1Anim: Record<ElementType, SpriteAsset[]> = {
    fire: SpriteSheetAutoSlicer.sliceGrid(sheetDragonFire, 4, 3),
    water: SpriteSheetAutoSlicer.sliceGrid(sheetDragonWater, 4, 3),
    nature: SpriteSheetAutoSlicer.sliceGrid(sheetDragonNature, 4, 3),
    light: SpriteSheetAutoSlicer.sliceGrid(sheetDragonLight, 4, 3),
    dark: SpriteSheetAutoSlicer.sliceGrid(sheetDragonDark, 4, 3),
  };
  for (const frames of Object.values(guardiansT1Anim)) {
    SpriteSheetAutoSlicer.normalizeFootBaseline(frames, 0, 0.842, 0.04);
    SpriteSheetAutoSlicer.stabilizeIdleAnchors(
      frames,
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      0.055,
      0.035,
      0
    );
  }

  const eggUniversalAnim = SpriteSheetAutoSlicer.sliceGrid(sheetEggUniversal, 4, 3);
  SpriteSheetAutoSlicer.normalizeFootBaseline(eggUniversalAnim, 2, 0.9, 0.09);
  SpriteSheetAutoSlicer.stabilizeIdleAnchors(eggUniversalAnim, [2, 1, 3, 4, 5, 6, 7], 0.05, 0.08, 2);

  const eggsAnim: Record<ElementType, SpriteAsset[]> = {
    fire: SpriteSheetAutoSlicer.sliceGrid(sheetEggFire, 4, 3),
    water: SpriteSheetAutoSlicer.sliceGrid(sheetEggWater, 4, 3),
    nature: SpriteSheetAutoSlicer.sliceGrid(sheetEggNature, 4, 3),
    light: SpriteSheetAutoSlicer.sliceGrid(sheetEggLight, 4, 3),
    dark: SpriteSheetAutoSlicer.sliceGrid(sheetEggDark, 4, 3),
  };
  for (const frames of Object.values(eggsAnim)) {
    SpriteSheetAutoSlicer.normalizeFootBaseline(frames, 2, 0.9, 0.09);
    SpriteSheetAutoSlicer.stabilizeIdleAnchors(frames, [2, 1, 3, 4, 5, 6, 7], 0.05, 0.08, 2);
  }

  const enemyBoarAnimFrames = SpriteSheetAutoSlicer.sliceGrid(sheetEnemyBoar, 4, 3);
  SpriteSheetAutoSlicer.normalizeFootBaseline(enemyBoarAnimFrames, 3, 0.89, 0.11);
  const enemiesAnim: Record<EnemyKind, SpriteAsset[]> = {
    slime: SpriteSheetAutoSlicer.sliceGrid(sheetEnemySlime, 4, 3),
    imp: SpriteSheetAutoSlicer.sliceGrid(sheetEnemyImp, 4, 3),
    shield_knight: SpriteSheetAutoSlicer.sliceGrid(sheetEnemyKnight, 4, 3),
    stone_golem: SpriteSheetAutoSlicer.sliceGrid(sheetEnemyStoneGolem, 4, 3),
    magma_golem: SpriteSheetAutoSlicer.sliceGrid(sheetEnemyMagmaGolem, 4, 3),
  };
  SpriteSheetAutoSlicer.normalizeFootBaseline(enemiesAnim.imp, 3, 0.89, 0.11);
  for (const heavyKind of ['shield_knight', 'stone_golem', 'magma_golem'] as const) {
    SpriteSheetAutoSlicer.normalizeFootBaseline(enemiesAnim[heavyKind], 0, 0.935, 0.05);
    SpriteSheetAutoSlicer.stabilizeIdleAnchors(
      enemiesAnim[heavyKind],
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      0.06,
      0.03,
      0
    );
  }

  // 05_enemies_sheet.png (2x2) & 13_enemies_extra_sheet.png (4x2) — legacy fallback
  const en = SpriteSheetAutoSlicer.sliceGrid(sheet05, 2, 2);
  const s13 = SpriteSheetAutoSlicer.sliceGrid(sheet13, 4, 2);
  const enemies: Record<EnemyKind, SpriteAsset> = {
    slime: enemiesAnim.slime[0] ?? en[0],
    imp: enemiesAnim.imp[0] ?? en[1],
    shield_knight: enemiesAnim.shield_knight[0] ?? s13[0],
    stone_golem: enemiesAnim.stone_golem[0] ?? en[2],
    magma_golem: enemiesAnim.magma_golem[0] ?? en[3],
  };
  const enemiesWalk2: Partial<Record<EnemyKind, SpriteAsset>> = {
    shield_knight: enemiesAnim.shield_knight[4] ?? s13[1],
    imp: enemiesAnim.imp[4] ?? s13[2],
    slime: enemiesAnim.slime[4] ?? s13[3],
    stone_golem: enemiesAnim.stone_golem[4] ?? s13[5],
    magma_golem: enemiesAnim.magma_golem[4] ?? s13[7],
  };

  // 07_vfx_projectiles_sheet.png (3x3)
  const vfx = SpriteSheetAutoSlicer.sliceGrid(sheet07, 3, 3);
  const projectiles: Record<ElementType, SpriteAsset> = {
    fire: vfx[0],
    water: vfx[1],
    light: vfx[2],
    nature: vfx[3],
    dark: vfx[4],
  };

  // 14_vfx_beams_and_celebration_sheet.png (3x2, soft alphaThreshold = 8)
  const s14 = SpriteSheetAutoSlicer.sliceGrid(sheet14, 3, 2, 8);
  const vfxHatchGlow = s14[4];

  // Uniform 6x3 (18-frame) slicing with baseline anchor (0.5, 0.88) for merges & T2 dragons
  const mergesAnim = {} as Record<MergeKey, SpriteAsset[]>;
  ALL_MERGE_KEYS.forEach((key, idx) => {
    const raw = mergeRawImages[idx];
    if (raw) {
      mergesAnim[key] = SpriteSheetAutoSlicer.sliceGrid(raw, 6, 3, 14, 0.5, 0.88);
      SpriteSheetAutoSlicer.normalizeFootBaseline(mergesAnim[key], 17, 0.876, 0.06, 0.88);
      SpriteSheetAutoSlicer.stabilizeIdleAnchors(
        mergesAnim[key],
        [17, 11, 12, 13, 14, 15, 16],
        0.08,
        0.05,
        17
      );
    }
  });

  const dragonsT2Anim = {} as Record<DragonT2Id, SpriteAsset[]>;
  const dedicatedT2Ids = new Set<DragonT2Id>();
  ALL_T2_IDS.forEach((id, idx) => {
    const raw = t2RawImages[idx];
    if (raw) {
      dragonsT2Anim[id] = SpriteSheetAutoSlicer.sliceGrid(raw, 6, 3, 16, 0.5, 0.88);
      dedicatedT2Ids.add(id);
      SpriteSheetAutoSlicer.normalizeFootBaseline(dragonsT2Anim[id], 0, 0.876, 0.04, 0.88);
      SpriteSheetAutoSlicer.stabilizeIdleAnchors(
        dragonsT2Anim[id],
        [0, 1, 2, 3, 4, 5, 14, 15, 16, 17],
        0.09,
        0.05,
        0
      );
      SpriteSheetAutoSlicer.stabilizeIdleAnchors(
        dragonsT2Anim[id],
        [0, 6, 7, 8, 9, 10, 11, 12, 13],
        0.075,
        0.065,
        0
      );
    }
  });

  // Fallback for any missing mono T2 combat sheet -> use static guardiansT2 / merge frames
  for (const el of MONO_T2_IDS) {
    if (!dragonsT2Anim[el]) {
      const mKey = `${el}_${el}` as MergeKey;
      if (mergesAnim[mKey]) {
        dragonsT2Anim[el] = buildCombatFramesFromMergeSheet(mergesAnim[mKey]);
      } else {
        dragonsT2Anim[el] = Array.from({ length: 18 }, () => guardiansT2[el]);
      }
    }
  }

  // Fallback for any missing mono merge sheet -> build procedural 18-frame swirl + emerge
  for (const el of MONO_T2_IDS) {
    const mKey = `${el}_${el}` as MergeKey;
    if (!mergesAnim[mKey]) {
      mergesAnim[mKey] = buildProceduralMonoMergeFrames(
        el,
        guardiansT1Anim[el],
        dragonsT2Anim[el],
        vfxHatchGlow
      );
    }
  }

  // Seamless fallback for cross-hybrid T2 combat sheets -> derive 18 frames from merge sheet frames 9..17
  for (const hId of HYBRID_T2_IDS) {
    if (!dragonsT2Anim[hId]) {
      if (mergesAnim[hId]) {
        dragonsT2Anim[hId] = buildCombatFramesFromMergeSheet(mergesAnim[hId]);
      } else {
        const primary = hId.split('_')[0] as ElementType;
        dragonsT2Anim[hId] = dragonsT2Anim[primary];
      }
    }
  }

  // 08_ui_hud_sheet.png
  const hudManaPanel = SpriteSheetAutoSlicer.sliceRectWithTrim(sheet08, 0.17, 0.03, 0.83, 0.22);
  const uiHpBar = punchOutHpBarTrack(
    SpriteSheetAutoSlicer.sliceRectWithTrim(sheet08, 0.17, 0.23, 0.83, 0.38)
  );
  const iconHeart = SpriteSheetAutoSlicer.sliceRectWithTrim(sheet08, 0.06, 0.40, 0.33, 0.65);
  const iconSkull = SpriteSheetAutoSlicer.sliceRectWithTrim(sheet08, 0.38, 0.40, 0.62, 0.65);
  const btnPause = SpriteSheetAutoSlicer.sliceRectWithTrim(sheet08, 0.68, 0.40, 0.93, 0.65);
  const btnBlueAction = SpriteSheetAutoSlicer.sliceRectWithTrim(sheet08, 0.14, 0.72, 0.52, 0.92);
  const btnRedDismiss = createRedDismissButtonSprite();
  const uiPointerHand = SpriteSheetAutoSlicer.sliceRectWithTrim(sheet08, 0.56, 0.67, 0.86, 0.96);
  const stonePedestal = extractFeatheredPedestal(arenaBgFull);

  return {
    arenaBgFull,
    citadelBgAa,
    stonePedestal,
    gameLogo,
    victoryBanner,
    elementIcons,
    hudEggs,
    hudEggsCharged,
    eggGlowing,
    eggHatched,
    guardiansT1,
    guardiansT2,
    guardiansT1Atk,
    guardiansT2Atk,
    guardiansT1Anim,
    eggsAnim,
    eggUniversalAnim,
    enemiesAnim,
    enemyBoarAnimFrames,
    dragonsT2Anim,
    dedicatedT2Ids,
    mergesAnim,
    enemies,
    enemiesWalk2,
    projectiles,
    vfxExplosionFire: vfx[5],
    vfxSplashWater: vfx[6],
    auraGreen: vfx[7],
    auraGold: vfx[8],
    beamFireBreath: s14[0],
    beamFrostBreath: s14[1],
    beamLightChain: s14[2],
    vfxFireworkBurst: s14[3],
    vfxHatchGlow,
    vfxTileMatchGlow: s14[5],
    hudManaPanel,
    uiHpBar,
    iconHeart,
    iconSkull,
    btnPause,
    btnBlueAction,
    btnRedDismiss,
    uiPointerHand,
  };
}
