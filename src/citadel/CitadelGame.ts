import type { GameAssets } from '../AssetManager';
import { audioEngine } from '../AudioEngine';
import {
  evaluateBreathWave,
  nextBlinkState,
  resolveT1IdleFrame,
  resolveT2IdleFrame,
} from '../DragonIdleAnim';
import type { DragonT2Id } from '../DragonRegistry';
import { Storage } from '../Storage';
import type { ElementType, SpriteAsset, TimeScale, Vec2 } from '../types';
import {
  buildCitadelBackdropCanvas,
  drawAnimatedBraziers,
  drawArcaneSpawnRift,
  drawFortifiedHazardGate,
  drawGildedTreasureLoot,
  drawOrnateButtonBase,
  drawOrnatePanel,
} from './CitadelArt';
import {
  ARENA_LEFT,
  ARENA_SIZE,
  ARENA_TOP,
  BARRIER_RECT,
  CELL_SIZE,
  CITADEL_BASE_CRIT_CHANCE,
  CITADEL_BLESSINGS,
  CITADEL_BLESSING_WAVES,
  CITADEL_CAMPAIGN_WAVES,
  CITADEL_HEIGHT,
  CITADEL_LEVELS,
  CITADEL_MAX_LEVEL,
  CITADEL_SELL_REFUND,
  CITADEL_START_GOLD,
  CITADEL_TILE_META,
  CITADEL_WIDTH,
  DIFFICULTY_PRESETS,
  GATE_IMPACT_POS,
  GRID_COLS,
  GRID_HEIGHT,
  GRID_LEFT,
  GRID_ROWS,
  GRID_TOP,
  GRID_WIDTH,
  SHOP_TIERS,
  formatCompactNum,
  getCellCenter,
  getCitadelWaveDef,
  getTileBonus,
  hitGridCell,
  samplePerimeterPath,
} from './citadelConfig';
import type {
  CitadelBlessingDef,
  CitadelBlessingId,
  CitadelCallbacks,
  CitadelCardTier,
  CitadelChainArc,
  CitadelCoinFly,
  CitadelDifficulty,
  CitadelEnemy,
  CitadelExplosionVfx,
  CitadelFloatingText,
  CitadelLevelSpec,
  CitadelLoot,
  CitadelParticle,
  CitadelProjectile,
  CitadelRect as Rect,
  CitadelSlashArc,
  CitadelStatus,
  CitadelUnit,
  CitadelWaveSpawnGroup,
} from './citadelTypes';

interface SpawnEntry {
  group: CitadelWaveSpawnGroup;
  remaining: number;
  timer: number;
}

interface AmbientFirefly {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  phase: number;
  speed: number;
  radius: number;
  alpha: number;
}

export class CitadelGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private assets: GameAssets;
  private callbacks: CitadelCallbacks;
  private backdropCanvas: HTMLCanvasElement;

  private rafId: number | null = null;
  private inputAbort = new AbortController();
  private destroyed = false;
  private lastTimestamp = 0;

  private totalTime = 0;
  private timeScale: TimeScale = 1;
  private status: CitadelStatus = 'playing';
  private difficulty: CitadelDifficulty = 'normal';
  private isEndless = false;
  private atlasOpen = false;
  private atlasOpenedFromPause = false;

  // Roguelite blessings
  private activeBlessings = new Map<CitadelBlessingId, number>();
  private blessingChoices: CitadelBlessingDef[] = [];
  private blessingModalOpen = false;

  // Economy & progression
  private gold = CITADEL_START_GOLD;
  private gateHp = 20;
  private gateMaxHp = 20;
  private gateFlashTimer = 0;
  private shopTier: 1 | 2 | 3 | 4 | 5 = 1;
  private cardPurchases: Record<CitadelCardTier, number> = { B: 0, A: 0, S: 0 };
  private waveNumber = 1;
  private waveTotalToSpawn = 0;
  private waveKilledCount = 0;
  private waveClearBanner = '';
  private waveClearBannerTimer = 0;
  private interWaveTimer = 0;
  private waitingNextWave = false;
  private passiveGoldAccum = 0;
  private totalMerges = 0;
  private totalKills = 0;
  private runMaxLevel = 1;
  private runScore = 0;
  private nextId = 1;

  // Active Systems: Kill Streak, Golden Fever, Wrath Overdrive, Focus Target
  private killStreak = 0;
  private killStreakTimer = 0;
  private goldenFeverTimer = 0;
  private wrathCharge = 0; // 0..100
  private wrathActiveTimer = 0;
  private focusEnemyId: number | null = null;
  private focusLootId: number | null = null;

  // Cascade auto-merge
  private cascadeActive = false;
  private cascadeTimer = 0;
  private cascadeStep = 0;

  // Banner & Juice
  private discoveryBanner: { level: number; nameRu: string; color: string; timer: number; maxTimer: number } | null = null;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private cameraZoom = 1;
  private cameraZoomVel = 0;
  private goldHudScale = 1;
  private goldHudVel = 0;
  private screenFlashAlpha = 0;
  private screenFlashColor = '#ffe990';

  // Entities
  private units: CitadelUnit[] = [];
  private enemies: CitadelEnemy[] = [];
  private loot: CitadelLoot[] = [];
  private projectiles: CitadelProjectile[] = [];
  private chains: CitadelChainArc[] = [];
  private slashes: CitadelSlashArc[] = [];
  private explosions: CitadelExplosionVfx[] = [];
  private particles: CitadelParticle[] = [];
  private floatingTexts: CitadelFloatingText[] = [];
  private coinFlies: CitadelCoinFly[] = [];
  private spawnQueue: SpawnEntry[] = [];
  private fireflies: AmbientFirefly[] = [];

  // Selection & drag state
  private selectedUnitId: number | null = null;
  private draggingUnitId: number | null = null;
  private dragStartPos: Vec2 = { x: 0, y: 0 };
  private dragPos: Vec2 = { x: 0, y: 0 };
  private dragMoved = false;
  private hoveredCell: { col: number; row: number } | null = null;
  private overSellZone = false;
  private shopFlash: Record<CitadelCardTier, number> = { B: 0, A: 0, S: 0 };

  // HUD Rects (1080x1920)
  private backArenaBtnRect: Rect = { x: 24, y: 24, w: 184, h: 72 };
  private speedBtnRect: Rect = { x: 220, y: 24, w: 94, h: 72 };
  private coinPillRect: Rect = { x: 326, y: 18, w: 512, h: 84 };
  private atlasBtnRect: Rect = { x: 856, y: 24, w: 88, h: 72 };
  private pauseBtnRect: Rect = { x: 960, y: 24, w: 96, h: 72 };

  private wavePillRect: Rect = { x: 24, y: 112, w: 368, h: 70 };
  private gatePillRect: Rect = { x: 406, y: 112, w: 224, h: 70 };
  private wrathPillRect: Rect = { x: 644, y: 112, w: 412, h: 70 };
  private nextWaveBtnRect: Rect = { x: 320, y: 1110, w: 440, h: 78 };

  private shopCardRects: Record<CitadelCardTier, Rect> = {
    B: { x: 46, y: 1264, w: 314, h: 326 },
    A: { x: 383, y: 1264, w: 314, h: 326 },
    S: { x: 720, y: 1264, w: 314, h: 326 },
  };

  private upgradeShopBtnRect: Rect = { x: 46, y: 1610, w: 314, h: 118 };
  private mergeAllBtnRect: Rect = { x: 383, y: 1610, w: 314, h: 118 };
  private sellBtnRect: Rect = { x: 720, y: 1610, w: 314, h: 118 };
  private infoStripRect: Rect = { x: 46, y: 1746, w: 988, h: 142 };

  // Modal rects
  private modalBtn1: Rect = { x: 280, y: 740, w: 520, h: 86 };
  private modalBtn2: Rect = { x: 280, y: 842, w: 520, h: 86 };
  private modalBtnDiff: Rect = { x: 280, y: 944, w: 520, h: 86 };
  private modalBtn3: Rect = { x: 280, y: 1046, w: 520, h: 80 };
  private modalBtn4: Rect = { x: 280, y: 1142, w: 520, h: 80 };
  private modalBtn5: Rect = { x: 280, y: 1238, w: 520, h: 82 };
  private atlasCloseRect: Rect = { x: 320, y: 1640, w: 440, h: 92 };

  // Blessing card rects
  private blessingCardRects: Rect[] = [
    { x: 96, y: 560, w: 888, h: 210 },
    { x: 96, y: 794, w: 888, h: 210 },
    { x: 96, y: 1028, w: 888, h: 210 },
  ];

  // End modal buttons
  private endEndlessRect: Rect = { x: 230, y: 1150, w: 620, h: 88 };
  private endReplayRect: Rect = { x: 230, y: 1258, w: 300, h: 86 };
  private endArenaRect: Rect = { x: 550, y: 1258, w: 300, h: 86 };

  constructor(canvas: HTMLCanvasElement, assets: GameAssets, callbacks: CitadelCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.assets = assets;
    this.callbacks = callbacks;
    this.backdropCanvas = buildCitadelBackdropCanvas(assets);

    this.initFireflies();
    this.bindInput();
    this.resetRun();
  }

  public start(): void {
    this.lastTimestamp = performance.now();
    audioEngine.switchMusic('amb_arena_loop', 0.8);
    const loop = (now: number) => {
      if (this.destroyed) return;
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(rawDt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.inputAbort.abort();
  }

  // Debug / QA helpers
  public debugSpawnUnit(col: number, row: number, level: number): CitadelUnit | null {
    const safeCol = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(col)));
    const safeRow = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(row)));
    const safeLvl = Math.max(1, Math.min(CITADEL_MAX_LEVEL, Math.floor(level)));
    this.units = this.units.filter((u) => !(u.col === safeCol && u.row === safeRow));
    const u = this.createUnit(safeCol, safeRow, safeLvl, 10 * Math.pow(2, safeLvl - 1));
    this.units.push(u);
    this.registerLevelReached(safeLvl, u);
    return u;
  }

  public debugAddGold(amount: number): void {
    this.gold = Math.max(0, Math.round(this.gold + amount));
    this.bumpGoldHud();
  }

  public debugJumpToWave(wave: number): void {
    this.enemies = [];
    this.loot = [];
    this.projectiles = [];
    this.startWave(Math.max(1, Math.floor(wave)));
  }

  public getDebugState() {
    return {
      status: this.status,
      difficulty: this.difficulty,
      gold: this.gold,
      interestPreview: this.computeInterest(),
      gateHp: this.gateHp,
      waveNumber: this.waveNumber,
      shopTier: this.shopTier,
      unitCount: this.units.length,
      enemyCount: this.enemies.length,
      lootCount: this.loot.length,
      runMaxLevel: this.runMaxLevel,
      totalMerges: this.totalMerges,
      killStreak: this.killStreak,
      wrathCharge: Math.round(this.wrathCharge),
      blessingsCount: this.activeBlessings.size,
      timeScale: this.timeScale,
      atlasOpen: this.atlasOpen,
    };
  }

  private blessingStacks(id: CitadelBlessingId): number {
    return this.activeBlessings.get(id) ?? 0;
  }

  private computeInterest(): number {
    const capBase = SHOP_TIERS[this.shopTier].interestCap;
    const bankStacks = this.blessingStacks('rich_treasury');
    const rate = bankStacks > 0 ? 0.15 : 0.1;
    const cap = bankStacks > 0 ? Math.round(capBase * Math.pow(1.8, bankStacks)) : capBase;
    return Math.min(cap, Math.floor(this.gold * rate));
  }

  private initFireflies(): void {
    this.fireflies = [];
    for (let i = 0; i < 24; i++) {
      const bx = 30 + Math.random() * 1020;
      const by = 220 + Math.random() * 1020;
      this.fireflies.push({
        baseX: bx,
        baseY: by,
        x: bx,
        y: by,
        phase: Math.random() * Math.PI * 2,
        speed: 0.7 + Math.random() * 0.9,
        radius: 2.5 + Math.random() * 3.5,
        alpha: 0.35 + Math.random() * 0.5,
      });
    }
  }

  public resetRun(): void {
    const preset = DIFFICULTY_PRESETS[this.difficulty];
    this.status = 'playing';
    this.isEndless = false;
    this.atlasOpen = false;
    this.atlasOpenedFromPause = false;
    this.blessingModalOpen = false;
    this.blessingChoices = [];
    this.activeBlessings.clear();

    this.gold = CITADEL_START_GOLD;
    this.gateHp = preset.gateHp;
    this.gateMaxHp = preset.gateHp;
    this.gateFlashTimer = 0;
    this.shopTier = 1;
    this.cardPurchases = { B: 0, A: 0, S: 0 };
    this.waveNumber = 1;
    this.waveClearBanner = '';
    this.waveClearBannerTimer = 0;
    this.interWaveTimer = 0;
    this.waitingNextWave = false;
    this.passiveGoldAccum = 0;
    this.totalMerges = 0;
    this.totalKills = 0;
    this.runMaxLevel = 1;
    this.runScore = 0;
    this.killStreak = 0;
    this.killStreakTimer = 0;
    this.goldenFeverTimer = 0;
    this.wrathCharge = 0;
    this.wrathActiveTimer = 0;
    this.focusEnemyId = null;
    this.focusLootId = null;

    this.cascadeActive = false;
    this.cascadeTimer = 0;
    this.cascadeStep = 0;
    this.discoveryBanner = null;
    this.shakeTimer = 0;
    this.hitstopTimer = 0;
    this.cameraZoom = 1;
    this.cameraZoomVel = 0;
    this.screenFlashAlpha = 0;

    this.units = [];
    this.enemies = [];
    this.loot = [];
    this.projectiles = [];
    this.chains = [];
    this.slashes = [];
    this.explosions = [];
    this.particles = [];
    this.floatingTexts = [];
    this.coinFlies = [];
    this.spawnQueue = [];
    this.selectedUnitId = null;
    this.draggingUnitId = null;
    this.overSellZone = false;

    // Start with 1 Lv.1 dragon seated proudly on the Golden Center Throne (2,2)!
    const starter = this.createUnit(2, 2, 1, 10);
    this.units.push(starter);
    Storage.recordCitadelLevel(1);

    this.startWave(1);
    audioEngine.switchMusic('amb_arena_loop', 0.6);
  }

  private startWave(waveNum: number): void {
    this.waveNumber = waveNum;
    const def = getCitadelWaveDef(waveNum, this.difficulty);
    this.spawnQueue = def.groups.map((g, idx) => ({
      group: g,
      remaining: g.count,
      timer: g.isBoss ? 1.8 : idx * 0.35 + 0.25,
    }));
    this.waveTotalToSpawn = def.groups.reduce((acc, g) => acc + g.count, 0);
    this.waveKilledCount = 0;
    this.waitingNextWave = false;
    this.interWaveTimer = 0;

    for (const ls of def.loot) {
      const sample = samplePerimeterPath(ls.progress);
      this.loot.push({
        id: this.nextId++,
        kind: ls.kind,
        progress: ls.progress,
        x: sample.x,
        y: sample.y,
        hp: ls.hp,
        maxHp: ls.hp,
        goldReward: ls.goldReward,
        dropsUnitLevel: ls.dropsUnitLevel,
        hitFlash: 0,
        wobble: 0,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }

    if (def.labelRu) {
      this.waveClearBanner = `⚠ ВОЛНА ${waveNum}: ${def.labelRu}`;
      this.waveClearBannerTimer = 2.6;
      if (def.groups.some((g) => g.isBoss)) {
        audioEngine.playSfx('sfx_boss_horn', { volume: 0.72 });
      }
    } else if (waveNum > 1) {
      this.waveClearBanner = `ВОЛНА ${waveNum}`;
      this.waveClearBannerTimer = 1.6;
    }
  }

  private openBlessingPicker(): void {
    const pool = [...CITADEL_BLESSINGS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    this.blessingChoices = pool.slice(0, 3);
    this.blessingModalOpen = true;
    audioEngine.playQuestCompleteSynth();
  }

  private pickBlessing(def: CitadelBlessingDef): void {
    const prev = this.activeBlessings.get(def.id) ?? 0;
    this.activeBlessings.set(def.id, prev + 1);
    if (def.id === 'fortify_gate') {
      this.gateMaxHp += 6;
      this.gateHp = Math.min(this.gateMaxHp, this.gateHp + 6);
    }
    this.blessingModalOpen = false;
    this.blessingChoices = [];
    this.screenFlashAlpha = 0.28;
    this.screenFlashColor = def.accentColor;
    this.addFloatingText(CITADEL_WIDTH * 0.5, 420, `${def.iconGlyph} ${def.titleRu}!`, def.accentColor, '#1a1004', 36);
    audioEngine.playTitanAwakeningSynth();
    // Immediately advance wave if waiting
    if (this.waitingNextWave) {
      this.interWaveTimer = Math.min(this.interWaveTimer, 1.5);
    }
  }

  private triggerWrathUltimate(): void {
    if (this.status !== 'playing' || this.atlasOpen || this.blessingModalOpen) return;
    if (this.wrathCharge < 100) {
      audioEngine.playUiPopSynth(0.7);
      return;
    }
    this.wrathCharge = 0;
    this.wrathActiveTimer = 6.0;
    this.screenFlashAlpha = 0.45;
    this.screenFlashColor = '#ffe56b';
    this.triggerShake(14, 0.35);
    this.triggerZoomPunch(1.032);
    audioEngine.playTitanAwakeningSynth();
    this.addFloatingText(CITADEL_WIDTH * 0.5, 420, '⚡ ГНЕВ ЦИТАДЕЛИ! ×1.6 СКР ⚡', '#ffe86b', '#331400', 38);

    // Strike up to 6 enemies with celestial meteors scaled to strongest dragon!
    const topDps = this.units.reduce((m, u) => Math.max(m, CITADEL_LEVELS[u.level].dps), 20);
    const targets = [...this.enemies].sort((a, b) => b.progress - a.progress).slice(0, 6);
    for (const e of targets) {
      const dmg = Math.max(e.maxHp * 0.22, topDps * 4.2);
      this.damageEnemy(e, dmg, this.units[0]?.id ?? 0, true, false);
      this.spawnExplosion(e.x, e.y, 170, 'fire');
      this.spawnBurst(e.x, e.y, '#ffe55c', 12, 240, true);
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  private createUnit(col: number, row: number, level: number, investedGold: number): CitadelUnit {
    return {
      id: this.nextId++,
      col,
      row,
      level: Math.max(1, Math.min(CITADEL_MAX_LEVEL, level)),
      attackCooldown: 0.12 + Math.random() * 0.2,
      bladeAngle: Math.random() * Math.PI * 2,
      bladeHitCooldowns: new Map(),
      springScaleX: 0.65,
      springScaleY: 1.38,
      springVelX: 2.2,
      springVelY: -2.0,
      recoil: 0,
      idleClock: 0,
      idleOffset: Math.random() * 6,
      blinkTimer: 2 + Math.random() * 3,
      blinkRemaining: 0,
      doubleBlinkQueued: false,
      investedGold: Math.max(5, Math.round(investedGold)),
      totalDamage: 0,
      spawnFlash: 0.55,
      flipX: false,
    };
  }

  private getUnitAt(col: number, row: number): CitadelUnit | undefined {
    return this.units.find((u) => u.col === col && u.row === row);
  }

  private getUnitWorldPos(u: CitadelUnit): Vec2 {
    if (u.swapAnim) {
      const p = Math.min(1, u.swapAnim.t / u.swapAnim.dur);
      const ease = 1 - Math.pow(1 - p, 3);
      const dst = getCellCenter(u.col, u.row);
      const arc = Math.sin(p * Math.PI) * 34;
      return {
        x: u.swapAnim.fromX + (dst.x - u.swapAnim.fromX) * ease,
        y: u.swapAnim.fromY + (dst.y - u.swapAnim.fromY) * ease - arc,
      };
    }
    return getCellCenter(u.col, u.row);
  }

  private getUnitStats(u: CitadelUnit) {
    const spec = CITADEL_LEVELS[u.level];
    const tile = getTileBonus(u.col, u.row);
    const dmgMult = tile === 'throne' ? 1.25 : 1.0;
    const rangeMult = tile === 'throne' ? 1.15 : 1.0;
    const bladeMult = 1 + this.blessingStacks('razor_blades') * 0.35;
    const hasteFromTile = tile === 'bastion' ? 0.18 : 0;
    const hasteFromBlessing = this.blessingStacks('storm_haste') * 0.16;
    const hasteFromWrath = this.wrathActiveTimer > 0 ? 0.6 : 0;
    const totalHaste = 1 + hasteFromTile + hasteFromBlessing + hasteFromWrath;
    const critChance =
      (tile === 'forge' ? 0.22 : 0.04) + this.blessingStacks('crit_fury') * 0.14;
    const critMult = 2.0 + this.blessingStacks('crit_fury') * 0.35;
    return {
      tile,
      damage: spec.damage * dmgMult * (spec.bladeCount > 0 || spec.attackType === 'cleaver' ? bladeMult : 1),
      dps: spec.dps * dmgMult * totalHaste * (spec.bladeCount > 0 || spec.attackType === 'cleaver' ? bladeMult : 1),
      cooldown: spec.cooldown / totalHaste,
      range: spec.range * rangeMult,
      critChance,
      critMult,
      bladeDamage: spec.damage * dmgMult * bladeMult,
    };
  }

  private getCardCost(tier: CitadelCardTier): number {
    const spec = SHOP_TIERS[this.shopTier].cards[tier];
    const raw = Math.min(spec.maxCost, spec.baseCost + this.cardPurchases[tier] * spec.costStep);
    const disc = Math.pow(0.85, this.blessingStacks('merchant_discount'));
    return Math.max(5, Math.round(raw * disc));
  }

  private getSellValue(u: CitadelUnit): number {
    return Math.max(5, Math.round(u.investedGold * CITADEL_SELL_REFUND));
  }

  private countMergeablePairs(): number {
    const counts = new Map<number, number>();
    for (const u of this.units) {
      if (u.level >= CITADEL_MAX_LEVEL) continue;
      counts.set(u.level, (counts.get(u.level) ?? 0) + 1);
    }
    let pairs = 0;
    counts.forEach((c) => {
      pairs += Math.floor(c / 2);
    });
    return pairs;
  }

  private findFirstEmptyCell(): { col: number; row: number } | null {
    const order: { col: number; row: number }[] = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        order.push({ col: c, row: r });
      }
    }
    // Prefer tactical rune tiles first, then road-edge tiles!
    order.sort((a, b) => {
      const aRune = getTileBonus(a.col, a.row) !== 'none' ? 0 : 1;
      const bRune = getTileBonus(b.col, b.row) !== 'none' ? 0 : 1;
      if (aRune !== bRune) return aRune - bRune;
      const aEdge = a.col === 0 || a.col === 4 || a.row === 0 || a.row === 4 ? 0 : 1;
      const bEdge = b.col === 0 || b.col === 4 || b.row === 0 || b.row === 4 ? 0 : 1;
      return aEdge - bEdge;
    });
    for (const cell of order) {
      if (!this.getUnitAt(cell.col, cell.row)) return cell;
    }
    return null;
  }

  private registerLevelReached(level: number, unit?: CitadelUnit): void {
    const isNew = Storage.recordCitadelLevel(level);
    if (level > this.runMaxLevel) {
      this.runMaxLevel = level;
    }
    if (isNew && level >= 2) {
      const spec = CITADEL_LEVELS[level];
      this.discoveryBanner = {
        level,
        nameRu: spec.nameRu,
        color: spec.color,
        timer: level >= 10 ? 2.4 : 1.7,
        maxTimer: level >= 10 ? 2.4 : 1.7,
      };
      if (level >= 10) {
        audioEngine.playTitanAwakeningSynth();
        this.screenFlashAlpha = 0.42;
        this.screenFlashColor = spec.glowColor;
        this.triggerShake(12, 0.35);
        this.triggerZoomPunch(1.03);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
      } else {
        audioEngine.playQuestCompleteSynth();
      }
      if (unit) {
        const pos = this.getUnitWorldPos(unit);
        this.spawnExplosion(pos.x, pos.y, level >= 10 ? 200 : 130, 'glow');
        this.spawnBurst(pos.x, pos.y, spec.color, 20, 260, true);
      }
    }
  }

  private buyCard(tier: CitadelCardTier): void {
    if (this.status !== 'playing' || this.atlasOpen || this.blessingModalOpen) return;
    const cost = this.getCardCost(tier);
    const spec = SHOP_TIERS[this.shopTier].cards[tier];
    if (this.gold < cost) {
      this.addFloatingText(
        this.shopCardRects[tier].x + this.shopCardRects[tier].w * 0.5,
        this.shopCardRects[tier].y + 80,
        'МАЛО ЗОЛОТА',
        '#ff9d8a',
        '#3a0d0a',
        26
      );
      audioEngine.playUiPopSynth(0.65);
      return;
    }

    const critChance = CITADEL_BASE_CRIT_CHANCE + this.blessingStacks('lucky_summon') * 0.12;
    const empty = this.findFirstEmptyCell();
    let spawnLevel = spec.level;
    const isCrit = spawnLevel < CITADEL_MAX_LEVEL && Math.random() < critChance;
    if (isCrit) spawnLevel += 1;

    if (!empty) {
      const match = this.units.find((u) => u.level === spawnLevel && u.level < CITADEL_MAX_LEVEL);
      if (!match) {
        this.addFloatingText(GRID_LEFT + GRID_WIDTH * 0.5, GRID_TOP + GRID_HEIGHT * 0.5, 'СЕТКА ЗАПОЛНЕНА!', '#ffd166', '#2b1608', 36);
        audioEngine.playUiPopSynth(0.7);
        return;
      }
      this.gold -= cost;
      this.cardPurchases[tier] += 1;
      this.shopFlash[tier] = 0.25;
      this.performUpgradeUnit(match, cost, isCrit);
      return;
    }

    this.gold -= cost;
    this.cardPurchases[tier] += 1;
    this.shopFlash[tier] = 0.28;
    const unit = this.createUnit(empty.col, empty.row, spawnLevel, cost);
    this.units.push(unit);
    this.selectedUnitId = unit.id;
    const pos = getCellCenter(empty.col, empty.row);
    const lvlSpec = CITADEL_LEVELS[spawnLevel];
    this.spawnBurst(pos.x, pos.y, lvlSpec.color, isCrit ? 18 : 10, 180, true);
    this.registerLevelReached(spawnLevel, unit);

    if (isCrit) {
      this.addFloatingText(pos.x, pos.y - 68, `КРИТ! УР.${spawnLevel}`, '#ffe55c', '#3c1e00', 30);
      audioEngine.playComboChime(3);
    } else {
      audioEngine.playSfx('sfx_summon_pop', { x: pos.x, volume: 0.72 });
    }
  }

  private upgradeShopTier(): void {
    if (this.status !== 'playing' || this.atlasOpen || this.blessingModalOpen) return;
    if (this.shopTier >= 5) return;
    const cost = SHOP_TIERS[this.shopTier].upgradeCost;
    if (this.gold < cost) {
      this.addFloatingText(
        this.upgradeShopBtnRect.x + this.upgradeShopBtnRect.w * 0.5,
        this.upgradeShopBtnRect.y - 16,
        'МАЛО ЗОЛОТА',
        '#ff9d8a',
        '#3a0d0a',
        24
      );
      audioEngine.playUiPopSynth(0.65);
      return;
    }
    this.gold -= cost;
    this.shopTier = (this.shopTier + 1) as 1 | 2 | 3 | 4 | 5;
    this.cardPurchases = { B: 0, A: 0, S: 0 };
    audioEngine.playAltarAscendSynth(Math.min(3, Math.max(2, this.shopTier)) as 2 | 3);
    this.screenFlashAlpha = 0.28;
    this.screenFlashColor = '#ffe990';
    this.addFloatingText(CITADEL_WIDTH * 0.5, 1235, `ЛАВКА УРОВНЯ ${this.shopTier}!`, '#ffe55c', '#331c00', 40);
    for (const tier of ['B', 'A', 'S'] as CitadelCardTier[]) {
      this.shopFlash[tier] = 0.45;
      const r = this.shopCardRects[tier];
      this.spawnBurst(r.x + r.w * 0.5, r.y + r.h * 0.5, '#ffe55c', 12, 220, true);
    }
  }

  private performUpgradeUnit(target: CitadelUnit, addedGold: number, wasCrit = false): void {
    if (target.level >= CITADEL_MAX_LEVEL) return;
    target.level += 1;
    target.investedGold += addedGold;
    target.springScaleX = 1.44;
    target.springScaleY = 0.66;
    target.springVelX = -3.2;
    target.springVelY = 3.2;
    target.spawnFlash = 0.72;
    target.bladeHitCooldowns.clear();
    this.totalMerges += 1;
    this.runScore += Math.round(target.level * 30 * DIFFICULTY_PRESETS[this.difficulty].scoreMult);
    this.wrathCharge = Math.min(100, this.wrathCharge + 6 + this.blessingStacks('merge_echo') * 10);
    if (this.blessingStacks('merge_echo') > 0) {
      const echoGold = Math.round(target.level * 8 * this.blessingStacks('merge_echo'));
      this.awardGold(echoGold, getCellCenter(target.col, target.row).x, getCellCenter(target.col, target.row).y, true);
    }
    Storage.recordMerge();

    const pos = this.getUnitWorldPos(target);
    const spec = CITADEL_LEVELS[target.level];
    this.spawnRing(pos.x, pos.y, spec.color, target.level >= 10 ? 155 : 95);
    this.spawnExplosion(pos.x, pos.y, target.level >= 10 ? 185 : 105, 'glow');
    this.spawnBurst(pos.x, pos.y, spec.glowColor, target.level >= 10 ? 28 : 16, target.level >= 10 ? 310 : 210, true);

    const label = wasCrit ? `КРИТ! УР.${target.level}` : `УР.${target.level}!`;
    this.addFloatingText(pos.x, pos.y - 72, label, target.level >= 10 ? '#ffe873' : '#ffffff', '#221008', target.level >= 10 ? 38 : 30);

    if (target.level >= 10) {
      this.triggerShake(10, 0.25);
      this.triggerZoomPunch(1.028);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
      this.screenFlashAlpha = 0.34;
      this.screenFlashColor = spec.color;
    }

    audioEngine.playSfx('sfx_merge_evolve', {
      x: pos.x,
      playbackRate: Math.min(1.45, 0.92 + target.level * 0.032),
      volume: 0.78,
    });
    this.registerLevelReached(target.level, target);
  }

  private mergeUnits(source: CitadelUnit, target: CitadelUnit): boolean {
    if (source.id === target.id) return false;
    if (source.level !== target.level || source.level >= CITADEL_MAX_LEVEL) return false;
    const addedGold = source.investedGold;
    const totalDmg = source.totalDamage;
    this.units = this.units.filter((u) => u.id !== source.id);
    target.totalDamage += totalDmg;
    this.selectedUnitId = target.id;
    this.performUpgradeUnit(target, addedGold);
    return true;
  }

  private startCascadeMerge(): void {
    if (this.status !== 'playing' || this.atlasOpen || this.blessingModalOpen) return;
    if (this.countMergeablePairs() === 0) {
      audioEngine.playUiPopSynth(0.7);
      return;
    }
    this.cascadeActive = true;
    this.cascadeTimer = 0;
    this.cascadeStep = 0;
  }

  private executeSingleCascadeMerge(): boolean {
    const byLevel = new Map<number, CitadelUnit[]>();
    for (const u of this.units) {
      if (u.level >= CITADEL_MAX_LEVEL) continue;
      const list = byLevel.get(u.level) ?? [];
      list.push(u);
      byLevel.set(u.level, list);
    }
    const levels = Array.from(byLevel.keys()).sort((a, b) => a - b);
    for (const lvl of levels) {
      const list = byLevel.get(lvl)!;
      if (list.length >= 2) {
        // Keep the unit standing on a tactical rune tile (Throne > Bastion/Forge > Edge)
        const rankCell = (u: CitadelUnit) => {
          const b = getTileBonus(u.col, u.row);
          if (b === 'throne') return 0;
          if (b !== 'none') return 1;
          return u.col === 0 || u.col === 4 || u.row === 0 || u.row === 4 ? 2 : 3;
        };
        list.sort((a, b) => rankCell(a) - rankCell(b));
        this.mergeUnits(list[1], list[0]);
        this.cascadeStep += 1;
        audioEngine.playComboChime(Math.min(8, this.cascadeStep));
        return true;
      }
    }
    return false;
  }

  private sellUnit(u: CitadelUnit): void {
    const val = this.getSellValue(u);
    const pos = this.getUnitWorldPos(u);
    this.units = this.units.filter((x) => x.id !== u.id);
    if (this.selectedUnitId === u.id) this.selectedUnitId = null;
    if (this.draggingUnitId === u.id) this.draggingUnitId = null;
    this.awardGold(val, pos.x, pos.y, true);
    this.spawnBurst(pos.x, pos.y, '#ffd54f', 12, 170, true);
    this.addFloatingText(pos.x, pos.y - 44, `+${formatCompactNum(val)}`, '#ffe55c', '#331c00', 30);
    audioEngine.playInterestChime(2);
  }

  private getGoldMultiplier(): number {
    let mult = 1 + this.blessingStacks('gold_merchant') * 0.22;
    if (this.killStreak >= 30) mult += 0.3;
    else if (this.killStreak >= 15) mult += 0.15;
    if (this.goldenFeverTimer > 0) mult *= 2;
    return mult;
  }

  private awardGold(amount: number, fromX: number, fromY: number, spawnCoin = true): void {
    const gain = Math.max(0, Math.round(amount));
    if (gain <= 0) return;
    this.gold += gain;
    this.bumpGoldHud();
    if (spawnCoin && this.coinFlies.length < 28) {
      this.coinFlies.push({
        startX: fromX,
        startY: fromY,
        ctrlX: (fromX + 540) * 0.5 + (Math.random() - 0.5) * 180,
        ctrlY: Math.min(fromY, 160) - 90,
        endX: this.coinPillRect.x + 56,
        endY: this.coinPillRect.y + this.coinPillRect.h * 0.5,
        t: 0,
        dur: 0.45 + Math.random() * 0.14,
        amount: gain,
      });
    }
  }

  private bumpGoldHud(): void {
    this.goldHudScale = 1.15;
    this.goldHudVel = 0;
  }

  private triggerShake(intensity: number, duration: number): void {
    if (intensity >= this.shakeIntensity || this.shakeTimer <= 0) {
      this.shakeIntensity = intensity;
      this.shakeTimer = Math.max(this.shakeTimer, duration);
    }
  }

  private triggerZoomPunch(peak: number): void {
    if (peak > this.cameraZoom) {
      this.cameraZoom = Math.min(1.045, peak);
    }
  }

  private update(rawDt: number): void {
    this.totalTime += rawDt;

    for (const f of this.fireflies) {
      f.x = f.baseX + Math.sin(this.totalTime * f.speed + f.phase) * 28;
      f.y = f.baseY + Math.cos(this.totalTime * f.speed * 0.8 + f.phase * 1.4) * 22;
    }

    // Spring-damper Gold HUD & Camera Zoom
    const gForce = (1 - this.goldHudScale) * 220;
    this.goldHudVel = (this.goldHudVel + gForce * rawDt) * Math.exp(-12 * rawDt);
    this.goldHudScale += this.goldHudVel * rawDt;

    const zForce = (1 - this.cameraZoom) * 180;
    this.cameraZoomVel = (this.cameraZoomVel + zForce * rawDt) * Math.exp(-12 * rawDt);
    this.cameraZoom += this.cameraZoomVel * rawDt;

    if (this.screenFlashAlpha > 0) this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - rawDt * 1.25);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);
    if (this.waveClearBannerTimer > 0) this.waveClearBannerTimer = Math.max(0, this.waveClearBannerTimer - rawDt);
    if (this.discoveryBanner) {
      this.discoveryBanner.timer -= rawDt;
      if (this.discoveryBanner.timer <= 0) this.discoveryBanner = null;
    }
    for (const t of ['B', 'A', 'S'] as CitadelCardTier[]) {
      if (this.shopFlash[t] > 0) this.shopFlash[t] = Math.max(0, this.shopFlash[t] - rawDt);
    }

    if (this.status !== 'playing' || this.atlasOpen || this.blessingModalOpen) return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      return;
    }

    const dt = rawDt * this.timeScale;

    if (this.killStreakTimer > 0) {
      this.killStreakTimer -= dt;
      if (this.killStreakTimer <= 0) this.killStreak = 0;
    }
    if (this.goldenFeverTimer > 0) this.goldenFeverTimer = Math.max(0, this.goldenFeverTimer - dt);
    if (this.wrathActiveTimer > 0) this.wrathActiveTimer = Math.max(0, this.wrathActiveTimer - dt);

    // Passive income drip
    this.passiveGoldAccum += dt * (2.2 + this.waveNumber * 0.85 * Math.pow(1.16, this.waveNumber - 1));
    if (this.passiveGoldAccum >= 1) {
      const whole = Math.floor(this.passiveGoldAccum);
      this.passiveGoldAccum -= whole;
      this.gold += whole;
    }

    if (this.gateFlashTimer > 0) this.gateFlashTimer = Math.max(0, this.gateFlashTimer - rawDt);

    if (this.cascadeActive) {
      this.cascadeTimer -= rawDt;
      if (this.cascadeTimer <= 0) {
        if (this.executeSingleCascadeMerge()) {
          this.cascadeTimer = 0.11;
        } else {
          this.cascadeActive = false;
        }
      }
    }

    this.updateSpawning(dt);
    this.updateEnemies(dt);
    this.updateLoot(dt);
    this.updateUnits(dt, rawDt);
    this.updateProjectiles(dt);
    this.updateVfx(rawDt);

    // Check wave clear
    if (!this.waitingNextWave && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      const def = getCitadelWaveDef(this.waveNumber, this.difficulty);
      const interest = this.computeInterest();
      const totalBonus = def.clearBonus + interest;
      this.awardGold(totalBonus, CITADEL_WIDTH * 0.5, 420, true);
      this.runScore += Math.round((def.clearBonus * 2 + this.waveNumber * 150) * DIFFICULTY_PRESETS[this.difficulty].scoreMult);
      const bannerTxt =
        interest > 0
          ? `ВОЛНА ${this.waveNumber} ПРОЙДЕНА! +${formatCompactNum(def.clearBonus)} (+${formatCompactNum(interest)} %)`
          : `ВОЛНА ${this.waveNumber} ПРОЙДЕНА! +${formatCompactNum(def.clearBonus)}`;
      this.addFloatingText(CITADEL_WIDTH * 0.5, 360, bannerTxt, '#ffe55c', '#2b1506', 32);
      audioEngine.playInterestChime(3);

      if (!this.isEndless && this.waveNumber >= CITADEL_CAMPAIGN_WAVES) {
        this.status = 'victory';
        this.runScore += Math.round((this.gateHp * 220 + this.runMaxLevel * 650) * DIFFICULTY_PRESETS[this.difficulty].scoreMult);
        Storage.recordCitadelRun({
          waveReached: this.waveNumber,
          maxLevel: this.runMaxLevel,
          score: this.runScore,
          victory: true,
        });
        audioEngine.playSfx('sfx_victory_fanfare', { volume: 0.85 });
      } else {
        this.waitingNextWave = true;
        this.interWaveTimer = 3.2;
        Storage.recordCitadelRun({
          waveReached: this.waveNumber + 1,
          maxLevel: this.runMaxLevel,
          score: this.runScore,
          victory: false,
        });

        // Open Roguelite Blessing Picker on milestone waves!
        const isBlessingWave =
          (CITADEL_BLESSING_WAVES as readonly number[]).includes(this.waveNumber) ||
          (this.isEndless && this.waveNumber % 4 === 0);
        if (isBlessingWave) {
          this.openBlessingPicker();
        }
      }
    } else if (this.waitingNextWave) {
      this.interWaveTimer -= dt;
      if (this.interWaveTimer <= 0) {
        this.startWave(this.waveNumber + 1);
      }
    }
  }

  private updateSpawning(dt: number): void {
    for (let i = this.spawnQueue.length - 1; i >= 0; i--) {
      const entry = this.spawnQueue[i];
      entry.timer -= dt;
      if (entry.timer <= 0 && entry.remaining > 0) {
        entry.remaining -= 1;
        entry.timer = entry.group.interval;
        this.spawnEnemy(entry.group);
      }
      if (entry.remaining <= 0) this.spawnQueue.splice(i, 1);
    }
  }

  private spawnEnemy(group: CitadelWaveSpawnGroup): void {
    const start = samplePerimeterPath(0);
    this.enemies.push({
      id: this.nextId++,
      kind: group.kind,
      isBoss: Boolean(group.isBoss),
      isElite: Boolean(group.isElite),
      progress: 0,
      lapCount: 0,
      x: start.x,
      y: start.y,
      hp: group.hp,
      maxHp: group.hp,
      ghostHp: group.hp,
      armorRatio: group.armorRatio ?? 0,
      enraged: false,
      speed: group.speed,
      reward: group.reward,
      gateDamage: group.gateDamage ?? 1,
      hitFlash: 0,
      slowTimer: 0,
      slowFactor: 0,
      burnTimer: 0,
      burnDps: 0,
      animTime: Math.random() * 4,
      scale: group.scale ?? 1,
    });
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.animTime += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);

      // Smooth trailing white Ghost HP bar decay
      if (e.ghostHp > e.hp) {
        e.ghostHp = Math.max(e.hp, e.ghostHp - e.maxHp * 0.9 * dt);
      } else {
        e.ghostHp = e.hp;
      }

      // Boss enrage at < 35% HP!
      if (e.isBoss && !e.enraged && e.hp / e.maxHp <= 0.35) {
        e.enraged = true;
        this.addFloatingText(e.x, e.y - 74, 'ЯРОСТЬ БОССА!', '#ff4d4d', '#240404', 32);
        this.spawnRing(e.x, e.y, '#ff2e2e', 140);
      }

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        this.damageEnemy(e, e.burnDps * dt, 0, false, false);
        if (e.hp <= 0) {
          this.enemies.splice(i, 1);
          continue;
        }
      }

      let spd = e.speed * (e.enraged ? 1.24 : 1.0);
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        spd *= Math.max(0.3, 1 - e.slowFactor);
      }

      e.progress += spd * dt;
      if (e.progress >= 1) {
        this.gateHp = Math.max(0, this.gateHp - e.gateDamage);
        this.gateFlashTimer = 0.38;
        this.triggerShake(e.isBoss ? 14 : 6, 0.24);
        this.spawnExplosion(GATE_IMPACT_POS.x - 16, GATE_IMPACT_POS.y, e.isBoss ? 150 : 90, 'fire');
        this.addFloatingText(GATE_IMPACT_POS.x + 12, GATE_IMPACT_POS.y - 42, `-${e.gateDamage}`, '#ff6161', '#2a0505', 32);

        if (this.gateHp <= 0) {
          this.status = 'defeat';
          Storage.recordCitadelRun({
            waveReached: this.waveNumber,
            maxLevel: this.runMaxLevel,
            score: this.runScore,
            victory: false,
          });
          return;
        }

        if (e.isBoss) {
          e.progress = 0.01;
          e.lapCount += 1;
          const pos = samplePerimeterPath(e.progress);
          e.x = pos.x;
          e.y = pos.y;
          continue;
        } else {
          this.waveKilledCount += 1;
          if (this.focusEnemyId === e.id) this.focusEnemyId = null;
          this.enemies.splice(i, 1);
          continue;
        }
      }

      const pos = samplePerimeterPath(e.progress);
      e.x = pos.x;
      e.y = pos.y;
    }
  }

  private updateLoot(dt: number): void {
    for (const l of this.loot) {
      l.bobPhase += dt * 3.4;
      if (l.hitFlash > 0) l.hitFlash = Math.max(0, l.hitFlash - dt * 5);
      if (l.wobble > 0) l.wobble = Math.max(0, l.wobble - dt * 4.5);
    }
  }

  private damageEnemy(
    e: CitadelEnemy,
    rawDmg: number,
    sourceUnitId: number,
    spawnText = true,
    isCrit = false
  ): void {
    if (e.hp <= 0) return;
    const pen = this.blessingStacks('armor_breaker') > 0 ? 0.6 : 0;
    const effectiveArmor = e.armorRatio * (1 - pen);
    const bossBonus = e.isBoss && this.blessingStacks('armor_breaker') > 0 ? 1.12 : 1.0;
    const dmg = Math.max(1, rawDmg * (1 - effectiveArmor) * bossBonus);

    e.hp -= dmg;
    e.hitFlash = isCrit ? 1.0 : 0.8;
    const src = this.units.find((u) => u.id === sourceUnitId);
    if (src) src.totalDamage += dmg;

    if (isCrit && spawnText && this.floatingTexts.length < 28) {
      this.addFloatingText(e.x + (Math.random() - 0.5) * 18, e.y - 36, `${formatCompactNum(dmg)}!`, '#ffe55c', '#3d1500', 24);
    }

    if (e.hp <= 0) {
      if (this.focusEnemyId === e.id) this.focusEnemyId = null;
      this.waveKilledCount += 1;
      this.totalKills += 1;
      this.killStreak += 1;
      this.killStreakTimer = 2.4;
      this.wrathCharge = Math.min(100, this.wrathCharge + (e.isBoss ? 22 : 2.6));
      this.runScore += Math.round((e.isBoss ? 700 : 25) * DIFFICULTY_PRESETS[this.difficulty].scoreMult);

      const bounty = Math.round(e.reward * this.getGoldMultiplier());
      this.awardGold(bounty, e.x, e.y, true);
      this.spawnBurst(e.x, e.y, e.isBoss ? '#ffe55c' : '#ff994d', e.isBoss ? 26 : 8, e.isBoss ? 300 : 165, true);
      if (e.isBoss) {
        this.spawnExplosion(e.x, e.y, 240, 'fire');
        this.addFloatingText(e.x, e.y - 45, `БОСС +${formatCompactNum(bounty)}!`, '#ffe55c', '#331c00', 36);
        this.triggerShake(13, 0.32);
        this.triggerZoomPunch(1.03);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
        audioEngine.playSfx('sfx_explosion_impact', { x: e.x, volume: 0.8 });
      }
    }
  }

  private damageLoot(l: CitadelLoot, dmg: number, sourceUnitId: number): void {
    if (l.hp <= 0) return;
    l.hp -= dmg;
    l.hitFlash = 0.9;
    l.wobble = 1.0;
    const src = this.units.find((u) => u.id === sourceUnitId);
    if (src) src.totalDamage += dmg;

    if (l.hp <= 0) {
      if (this.focusLootId === l.id) this.focusLootId = null;
      const chestMult = 1 + this.blessingStacks('double_chest') * 0.45;
      const reward = Math.round(l.goldReward * chestMult * this.getGoldMultiplier());
      this.awardGold(reward, l.x, l.y, true);
      this.runScore += Math.round((l.kind === 'chest' ? 220 : 80) * DIFFICULTY_PRESETS[this.difficulty].scoreMult);
      this.spawnExplosion(l.x, l.y, l.kind === 'crystal' ? 170 : 120, l.kind === 'crystal' ? 'water' : 'glow');
      this.spawnBurst(l.x, l.y, l.kind === 'crystal' ? '#5ceeff' : '#ffe55c', l.kind === 'chest' ? 24 : 14, 240, true);
      this.addFloatingText(l.x, l.y - 46, `+${formatCompactNum(reward)}`, '#ffe55c', '#3a1d00', l.kind === 'chest' ? 32 : 26);
      audioEngine.playInterestChime(l.kind === 'chest' ? 4 : 2);

      if (l.kind === 'crystal') {
        this.goldenFeverTimer = Math.max(this.goldenFeverTimer, 8.0);
        this.addFloatingText(CITADEL_WIDTH * 0.5, 360, '✦ ЗОЛОТАЯ ЛИХОРАДКА ×2 (8с) ✦', '#5ceeff', '#07224a', 34);
        audioEngine.playTitanAwakeningSynth();
      }

      if (l.dropsUnitLevel && l.dropsUnitLevel >= 1) {
        const empty = this.findFirstEmptyCell();
        if (empty) {
          const bonus = this.createUnit(empty.col, empty.row, l.dropsUnitLevel, 10 * Math.pow(2, l.dropsUnitLevel - 1));
          this.units.push(bonus);
          this.registerLevelReached(l.dropsUnitLevel, bonus);
          const pos = getCellCenter(empty.col, empty.row);
          this.addFloatingText(pos.x, pos.y - 68, `БОНУС УР.${l.dropsUnitLevel}!`, '#73ff9d', '#092e16', 28);
        }
      }

      this.loot = this.loot.filter((x) => x.id !== l.id);
    }
  }

  private findTargetForUnit(pos: Vec2, range: number): { enemy?: CitadelEnemy; loot?: CitadelLoot } | null {
    // 1. Respect player Tap-to-Focus priority target if alive & in range!
    if (this.focusEnemyId !== null) {
      const fe = this.enemies.find((e) => e.id === this.focusEnemyId && e.hp > 0);
      if (fe && Math.hypot(fe.x - pos.x, fe.y - pos.y) <= range) return { enemy: fe };
    }
    if (this.focusLootId !== null) {
      const fl = this.loot.find((l) => l.id === this.focusLootId && l.hp > 0);
      if (fl && Math.hypot(fl.x - pos.x, fl.y - pos.y) <= range) return { loot: fl };
    }

    // 2. Enemy furthest along the perimeter road
    let bestEnemy: CitadelEnemy | undefined;
    let bestProg = -1;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - pos.x, e.y - pos.y) <= range && e.progress > bestProg) {
        bestProg = e.progress;
        bestEnemy = e;
      }
    }
    if (bestEnemy) return { enemy: bestEnemy };

    // 3. Nearest destructible road loot (Bag / Chest / Crystal)
    let bestLoot: CitadelLoot | undefined;
    let bestDist = Infinity;
    for (const l of this.loot) {
      if (l.hp <= 0) continue;
      const d = Math.hypot(l.x - pos.x, l.y - pos.y);
      if (d <= range && d < bestDist) {
        bestDist = d;
        bestLoot = l;
      }
    }
    return bestLoot ? { loot: bestLoot } : null;
  }

  private updateUnits(dt: number, rawDt: number): void {
    const frostBonus = this.blessingStacks('frost_grip') * 0.15;

    for (const u of this.units) {
      const spec = CITADEL_LEVELS[u.level];
      const stats = this.getUnitStats(u);

      u.idleClock += rawDt;
      const blink = nextBlinkState(u.blinkTimer, u.blinkRemaining, rawDt, u.doubleBlinkQueued);
      u.blinkTimer = blink.blinkTimer;
      u.blinkRemaining = blink.blinkRemaining;
      u.doubleBlinkQueued = blink.doubleBlinkQueued;

      if (u.spawnFlash > 0) u.spawnFlash = Math.max(0, u.spawnFlash - rawDt * 2.2);
      if (u.recoil > 0) u.recoil = Math.max(0, u.recoil - rawDt * 5.2);

      const fx = (1 - u.springScaleX) * 210;
      const fy = (1 - u.springScaleY) * 210;
      u.springVelX = (u.springVelX + fx * rawDt) * Math.exp(-11 * rawDt);
      u.springVelY = (u.springVelY + fy * rawDt) * Math.exp(-11 * rawDt);
      u.springScaleX += u.springVelX * rawDt;
      u.springScaleY += u.springVelY * rawDt;

      if (u.swapAnim) {
        u.swapAnim.t += rawDt;
        if (u.swapAnim.t >= u.swapAnim.dur) {
          u.swapAnim = undefined;
          u.springScaleX = 1.18;
          u.springScaleY = 0.84;
        }
      }

      const pos = this.getUnitWorldPos(u);

      if (spec.bladeCount > 0) {
        const spinSpeed = (3.2 + (u.level - 10) * 0.3) * (this.wrathActiveTimer > 0 ? 1.45 : 1.0);
        u.bladeAngle += dt * spinSpeed;
        for (const [id, cd] of u.bladeHitCooldowns.entries()) {
          const next = cd - dt;
          if (next <= 0) u.bladeHitCooldowns.delete(id);
          else u.bladeHitCooldowns.set(id, next);
        }

        const hitDist = 74;
        for (let b = 0; b < spec.bladeCount; b++) {
          const ang = u.bladeAngle + (Math.PI * 2 * b) / spec.bladeCount;
          const bx = pos.x + Math.cos(ang) * spec.bladeRadius;
          const by = pos.y + Math.sin(ang) * spec.bladeRadius;

          for (const e of this.enemies) {
            if (e.hp <= 0 || u.bladeHitCooldowns.has(e.id)) continue;
            if (Math.hypot(e.x - bx, e.y - by) <= hitDist + (e.isBoss ? 28 : 10)) {
              u.bladeHitCooldowns.set(e.id, 0.22);
              const isCrit = Math.random() < stats.critChance;
              this.damageEnemy(e, stats.bladeDamage * (isCrit ? stats.critMult : 1), u.id, true, isCrit);
              if (spec.burnDpsRatio) {
                e.burnTimer = spec.burnDuration ?? 2.4;
                e.burnDps = Math.max(e.burnDps, stats.dps * spec.burnDpsRatio);
              }
              if (spec.slowFactor) {
                e.slowTimer = Math.max(e.slowTimer, (spec.slowDuration ?? 2.0) * (1 + frostBonus));
                e.slowFactor = Math.max(e.slowFactor, Math.min(0.68, spec.slowFactor + frostBonus));
              }
              this.slashes.push({ x: bx, y: by, radius: 56, angle: ang + 0.5, sweep: 1.9, color: spec.color, life: 0.16, maxLife: 0.16, width: 11 });
              this.spawnBurst(bx, by, spec.glowColor, 5, 130, true);
            }
          }

          for (const l of [...this.loot]) {
            if (l.hp <= 0) continue;
            const lid = -l.id;
            if (u.bladeHitCooldowns.has(lid)) continue;
            if (Math.hypot(l.x - bx, l.y - by) <= hitDist + 16) {
              u.bladeHitCooldowns.set(lid, 0.26);
              this.damageLoot(l, stats.bladeDamage, u.id);
              this.slashes.push({ x: bx, y: by, radius: 48, angle: ang + 0.5, sweep: 1.7, color: spec.color, life: 0.15, maxLife: 0.15, width: 9 });
            }
          }
        }
      }

      this.enemies = this.enemies.filter((e) => e.hp > 0);

      u.attackCooldown -= dt;
      if (u.attackCooldown <= 0) {
        const tgt = this.findTargetForUnit(pos, stats.range);
        if (tgt) {
          u.attackCooldown = stats.cooldown;
          const tx = tgt.enemy ? tgt.enemy.x : tgt.loot!.x;
          u.flipX = tx < pos.x;
          u.recoil = 1.0;
          u.springScaleX = 1.16;
          u.springScaleY = 0.87;
          const isCrit = Math.random() < stats.critChance;
          this.fireUnitAttack(
            u,
            spec,
            pos,
            tgt.enemy ?? null,
            tgt.loot ?? null,
            stats.damage * (isCrit ? stats.critMult : 1),
            isCrit,
            stats.range,
            stats.dps
          );
        }
      }
    }
  }

  private fireUnitAttack(
    u: CitadelUnit,
    spec: CitadelLevelSpec,
    pos: Vec2,
    enemy: CitadelEnemy | null,
    loot: CitadelLoot | null,
    damage: number,
    isCrit: boolean,
    range: number,
    dps: number
  ): void {
    const tx = enemy ? enemy.x : loot!.x;
    const ty = enemy ? enemy.y : loot!.y;
    const baseAngle = Math.atan2(ty - pos.y, tx - pos.x);
    const speed = spec.projectileSpeed ?? 800;
    const frostBonus = this.blessingStacks('frost_grip') * 0.15;

    if (
      spec.attackType === 'chain' ||
      spec.attackType === 'storm_chain' ||
      spec.attackType === 'eclipse_blades' ||
      spec.attackType === 'solar_scythes' ||
      spec.attackType === 'apex_cataclysm'
    ) {
      this.fireChainLightning(u, spec, pos, enemy, loot, spec.chainCount ?? 3, damage, isCrit);
      if (spec.attackType === 'apex_cataclysm') {
        this.projectiles.push(
          this.makeProj(u.id, pos.x, pos.y - 16, tx, ty, enemy?.id ?? null, loot?.id ?? null, damage * 1.85, isCrit, spec.element, spec.color, spec.glowColor, 28, 1080, 'meteor', spec.splashRadius ?? 215, (spec.slowFactor ?? 0.4) + frostBonus, (spec.slowDuration ?? 2.6) * (1 + frostBonus), 0, 0, 0)
        );
      }
      return;
    }

    if (spec.attackType === 'orbital_blades') {
      this.slashes.push({
        x: pos.x + Math.cos(baseAngle) * 80,
        y: pos.y + Math.sin(baseAngle) * 80,
        radius: 118,
        angle: baseAngle,
        sweep: 2.35,
        color: '#ff2442',
        life: 0.24,
        maxLife: 0.24,
        width: 19,
      });
      if (enemy) this.damageEnemy(enemy, damage * 1.4, u.id, true, isCrit);
      if (loot) this.damageLoot(loot, damage * 1.4, u.id);
      audioEngine.playSfx('sfx_fireball_cast', { x: pos.x, volume: 0.22, playbackRate: 1.35, cooldownMs: 180 });
      return;
    }

    if (spec.attackType === 'cleaver') {
      this.projectiles.push(
        this.makeProj(u.id, pos.x, pos.y, tx, ty, null, null, damage, isCrit, 'dark', '#e4e9f5', '#ff4757', 28, speed, 'cleaver', 0, 0, 0, 0, 0, 5)
      );
      audioEngine.playSfx('sfx_tile_swap', { x: pos.x, volume: 0.28, playbackRate: 1.45, cooldownMs: 140 });
      return;
    }

    if (spec.attackType === 'multi_thorn' || spec.attackType === 'venom_fan' || spec.attackType === 'void_hurricane') {
      const count = spec.attackType === 'void_hurricane' ? 5 : spec.attackType === 'venom_fan' ? 4 : 2;
      const spread = spec.attackType === 'void_hurricane' ? 0.2 : spec.attackType === 'venom_fan' ? 0.16 : 0.14;
      const pKind = spec.attackType === 'void_hurricane' ? 'hurricane' : 'thorn';
      const pierce = spec.attackType === 'void_hurricane' ? 4 : 0;
      for (let i = 0; i < count; i++) {
        const ang = baseAngle + (i - (count - 1) * 0.5) * spread;
        const dx = pos.x + Math.cos(ang) * (range + 70);
        const dy = pos.y + Math.sin(ang) * (range + 70);
        this.projectiles.push(
          this.makeProj(u.id, pos.x, pos.y, dx, dy, null, null, damage, isCrit, spec.element, spec.color, spec.glowColor, pKind === 'hurricane' ? 22 : 13, speed, pKind, 0, 0, 0, 0, 0, pierce)
        );
      }
      audioEngine.playSfx('sfx_water_splash', { x: pos.x, volume: 0.18, playbackRate: 1.5, cooldownMs: 150 });
      return;
    }

    const isBomb =
      spec.attackType === 'splash' ||
      spec.attackType === 'fire_aoe' ||
      spec.attackType === 'frost_breath' ||
      spec.attackType === 'steam_geyser';
    this.projectiles.push(
      this.makeProj(
        u.id,
        pos.x,
        pos.y - 10,
        tx,
        ty,
        enemy?.id ?? null,
        loot?.id ?? null,
        damage,
        isCrit,
        spec.element,
        spec.color,
        spec.glowColor,
        isBomb ? 20 : 15,
        speed,
        isBomb ? 'bomb' : 'bolt',
        spec.splashRadius ?? 0,
        spec.slowFactor ? Math.min(0.68, spec.slowFactor + frostBonus) : 0,
        spec.slowDuration ? spec.slowDuration * (1 + frostBonus) : 0,
        spec.burnDpsRatio ? dps * spec.burnDpsRatio : 0,
        spec.burnDuration ?? 0,
        0
      )
    );
    audioEngine.playSfx(spec.element === 'water' ? 'sfx_water_splash' : 'sfx_fireball_cast', {
      x: pos.x,
      volume: 0.14,
      cooldownMs: 160,
    });
  }

  private makeProj(
    sourceUnitId: number,
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    targetEnemyId: number | null,
    targetLootId: number | null,
    damage: number,
    isCrit: boolean,
    element: ElementType,
    color: string,
    glowColor: string,
    radius: number,
    speed: number,
    kind: CitadelProjectile['kind'],
    splashRadius: number,
    slowFactor: number,
    slowDuration: number,
    burnDps: number,
    burnDuration: number,
    pierceLeft: number
  ): CitadelProjectile {
    const ang = Math.atan2(ty - sy, tx - sx);
    return {
      id: this.nextId++,
      x: sx,
      y: sy,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      startX: sx,
      startY: sy,
      targetX: tx,
      targetY: ty,
      targetEnemyId,
      targetLootId,
      damage,
      isCrit,
      element,
      color,
      glowColor,
      radius,
      speed,
      life: 0,
      maxLife: kind === 'cleaver' ? 1.15 : 1.4,
      kind,
      sourceUnitId,
      splashRadius,
      slowFactor,
      slowDuration,
      burnDps,
      burnDuration,
      spinAngle: 0,
      returning: false,
      pierceLeft,
      hitIds: new Set(),
    };
  }

  private fireChainLightning(
    u: CitadelUnit,
    spec: CitadelLevelSpec,
    startPos: Vec2,
    firstEnemy: CitadelEnemy | null,
    firstLoot: CitadelLoot | null,
    jumps: number,
    baseDmg: number,
    isCrit: boolean
  ): void {
    const pts: Vec2[] = [{ x: startPos.x, y: startPos.y - 16 }];
    const visited = new Set<number>();

    if (firstEnemy) {
      let cur: CitadelEnemy | undefined = firstEnemy;
      let curDmg = baseDmg;
      for (let j = 0; j < jumps && cur; j++) {
        visited.add(cur.id);
        pts.push({ x: cur.x, y: cur.y });
        this.damageEnemy(cur, curDmg, u.id, true, j === 0 && isCrit);
        this.spawnBurst(cur.x, cur.y, spec.glowColor, 5, 130, true);
        curDmg *= 0.85;
        let nextE: CitadelEnemy | undefined;
        let minD = 270;
        for (const cand of this.enemies) {
          if (cand.hp <= 0 || visited.has(cand.id)) continue;
          const d = Math.hypot(cand.x - cur.x, cand.y - cur.y);
          if (d < minD) {
            minD = d;
            nextE = cand;
          }
        }
        cur = nextE;
      }
      this.enemies = this.enemies.filter((e) => e.hp > 0);
    } else if (firstLoot) {
      pts.push({ x: firstLoot.x, y: firstLoot.y });
      this.damageLoot(firstLoot, baseDmg, u.id);
      this.spawnBurst(firstLoot.x, firstLoot.y, spec.glowColor, 6, 140, true);
    }

    if (pts.length >= 2) {
      this.chains.push({
        points: pts,
        color: spec.color,
        glowColor: spec.glowColor,
        width: spec.level >= 12 ? 9 : 6,
        life: 0.2,
        maxLife: 0.2,
      });
      audioEngine.playSfx('sfx_chain_lightning', { x: startPos.x, volume: 0.18, cooldownMs: 180 });
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += dt;
      p.spinAngle += dt * (p.kind === 'cleaver' ? 19 : 13);

      if (p.kind === 'cleaver') {
        if (!p.returning && p.life >= 0.42) p.returning = true;
        if (p.returning) {
          const dx = p.startX - p.x;
          const dy = p.startY - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 28) {
            this.projectiles.splice(i, 1);
            continue;
          }
          p.vx = (dx / dist) * (p.speed * 1.15);
          p.vy = (dy / dist) * (p.speed * 1.15);
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        this.checkPiercingHit(p);
        if (p.life >= p.maxLife) this.projectiles.splice(i, 1);
        continue;
      }

      if (p.kind === 'thorn' || p.kind === 'hurricane') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (this.checkPiercingHit(p) && p.pierceLeft <= 0) {
          this.projectiles.splice(i, 1);
          continue;
        }
        if (p.life >= p.maxLife || p.x < -50 || p.x > CITADEL_WIDTH + 50 || p.y < 140 || p.y > 1300) {
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      if (p.targetEnemyId !== null) {
        const te = this.enemies.find((e) => e.id === p.targetEnemyId);
        if (te && te.hp > 0) {
          p.targetX = te.x;
          p.targetY = te.y;
        }
      } else if (p.targetLootId !== null) {
        const tl = this.loot.find((l) => l.id === p.targetLootId);
        if (tl && tl.hp > 0) {
          p.targetX = tl.x;
          p.targetY = tl.y;
        }
      }

      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= p.speed * dt + 18 || p.life >= p.maxLife) {
        this.detonateProjectile(p);
        this.projectiles.splice(i, 1);
        continue;
      }
      p.vx = (dx / dist) * p.speed;
      p.vy = (dy / dist) * p.speed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  private checkPiercingHit(p: CitadelProjectile): boolean {
    let hitAny = false;
    for (const e of this.enemies) {
      if (e.hp <= 0 || p.hitIds.has(e.id)) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) <= p.radius + 34) {
        p.hitIds.add(e.id);
        this.damageEnemy(e, p.damage, p.sourceUnitId, true, p.isCrit);
        this.spawnBurst(e.x, e.y, p.glowColor, 4, 120, true);
        p.pierceLeft -= 1;
        hitAny = true;
        if (p.kind !== 'cleaver' && p.pierceLeft <= 0) return true;
      }
    }
    for (const l of [...this.loot]) {
      if (l.hp <= 0 || p.hitIds.has(-l.id)) continue;
      if (Math.hypot(l.x - p.x, l.y - p.y) <= p.radius + 34) {
        p.hitIds.add(-l.id);
        this.damageLoot(l, p.damage, p.sourceUnitId);
        p.pierceLeft -= 1;
        hitAny = true;
        if (p.kind !== 'cleaver' && p.pierceLeft <= 0) return true;
      }
    }
    return hitAny;
  }

  private detonateProjectile(p: CitadelProjectile): void {
    if (p.splashRadius > 0) {
      this.spawnRing(p.targetX, p.targetY, p.color, p.splashRadius);
      this.spawnExplosion(
        p.targetX,
        p.targetY,
        Math.min(200, p.splashRadius * 0.95),
        p.element === 'water' ? 'water' : p.element === 'fire' || p.kind === 'meteor' ? 'fire' : 'glow'
      );
      this.spawnBurst(p.targetX, p.targetY, p.glowColor, p.kind === 'meteor' ? 16 : 9, 200, true);
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - p.targetX, e.y - p.targetY) <= p.splashRadius) {
          this.damageEnemy(e, p.damage, p.sourceUnitId, true, p.isCrit);
          if (p.slowFactor > 0) {
            e.slowTimer = Math.max(e.slowTimer, p.slowDuration);
            e.slowFactor = Math.max(e.slowFactor, p.slowFactor);
          }
          if (p.burnDps > 0) {
            e.burnTimer = Math.max(e.burnTimer, p.burnDuration);
            e.burnDps = Math.max(e.burnDps, p.burnDps);
          }
        }
      }
      for (const l of [...this.loot]) {
        if (Math.hypot(l.x - p.targetX, l.y - p.targetY) <= p.splashRadius) {
          this.damageLoot(l, p.damage, p.sourceUnitId);
        }
      }
    } else {
      const te = p.targetEnemyId !== null ? this.enemies.find((e) => e.id === p.targetEnemyId) : undefined;
      if (te && te.hp > 0) this.damageEnemy(te, p.damage, p.sourceUnitId, true, p.isCrit);
      else {
        const tl = p.targetLootId !== null ? this.loot.find((l) => l.id === p.targetLootId) : undefined;
        if (tl && tl.hp > 0) this.damageLoot(tl, p.damage, p.sourceUnitId);
      }
      this.spawnBurst(p.targetX, p.targetY, p.glowColor, 5, 130, true);
    }
  }

  private spawnExplosion(x: number, y: number, size: number, kind: 'fire' | 'water' | 'glow'): void {
    if (this.explosions.length > 26) return;
    this.explosions.push({
      x,
      y,
      size,
      kind,
      life: 0.34,
      maxLife: 0.34,
      rotation: Math.random() * Math.PI * 2,
    });
  }

  private updateVfx(dt: number): void {
    for (let i = this.chains.length - 1; i >= 0; i--) {
      this.chains[i].life -= dt;
      if (this.chains[i].life <= 0) this.chains.splice(i, 1);
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].life -= dt;
      if (this.explosions[i].life <= 0) this.explosions.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= Math.exp(-3.2 * dt);
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
    for (let i = this.coinFlies.length - 1; i >= 0; i--) {
      this.coinFlies[i].t += dt;
      if (this.coinFlies[i].t >= this.coinFlies[i].dur) this.coinFlies.splice(i, 1);
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number, additive: boolean): void {
    if (this.particles.length > 220) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.45;
      const spd = speed * (0.4 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 5 + Math.random() * 7,
        color,
        life: 0.26 + Math.random() * 0.26,
        maxLife: 0.52,
        gravity: 160,
        additive,
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, radius: number): void {
    if (this.particles.length > 240) return;
    this.particles.push({ x, y, vx: 0, vy: 0, size: radius, color, life: 0.34, maxLife: 0.34, gravity: 0, additive: true, ring: true });
  }

  private addFloatingText(x: number, y: number, text: string, color: string, strokeColor: string, fontSize: number): void {
    this.floatingTexts.push({ x, y, vy: -120, text, color, strokeColor, fontSize, life: 0.95, maxLife: 0.95, scale: 1 });
  }

  // ---------- INPUT ----------
  private toGameCoords(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CITADEL_WIDTH,
      y: ((clientY - rect.top) / rect.height) * CITADEL_HEIGHT,
    };
  }

  private hitRect(p: Vec2, r: Rect): boolean {
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  private bindInput(): void {
    const sig = this.inputAbort.signal;
    const unlock = () => audioEngine.unlock();
    this.canvas.addEventListener('touchstart', unlock, { passive: true, signal: sig });

    this.canvas.addEventListener(
      'pointerdown',
      (e) => {
        audioEngine.unlock();
        const p = this.toGameCoords(e.clientX, e.clientY);

        if (this.blessingModalOpen) {
          for (let i = 0; i < this.blessingChoices.length; i++) {
            if (this.hitRect(p, this.blessingCardRects[i])) {
              this.pickBlessing(this.blessingChoices[i]);
              return;
            }
          }
          return;
        }

        if (this.atlasOpen) {
          if (this.hitRect(p, this.atlasCloseRect)) {
            this.atlasOpen = false;
            audioEngine.playUiPopSynth(0.95);
            if (this.atlasOpenedFromPause) {
              this.status = 'paused';
              this.atlasOpenedFromPause = false;
            }
          }
          return;
        }

        if (this.status === 'paused') {
          if (this.hitRect(p, this.modalBtn1)) {
            this.status = 'playing';
            audioEngine.playUiPopSynth(1.08);
          } else if (this.hitRect(p, this.modalBtn2)) {
            this.resetRun();
            audioEngine.playUiPopSynth(1.0);
          } else if (this.hitRect(p, this.modalBtnDiff)) {
            this.difficulty = this.difficulty === 'normal' ? 'hard' : 'normal';
            this.resetRun();
            audioEngine.playUiPopSynth(1.15);
          } else if (this.hitRect(p, this.modalBtn3)) {
            audioEngine.setMusicEnabled(!audioEngine.musicEnabled);
            audioEngine.playUiPopSynth(1.0);
          } else if (this.hitRect(p, this.modalBtn4)) {
            audioEngine.setSfxEnabled(!audioEngine.sfxEnabled);
            audioEngine.playUiPopSynth(1.0);
          } else if (this.hitRect(p, this.modalBtn5)) {
            audioEngine.playUiPopSynth(0.92);
            this.callbacks.onSwitchToClassic();
          }
          return;
        }

        if (this.status === 'victory' || this.status === 'defeat') {
          if (this.status === 'victory' && this.hitRect(p, this.endEndlessRect)) {
            this.isEndless = true;
            this.status = 'playing';
            this.startWave(this.waveNumber + 1);
            audioEngine.playTitanAwakeningSynth();
          } else if (this.hitRect(p, this.endReplayRect)) {
            this.resetRun();
            audioEngine.playUiPopSynth(1.05);
          } else if (this.hitRect(p, this.endArenaRect)) {
            audioEngine.playUiPopSynth(0.92);
            this.callbacks.onSwitchToClassic();
          }
          return;
        }

        // Top HUD buttons
        if (this.hitRect(p, this.backArenaBtnRect)) {
          audioEngine.playUiPopSynth(0.92);
          this.callbacks.onSwitchToClassic();
          return;
        }
        if (this.hitRect(p, this.speedBtnRect)) {
          this.timeScale = this.timeScale === 1 ? 2 : this.timeScale === 2 ? 3 : 1;
          audioEngine.playUiPopSynth(0.96 + this.timeScale * 0.14);
          return;
        }
        if (this.hitRect(p, this.atlasBtnRect)) {
          this.atlasOpen = true;
          this.atlasOpenedFromPause = false;
          audioEngine.playUiPopSynth(1.1);
          return;
        }
        if (this.hitRect(p, this.pauseBtnRect)) {
          this.status = 'paused';
          audioEngine.playUiPopSynth(0.9);
          return;
        }
        if (this.hitRect(p, this.wrathPillRect)) {
          this.triggerWrathUltimate();
          return;
        }

        // Early wave button
        if (this.waitingNextWave && this.hitRect(p, this.nextWaveBtnRect)) {
          const bonus = Math.round(18 + this.waveNumber * 8 * Math.pow(1.14, this.waveNumber - 1));
          this.awardGold(bonus, this.nextWaveBtnRect.x + this.nextWaveBtnRect.w * 0.5, this.nextWaveBtnRect.y, true);
          this.addFloatingText(this.nextWaveBtnRect.x + this.nextWaveBtnRect.w * 0.5, this.nextWaveBtnRect.y - 20, `РАННИЙ СТАРТ +${formatCompactNum(bonus)}`, '#73ff9d', '#092d14', 28);
          this.startWave(this.waveNumber + 1);
          audioEngine.playUiPopSynth(1.2);
          return;
        }

        // Shop cards
        for (const tier of ['B', 'A', 'S'] as CitadelCardTier[]) {
          if (this.hitRect(p, this.shopCardRects[tier])) {
            this.buyCard(tier);
            return;
          }
        }

        // Action row buttons
        if (this.hitRect(p, this.upgradeShopBtnRect)) {
          this.upgradeShopTier();
          return;
        }
        if (this.hitRect(p, this.mergeAllBtnRect)) {
          this.startCascadeMerge();
          return;
        }
        if (this.hitRect(p, this.sellBtnRect)) {
          if (this.selectedUnitId !== null) {
            const sel = this.units.find((u) => u.id === this.selectedUnitId);
            if (sel) this.sellUnit(sel);
          }
          return;
        }

        // Grid drag / tap
        const cell = hitGridCell(p.x, p.y);
        if (cell) {
          const unit = this.getUnitAt(cell.col, cell.row);
          if (unit) {
            this.draggingUnitId = unit.id;
            this.selectedUnitId = unit.id;
            this.dragStartPos = p;
            this.dragPos = p;
            this.dragMoved = false;
            this.hoveredCell = cell;
            audioEngine.playSfx('sfx_guardian_drag', { x: p.x, volume: 0.5 });
            return;
          }
          this.selectedUnitId = null;
          return;
        }

        // Tap-to-Focus priority target on road (enemies or chests/bags/crystals)!
        for (const l of this.loot) {
          if (Math.hypot(l.x - p.x, l.y - p.y) <= 56) {
            this.focusLootId = this.focusLootId === l.id ? null : l.id;
            this.focusEnemyId = null;
            audioEngine.playUiPopSynth(1.28);
            return;
          }
        }
        for (const en of this.enemies) {
          if (Math.hypot(en.x - p.x, en.y - p.y) <= (en.isBoss ? 78 : 52)) {
            this.focusEnemyId = this.focusEnemyId === en.id ? null : en.id;
            this.focusLootId = null;
            audioEngine.playUiPopSynth(1.22);
            return;
          }
        }

        this.selectedUnitId = null;
      },
      { signal: sig }
    );

    this.canvas.addEventListener(
      'pointermove',
      (e) => {
        if (this.draggingUnitId === null) return;
        const p = this.toGameCoords(e.clientX, e.clientY);
        this.dragPos = p;
        if (Math.hypot(p.x - this.dragStartPos.x, p.y - this.dragStartPos.y) > 12) this.dragMoved = true;
        this.hoveredCell = hitGridCell(p.x, p.y);
        this.overSellZone = this.hitRect(p, this.sellBtnRect);
      },
      { signal: sig }
    );

    const endDrag = () => {
      if (this.draggingUnitId === null) return;
      const dragged = this.units.find((u) => u.id === this.draggingUnitId);
      const moved = this.dragMoved;
      const cell = this.hoveredCell;
      const selling = this.overSellZone;
      this.draggingUnitId = null;
      this.hoveredCell = null;
      this.overSellZone = false;

      if (!dragged) return;
      if (moved && selling) {
        this.sellUnit(dragged);
        return;
      }

      if (moved && cell && (cell.col !== dragged.col || cell.row !== dragged.row)) {
        const target = this.getUnitAt(cell.col, cell.row);
        if (target) {
          if (target.level === dragged.level && target.level < CITADEL_MAX_LEVEL) {
            this.mergeUnits(dragged, target);
            return;
          }
          const oldPos = getCellCenter(dragged.col, dragged.row);
          const targetPos = getCellCenter(target.col, target.row);
          const oldCol = dragged.col;
          const oldRow = dragged.row;
          dragged.col = cell.col;
          dragged.row = cell.row;
          target.col = oldCol;
          target.row = oldRow;
          dragged.swapAnim = { fromX: this.dragPos.x, fromY: this.dragPos.y, t: 0, dur: 0.16 };
          target.swapAnim = { fromX: targetPos.x, fromY: targetPos.y, t: 0, dur: 0.2 };
          audioEngine.playSwapWhooshSynth((oldPos.x + targetPos.x) * 0.5);
          return;
        }
        dragged.col = cell.col;
        dragged.row = cell.row;
        dragged.springScaleX = 1.22;
        dragged.springScaleY = 0.8;
        audioEngine.playSfx('sfx_guardian_place', { x: getCellCenter(cell.col, cell.row).x, volume: 0.65 });
        return;
      }
      audioEngine.playUiPopSynth(1.0);
    };

    this.canvas.addEventListener('pointerup', endDrag, { signal: sig });
    this.canvas.addEventListener('pointercancel', endDrag, { signal: sig });

    window.addEventListener(
      'keydown',
      (e) => {
        if (this.status !== 'playing' || this.atlasOpen || this.blessingModalOpen || e.repeat) return;
        if (e.code === 'KeyM' || e.code === 'KeyA') this.startCascadeMerge();
        if (e.code === 'Space') this.triggerWrathUltimate();
      },
      { signal: sig }
    );
  }

  // ---------- RENDER ----------
  private render(): void {
    const ctx = this.ctx;
    ctx.save();

    if (this.cameraZoom > 1.001) {
      ctx.translate(CITADEL_WIDTH * 0.5, 730);
      ctx.scale(this.cameraZoom, this.cameraZoom);
      ctx.translate(-CITADEL_WIDTH * 0.5, -730);
    }
    if (this.shakeTimer > 0) {
      const mag = this.shakeIntensity * (this.shakeTimer / 0.3);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // 1. Single-blit pre-baked AA forest, stone deck, cobblestones, 5x5 courtyard & rune inlays!
    ctx.drawImage(this.backdropCanvas, 0, 0);

    // 2. Animated track chevrons, Arcane Spawn Rift, Fortified Hazard Gate, grid highlights
    this.renderTrackFlow();
    drawArcaneSpawnRift(ctx, this.totalTime);
    drawFortifiedHazardGate(ctx, Math.max(0, this.gateHp / this.gateMaxHp), this.gateFlashTimer, this.totalTime);
    this.renderGridHighlights();
    this.renderBarrierHpBadge();

    // 3. Living entities
    this.renderLoot();
    this.renderEnemies();
    this.renderUnits();
    drawAnimatedBraziers(ctx, this.totalTime);

    // 4. VFX, projectiles, explosions, ambient fireflies
    this.renderProjectilesAndVfx();
    this.renderFireflies();

    // Golden Fever / Wrath Overdrive edge aura
    if (this.goldenFeverTimer > 0 || this.wrathActiveTimer > 0) {
      ctx.save();
      ctx.strokeStyle = this.wrathActiveTimer > 0 ? 'rgba(255, 224, 90, 0.7)' : 'rgba(70, 238, 255, 0.7)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.roundRect(ARENA_LEFT - 6, ARENA_TOP - 6, ARENA_SIZE + 12, ARENA_SIZE + 12, 26);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Ornate AA HUD & Collector Shop Deck
    this.renderTopHud();
    this.renderBossHealthBar();
    this.renderStreakAndFeverBadges();
    this.renderBottomDeck();
    this.renderFloatingTextsAndCoins();
    this.renderFtueHand();

    if (this.waveClearBannerTimer > 0) {
      this.renderCenterBanner(this.waveClearBanner, Math.min(1, this.waveClearBannerTimer / 0.45));
    }
    if (this.discoveryBanner) this.renderDiscoveryBanner();

    if (this.screenFlashAlpha > 0) {
      ctx.fillStyle = this.screenFlashColor;
      ctx.globalAlpha = this.screenFlashAlpha;
      ctx.fillRect(0, 0, CITADEL_WIDTH, CITADEL_HEIGHT);
      ctx.globalAlpha = 1;
    }

    if (this.blessingModalOpen) this.renderBlessingModal();
    else if (this.atlasOpen) this.renderAtlasModal();
    else if (this.status === 'paused') this.renderPauseModal();
    else if (this.status === 'victory' || this.status === 'defeat') this.renderEndModal();

    ctx.restore();
  }

  private renderTrackFlow(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 245, 195, 0.4)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const flow = (this.totalTime * 0.08) % 0.1;
    for (let p = flow; p < 0.96; p += 0.1) {
      const s = samplePerimeterPath(p);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(Math.atan2(s.dy, s.dx));
      ctx.beginPath();
      ctx.moveTo(-10, -14);
      ctx.lineTo(8, 0);
      ctx.lineTo(-10, 14);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private renderBarrierHpBadge(): void {
    const ctx = this.ctx;
    const hpRatio = Math.max(0, Math.min(1, this.gateHp / this.gateMaxHp));
    const bx = BARRIER_RECT.x - 24;
    const by = BARRIER_RECT.y + BARRIER_RECT.h - 26;
    const bw = 90;
    const bh = 28;
    ctx.save();
    ctx.fillStyle = 'rgba(18, 12, 8, 0.94)';
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hpRatio > 0.4 ? '#4ce874' : '#ff4d4d';
    ctx.beginPath();
    ctx.roundRect(bx + 3, by + 3, (bw - 6) * hpRatio, bh - 6, 7);
    ctx.fill();
    this.drawOutlinedText(`${this.gateHp}`, bx + bw * 0.5, by + 20, '#ffffff', 17, 'center', '#101010', 4.5);
    ctx.restore();
  }

  private renderGridHighlights(): void {
    const ctx = this.ctx;
    const dragged = this.draggingUnitId !== null ? this.units.find((u) => u.id === this.draggingUnitId) : null;
    const selected = this.selectedUnitId !== null ? this.units.find((u) => u.id === this.selectedUnitId) : null;

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const x = GRID_LEFT + c * CELL_SIZE;
        const y = GRID_TOP + r * CELL_SIZE;
        const occupant = this.getUnitAt(c, r);
        if (dragged && occupant && occupant.id !== dragged.id && occupant.level === dragged.level && dragged.level < CITADEL_MAX_LEVEL) {
          const pulse = 0.55 + 0.45 * Math.sin(this.totalTime * 11);
          ctx.fillStyle = `rgba(255, 229, 92, ${0.28 + pulse * 0.22})`;
          ctx.fillRect(x + 4, y + 4, CELL_SIZE - 8, CELL_SIZE - 8);
          ctx.strokeStyle = '#ffe55c';
          ctx.lineWidth = 5;
          ctx.strokeRect(x + 5, y + 5, CELL_SIZE - 10, CELL_SIZE - 10);
        }
        if (this.hoveredCell && this.hoveredCell.col === c && this.hoveredCell.row === r && dragged) {
          ctx.strokeStyle = '#73ff9d';
          ctx.lineWidth = 5;
          ctx.strokeRect(x + 6, y + 6, CELL_SIZE - 12, CELL_SIZE - 12);
        }
      }
    }

    if (!dragged) {
      const counts = new Map<number, CitadelUnit[]>();
      for (const u of this.units) {
        if (u.level >= CITADEL_MAX_LEVEL) continue;
        const arr = counts.get(u.level) ?? [];
        arr.push(u);
        counts.set(u.level, arr);
      }
      counts.forEach((arr) => {
        if (arr.length >= 2) {
          const pulse = 0.25 + 0.25 * Math.sin(this.totalTime * 4.5);
          for (const u of arr) {
            ctx.strokeStyle = `rgba(255, 232, 110, ${pulse + 0.25})`;
            ctx.lineWidth = 4;
            ctx.strokeRect(GRID_LEFT + u.col * CELL_SIZE + 5, GRID_TOP + u.row * CELL_SIZE + 5, CELL_SIZE - 10, CELL_SIZE - 10);
          }
        }
      });
    }

    const rangeUnit = dragged ?? selected;
    if (rangeUnit) {
      const spec = CITADEL_LEVELS[rangeUnit.level];
      const stats = this.getUnitStats(rangeUnit);
      const rp = dragged ? this.dragPos : this.getUnitWorldPos(rangeUnit);
      ctx.save();
      ctx.fillStyle = `${spec.color}18`;
      ctx.strokeStyle = `${spec.color}cc`;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, stats.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  private renderLoot(): void {
    const ctx = this.ctx;
    for (const l of this.loot) {
      drawGildedTreasureLoot(ctx, l, this.totalTime, (x, y, r) => this.drawGoldCoin(x, y, r));
      if (this.focusLootId === l.id) {
        this.drawFocusReticle(l.x, l.y, 48, '#ffe55c');
      }
      const hpOffset = l.kind === 'chest' ? 49 : l.kind === 'crystal' ? 46 : 42;
      const col = l.kind === 'crystal' ? '#6cf2ff' : '#ffe942';
      this.drawOutlinedText(formatCompactNum(Math.ceil(l.hp)), l.x, l.y - hpOffset, col, 28, 'center', '#2b1600', 6);
    }
  }

  private renderEnemies(): void {
    const ctx = this.ctx;
    const sorted = [...this.enemies].sort((a, b) => a.y - b.y);
    for (const e of sorted) {
      const frames = this.assets.enemiesAnim[e.kind];
      const spr = frames && frames.length > 0 ? frames[Math.floor(e.animTime * 9) % frames.length] : this.assets.enemies[e.kind];
      const drawH = (e.isBoss ? 152 : 90) * e.scale;

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + drawH * 0.28, drawH * 0.33, drawH * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();

      if (e.isBoss) {
        ctx.strokeStyle = e.enraged ? 'rgba(255, 45, 45, 0.95)' : 'rgba(255, 110, 50, 0.8)';
        ctx.lineWidth = e.enraged ? 6 : 4.5;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + drawH * 0.28, drawH * 0.44, drawH * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.isElite) {
        ctx.strokeStyle = 'rgba(255, 224, 92, 0.78)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + drawH * 0.28, drawH * 0.38, drawH * 0.14, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (spr) {
        const sample = samplePerimeterPath(e.progress);
        const flip = sample.dx < -0.2;
        ctx.translate(e.x, e.y + drawH * 0.26);
        if (flip) ctx.scale(-1, 1);
        if (e.hitFlash > 0.25) ctx.filter = 'brightness(1.85)';
        else if (e.slowTimer > 0) ctx.filter = 'hue-rotate(155deg) saturate(1.25)';
        else if (e.enraged) ctx.filter = 'saturate(1.6) brightness(1.15)';
        this.drawSpriteAnchored(spr, 0, 0, drawH);
        ctx.filter = 'none';
      }
      ctx.restore();

      if (this.focusEnemyId === e.id) {
        this.drawFocusReticle(e.x, e.y, e.isBoss ? 72 : 44, '#ff5e5e');
      }

      // Armor badge for Shield Knights / Bosses
      if (e.armorRatio > 0) {
        ctx.fillStyle = '#3c4d66';
        ctx.strokeStyle = '#a8d1ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x + 26, e.y - drawH * 0.28, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Trailing White Ghost HP Bar + live fill + crisp crimson HP number!
      const hpTopY = e.y - drawH * 0.56;
      if (e.isBoss || e.hp < e.maxHp) {
        const bw = e.isBoss ? 104 : 58;
        const ghostRatio = Math.max(0, Math.min(1, e.ghostHp / e.maxHp));
        const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
        ctx.fillStyle = 'rgba(14, 8, 8, 0.9)';
        ctx.beginPath();
        ctx.roundRect(e.x - bw * 0.5, hpTopY + 5, bw, 10, 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.roundRect(e.x - bw * 0.5 + 1, hpTopY + 6, (bw - 2) * ghostRatio, 8, 3);
        ctx.fill();
        ctx.fillStyle = e.isBoss ? (e.enraged ? '#ff1f3d' : '#ff5e3a') : '#ff4d4d';
        ctx.beginPath();
        ctx.roundRect(e.x - bw * 0.5 + 1, hpTopY + 6, (bw - 2) * ratio, 8, 3);
        ctx.fill();
      }
      this.drawOutlinedText(
        formatCompactNum(Math.ceil(e.hp)),
        e.x,
        hpTopY,
        e.isBoss ? '#ffe55c' : '#ff5454',
        e.isBoss ? 30 : 25,
        'center',
        '#1b0505',
        5.5
      );
    }
  }

  private drawFocusReticle(x: number, y: number, r: number, color: string): void {
    const ctx = this.ctx;
    const pulse = 1 + Math.sin(this.totalTime * 10) * 0.08;
    const rad = r * pulse;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = this.totalTime * 2 + (Math.PI * i) / 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (rad - 10), y + Math.sin(a) * (rad - 10));
      ctx.lineTo(x + Math.cos(a) * (rad + 10), y + Math.sin(a) * (rad + 10));
      ctx.stroke();
    }
    ctx.restore();
  }

  private getUnitSprite(spec: CitadelLevelSpec, u: CitadelUnit): SpriteAsset | null {
    if (spec.spriteKind === 't1') {
      const el = spec.spriteKey as ElementType;
      const frames = this.assets.guardiansT1Anim[el];
      if (frames && frames.length > 0) {
        return frames[resolveT1IdleFrame(u.idleClock, u.idleOffset, u.blinkRemaining)] ?? frames[0];
      }
      return this.assets.guardiansT1[el] ?? null;
    }
    const id = spec.spriteKey as DragonT2Id;
    const frames = this.assets.dragonsT2Anim[id];
    if (frames && frames.length > 0) {
      return frames[resolveT2IdleFrame(u.idleClock, u.idleOffset, u.blinkRemaining, frames.length > 5, 3.8)] ?? frames[0];
    }
    return null;
  }

  private renderUnits(): void {
    const ctx = this.ctx;
    const ordered = [...this.units].sort((a, b) => {
      if (a.id === this.draggingUnitId) return 1;
      if (b.id === this.draggingUnitId) return -1;
      return a.row - b.row;
    });

    for (const u of ordered) {
      const isDragged = u.id === this.draggingUnitId;
      const spec = CITADEL_LEVELS[u.level];
      const pos = isDragged ? this.dragPos : this.getUnitWorldPos(u);
      const drawH = (u.level >= 10 ? 134 : u.level >= 6 ? 120 : 108) * (isDragged ? 1.12 : 1.0);

      if (spec.bladeCount > 0) this.renderOrbitalBlades(pos.x, pos.y, u.bladeAngle, spec);

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + 34, 44, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      if (u.level >= 7) {
        const auraR = 46 + (u.level >= 10 ? 15 : 7) + Math.sin(this.totalTime * 5 + u.id) * 4;
        ctx.strokeStyle = spec.color;
        ctx.globalAlpha = u.level >= 10 ? 0.85 : 0.52;
        ctx.lineWidth = u.level >= 10 ? 5.5 : 3.5;
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y + 30, auraR, auraR * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      if (this.wrathActiveTimer > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255, 224, 92, 0.72)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y + 30, 56, 24, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (this.selectedUnitId === u.id && !isDragged) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y + 30, 52, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const breath = evaluateBreathWave(u.idleClock, u.idleOffset, 3.6);
      const sx = u.springScaleX * (1 - breath * 0.015) * (u.flipX ? -1 : 1);
      const sy = u.springScaleY * (1 + breath * 0.022);
      ctx.translate(pos.x, pos.y + 36 - u.recoil * 6 - (isDragged ? 18 : 0));
      ctx.scale(sx, sy);

      const spr = this.getUnitSprite(spec, u);
      if (spr) {
        if (u.spawnFlash > 0.25) ctx.filter = `brightness(${1 + u.spawnFlash})`;
        this.drawSpriteAnchored(spr, 0, 0, drawH);
        ctx.filter = 'none';
      }
      ctx.restore();

      // Ornate glossy Level Pill Badge above dragon
      const badgeColor =
        u.level >= 15 ? '#00f0ff' : u.level >= 13 ? '#d96bff' : u.level >= 10 ? '#ff4057' : u.level >= 7 ? '#ffd942' : u.level >= 4 ? '#7cd3ff' : '#ffffff';
      const by = pos.y - (u.level >= 10 ? 60 : 50) - (isDragged ? 18 : 0);
      this.drawOutlinedText(`${u.level}`, pos.x, by, badgeColor, u.level >= 10 ? 35 : 30, 'center', '#1b0c04', 6.5);
    }
  }

  private renderOrbitalBlades(cx: number, cy: number, angle: number, spec: CitadelLevelSpec): void {
    const ctx = this.ctx;
    ctx.save();
    for (let i = 0; i < spec.bladeCount; i++) {
      const a = angle + (Math.PI * 2 * i) / spec.bladeCount;
      const bx = cx + Math.cos(a) * spec.bladeRadius;
      const by = cy + Math.sin(a) * spec.bladeRadius;

      ctx.strokeStyle = spec.glowColor;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 24;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, spec.bladeRadius, a - 0.65, a + 0.08);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.arc(cx, cy, spec.bladeRadius, a - 0.42, a + 0.04);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(a + Math.PI * 0.5);
      ctx.fillStyle = '#dce6f5';
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-10, 12);
      ctx.quadraticCurveTo(38, -14, 54, -54);
      ctx.quadraticCurveTo(8, -28, -26, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.quadraticCurveTo(32, -16, 48, -46);
      ctx.stroke();
      ctx.fillStyle = '#ffd54f';
      ctx.strokeStyle = '#401800';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-6, 4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private renderProjectilesAndVfx(): void {
    const ctx = this.ctx;

    // Additive Explosion Sprites
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const ex of this.explosions) {
      const p = 1 - ex.life / ex.maxLife;
      const spr =
        ex.kind === 'water'
          ? this.assets.vfxSplashWater
          : ex.kind === 'fire'
            ? this.assets.vfxExplosionFire
            : this.assets.vfxHatchGlow;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.translate(ex.x, ex.y);
      ctx.rotate(ex.rotation);
      this.drawSpriteCentered(spr, 0, 0, ex.size * (0.55 + p * 0.72));
      ctx.restore();
    }

    // Slashes
    for (const s of this.slashes) {
      const a = Math.max(0, s.life / s.maxLife);
      ctx.globalAlpha = a;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width * a;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, s.angle - s.sweep * 0.5, s.angle + s.sweep * 0.5);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = s.width * 0.35 * a;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, s.angle - s.sweep * 0.4, s.angle + s.sweep * 0.4);
      ctx.stroke();
    }

    // Lightning chains
    for (const c of this.chains) {
      const a = Math.max(0, c.life / c.maxLife);
      ctx.globalAlpha = a;
      ctx.strokeStyle = c.color;
      ctx.lineWidth = c.width + 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(c.points[0].x, c.points[0].y);
      for (let i = 1; i < c.points.length; i++) {
        const prev = c.points[i - 1];
        const cur = c.points[i];
        ctx.lineTo((prev.x + cur.x) * 0.5 + (Math.random() - 0.5) * 24, (prev.y + cur.y) * 0.5 + (Math.random() - 0.5) * 24);
        ctx.lineTo(cur.x, cur.y);
      }
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, c.width * 0.45);
      ctx.stroke();
    }
    ctx.restore();

    // Real Elemental Sprite Projectiles + Custom Spinning Cleavers / Void Hurricanes
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 'cleaver') {
        ctx.rotate(p.spinAngle);
        ctx.fillStyle = '#edf1fa';
        ctx.strokeStyle = '#252c3e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-24, -17, 48, 32, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ff384c';
        ctx.fillRect(-22, 8, 44, 6);
        ctx.fillStyle = '#754620';
        ctx.fillRect(-40, -6, 18, 12);
        ctx.strokeRect(-40, -6, 18, 12);
      } else if (p.kind === 'hurricane') {
        ctx.rotate(p.spinAngle);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 1.45);
        ctx.stroke();
        ctx.strokeStyle = p.glowColor;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.65, Math.PI, Math.PI * 2.4);
        ctx.stroke();
      } else {
        const spr = this.assets.projectiles[p.element];
        if (spr) {
          ctx.rotate(Math.atan2(p.vy, p.vx));
          this.drawSpriteCentered(spr, 0, 0, p.radius * 2.8);
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Particles & expanding rings
    for (const pt of this.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      if (pt.additive) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      if (pt.ring) {
        const r = pt.size * (1 - a * 0.62);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 10 * a;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderFireflies(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of this.fireflies) {
      const glow = 0.5 + 0.5 * Math.sin(this.totalTime * 2.8 + f.phase);
      ctx.globalAlpha = f.alpha * glow;
      ctx.fillStyle = '#fff59d';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius * (0.7 + glow * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderTopHud(): void {
    const ctx = this.ctx;

    // Row 1
    this.drawPillButton(this.backArenaBtnRect, '← АРЕНА', '#1e4260', '#7ec8ff', '#eef9ff', 22);
    const speedTop = this.timeScale === 3 ? '#d9362e' : this.timeScale === 2 ? '#e68c1a' : '#2a6bc4';
    const speedBot = this.timeScale === 3 ? '#7c1212' : this.timeScale === 2 ? '#8f4706' : '#143870';
    const speedStroke = this.timeScale === 3 ? '#ffe55c' : this.timeScale === 2 ? '#fff1a6' : '#9be0ff';
    drawOrnateButtonBase(ctx, this.speedBtnRect, speedTop, speedBot, speedStroke, 18, this.timeScale === 3 ? '#ff5733' : undefined);
    this.drawOutlinedText(`×${this.timeScale}`, this.speedBtnRect.x + this.speedBtnRect.w * 0.5, this.speedBtnRect.y + 47, '#ffffff', 28, 'center');

    // Ornate Gold Coin Pill + live Bank Interest preview!
    const cp = this.coinPillRect;
    ctx.save();
    const cx = cp.x + cp.w * 0.5;
    const cy = cp.y + cp.h * 0.5;
    ctx.translate(cx, cy);
    ctx.scale(this.goldHudScale, this.goldHudScale);
    ctx.translate(-cx, -cy);
    drawOrnatePanel(ctx, cp, { radius: 42, bgTop: '#3a2c1c', bgBot: '#1c140c', rimColor: this.goldenFeverTimer > 0 ? '#5ceeff' : '#ffd54f', shadow: true });
    this.drawGoldCoin(cp.x + 54, cp.y + cp.h * 0.5, 32);
    const interest = this.computeInterest();
    this.drawFittedOutlinedText(formatCompactNum(this.gold), cp.x + 235, cp.y + 56, 220, '#ffffff', 44, 'center');
    if (interest > 0) {
      this.drawOutlinedText(`+${formatCompactNum(interest)}%`, cp.x + cp.w - 28, cp.y + 51, '#73ff9d', 20, 'right');
    }
    ctx.restore();

    this.drawPillButton(this.atlasBtnRect, '?', '#4d321c', '#f0c464', '#ffe9a6', 36);
    this.drawSpriteCentered(this.assets.btnPause, this.pauseBtnRect.x + this.pauseBtnRect.w * 0.5, this.pauseBtnRect.y + this.pauseBtnRect.h * 0.5, 78);

    // Row 2: Wave Pill | Gate HP | Wrath Overdrive & Max Level
    const wp = this.wavePillRect;
    drawOrnatePanel(ctx, wp, {
      radius: 18,
      bgTop: this.difficulty === 'hard' ? '#3d1c1c' : '#1b3120',
      bgBot: '#101912',
      rimColor: this.isEndless ? '#d988ff' : this.difficulty === 'hard' ? '#ff7452' : '#73ff9d',
      shadow: true,
    });
    const diffTag = this.difficulty === 'hard' ? ' [HARD]' : '';
    const waveLabel = this.isEndless
      ? `∞ ВОЛНА ${this.waveNumber}${diffTag}`
      : `ВОЛНА ${this.waveNumber}/${CITADEL_CAMPAIGN_WAVES}${diffTag}`;
    this.drawFittedOutlinedText(waveLabel, wp.x + wp.w * 0.5, wp.y + 33, wp.w - 28, this.difficulty === 'hard' ? '#ffb399' : '#c9ffd8', 22, 'center');
    const progRatio = this.waveTotalToSpawn > 0 ? Math.max(0, Math.min(1, this.waveKilledCount / this.waveTotalToSpawn)) : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.roundRect(wp.x + 22, wp.y + 45, wp.w - 44, 14, 7);
    ctx.fill();
    ctx.fillStyle = this.isEndless ? '#c864ff' : this.difficulty === 'hard' ? '#ff6e4a' : '#4ce874';
    ctx.beginPath();
    ctx.roundRect(wp.x + 22, wp.y + 45, Math.max(8, (wp.w - 44) * progRatio), 14, 7);
    ctx.fill();

    // Gate HP Pill
    this.drawPillButton(
      this.gatePillRect,
      `🛡 ${this.gateHp}/${this.gateMaxHp}`,
      this.gateHp <= 5 ? '#541515' : '#2d2215',
      this.gateHp <= 5 ? '#ff5757' : '#f5c418',
      this.gateHp <= 5 ? '#ff9d9d' : '#fff2bd',
      24
    );

    // Combined Max Level & Active Ultimate «⚡ ГНЕВ» Pill!
    const wr = this.wrathPillRect;
    const ready = this.wrathCharge >= 100;
    const active = this.wrathActiveTimer > 0;
    drawOrnatePanel(ctx, wr, {
      radius: 18,
      bgTop: active ? '#5c4110' : ready ? '#6e3a0a' : '#241b36',
      bgBot: active ? '#2b1c06' : ready ? '#3d1904' : '#130f1e',
      rimColor: active || ready ? '#ffe86b' : '#b894ff',
      shadow: true,
    });
    if (active) {
      this.drawOutlinedText(`⚡ ГНЕВ АКТИВЕН (${this.wrathActiveTimer.toFixed(1)}с)`, wr.x + wr.w * 0.5, wr.y + 43, '#ffe86b', 22, 'center');
    } else if (ready) {
      const pulse = 0.5 + 0.5 * Math.sin(this.totalTime * 10);
      this.drawOutlinedText(`⚡ ГНЕВ 100% — ЖМИ!`, wr.x + wr.w * 0.5, wr.y + 43, pulse > 0.5 ? '#ffffff' : '#ffe86b', 24, 'center');
    } else {
      this.drawOutlinedText(
        `★ УР.${this.runMaxLevel}/${CITADEL_MAX_LEVEL}  ·  ⚡ ГНЕВ ${Math.round(this.wrathCharge)}%`,
        wr.x + wr.w * 0.5,
        wr.y + 32,
        this.runMaxLevel >= 10 ? '#ff7d8c' : '#e5d4ff',
        19.5,
        'center'
      );
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.roundRect(wr.x + 22, wr.y + 45, wr.w - 44, 14, 7);
      ctx.fill();
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.roundRect(wr.x + 22, wr.y + 45, Math.max(6, (wr.w - 44) * (this.wrathCharge / 100)), 14, 7);
      ctx.fill();
    }

    if (this.waitingNextWave && !this.blessingModalOpen) {
      const nb = this.nextWaveBtnRect;
      const secs = Math.max(0, Math.ceil(this.interWaveTimer));
      drawOrnateButtonBase(ctx, nb, '#2aa84a', '#165e28', '#8aff9e', 20, '#4ce874');
      this.drawOutlinedText(`▶ СЛЕД. ВОЛНА (${secs}с)  +БОНУС`, nb.x + nb.w * 0.5, nb.y + 49, '#ffffff', 25, 'center');
    }
  }

  private renderBossHealthBar(): void {
    const boss = this.enemies.find((e) => e.isBoss && e.hp > 0);
    if (!boss) return;
    const ctx = this.ctx;
    const r: Rect = { x: 180, y: 190, w: 720, h: 36 };
    drawOrnatePanel(ctx, r, { radius: 12, bgTop: '#2d0c0c', bgBot: '#120505', rimColor: boss.enraged ? '#ff4d4d' : '#ffaa44', shadow: true });
    const gRatio = Math.max(0, Math.min(1, boss.ghostHp / boss.maxHp));
    const hRatio = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.roundRect(r.x + 6, r.y + 6, (r.w - 12) * gRatio, r.h - 12, 8);
    ctx.fill();
    ctx.fillStyle = boss.enraged ? '#ff1f3d' : '#e8452c';
    ctx.beginPath();
    ctx.roundRect(r.x + 6, r.y + 6, (r.w - 12) * hRatio, r.h - 12, 8);
    ctx.fill();
    const label = boss.enraged
      ? `⚠ ЯРОСТЬ БОССА · ${formatCompactNum(boss.hp)} / ${formatCompactNum(boss.maxHp)}`
      : `БОСС ВОЛНЫ ${this.waveNumber} · ${formatCompactNum(boss.hp)} / ${formatCompactNum(boss.maxHp)}`;
    this.drawOutlinedText(label, r.x + r.w * 0.5, r.y + 25, '#fff6cc', 18, 'center');
  }

  private renderStreakAndFeverBadges(): void {
    const ctx = this.ctx;
    if (this.killStreak >= 5) {
      const multTxt = this.killStreak >= 30 ? ' (+30%)' : this.killStreak >= 15 ? ' (+15%)' : '';
      const r: Rect = { x: 48, y: 192, w: 210, h: 34 };
      drawOrnatePanel(ctx, r, { radius: 12, bgTop: '#4d220a', bgBot: '#210e04', rimColor: '#ffaa44', shadow: false });
      this.drawOutlinedText(`🔥 ×${this.killStreak}${multTxt}`, r.x + r.w * 0.5, r.y + 23, '#ffe55c', 17, 'center');
    }
    if (this.goldenFeverTimer > 0) {
      const r: Rect = { x: 806, y: 192, w: 226, h: 34 };
      drawOrnatePanel(ctx, r, { radius: 12, bgTop: '#0d3f5e', bgBot: '#071f33', rimColor: '#5ceeff', shadow: false });
      this.drawOutlinedText(`×2 ЗОЛОТО ${this.goldenFeverTimer.toFixed(1)}с`, r.x + r.w * 0.5, r.y + 23, '#a6f8ff', 17, 'center');
    }
  }

  private renderBottomDeck(): void {
    const ctx = this.ctx;

    const tierStyles: Record<CitadelCardTier, { badgeTop: string; badgeBot: string; border: string; title: string }> = {
      B: { badgeTop: '#4ea8ff', badgeBot: '#1c5fb8', border: '#75c4ff', title: 'B' },
      A: { badgeTop: '#c26aff', badgeBot: '#6e1eb8', border: '#d99cff', title: 'A' },
      S: { badgeTop: '#ffe052', badgeBot: '#b86c08', border: '#ffeb85', title: 'S' },
    };

    for (const tier of ['B', 'A', 'S'] as CitadelCardTier[]) {
      const rect = this.shopCardRects[tier];
      const cardSpec = SHOP_TIERS[this.shopTier].cards[tier];
      const lvlSpec = CITADEL_LEVELS[cardSpec.level];
      const cost = this.getCardCost(tier);
      const affordable = this.gold >= cost;
      const st = tierStyles[tier];

      ctx.save();
      if (this.shopFlash[tier] > 0) {
        const s = 1 + this.shopFlash[tier] * 0.12;
        const cx = rect.x + rect.w * 0.5;
        const cy = rect.y + rect.h * 0.5;
        ctx.translate(cx, cy);
        ctx.scale(s, s);
        ctx.translate(-cx, -cy);
      }

      // Collector Card Outer Metallic Bevel Frame
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y + 6, rect.w, rect.h, 24);
      ctx.fill();

      const frameGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
      if (affordable) {
        frameGrad.addColorStop(0, '#fff5dc');
        frameGrad.addColorStop(0.5, '#e8d5b0');
        frameGrad.addColorStop(1, '#c9ab7a');
      } else {
        frameGrad.addColorStop(0, '#6c727a');
        frameGrad.addColorStop(1, '#3d4248');
      }
      ctx.fillStyle = frameGrad;
      ctx.strokeStyle = affordable ? st.border : '#2d3138';
      ctx.lineWidth = affordable ? 5.5 : 3.5;
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 24);
      ctx.fill();
      ctx.stroke();

      // Inner Portrait Box with Radial Elemental Sunburst
      const portX = rect.x + 15;
      const portY = rect.y + 16;
      const portW = rect.w - 30;
      const portH = 216;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(portX, portY, portW, portH, 16);
      ctx.clip();

      if (affordable) {
        const bgG = ctx.createRadialGradient(portX + portW * 0.5, portY + portH * 0.48, 12, portX + portW * 0.5, portY + portH * 0.48, 155);
        bgG.addColorStop(0, '#ffffff');
        bgG.addColorStop(0.32, lvlSpec.glowColor);
        bgG.addColorStop(1, lvlSpec.color);
        ctx.fillStyle = bgG;
      } else {
        ctx.fillStyle = '#5c6169';
      }
      ctx.fillRect(portX, portY, portW, portH);

      // Subtle diagonal foil sheen sweep on affordable cards!
      if (affordable) {
        const sheenPos = ((this.totalTime * 0.45 + (tier === 'A' ? 0.3 : tier === 'S' ? 0.6 : 0)) % 1.4) - 0.2;
        const sx = portX + sheenPos * (portW + 160) - 80;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.beginPath();
        ctx.moveTo(sx, portY);
        ctx.lineTo(sx + 48, portY);
        ctx.lineTo(sx - 28, portY + portH);
        ctx.lineTo(sx - 76, portY + portH);
        ctx.closePath();
        ctx.fill();
      }

      const dummy: CitadelUnit = {
        id: 0, col: 0, row: 0, level: cardSpec.level, attackCooldown: 0, bladeAngle: 0,
        bladeHitCooldowns: new Map(), springScaleX: 1, springScaleY: 1, springVelX: 0, springVelY: 0,
        recoil: 0, idleClock: this.totalTime, idleOffset: 0, blinkTimer: 9, blinkRemaining: 0,
        doubleBlinkQueued: false, investedGold: 0, totalDamage: 0, spawnFlash: 0, flipX: false,
      };
      const spr = this.getUnitSprite(lvlSpec, dummy);
      if (spr) {
        if (!affordable) ctx.filter = 'grayscale(100%) brightness(0.9)';
        this.drawSpriteAnchored(spr, rect.x + rect.w * 0.5, rect.y + 204, cardSpec.level >= 6 ? 160 : 148);
        ctx.filter = 'none';
      }
      ctx.restore();

      // Portrait inner gold rim
      ctx.strokeStyle = affordable ? 'rgba(60, 36, 12, 0.45)' : 'rgba(20, 20, 24, 0.5)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(portX, portY, portW, portH, 16);
      ctx.stroke();

      // Level pill top-right
      ctx.fillStyle = 'rgba(18, 12, 8, 0.88)';
      ctx.beginPath();
      ctx.roundRect(rect.x + rect.w - 114, rect.y + 26, 88, 36, 11);
      ctx.fill();
      this.drawOutlinedText(`УР.${cardSpec.level}`, rect.x + rect.w - 70, rect.y + 51, affordable ? '#ffe55c' : '#d2d4d6', 20, 'center');

      // Tier Star Crest top-left
      ctx.save();
      ctx.translate(rect.x + 30, rect.y + 30);
      const bGrad = ctx.createLinearGradient(0, -34, 0, 34);
      bGrad.addColorStop(0, affordable ? st.badgeTop : '#7a7e85');
      bGrad.addColorStop(1, affordable ? st.badgeBot : '#4d5057');
      ctx.fillStyle = bGrad;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const rad = i % 2 === 0 ? 33 : 25;
        const a = (Math.PI * 2 * i) / 16;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText(st.title, 0, 12, '#ffffff', 35, 'center', '#1b1d24', 5);
      ctx.restore();

      // Name strip
      this.drawFittedOutlinedText(lvlSpec.nameRu, rect.x + rect.w * 0.5, rect.y + 220, rect.w - 44, affordable ? '#ffffff' : '#e0e0e0', 20, 'center');

      // Sculpted Price Plaque
      const px = rect.x + 18;
      const py = rect.y + 244;
      const pw = rect.w - 36;
      const ph = 64;
      drawOrnateButtonBase(ctx, { x: px, y: py, w: pw, h: ph }, affordable ? '#3d2d18' : '#4a4e54', affordable ? '#1c130a' : '#2d3036', affordable ? '#ffd54f' : '#2a2d33', 16);
      ctx.save();
      if (!affordable) ctx.filter = 'grayscale(100%) opacity(0.7)';
      this.drawGoldCoin(px + 40, py + ph * 0.5, 22);
      ctx.filter = 'none';
      ctx.restore();
      this.drawOutlinedText(formatCompactNum(cost), px + pw * 0.5 + 16, py + 43, affordable ? '#ffe96b' : '#d0d3d6', 32, 'center');

      ctx.restore();
    }

    // Action Row: Upgrade Shop (1->5) | Smart Merge All | Sell
    const ub = this.upgradeShopBtnRect;
    if (this.shopTier < 5) {
      const upCost = SHOP_TIERS[this.shopTier].upgradeCost;
      const canUp = this.gold >= upCost;
      drawOrnateButtonBase(ctx, ub, canUp ? '#3da83c' : '#2f343c', canUp ? '#1e5c21' : '#1b1e23', canUp ? '#9dff85' : '#58606a', 20, canUp ? '#5cff64' : undefined);
      this.drawOutlinedText(`⬆ ЛАВКА ${this.shopTier}→${this.shopTier + 1}`, ub.x + ub.w * 0.5, ub.y + 46, canUp ? '#ebffe3' : '#b8c0c8', 24, 'center');
      this.drawGoldCoin(ub.x + ub.w * 0.5 - 48, ub.y + 82, 13);
      this.drawOutlinedText(formatCompactNum(upCost), ub.x + ub.w * 0.5 + 10, ub.y + 92, canUp ? '#ffe55c' : '#9aa3ac', 29, 'center');
    } else {
      drawOrnateButtonBase(ctx, ub, '#6b4e16', '#332208', '#ffe55c', 20);
      this.drawOutlinedText('✦ МАКС. ЛАВКА 5', ub.x + ub.w * 0.5, ub.y + 68, '#ffe55c', 24, 'center');
    }

    const mb = this.mergeAllBtnRect;
    const pairs = this.countMergeablePairs();
    drawOrnateButtonBase(ctx, mb, pairs > 0 ? '#eb8614' : '#2d323a', pairs > 0 ? '#964404' : '#191c21', pairs > 0 ? '#ffe86b' : '#545d66', 20, pairs > 0 ? '#ffaa2b' : undefined);
    this.drawOutlinedText(pairs > 0 ? `⚡ МЕРЖ (${pairs})` : '⚡ МЕРЖ', mb.x + mb.w * 0.5, mb.y + 52, pairs > 0 ? '#ffffff' : '#9aa4ae', 30, 'center');
    this.drawOutlinedText(pairs > 0 ? 'КАСКАД ВСЕХ ПАР' : 'НЕТ ПАР', mb.x + mb.w * 0.5, mb.y + 92, pairs > 0 ? '#ffe55c' : '#7a838d', 18, 'center');

    const sb = this.sellBtnRect;
    const dragU = this.draggingUnitId !== null ? this.units.find((u) => u.id === this.draggingUnitId) : null;
    const selU = this.selectedUnitId !== null ? this.units.find((u) => u.id === this.selectedUnitId) : null;
    const targetSellU = dragU ?? selU;
    const activeSell = Boolean(targetSellU);
    drawOrnateButtonBase(
      ctx,
      sb,
      this.overSellZone ? '#e02832' : activeSell ? '#9c262c' : '#2d323a',
      this.overSellZone ? '#7c0f15' : activeSell ? '#4d1014' : '#191c21',
      this.overSellZone ? '#ffe55c' : activeSell ? '#ff7878' : '#545d66',
      20
    );
    this.drawOutlinedText(dragU ? 'БРОСЬ СЮДА' : 'ПРОДАТЬ', sb.x + sb.w * 0.5, sb.y + 50, activeSell ? '#ffe6e6' : '#9aa4ae', 25, 'center');
    if (targetSellU) {
      this.drawGoldCoin(sb.x + sb.w * 0.5 - 40, sb.y + 82, 13);
      this.drawOutlinedText(`+${formatCompactNum(this.getSellValue(targetSellU))}`, sb.x + sb.w * 0.5 + 14, sb.y + 92, '#ffe55c', 28, 'center');
    } else {
      this.drawOutlinedText('ВЫБЕРИ ЮНИТА', sb.x + sb.w * 0.5, sb.y + 92, '#7a838d', 18, 'center');
    }

    // Ornate Bottom Info / Tactical Rune Inspector Strip
    const info = this.infoStripRect;
    drawOrnatePanel(ctx, info, { radius: 20, bgTop: '#242b24', bgBot: '#111512', rimColor: '#c9a15a', shadow: true, rivets: true });

    if (selU) {
      const spec = CITADEL_LEVELS[selU.level];
      const stats = this.getUnitStats(selU);
      const tileMeta = stats.tile !== 'none' ? CITADEL_TILE_META[stats.tile] : null;
      this.drawOutlinedText(`УР.${selU.level} [${spec.tierLabel}] · ${spec.nameRu}`, info.x + 28, info.y + 48, spec.color, 28, 'left');
      this.drawOutlinedText(`DPS: ${formatCompactNum(stats.dps)} · Урон: ${formatCompactNum(selU.totalDamage)}`, info.x + info.w - 28, info.y + 48, '#ffe55c', 22, 'right');
      const line2 = tileMeta
        ? `✦ ${tileMeta.nameRu} (${tileMeta.descRu}) · ${spec.roleRu}`
        : `${spec.roleRu} · Ставь на Трон/Бастион/Кузню для бонусов!`;
      this.drawFittedOutlinedText(line2, info.x + 28, info.y + 102, info.w - 56, tileMeta ? tileMeta.color : '#e2f2dc', 22, 'left');
    } else {
      this.drawOutlinedText('✦ ЦИТАДЕЛЬ 5×5 · МЕРЖ ДО УР. 15 ✦', info.x + info.w * 0.5, info.y + 50, '#ffe55c', 26, 'center');
      const blessingsNote = this.activeBlessings.size > 0 ? ` · Благосл.: ${this.activeBlessings.size}` : '';
      this.drawFittedOutlinedText(
        `Тапай врага/сундук для фокуса 🎯 · Копи золото под +% за волну${blessingsNote}`,
        info.x + info.w * 0.5,
        info.y + 102,
        info.w - 48,
        '#d9eed3',
        21.5,
        'center'
      );
    }
  }

  private renderFtueHand(): void {
    if (this.status !== 'playing' || this.atlasOpen || this.blessingModalOpen || this.totalMerges >= 2 || this.draggingUnitId !== null) return;
    const ctx = this.ctx;
    const bob = Math.sin(this.totalTime * 6) * 10;
    let hx = this.shopCardRects.B.x + this.shopCardRects.B.w - 26;
    let hy = this.shopCardRects.B.y + this.shopCardRects.B.h - 14;
    if (this.countMergeablePairs() > 0) {
      hx = this.mergeAllBtnRect.x + this.mergeAllBtnRect.w - 18;
      hy = this.mergeAllBtnRect.y + this.mergeAllBtnRect.h - 4;
    } else if (this.gold < this.getCardCost('B')) {
      return;
    }
    ctx.save();
    ctx.translate(hx, hy + bob);
    this.drawSpriteCentered(this.assets.uiPointerHand, 0, 0, 74);
    ctx.restore();
  }

  private renderFloatingTextsAndCoins(): void {
    const ctx = this.ctx;
    for (const cf of this.coinFlies) {
      const p = Math.min(1, cf.t / cf.dur);
      const inv = 1 - p;
      const x = inv * inv * cf.startX + 2 * inv * p * cf.ctrlX + p * p * cf.endX;
      const y = inv * inv * cf.startY + 2 * inv * p * cf.ctrlY + p * p * cf.endY;
      this.drawGoldCoin(x, y, 16 * (1 - p * 0.25));
    }
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
      this.drawOutlinedText(ft.text, ft.x, ft.y, ft.color, ft.fontSize, 'center', ft.strokeColor, 6);
      ctx.restore();
    }
  }

  private renderCenterBanner(text: string, alpha: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    drawOrnatePanel(ctx, { x: 130, y: 292, w: 820, h: 82 }, { radius: 22, bgTop: '#362210', bgBot: '#180f07', rimColor: '#ffe55c', shadow: true });
    this.drawFittedOutlinedText(text, CITADEL_WIDTH * 0.5, 344, 770, '#ffe55c', 30, 'center');
    ctx.restore();
  }

  private renderDiscoveryBanner(): void {
    if (!this.discoveryBanner) return;
    const b = this.discoveryBanner;
    const ctx = this.ctx;
    const a = Math.min(1, b.timer / 0.4, (b.maxTimer - b.timer + 0.05) / 0.25);
    ctx.save();
    ctx.globalAlpha = a;
    drawOrnatePanel(ctx, { x: 120, y: 615, w: 840, h: 122 }, { radius: 26, bgTop: '#2c1c42', bgBot: '#130c1f', rimColor: b.color, shadow: true });
    this.drawOutlinedText(b.level >= 10 ? `✦ ОТКРЫТ УРОВЕНЬ ${b.level}! ✦` : `★ НОВЫЙ УРОВЕНЬ ${b.level}!`, CITADEL_WIDTH * 0.5, 666, b.color, 32, 'center');
    this.drawOutlinedText(b.nameRu, CITADEL_WIDTH * 0.5, 712, '#ffffff', 30, 'center');
    ctx.restore();
  }

  private renderBlessingModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(6, 10, 18, 0.84)';
    ctx.fillRect(0, 0, CITADEL_WIDTH, CITADEL_HEIGHT);

    drawOrnatePanel(ctx, { x: 58, y: 390, w: 964, h: 900 }, { radius: 32, bgTop: '#262038', bgBot: '#120f1c', rimColor: '#ffd54f', shadow: true, rivets: true });
    this.drawOutlinedText('✦ ДАР ЦИТАДЕЛИ ✦', CITADEL_WIDTH * 0.5, 472, '#ffe55c', 42, 'center');
    this.drawOutlinedText(`Волна ${this.waveNumber} пройдена — выбери 1 благословение!`, CITADEL_WIDTH * 0.5, 520, '#d6e4ff', 24, 'center');

    this.blessingChoices.forEach((b, i) => {
      const r = this.blessingCardRects[i];
      drawOrnateButtonBase(ctx, r, '#362d4f', '#1c172b', b.accentColor, 22, `${b.accentColor}66`);
      // Emblem circle
      ctx.fillStyle = 'rgba(12, 10, 20, 0.72)';
      ctx.strokeStyle = b.accentColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(r.x + 86, r.y + r.h * 0.5, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText(b.iconGlyph, r.x + 86, r.y + r.h * 0.5 + 16, b.accentColor, 46, 'center');

      this.drawOutlinedText(b.titleRu, r.x + 170, r.y + 84, b.accentColor, 34, 'left');
      this.drawFittedOutlinedText(b.descRu, r.x + 170, r.y + 136, r.w - 200, '#f2f6ff', 24, 'left');
    });

    ctx.restore();
  }

  private renderAtlasModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 18, 0.84)';
    ctx.fillRect(0, 0, CITADEL_WIDTH, CITADEL_HEIGHT);

    drawOrnatePanel(ctx, { x: 54, y: 150, w: 972, h: 1610 }, { radius: 30, bgTop: '#242030', bgBot: '#12101a', rimColor: '#ffd54f', shadow: true, rivets: true });
    this.drawOutlinedText('АТЛАС ЭВОЛЮЦИИ (1 → 15)', CITADEL_WIDTH * 0.5, 224, '#ffe55c', 36, 'center');
    const discovered = new Set(Storage.citadelDiscoveredLevels);
    this.drawOutlinedText(`Открыто: ${discovered.size}/${CITADEL_MAX_LEVEL} · Макс. уровень: ${Storage.citadelMaxLevel}`, CITADEL_WIDTH * 0.5, 268, '#b7e0ff', 22, 'center');

    const cardW = 296;
    const cardH = 248;
    for (let lvl = 1; lvl <= CITADEL_MAX_LEVEL; lvl++) {
      const idx = lvl - 1;
      const x = 78 + (idx % 3) * (cardW + 18);
      const y = 300 + Math.floor(idx / 3) * (cardH + 18);
      const spec = CITADEL_LEVELS[lvl];
      const unlocked = discovered.has(lvl) || lvl <= this.runMaxLevel;

      drawOrnatePanel(ctx, { x, y, w: cardW, h: cardH }, { radius: 16, bgTop: unlocked ? '#322b44' : '#1b1b24', bgBot: '#14131c', rimColor: unlocked ? spec.color : '#444650', shadow: false });
      const dummy: CitadelUnit = {
        id: 0, col: 0, row: 0, level: lvl, attackCooldown: 0, bladeAngle: 0,
        bladeHitCooldowns: new Map(), springScaleX: 1, springScaleY: 1, springVelX: 0, springVelY: 0,
        recoil: 0, idleClock: this.totalTime, idleOffset: lvl, blinkTimer: 9, blinkRemaining: 0,
        doubleBlinkQueued: false, investedGold: 0, totalDamage: 0, spawnFlash: 0, flipX: false,
      };
      const spr = this.getUnitSprite(spec, dummy);
      if (spr) {
        ctx.save();
        if (!unlocked) ctx.filter = 'brightness(0) opacity(0.35)';
        this.drawSpriteAnchored(spr, x + cardW * 0.5, y + 146, 108);
        ctx.filter = 'none';
        ctx.restore();
      }
      ctx.fillStyle = unlocked ? spec.color : '#3f424a';
      ctx.beginPath();
      ctx.roundRect(x + 12, y + 12, 66, 32, 10);
      ctx.fill();
      this.drawOutlinedText(`${lvl}`, x + 45, y + 36, '#ffffff', 22, 'center');
      this.drawOutlinedText(spec.tierLabel, x + cardW - 14, y + 34, unlocked ? '#ffe55c' : '#7a7d84', 18, 'right');
      this.drawFittedOutlinedText(unlocked ? spec.nameRu : '???', x + cardW * 0.5, y + 178, cardW - 22, unlocked ? '#ffffff' : '#80848c', 21, 'center');
      this.drawFittedOutlinedText(unlocked ? `DPS ${formatCompactNum(spec.dps)}` : 'Слейте до этого ур.', x + cardW * 0.5, y + 206, cardW - 20, unlocked ? '#ffe55c' : '#6f737d', 18, 'center');
      this.drawFittedOutlinedText(unlocked ? spec.roleRu : '', x + cardW * 0.5, y + 232, cardW - 18, '#cfe4ff', 14.5, 'center');
    }

    drawOrnateButtonBase(ctx, this.atlasCloseRect, '#2fa34b', '#185c29', '#73ff9d', 22);
    this.drawOutlinedText('ЗАКРЫТЬ', this.atlasCloseRect.x + this.atlasCloseRect.w * 0.5, this.atlasCloseRect.y + 57, '#ffffff', 30, 'center');
    ctx.restore();
  }

  private renderPauseModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 18, 0.74)';
    ctx.fillRect(0, 0, CITADEL_WIDTH, CITADEL_HEIGHT);

    drawOrnatePanel(ctx, { x: 200, y: 580, w: 680, h: 800 }, { radius: 30, bgTop: '#33251a', bgBot: '#17100b', rimColor: '#e0b35e', shadow: true, rivets: true });
    this.drawOutlinedText('ПАУЗА · ЦИТАДЕЛЬ', CITADEL_WIDTH * 0.5, 658, '#ffe55c', 36, 'center');
    this.drawOutlinedText(
      `Волна ${this.waveNumber} · Ур. ${this.runMaxLevel}/15 · Дары: ${this.activeBlessings.size}`,
      CITADEL_WIDTH * 0.5,
      700,
      '#c8ffd6',
      21,
      'center'
    );

    const diffPreset = DIFFICULTY_PRESETS[this.difficulty];
    this.drawPillButton(this.modalBtn1, 'Продолжить', '#2e7d32', '#73ff9d', '#ffffff', 28);
    this.drawPillButton(this.modalBtn2, 'Начать заново', '#8a5216', '#ffd54f', '#ffffff', 28);
    this.drawPillButton(
      this.modalBtnDiff,
      `Сложность: ${diffPreset.labelRu}`,
      this.difficulty === 'hard' ? '#6b1d1d' : '#1f452d',
      diffPreset.color,
      diffPreset.color,
      25
    );
    this.drawPillButton(this.modalBtn3, audioEngine.musicEnabled ? 'Музыка: ВКЛ' : 'Музыка: ВЫКЛ', '#2b3a4f', '#7ec8ff', '#ffffff', 25);
    this.drawPillButton(this.modalBtn4, audioEngine.sfxEnabled ? 'Звуки: ВКЛ' : 'Звуки: ВЫКЛ', '#2b3a4f', '#7ec8ff', '#ffffff', 25);
    this.drawPillButton(this.modalBtn5, '← Вернуться в Арену', '#522436', '#ff87b2', '#ffffff', 25);
    ctx.restore();
  }

  private renderEndModal(): void {
    const ctx = this.ctx;
    const isWin = this.status === 'victory';
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 18, 0.8)';
    ctx.fillRect(0, 0, CITADEL_WIDTH, CITADEL_HEIGHT);

    drawOrnatePanel(
      ctx,
      { x: 150, y: 540, w: 780, h: 860 },
      { radius: 30, bgTop: isWin ? '#243c20' : '#3a1a1a', bgBot: isWin ? '#111d10' : '#1c0c0c', rimColor: isWin ? '#73ff9d' : '#ff6b6b', shadow: true, rivets: true }
    );
    this.drawOutlinedText(isWin ? '✦ ПОБЕДА! ✦' : 'БАРЬЕР ПАЛ', CITADEL_WIDTH * 0.5, 650, isWin ? '#ffe55c' : '#ff7b7b', 50, 'center');
    this.drawOutlinedText(
      isWin
        ? `Цитадель выстояла! (${DIFFICULTY_PRESETS[this.difficulty].shortRu})`
        : `Оборона пала на Волне ${this.waveNumber}`,
      CITADEL_WIDTH * 0.5,
      714,
      '#ffffff',
      25,
      'center'
    );

    const rows = [
      ['Достигнута волна', `${this.waveNumber}`],
      ['Макс. уровень дракона', `${this.runMaxLevel} / ${CITADEL_MAX_LEVEL}`],
      ['Всего слияний / Даров', `${this.totalMerges} / ${this.activeBlessings.size}`],
      ['Повержено врагов', `${this.totalKills}`],
      ['Счёт забега', formatCompactNum(this.runScore)],
      ['Рекорд Цитадели', `В${Storage.citadelBestWave} · Ур.${Storage.citadelMaxLevel}`],
    ];
    rows.forEach(([k, v], i) => {
      const y = 806 + i * 52;
      this.drawOutlinedText(k, 215, y, '#dfd6c5', 24, 'left');
      this.drawOutlinedText(v, 865, y, '#ffe55c', 26, 'right');
    });

    if (isWin) this.drawPillButton(this.endEndlessRect, '∞ БЕСКОНЕЧНАЯ ОСАДА', '#5b248a', '#d988ff', '#ffffff', 28);
    this.drawPillButton(this.endReplayRect, 'Играть снова', '#2e7d32', '#73ff9d', '#ffffff', 27);
    this.drawPillButton(this.endArenaRect, '← Арена', '#243a4d', '#7ec8ff', '#ffffff', 27);
    ctx.restore();
  }

  // ---------- DRAW PRIMITIVES ----------
  private drawSpriteAnchored(spr: SpriteAsset, x: number, y: number, drawH: number): void {
    const drawW = (spr.width / spr.height) * drawH;
    this.ctx.drawImage(spr.canvas, x - drawW * (spr.anchorX ?? 0.5), y - drawH * (spr.anchorY ?? 0.5), drawW, drawH);
  }

  private drawSpriteCentered(spr: SpriteAsset, cx: number, cy: number, drawH: number): void {
    const drawW = (spr.width / spr.height) * drawH;
    this.ctx.drawImage(spr.canvas, cx - drawW * 0.5, cy - drawH * 0.5, drawW, drawH);
  }

  private drawGoldCoin(x: number, y: number, r: number): void {
    const ctx = this.ctx;
    ctx.save();
    const outer = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
    outer.addColorStop(0, '#fff29c');
    outer.addColorStop(0.55, '#f5b82e');
    outer.addColorStop(1, '#9c620a');
    ctx.fillStyle = outer;
    ctx.strokeStyle = '#3b2100';
    ctx.lineWidth = Math.max(2, r * 0.13);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffe86b';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.64, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b5740a';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPillButton(r: Rect, label: string, bg: string, stroke: string, color: string, fontSize: number): void {
    drawOrnateButtonBase(this.ctx, r, bg, '#121014', stroke, 18);
    this.drawFittedOutlinedText(label, r.x + r.w * 0.5, r.y + r.h * 0.5 + fontSize * 0.34, r.w - 22, color, fontSize, 'center');
  }

  private drawOutlinedText(
    text: string,
    x: number,
    y: number,
    color: string,
    fontSize: number,
    align: CanvasTextAlign = 'center',
    strokeColor = '#1b1106',
    lineWidth = 5
  ): void {
    const ctx = this.ctx;
    ctx.font = `900 ${fontSize}px Nunito, system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  private drawFittedOutlinedText(
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    color: string,
    fontSize: number,
    align: CanvasTextAlign = 'center'
  ): void {
    const ctx = this.ctx;
    let size = fontSize;
    ctx.font = `900 ${size}px Nunito, system-ui, sans-serif`;
    while (size > 11 && ctx.measureText(text).width > maxWidth) {
      size -= 1;
      ctx.font = `900 ${size}px Nunito, system-ui, sans-serif`;
    }
    this.drawOutlinedText(text, x, y, color, size, align);
  }
}
