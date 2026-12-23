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
  ARENA_BOTTOM,
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_SIZE,
  ARENA_TOP,
  BARRIER_RECT,
  CELL_SIZE,
  CITADEL_CAMPAIGN_WAVES,
  CITADEL_CRIT_CHANCE,
  CITADEL_HEIGHT,
  CITADEL_LEVELS,
  CITADEL_MAX_LEVEL,
  CITADEL_PATH_POINTS,
  CITADEL_SELL_REFUND,
  CITADEL_START_GATE_HP,
  CITADEL_START_GOLD,
  CITADEL_WIDTH,
  GATE_IMPACT_POS,
  GRID_BOTTOM,
  GRID_COLS,
  GRID_HEIGHT,
  GRID_LEFT,
  GRID_RIGHT,
  GRID_ROWS,
  GRID_TOP,
  GRID_WIDTH,
  SHOP_TIERS,
  SPAWN_POS,
  formatCompactNum,
  getCellCenter,
  getCitadelWaveDef,
  hitGridCell,
  samplePerimeterPath,
} from './citadelConfig';
import type {
  CitadelCallbacks,
  CitadelCardTier,
  CitadelChainArc,
  CitadelCoinFly,
  CitadelEnemy,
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

  private rafId: number | null = null;
  private inputAbort = new AbortController();
  private destroyed = false;
  private lastTimestamp = 0;

  private totalTime = 0;
  private timeScale: TimeScale = 1;
  private status: CitadelStatus = 'playing';
  private isEndless = false;
  private atlasOpen = false;
  private atlasOpenedFromPause = false;

  // Economy & progression
  private gold = CITADEL_START_GOLD;
  private gateHp = CITADEL_START_GATE_HP;
  private gateMaxHp = CITADEL_START_GATE_HP;
  private gateFlashTimer = 0;
  private shopTier: 1 | 2 | 3 | 4 = 1;
  private cardPurchases: Record<CitadelCardTier, number> = { B: 0, A: 0, S: 0 };
  private waveNumber = 1;
  private waveTotalToSpawn = 0;
  private waveSpawnedCount = 0;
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

  // Cascade auto-merge
  private cascadeActive = false;
  private cascadeTimer = 0;
  private cascadeStep = 0;

  // Banner / Juice
  private discoveryBanner: { level: number; nameRu: string; color: string; timer: number; maxTimer: number } | null = null;
  private shakeTimer = 0;
  private shakeIntensity = 0;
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
  private backArenaBtnRect: Rect = { x: 24, y: 24, w: 186, h: 74 };
  private speedBtnRect: Rect = { x: 222, y: 24, w: 96, h: 74 };
  private coinPillRect: Rect = { x: 332, y: 18, w: 416, h: 86 };
  private atlasBtnRect: Rect = { x: 856, y: 24, w: 88, h: 74 };
  private pauseBtnRect: Rect = { x: 960, y: 24, w: 96, h: 74 };

  private wavePillRect: Rect = { x: 24, y: 114, w: 380, h: 72 };
  private gatePillRect: Rect = { x: 422, y: 114, w: 236, h: 72 };
  private maxLvlPillRect: Rect = { x: 676, y: 114, w: 380, h: 72 };
  private nextWaveBtnRect: Rect = { x: 330, y: 1110, w: 420, h: 78 };

  private shopCardRects: Record<CitadelCardTier, Rect> = {
    B: { x: 48, y: 1258, w: 312, h: 326 },
    A: { x: 384, y: 1258, w: 312, h: 326 },
    S: { x: 720, y: 1258, w: 312, h: 326 },
  };

  private upgradeShopBtnRect: Rect = { x: 48, y: 1606, w: 312, h: 118 };
  private mergeAllBtnRect: Rect = { x: 384, y: 1606, w: 312, h: 118 };
  private sellBtnRect: Rect = { x: 720, y: 1606, w: 312, h: 118 };
  private infoStripRect: Rect = { x: 48, y: 1742, w: 984, h: 136 };

  // Modal rects
  private modalBtn1: Rect = { x: 300, y: 780, w: 480, h: 92 };
  private modalBtn2: Rect = { x: 300, y: 892, w: 480, h: 92 };
  private modalBtn3: Rect = { x: 300, y: 1004, w: 480, h: 92 };
  private modalBtn4: Rect = { x: 300, y: 1116, w: 480, h: 86 };
  private modalBtn5: Rect = { x: 300, y: 1220, w: 480, h: 86 };
  private atlasCloseRect: Rect = { x: 320, y: 1640, w: 440, h: 92 };

  // End modal buttons
  private endEndlessRect: Rect = { x: 240, y: 1160, w: 600, h: 90 };
  private endReplayRect: Rect = { x: 240, y: 1270, w: 290, h: 88 };
  private endArenaRect: Rect = { x: 550, y: 1270, w: 290, h: 88 };

  constructor(canvas: HTMLCanvasElement, assets: GameAssets, callbacks: CitadelCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.assets = assets;
    this.callbacks = callbacks;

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

  // Clean helpers exposed on window.__citadelGame for QA & testing
  public debugSpawnUnit(col: number, row: number, level: number): CitadelUnit | null {
    const safeCol = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(col)));
    const safeRow = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(row)));
    const safeLvl = Math.max(1, Math.min(CITADEL_MAX_LEVEL, Math.floor(level)));
    const existing = this.getUnitAt(safeCol, safeRow);
    if (existing) {
      this.units = this.units.filter((u) => u.id !== existing.id);
    }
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
      gold: this.gold,
      gateHp: this.gateHp,
      waveNumber: this.waveNumber,
      shopTier: this.shopTier,
      unitCount: this.units.length,
      enemyCount: this.enemies.length,
      lootCount: this.loot.length,
      runMaxLevel: this.runMaxLevel,
      totalMerges: this.totalMerges,
      timeScale: this.timeScale,
      atlasOpen: this.atlasOpen,
    };
  }

  private initFireflies(): void {
    this.fireflies = [];
    for (let i = 0; i < 22; i++) {
      const bx = 40 + Math.random() * 1000;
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
    this.status = 'playing';
    this.isEndless = false;
    this.atlasOpen = false;
    this.atlasOpenedFromPause = false;
    this.gold = CITADEL_START_GOLD;
    this.gateHp = CITADEL_START_GATE_HP;
    this.gateMaxHp = CITADEL_START_GATE_HP;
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
    this.cascadeActive = false;
    this.cascadeTimer = 0;
    this.cascadeStep = 0;
    this.discoveryBanner = null;
    this.shakeTimer = 0;
    this.screenFlashAlpha = 0;

    this.units = [];
    this.enemies = [];
    this.loot = [];
    this.projectiles = [];
    this.chains = [];
    this.slashes = [];
    this.particles = [];
    this.floatingTexts = [];
    this.coinFlies = [];
    this.spawnQueue = [];
    this.selectedUnitId = null;
    this.draggingUnitId = null;
    this.overSellZone = false;

    // Seed 1 starter Lv.1 dragon in center-right so the board immediately feels alive
    const starter = this.createUnit(2, 2, 1, 10);
    this.units.push(starter);
    Storage.recordCitadelLevel(1);

    this.startWave(1);
    audioEngine.switchMusic('amb_arena_loop', 0.6);
  }

  private startWave(waveNum: number): void {
    this.waveNumber = waveNum;
    const def = getCitadelWaveDef(waveNum);
    this.spawnQueue = def.groups.map((g, idx) => ({
      group: g,
      remaining: g.count,
      timer: g.isBoss ? 1.8 : idx * 0.35 + 0.25,
    }));
    this.waveTotalToSpawn = def.groups.reduce((acc, g) => acc + g.count, 0);
    this.waveSpawnedCount = 0;
    this.waveKilledCount = 0;
    this.waitingNextWave = false;
    this.interWaveTimer = 0;

    // Spawn destructible road loot (bags & chests)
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

  private getCardCost(tier: CitadelCardTier): number {
    const spec = SHOP_TIERS[this.shopTier].cards[tier];
    return Math.min(spec.maxCost, spec.baseCost + this.cardPurchases[tier] * spec.costStep);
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
    // Prefer outer perimeter cells first so dragons immediately cover the road!
    const order: { col: number; row: number }[] = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        order.push({ col: c, row: r });
      }
    }
    order.sort((a, b) => {
      const aEdge = a.col === 0 || a.col === 4 || a.row === 0 || a.row === 4 ? 0 : 1;
      const bEdge = b.col === 0 || b.col === 4 || b.row === 0 || b.row === 4 ? 0 : 1;
      if (aEdge !== bEdge) return aEdge - bEdge;
      return Math.hypot(a.col - 2, a.row - 2) - Math.hypot(b.col - 2, b.row - 2);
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
      } else {
        audioEngine.playQuestCompleteSynth();
      }
      if (unit) {
        const pos = this.getUnitWorldPos(unit);
        this.spawnBurst(pos.x, pos.y, spec.color, 20, 260, true);
      }
    }
  }

  private buyCard(tier: CitadelCardTier): void {
    if (this.status !== 'playing' || this.atlasOpen) return;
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

    const empty = this.findFirstEmptyCell();
    let spawnLevel = spec.level;
    const isCrit = spawnLevel < CITADEL_MAX_LEVEL && Math.random() < CITADEL_CRIT_CHANCE;
    if (isCrit) spawnLevel += 1;

    if (!empty) {
      // Direct Merge Buy: if board is full and a matching level exists, merge straight onto it!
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
    if (this.status !== 'playing' || this.atlasOpen) return;
    if (this.shopTier >= 4) return;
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
    this.shopTier = (this.shopTier + 1) as 1 | 2 | 3 | 4;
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
    this.runScore += target.level * 25;
    Storage.recordMerge();

    const pos = this.getUnitWorldPos(target);
    const spec = CITADEL_LEVELS[target.level];
    this.spawnRing(pos.x, pos.y, spec.color, target.level >= 10 ? 155 : 95);
    this.spawnBurst(pos.x, pos.y, spec.glowColor, target.level >= 10 ? 28 : 16, target.level >= 10 ? 310 : 210, true);

    const label = wasCrit ? `КРИТ! УР.${target.level}` : `УР.${target.level}!`;
    this.addFloatingText(pos.x, pos.y - 72, label, target.level >= 10 ? '#ffe873' : '#ffffff', '#221008', target.level >= 10 ? 38 : 30);

    if (target.level >= 10) {
      this.triggerShake(9, 0.25);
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
    if (this.status !== 'playing' || this.atlasOpen) return;
    if (this.countMergeablePairs() === 0) {
      audioEngine.playUiPopSynth(0.7);
      return;
    }
    this.cascadeActive = true;
    this.cascadeTimer = 0;
    this.cascadeStep = 0;
  }

  private executeSingleCascadeMerge(): boolean {
    // Merge lowest level pairs first for domino chain reaction!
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
        const a = list[0];
        const b = list[1];
        // Keep the unit closer to the road edge
        const aEdge = a.col === 0 || a.col === 4 || a.row === 0 || a.row === 4 ? 0 : 1;
        const bEdge = b.col === 0 || b.col === 4 || b.row === 0 || b.row === 4 ? 0 : 1;
        const target = aEdge <= bEdge ? a : b;
        const source = target === a ? b : a;
        this.mergeUnits(source, target);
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
        endX: this.coinPillRect.x + 62,
        endY: this.coinPillRect.y + this.coinPillRect.h * 0.5,
        t: 0,
        dur: 0.45 + Math.random() * 0.14,
        amount: gain,
      });
    }
  }

  private bumpGoldHud(): void {
    this.goldHudScale = 1.18;
    this.goldHudVel = 0;
  }

  private triggerShake(intensity: number, duration: number): void {
    if (intensity >= this.shakeIntensity || this.shakeTimer <= 0) {
      this.shakeIntensity = intensity;
      this.shakeTimer = Math.max(this.shakeTimer, duration);
    }
  }

  private update(rawDt: number): void {
    this.totalTime += rawDt;

    // Smooth ambient fireflies even on pause
    for (const f of this.fireflies) {
      f.x = f.baseX + Math.sin(this.totalTime * f.speed + f.phase) * 28;
      f.y = f.baseY + Math.cos(this.totalTime * f.speed * 0.8 + f.phase * 1.4) * 22;
    }

    // Gold HUD spring
    const gForce = (1 - this.goldHudScale) * 220;
    this.goldHudVel = (this.goldHudVel + gForce * rawDt) * Math.exp(-12 * rawDt);
    this.goldHudScale += this.goldHudVel * rawDt;

    if (this.screenFlashAlpha > 0) {
      this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - rawDt * 1.25);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);
    }
    if (this.waveClearBannerTimer > 0) {
      this.waveClearBannerTimer = Math.max(0, this.waveClearBannerTimer - rawDt);
    }
    if (this.discoveryBanner) {
      this.discoveryBanner.timer -= rawDt;
      if (this.discoveryBanner.timer <= 0) this.discoveryBanner = null;
    }
    for (const t of ['B', 'A', 'S'] as CitadelCardTier[]) {
      if (this.shopFlash[t] > 0) this.shopFlash[t] = Math.max(0, this.shopFlash[t] - rawDt);
    }

    if (this.status !== 'playing' || this.atlasOpen) return;

    const dt = rawDt * this.timeScale;

    // Gentle passive income so player is never stuck
    this.passiveGoldAccum += dt * (2.0 + this.waveNumber * 0.45);
    if (this.passiveGoldAccum >= 1) {
      const whole = Math.floor(this.passiveGoldAccum);
      this.passiveGoldAccum -= whole;
      this.gold += whole;
    }

    if (this.gateFlashTimer > 0) {
      this.gateFlashTimer = Math.max(0, this.gateFlashTimer - rawDt);
    }

    // Cascade merge stepper
    if (this.cascadeActive) {
      this.cascadeTimer -= rawDt;
      if (this.cascadeTimer <= 0) {
        const merged = this.executeSingleCascadeMerge();
        if (merged) {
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
      const def = getCitadelWaveDef(this.waveNumber);
      this.awardGold(def.clearBonus, CITADEL_WIDTH * 0.5, 420, true);
      this.runScore += def.clearBonus * 2 + this.waveNumber * 120;
      this.addFloatingText(
        CITADEL_WIDTH * 0.5,
        360,
        `ВОЛНА ${this.waveNumber} ПРОЙДЕНА! +${formatCompactNum(def.clearBonus)}`,
        '#ffe55c',
        '#2b1506',
        34
      );
      audioEngine.playQuestCompleteSynth();

      if (!this.isEndless && this.waveNumber >= CITADEL_CAMPAIGN_WAVES) {
        this.status = 'victory';
        this.runScore += this.gateHp * 150 + this.runMaxLevel * 500;
        Storage.recordCitadelRun({
          waveReached: this.waveNumber,
          maxLevel: this.runMaxLevel,
          score: this.runScore,
          victory: true,
        });
        audioEngine.playSfx('sfx_victory_fanfare', { volume: 0.85 });
      } else {
        this.waitingNextWave = true;
        this.interWaveTimer = 2.8;
        Storage.recordCitadelRun({
          waveReached: this.waveNumber + 1,
          maxLevel: this.runMaxLevel,
          score: this.runScore,
          victory: false,
        });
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
      if (entry.remaining <= 0) {
        this.spawnQueue.splice(i, 1);
      }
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
    this.waveSpawnedCount += 1;
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.animTime += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        this.damageEnemy(e, e.burnDps * dt, 0, false);
        if (e.hp <= 0) {
          this.enemies.splice(i, 1);
          continue;
        }
      }

      let spd = e.speed;
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        spd *= Math.max(0.35, 1 - e.slowFactor);
      }

      e.progress += spd * dt;
      if (e.progress >= 1) {
        // Enemy hit the yellow/black hazard gate!
        this.gateHp = Math.max(0, this.gateHp - e.gateDamage);
        this.gateFlashTimer = 0.35;
        this.triggerShake(e.isBoss ? 14 : 6, 0.22);
        this.spawnBurst(GATE_IMPACT_POS.x - 16, GATE_IMPACT_POS.y, '#ff4d4d', e.isBoss ? 18 : 9, 200, true);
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
          // Bosses loop back to spawn burrow with remaining HP!
          e.progress = 0.01;
          e.lapCount += 1;
          const pos = samplePerimeterPath(e.progress);
          e.x = pos.x;
          e.y = pos.y;
          continue;
        } else {
          this.waveKilledCount += 1;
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
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const l = this.loot[i];
      l.bobPhase += dt * 3.4;
      if (l.hitFlash > 0) l.hitFlash = Math.max(0, l.hitFlash - dt * 5);
      if (l.wobble > 0) l.wobble = Math.max(0, l.wobble - dt * 4.5);
    }
  }

  private damageEnemy(e: CitadelEnemy, dmg: number, sourceUnitId: number, spawnText = true): void {
    if (e.hp <= 0) return;
    e.hp -= dmg;
    e.hitFlash = 0.85;
    const src = this.units.find((u) => u.id === sourceUnitId);
    if (src) src.totalDamage += dmg;

    if (e.hp <= 0) {
      this.waveKilledCount += 1;
      this.totalKills += 1;
      this.runScore += e.isBoss ? 600 : 20;
      this.awardGold(e.reward, e.x, e.y, true);
      this.spawnBurst(e.x, e.y, e.isBoss ? '#ffe55c' : '#ff994d', e.isBoss ? 26 : 9, e.isBoss ? 300 : 165, true);
      if (spawnText && e.isBoss) {
        this.addFloatingText(e.x, e.y - 45, `БОСС +${formatCompactNum(e.reward)}!`, '#ffe55c', '#331c00', 34);
        this.triggerShake(12, 0.3);
        audioEngine.playSfx('sfx_explosion_impact', { x: e.x, volume: 0.78 });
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
      this.awardGold(l.goldReward, l.x, l.y, true);
      this.runScore += l.kind === 'chest' ? 180 : 60;
      this.spawnBurst(l.x, l.y, '#ffe55c', l.kind === 'chest' ? 24 : 14, 240, true);
      this.addFloatingText(l.x, l.y - 46, `+${formatCompactNum(l.goldReward)}`, '#ffe55c', '#3a1d00', l.kind === 'chest' ? 32 : 26);
      audioEngine.playInterestChime(l.kind === 'chest' ? 4 : 2);

      // Chests can drop a bonus dragon directly onto a free cell!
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
    // Prefer enemy furthest along the road within range
    let bestEnemy: CitadelEnemy | undefined;
    let bestProg = -1;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - pos.x, e.y - pos.y);
      if (d <= range && e.progress > bestProg) {
        bestProg = e.progress;
        bestEnemy = e;
      }
    }
    if (bestEnemy) return { enemy: bestEnemy };

    // Otherwise attack road Gold Bags / Royal Chests!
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
    if (bestLoot) return { loot: bestLoot };
    return null;
  }

  private updateUnits(dt: number, rawDt: number): void {
    for (const u of this.units) {
      const spec = CITADEL_LEVELS[u.level];
      u.idleClock += rawDt;
      const blink = nextBlinkState(u.blinkTimer, u.blinkRemaining, rawDt, u.doubleBlinkQueued);
      u.blinkTimer = blink.blinkTimer;
      u.blinkRemaining = blink.blinkRemaining;
      u.doubleBlinkQueued = blink.doubleBlinkQueued;

      if (u.spawnFlash > 0) u.spawnFlash = Math.max(0, u.spawnFlash - rawDt * 2.2);
      if (u.recoil > 0) u.recoil = Math.max(0, u.recoil - rawDt * 5.2);

      // Spring physics squash & stretch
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

      // Spinning orbital blades (Lv.10, 12, 14, 15) — continuous real-time slicing!
      if (spec.bladeCount > 0) {
        const spinSpeed = 3.2 + (u.level - 10) * 0.28;
        u.bladeAngle += dt * spinSpeed;

        // Decrement per-target hit cooldowns
        for (const [id, cd] of u.bladeHitCooldowns.entries()) {
          const next = cd - dt;
          if (next <= 0) u.bladeHitCooldowns.delete(id);
          else u.bladeHitCooldowns.set(id, next);
        }

        const bladeRadius = spec.bladeRadius;
        const hitDist = 72;
        for (let b = 0; b < spec.bladeCount; b++) {
          const ang = u.bladeAngle + (Math.PI * 2 * b) / spec.bladeCount;
          const bx = pos.x + Math.cos(ang) * bladeRadius;
          const by = pos.y + Math.sin(ang) * bladeRadius;

          for (const e of this.enemies) {
            if (e.hp <= 0 || u.bladeHitCooldowns.has(e.id)) continue;
            if (Math.hypot(e.x - bx, e.y - by) <= hitDist + (e.isBoss ? 28 : 10)) {
              u.bladeHitCooldowns.set(e.id, 0.24);
              this.damageEnemy(e, spec.damage, u.id);
              if (spec.burnDpsRatio) {
                e.burnTimer = spec.burnDuration ?? 2.2;
                e.burnDps = Math.max(e.burnDps, spec.dps * spec.burnDpsRatio);
              }
              if (spec.slowFactor) {
                e.slowTimer = Math.max(e.slowTimer, spec.slowDuration ?? 2.0);
                e.slowFactor = Math.max(e.slowFactor, spec.slowFactor);
              }
              this.slashes.push({
                x: bx,
                y: by,
                radius: 56,
                angle: ang + 0.5,
                sweep: 1.9,
                color: spec.color,
                life: 0.16,
                maxLife: 0.16,
                width: 11,
              });
              this.spawnBurst(bx, by, spec.glowColor, 5, 130, true);
            }
          }

          for (const l of this.loot) {
            if (l.hp <= 0) continue;
            const lid = -l.id;
            if (u.bladeHitCooldowns.has(lid)) continue;
            if (Math.hypot(l.x - bx, l.y - by) <= hitDist + 16) {
              u.bladeHitCooldowns.set(lid, 0.28);
              this.damageLoot(l, spec.damage, u.id);
              this.slashes.push({
                x: bx,
                y: by,
                radius: 48,
                angle: ang + 0.5,
                sweep: 1.7,
                color: spec.color,
                life: 0.15,
                maxLife: 0.15,
                width: 9,
              });
            }
          }
        }
      }

      // Remove dead enemies after blade pass
      this.enemies = this.enemies.filter((e) => e.hp > 0);

      // Primary ranged / signature attack
      u.attackCooldown -= dt;
      if (u.attackCooldown <= 0) {
        const tgt = this.findTargetForUnit(pos, spec.range);
        if (tgt) {
          u.attackCooldown = spec.cooldown;
          const tx = tgt.enemy ? tgt.enemy.x : tgt.loot!.x;
          u.flipX = tx < pos.x;
          u.recoil = 1.0;
          u.springScaleX = 1.16;
          u.springScaleY = 0.87;
          this.fireUnitAttack(u, spec, pos, tgt.enemy ?? null, tgt.loot ?? null);
        }
      }
    }
  }

  private fireUnitAttack(
    u: CitadelUnit,
    spec: CitadelLevelSpec,
    pos: Vec2,
    enemy: CitadelEnemy | null,
    loot: CitadelLoot | null
  ): void {
    const tx = enemy ? enemy.x : loot!.x;
    const ty = enemy ? enemy.y : loot!.y;
    const baseAngle = Math.atan2(ty - pos.y, tx - pos.x);
    const speed = spec.projectileSpeed ?? 780;

    if (spec.attackType === 'chain' || spec.attackType === 'storm_chain' || spec.attackType === 'eclipse_blades' || spec.attackType === 'solar_scythes' || spec.attackType === 'apex_cataclysm') {
      const chainCount = spec.chainCount ?? 3;
      this.fireChainLightning(u, spec, pos, enemy, loot, chainCount);
      if (spec.attackType === 'apex_cataclysm') {
        // Bonus celestial meteor blast on target
        this.projectiles.push(this.makeProj(u.id, pos.x, pos.y - 16, tx, ty, enemy?.id ?? null, loot?.id ?? null, spec.damage * 1.85, spec.color, spec.glowColor, 26, 1050, 'meteor', spec.splashRadius ?? 205, spec.slowFactor ?? 0.4, spec.slowDuration ?? 2.6, 0, 0, 0));
      }
      return;
    }

    if (spec.attackType === 'orbital_blades') {
      // Crimson melee cleave wave along the nearest road direction
      this.slashes.push({
        x: pos.x + Math.cos(baseAngle) * 78,
        y: pos.y + Math.sin(baseAngle) * 78,
        radius: 112,
        angle: baseAngle,
        sweep: 2.3,
        color: '#ff2442',
        life: 0.24,
        maxLife: 0.24,
        width: 18,
      });
      if (enemy) this.damageEnemy(enemy, spec.damage * 1.4, u.id);
      if (loot) this.damageLoot(loot, spec.damage * 1.4, u.id);
      audioEngine.playSfx('sfx_fireball_cast', { x: pos.x, volume: 0.25, playbackRate: 1.35, cooldownMs: 180 });
      return;
    }

    if (spec.attackType === 'cleaver') {
      // Spinning boomerang cleaver with piercing!
      this.projectiles.push(
        this.makeProj(u.id, pos.x, pos.y, tx, ty, null, null, spec.damage, '#e4e9f5', '#ff4757', 28, speed, 'cleaver', 0, 0, 0, 0, 0, 5)
      );
      audioEngine.playSfx('sfx_tile_swap', { x: pos.x, volume: 0.3, playbackRate: 1.45, cooldownMs: 140 });
      return;
    }

    if (spec.attackType === 'multi_thorn' || spec.attackType === 'venom_fan' || spec.attackType === 'void_hurricane') {
      const count = spec.attackType === 'void_hurricane' ? 5 : spec.attackType === 'venom_fan' ? 4 : 2;
      const spread = spec.attackType === 'void_hurricane' ? 0.21 : spec.attackType === 'venom_fan' ? 0.16 : 0.14;
      const pKind = spec.attackType === 'void_hurricane' ? 'hurricane' : 'thorn';
      const pierce = spec.attackType === 'void_hurricane' ? 4 : 0;
      for (let i = 0; i < count; i++) {
        const ang = baseAngle + (i - (count - 1) * 0.5) * spread;
        const dx = pos.x + Math.cos(ang) * (spec.range + 60);
        const dy = pos.y + Math.sin(ang) * (spec.range + 60);
        this.projectiles.push(
          this.makeProj(u.id, pos.x, pos.y, dx, dy, null, null, spec.damage, spec.color, spec.glowColor, pKind === 'hurricane' ? 20 : 12, speed, pKind, 0, 0, 0, 0, 0, pierce)
        );
      }
      audioEngine.playSfx('sfx_water_splash', { x: pos.x, volume: 0.2, playbackRate: 1.5, cooldownMs: 150 });
      return;
    }

    const isBomb = spec.attackType === 'splash' || spec.attackType === 'fire_aoe' || spec.attackType === 'frost_breath' || spec.attackType === 'steam_geyser';
    this.projectiles.push(
      this.makeProj(
        u.id,
        pos.x,
        pos.y - 10,
        tx,
        ty,
        enemy?.id ?? null,
        loot?.id ?? null,
        spec.damage,
        spec.color,
        spec.glowColor,
        isBomb ? 18 : 14,
        speed,
        isBomb ? 'bomb' : 'bolt',
        spec.splashRadius ?? 0,
        spec.slowFactor ?? 0,
        spec.slowDuration ?? 0,
        spec.burnDpsRatio ? spec.dps * spec.burnDpsRatio : 0,
        spec.burnDuration ?? 0,
        0
      )
    );
    audioEngine.playSfx(spec.spriteKey === 'water' ? 'sfx_water_splash' : 'sfx_fireball_cast', {
      x: pos.x,
      volume: 0.16,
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
    jumps: number
  ): void {
    const pts: Vec2[] = [{ x: startPos.x, y: startPos.y - 16 }];
    const visited = new Set<number>();

    if (firstEnemy) {
      let cur: CitadelEnemy | undefined = firstEnemy;
      let curDmg = spec.damage;
      for (let j = 0; j < jumps && cur; j++) {
        visited.add(cur.id);
        pts.push({ x: cur.x, y: cur.y });
        this.damageEnemy(cur, curDmg, u.id);
        this.spawnBurst(cur.x, cur.y, spec.glowColor, 5, 130, true);
        curDmg *= 0.85;
        // Find nearest unvisited enemy
        let nextE: CitadelEnemy | undefined;
        let minD = 260;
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
      this.damageLoot(firstLoot, spec.damage, u.id);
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
      audioEngine.playSfx('sfx_chain_lightning', { x: startPos.x, volume: 0.2, cooldownMs: 180 });
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += dt;
      p.spinAngle += dt * (p.kind === 'cleaver' ? 18 : 12);

      if (p.kind === 'cleaver') {
        if (!p.returning && p.life >= 0.42) {
          p.returning = true;
        }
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

      // Homing projectile (bolt, bomb, meteor)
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
      p.x += (dx / dist) * p.speed * dt;
      p.y += (dy / dist) * p.speed * dt;
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  private checkPiercingHit(p: CitadelProjectile): boolean {
    let hitAny = false;
    for (const e of this.enemies) {
      if (e.hp <= 0 || p.hitIds.has(e.id)) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) <= p.radius + 34) {
        p.hitIds.add(e.id);
        this.damageEnemy(e, p.damage, p.sourceUnitId);
        this.spawnBurst(e.x, e.y, p.glowColor, 4, 120, true);
        p.pierceLeft -= 1;
        hitAny = true;
        if (p.kind !== 'cleaver' && p.pierceLeft <= 0) return true;
      }
    }
    for (const l of this.loot) {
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
      this.spawnBurst(p.targetX, p.targetY, p.glowColor, p.kind === 'meteor' ? 18 : 10, 210, true);
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - p.targetX, e.y - p.targetY) <= p.splashRadius) {
          this.damageEnemy(e, p.damage, p.sourceUnitId);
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
      if (p.kind === 'meteor') {
        audioEngine.playSfx('sfx_explosion_impact', { x: p.targetX, volume: 0.35, cooldownMs: 180 });
      }
    } else {
      const te = p.targetEnemyId !== null ? this.enemies.find((e) => e.id === p.targetEnemyId) : undefined;
      if (te && te.hp > 0) {
        this.damageEnemy(te, p.damage, p.sourceUnitId);
      } else {
        const tl = p.targetLootId !== null ? this.loot.find((l) => l.id === p.targetLootId) : undefined;
        if (tl && tl.hp > 0) this.damageLoot(tl, p.damage, p.sourceUnitId);
      }
      this.spawnBurst(p.targetX, p.targetY, p.glowColor, 5, 130, true);
    }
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
    if (this.particles.length > 240) return;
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
        life: 0.28 + Math.random() * 0.26,
        maxLife: 0.54,
        gravity: 160,
        additive,
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, radius: number): void {
    if (this.particles.length > 250) return;
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: radius,
      color,
      life: 0.34,
      maxLife: 0.34,
      gravity: 0,
      additive: true,
      ring: true,
    });
  }

  private addFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    strokeColor: string,
    fontSize: number
  ): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -125,
      text,
      color,
      strokeColor,
      fontSize,
      life: 0.95,
      maxLife: 0.95,
      scale: 1,
    });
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

        // Early wave button
        if (this.waitingNextWave && this.hitRect(p, this.nextWaveBtnRect)) {
          const bonus = Math.round(15 + this.waveNumber * 5);
          this.awardGold(bonus, this.nextWaveBtnRect.x + this.nextWaveBtnRect.w * 0.5, this.nextWaveBtnRect.y, true);
          this.addFloatingText(this.nextWaveBtnRect.x + this.nextWaveBtnRect.w * 0.5, this.nextWaveBtnRect.y - 20, `РАННИЙ СТАРТ +${bonus}`, '#73ff9d', '#092d14', 28);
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
        if (Math.hypot(p.x - this.dragStartPos.x, p.y - this.dragStartPos.y) > 12) {
          this.dragMoved = true;
        }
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

      if (moved && cell) {
        if (cell.col !== dragged.col || cell.row !== dragged.row) {
          const target = this.getUnitAt(cell.col, cell.row);
          if (target) {
            if (target.level === dragged.level && target.level < CITADEL_MAX_LEVEL) {
              this.mergeUnits(dragged, target);
              return;
            }
            // Swap with smooth arc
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
          } else {
            dragged.col = cell.col;
            dragged.row = cell.row;
            dragged.springScaleX = 1.22;
            dragged.springScaleY = 0.8;
            audioEngine.playSfx('sfx_guardian_place', { x: getCellCenter(cell.col, cell.row).x, volume: 0.65 });
            return;
          }
        }
      }
      audioEngine.playUiPopSynth(1.0);
    };

    this.canvas.addEventListener('pointerup', endDrag, { signal: sig });
    this.canvas.addEventListener('pointercancel', endDrag, { signal: sig });

    window.addEventListener(
      'keydown',
      (e) => {
        if (this.status !== 'playing' || this.atlasOpen || e.repeat) return;
        if (e.code === 'KeyM' || e.code === 'KeyA') this.startCascadeMerge();
      },
      { signal: sig }
    );
  }

  // ---------- RENDER ----------
  private render(): void {
    const ctx = this.ctx;
    ctx.save();

    if (this.shakeTimer > 0) {
      const mag = this.shakeIntensity * (this.shakeTimer / 0.3);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    this.renderBackground();
    this.renderSquareArena();
    this.renderGridAndHighlights();
    this.renderBarrierHpBadge();
    this.renderLoot();
    this.renderEnemies();
    this.renderUnits();
    this.renderProjectilesAndVfx();
    this.renderFireflies();
    this.renderTopHud();
    this.renderBottomDeck();
    this.renderFloatingTextsAndCoins();
    this.renderFtueHand();

    if (this.waveClearBannerTimer > 0) {
      this.renderCenterBanner(this.waveClearBanner, Math.min(1, this.waveClearBannerTimer / 0.45));
    }
    if (this.discoveryBanner) {
      this.renderDiscoveryBanner();
    }
    if (this.screenFlashAlpha > 0) {
      ctx.fillStyle = this.screenFlashColor;
      ctx.globalAlpha = this.screenFlashAlpha;
      ctx.fillRect(0, 0, CITADEL_WIDTH, CITADEL_HEIGHT);
      ctx.globalAlpha = 1;
    }

    if (this.atlasOpen) this.renderAtlasModal();
    else if (this.status === 'paused') this.renderPauseModal();
    else if (this.status === 'victory' || this.status === 'defeat') this.renderEndModal();

    ctx.restore();
  }

  private renderBackground(): void {
    const ctx = this.ctx;
    const bgGrad = ctx.createLinearGradient(0, 0, 0, CITADEL_HEIGHT);
    bgGrad.addColorStop(0, '#2ea836');
    bgGrad.addColorStop(0.25, '#259131');
    bgGrad.addColorStop(0.68, '#1a7026');
    bgGrad.addColorStop(1, '#113c1c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CITADEL_WIDTH, CITADEL_HEIGHT);

    // Subtle lush grass patches
    ctx.fillStyle = 'rgba(130, 235, 92, 0.14)';
    for (let i = 0; i < 24; i++) {
      const x = ((i * 197) % 1040) + 20;
      const y = ((i * 283) % 1200) + 180;
      ctx.beginPath();
      ctx.ellipse(x, y, 64 + (i % 3) * 20, 24 + (i % 2) * 10, (i % 4) * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stylized wooden picket fence across top edge of the meadow
    const fenceY = 186;
    ctx.fillStyle = '#5c3b1e';
    ctx.fillRect(0, fenceY + 12, CITADEL_WIDTH, 10);
    ctx.fillRect(0, fenceY + 34, CITADEL_WIDTH, 10);
    for (let x = 14; x < CITADEL_WIDTH; x += 64) {
      ctx.fillStyle = '#8b6239';
      ctx.strokeStyle = '#3f2612';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, fenceY + 52);
      ctx.lineTo(x, fenceY + 8);
      ctx.lineTo(x + 21, fenceY - 8);
      ctx.lineTo(x + 42, fenceY + 8);
      ctx.lineTo(x + 42, fenceY + 52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  private renderSquareArena(): void {
    const ctx = this.ctx;

    // Outer drop shadow of square arena
    ctx.fillStyle = 'rgba(10, 32, 12, 0.45)';
    ctx.beginPath();
    ctx.roundRect(ARENA_LEFT - 10, ARENA_TOP - 6, ARENA_SIZE + 20, ARENA_SIZE + 24, 28);
    ctx.fill();

    // Warm golden sandstone perimeter track
    const roadGrad = ctx.createLinearGradient(ARENA_LEFT, ARENA_TOP, ARENA_RIGHT, ARENA_BOTTOM);
    roadGrad.addColorStop(0, '#ebd38e');
    roadGrad.addColorStop(0.5, '#e2c574');
    roadGrad.addColorStop(1, '#d4b25f');
    ctx.fillStyle = roadGrad;
    ctx.strokeStyle = '#6c491e';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(ARENA_LEFT, ARENA_TOP, ARENA_SIZE, ARENA_SIZE, 22);
    ctx.fill();
    ctx.stroke();

    // Subtle cobblestone lane accents & directional chevron hints along clockwise track
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 108, 42, 0.28)';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 22]);
    ctx.beginPath();
    ctx.moveTo(CITADEL_PATH_POINTS[0].x, CITADEL_PATH_POINTS[0].y);
    for (let i = 1; i < CITADEL_PATH_POINTS.length; i++) {
      ctx.lineTo(CITADEL_PATH_POINTS[i].x, CITADEL_PATH_POINTS[i].y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Animated flowing chevrons along the track
    ctx.strokeStyle = 'rgba(255, 245, 200, 0.36)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const flow = (this.totalTime * 0.08) % 0.1;
    for (let p = flow; p < 0.96; p += 0.1) {
      const s = samplePerimeterPath(p);
      const ang = Math.atan2(s.dy, s.dx);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(-10, -14);
      ctx.lineTo(8, 0);
      ctx.lineTo(-10, 14);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 3D Brown Brick Inner Retaining Wall under the 5x5 platform
    ctx.fillStyle = '#734521';
    ctx.strokeStyle = '#3d220d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(GRID_LEFT - 6, GRID_TOP - 4, GRID_WIDTH + 12, GRID_HEIGHT + 24, 16);
    ctx.fill();
    ctx.stroke();
    for (let x = GRID_LEFT; x < GRID_RIGHT; x += 48) {
      ctx.strokeStyle = 'rgba(42, 22, 8, 0.5)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x, GRID_BOTTOM, 48, 16);
    }

    // Spawn Burrow (bottom-left corner)
    ctx.save();
    ctx.translate(SPAWN_POS.x, SPAWN_POS.y);
    const pulse = 1 + Math.sin(this.totalTime * 4) * 0.06;
    ctx.fillStyle = '#5c3c1e';
    ctx.beginPath();
    ctx.ellipse(0, 6, 56, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#24130a';
    ctx.beginPath();
    ctx.ellipse(0, 2, 42 * pulse, 23 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9e54ff';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.ellipse(0, 2, 34 * pulse, 17 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Vertical Yellow/Black Striped Hazard Gate (flush with left edge of 5x5 grid)
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(BARRIER_RECT.x, BARRIER_RECT.y, BARRIER_RECT.w, BARRIER_RECT.h, 8);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = this.gateFlashTimer > 0 ? '#ff5454' : '#f5c418';
    ctx.fillRect(BARRIER_RECT.x, BARRIER_RECT.y, BARRIER_RECT.w, BARRIER_RECT.h);
    ctx.fillStyle = '#181818';
    for (let y = BARRIER_RECT.y - 40; y < BARRIER_RECT.y + BARRIER_RECT.h + 40; y += 30) {
      ctx.beginPath();
      ctx.moveTo(BARRIER_RECT.x - 4, y);
      ctx.lineTo(BARRIER_RECT.x + BARRIER_RECT.w + 4, y + 18);
      ctx.lineTo(BARRIER_RECT.x + BARRIER_RECT.w + 4, y + 32);
      ctx.lineTo(BARRIER_RECT.x - 4, y + 14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = this.gateFlashTimer > 0 ? '#ff8585' : '#261a0a';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  }

  private renderBarrierHpBadge(): void {
    const ctx = this.ctx;
    const hpRatio = Math.max(0, Math.min(1, this.gateHp / this.gateMaxHp));
    const bx = BARRIER_RECT.x - 24;
    const by = BARRIER_RECT.y + BARRIER_RECT.h - 26;
    const bw = 88;
    const bh = 28;
    ctx.save();
    ctx.fillStyle = 'rgba(18, 12, 8, 0.92)';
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

  private renderGridAndHighlights(): void {
    const ctx = this.ctx;
    const dragged = this.draggingUnitId !== null ? this.units.find((u) => u.id === this.draggingUnitId) : null;
    const selected = this.selectedUnitId !== null ? this.units.find((u) => u.id === this.selectedUnitId) : null;

    // 5x5 Emerald Checkerboard Platform
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const x = GRID_LEFT + c * CELL_SIZE;
        const y = GRID_TOP + r * CELL_SIZE;
        const isLight = (r + c) % 2 === 0;
        ctx.fillStyle = isLight ? '#22a335' : '#18882c';
        ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);

        // Soft inner bevel highlight
        ctx.strokeStyle = isLight ? 'rgba(130, 255, 130, 0.22)' : 'rgba(8, 52, 16, 0.28)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, CELL_SIZE - 4, CELL_SIZE - 4);

        // Highlight mergeable pairs gently when dragging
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

    // Outer frame around 5x5 grid
    ctx.strokeStyle = '#0e4a18';
    ctx.lineWidth = 6;
    ctx.strokeRect(GRID_LEFT, GRID_TOP, GRID_WIDTH, GRID_HEIGHT);

    // Subtle idle merge hint shimmer for matching pairs on board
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
            const x = GRID_LEFT + u.col * CELL_SIZE;
            const y = GRID_TOP + u.row * CELL_SIZE;
            ctx.strokeStyle = `rgba(255, 232, 110, ${pulse + 0.2})`;
            ctx.lineWidth = 4;
            ctx.strokeRect(x + 5, y + 5, CELL_SIZE - 10, CELL_SIZE - 10);
          }
        }
      });
    }

    // Range circle for dragged or selected unit
    const rangeUnit = dragged ?? selected;
    if (rangeUnit) {
      const spec = CITADEL_LEVELS[rangeUnit.level];
      const rp = dragged ? this.dragPos : this.getUnitWorldPos(rangeUnit);
      ctx.save();
      ctx.fillStyle = `${spec.color}18`;
      ctx.strokeStyle = `${spec.color}bb`;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, spec.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  private renderLoot(): void {
    const ctx = this.ctx;
    for (const l of this.loot) {
      const bob = Math.sin(l.bobPhase) * 3;
      const wob = Math.sin(this.totalTime * 38) * l.wobble * 0.14;
      ctx.save();
      ctx.translate(l.x, l.y + bob);
      ctx.rotate(wob);

      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(0, 26, 32, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      if (l.kind === 'chest') {
        // Royal Crown Treasure Chest
        ctx.fillStyle = l.hitFlash > 0.2 ? '#fff4c2' : '#c97816';
        ctx.strokeStyle = '#3d1f05';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-34, -22, 68, 48, 9);
        ctx.fill();
        ctx.stroke();
        // Lid gold trim
        ctx.fillStyle = '#ffd53d';
        ctx.fillRect(-34, -4, 68, 10);
        ctx.fillRect(-34, -22, 10, 48);
        ctx.fillRect(24, -22, 10, 48);
        // Crown clasp
        ctx.fillStyle = '#ff4b4b';
        ctx.beginPath();
        ctx.roundRect(-10, -10, 20, 20, 4);
        ctx.fill();
        ctx.stroke();
        // Top crown emblem
        ctx.fillStyle = '#ffe866';
        ctx.beginPath();
        ctx.moveTo(-16, -22);
        ctx.lineTo(-10, -35);
        ctx.lineTo(0, -26);
        ctx.lineTo(10, -35);
        ctx.lineTo(16, -22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Gold Sack
        ctx.fillStyle = l.hitFlash > 0.2 ? '#fff4c2' : '#d99838';
        ctx.strokeStyle = '#47280a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 6, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e8b354';
        ctx.beginPath();
        ctx.moveTo(-14, -18);
        ctx.lineTo(0, -28);
        ctx.lineTo(14, -18);
        ctx.lineTo(8, -10);
        ctx.lineTo(-8, -10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        this.drawGoldCoin(0, 6, 12);
      }
      ctx.restore();

      // Bold golden HP number above loot (iconic screenshot style!)
      const hpOffset = l.kind === 'chest' ? 49 : 41;
      this.drawOutlinedText(formatCompactNum(Math.ceil(l.hp)), l.x, l.y - hpOffset, '#ffe942', 28, 'center', '#2b1600', 6);
    }
  }

  private renderEnemies(): void {
    const ctx = this.ctx;
    const sorted = [...this.enemies].sort((a, b) => a.y - b.y);
    for (const e of sorted) {
      const frames = this.assets.enemiesAnim[e.kind];
      const spr = frames && frames.length > 0 ? frames[Math.floor(e.animTime * 9) % frames.length] : this.assets.enemies[e.kind];
      const drawH = (e.isBoss ? 148 : 88) * e.scale;

      ctx.save();
      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + drawH * 0.28, drawH * 0.32, drawH * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();

      if (e.isBoss) {
        ctx.strokeStyle = 'rgba(255, 70, 50, 0.75)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + drawH * 0.28, drawH * 0.44, drawH * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.isElite) {
        ctx.strokeStyle = 'rgba(255, 220, 80, 0.7)';
        ctx.lineWidth = 3;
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
        else if (e.slowTimer > 0) ctx.filter = 'hue-rotate(155deg) saturate(1.2)';
        this.drawSpriteAnchored(spr, 0, 0, drawH);
        ctx.filter = 'none';
      }
      ctx.restore();

      // Burn ember dot
      if (e.burnTimer > 0) {
        ctx.fillStyle = '#ff6a24';
        ctx.beginPath();
        ctx.arc(e.x + 20, e.y - drawH * 0.25, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bold Crimson-outlined HP Number directly over enemy (iconic screenshot readability!)
      const hpTopY = e.y - drawH * 0.56;
      if (e.isBoss || e.hp < e.maxHp) {
        const bw = e.isBoss ? 92 : 52;
        const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
        ctx.fillStyle = 'rgba(18, 8, 8, 0.85)';
        ctx.fillRect(e.x - bw * 0.5, hpTopY + 5, bw, 9);
        ctx.fillStyle = e.isBoss ? '#ff3838' : '#ff5e4d';
        ctx.fillRect(e.x - bw * 0.5 + 1, hpTopY + 6, (bw - 2) * ratio, 7);
      }
      this.drawOutlinedText(
        formatCompactNum(Math.ceil(e.hp)),
        e.x,
        hpTopY,
        e.isBoss ? '#ffe55c' : '#ff4747',
        e.isBoss ? 30 : 25,
        'center',
        '#1b0505',
        5.5
      );
    }
  }

  private getUnitSprite(spec: CitadelLevelSpec, u: CitadelUnit): SpriteAsset | null {
    if (spec.spriteKind === 't1') {
      const el = spec.spriteKey as ElementType;
      const frames = this.assets.guardiansT1Anim[el];
      if (frames && frames.length > 0) {
        const idx = resolveT1IdleFrame(u.idleClock, u.idleOffset, u.blinkRemaining);
        return frames[idx] ?? frames[0];
      }
      return this.assets.guardiansT1[el] ?? null;
    } else {
      const id = spec.spriteKey as DragonT2Id;
      const frames = this.assets.dragonsT2Anim[id];
      if (frames && frames.length > 0) {
        const idx = resolveT2IdleFrame(u.idleClock, u.idleOffset, u.blinkRemaining, frames.length > 5, 3.8);
        return frames[idx] ?? frames[0];
      }
      return null;
    }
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
      const drawH = (u.level >= 10 ? 132 : u.level >= 6 ? 118 : 106) * (isDragged ? 1.12 : 1.0);

      // Orbital Scythe Blades (drawn behind + around Lv.10/12/14/15!)
      if (spec.bladeCount > 0) {
        this.renderOrbitalBlades(pos.x, pos.y, u.bladeAngle, spec);
      }

      // Ground aura ring by tier
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + 34, 42, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      if (u.level >= 7) {
        const auraR = 46 + (u.level >= 10 ? 14 : 6) + Math.sin(this.totalTime * 5 + u.id) * 4;
        ctx.strokeStyle = spec.color;
        ctx.globalAlpha = u.level >= 10 ? 0.78 : 0.5;
        ctx.lineWidth = u.level >= 10 ? 5 : 3.5;
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y + 30, auraR, auraR * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      if (this.selectedUnitId === u.id && !isDragged) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y + 30, 52, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Breath & spring squash-stretch
      const breath = evaluateBreathWave(u.idleClock, u.idleOffset, 3.6);
      const sx = u.springScaleX * (1 - breath * 0.015) * (u.flipX ? -1 : 1);
      const sy = u.springScaleY * (1 + breath * 0.022);
      const recoilOff = u.recoil * 6;

      ctx.translate(pos.x, pos.y + 36 - recoilOff - (isDragged ? 18 : 0));
      ctx.scale(sx, sy);

      const spr = this.getUnitSprite(spec, u);
      if (spr) {
        if (u.spawnFlash > 0.25) ctx.filter = `brightness(${1 + u.spawnFlash})`;
        this.drawSpriteAnchored(spr, 0, 0, drawH);
        ctx.filter = 'none';
      }
      ctx.restore();

      // Big bold Level Badge right above every dragon (iconic screenshot clarity!)
      const badgeColor =
        u.level >= 15
          ? '#00f0ff'
          : u.level >= 13
            ? '#d96bff'
            : u.level >= 10
              ? '#ff4057'
              : u.level >= 7
                ? '#ffd942'
                : u.level >= 4
                  ? '#7cd3ff'
                  : '#ffffff';
      const by = pos.y - (u.level >= 10 ? 58 : 48) - (isDragged ? 18 : 0);
      this.drawOutlinedText(`${u.level}`, pos.x, by, badgeColor, u.level >= 10 ? 34 : 30, 'center', '#1b0c04', 6.5);
    }
  }

  private renderOrbitalBlades(cx: number, cy: number, angle: number, spec: CitadelLevelSpec): void {
    const ctx = this.ctx;
    ctx.save();
    for (let i = 0; i < spec.bladeCount; i++) {
      const a = angle + (Math.PI * 2 * i) / spec.bladeCount;
      const bx = cx + Math.cos(a) * spec.bladeRadius;
      const by = cy + Math.sin(a) * spec.bladeRadius;

      // Glowing golden connector chain / energy tether
      ctx.strokeStyle = spec.glowColor;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // Sweeping crimson/celestial motion blur crescent trail
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, spec.bladeRadius, a - 0.62, a + 0.08);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, spec.bladeRadius, a - 0.42, a + 0.04);
      ctx.stroke();
      ctx.restore();

      // Stylized Scythe Blade Head
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(a + Math.PI * 0.5);
      ctx.fillStyle = '#dce6f5';
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-10, 12);
      ctx.quadraticCurveTo(38, -14, 52, -52);
      ctx.quadraticCurveTo(8, -28, -26, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Inner blade glow edge
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.quadraticCurveTo(32, -16, 46, -44);
      ctx.stroke();
      // Hilt gem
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

    // Slashes
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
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
    ctx.restore();

    // Lightning chains
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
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
        const midX = (prev.x + cur.x) * 0.5 + (Math.random() - 0.5) * 26;
        const midY = (prev.y + cur.y) * 0.5 + (Math.random() - 0.5) * 26;
        ctx.lineTo(midX, midY);
        ctx.lineTo(cur.x, cur.y);
      }
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, c.width * 0.45);
      ctx.stroke();
    }
    ctx.restore();

    // Projectiles
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.kind === 'cleaver') {
        ctx.rotate(p.spinAngle);
        // Spinning steel cleaver boomerang!
        ctx.fillStyle = '#e8edf7';
        ctx.strokeStyle = '#2d3448';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-22, -16, 44, 30, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ff4757';
        ctx.fillRect(-20, 8, 40, 6);
        ctx.fillStyle = '#6c421e';
        ctx.fillRect(-38, -6, 18, 12);
        ctx.strokeRect(-38, -6, 18, 12);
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
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = p.glowColor;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.82, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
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

    // Row 1: ← АРЕНА button
    this.drawPillButton(this.backArenaBtnRect, '← АРЕНА', '#243a4d', '#7ec8ff', '#e8f7ff', 22);

    // ×1 / ×2 / ×3 speed button
    const speedCol = this.timeScale === 3 ? '#a81c1c' : this.timeScale === 2 ? '#c46c0a' : '#1c4d94';
    const speedStroke = this.timeScale === 3 ? '#ffe55c' : this.timeScale === 2 ? '#fff1a6' : '#9be0ff';
    this.drawPillButton(this.speedBtnRect, `×${this.timeScale}`, speedCol, speedStroke, '#ffffff', 28);

    // Giant Iconic Gold Coin Pill (center, screenshot signature!)
    const cp = this.coinPillRect;
    ctx.save();
    const cx = cp.x + cp.w * 0.5;
    const cy = cp.y + cp.h * 0.5;
    ctx.translate(cx, cy);
    ctx.scale(this.goldHudScale, this.goldHudScale);
    ctx.translate(-cx, -cy);

    ctx.fillStyle = 'rgba(28, 22, 14, 0.88)';
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(cp.x, cp.y, cp.w, cp.h, 43);
    ctx.fill();
    ctx.stroke();

    // Large glowing coin icon on the left side of the pill
    this.drawGoldCoin(cp.x + 52, cp.y + cp.h * 0.5, 34);
    this.drawFittedOutlinedText(
      formatCompactNum(this.gold),
      cp.x + 240,
      cp.y + 56,
      cp.w - 130,
      '#ffffff',
      46,
      'center'
    );
    ctx.restore();

    // Atlas button (?) & Pause button
    this.drawPillButton(this.atlasBtnRect, '?', '#3b2819', '#e8b959', '#ffe49e', 36);
    this.drawSpriteCentered(
      this.assets.btnPause,
      this.pauseBtnRect.x + this.pauseBtnRect.w * 0.5,
      this.pauseBtnRect.y + this.pauseBtnRect.h * 0.5,
      78
    );

    // Row 2: Wave Pill + Gate HP + Max Level
    const wp = this.wavePillRect;
    ctx.fillStyle = 'rgba(20, 28, 20, 0.88)';
    ctx.strokeStyle = this.isEndless ? '#d988ff' : '#73ff9d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(wp.x, wp.y, wp.w, wp.h, 18);
    ctx.fill();
    ctx.stroke();
    const waveLabel = this.isEndless
      ? `∞ ВОЛНА ${this.waveNumber}`
      : `ВОЛНА ${this.waveNumber}/${CITADEL_CAMPAIGN_WAVES}`;
    this.drawOutlinedText(waveLabel, wp.x + wp.w * 0.5, wp.y + 34, this.isEndless ? '#e6adff' : '#c7ffd6', 23, 'center');
    const progRatio =
      this.waveTotalToSpawn > 0
        ? Math.max(0, Math.min(1, this.waveKilledCount / this.waveTotalToSpawn))
        : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.roundRect(wp.x + 22, wp.y + 46, wp.w - 44, 14, 7);
    ctx.fill();
    ctx.fillStyle = this.isEndless ? '#c864ff' : '#4ce874';
    ctx.beginPath();
    ctx.roundRect(wp.x + 22, wp.y + 46, Math.max(8, (wp.w - 44) * progRatio), 14, 7);
    ctx.fill();

    // Gate HP Pill
    const gp = this.gatePillRect;
    this.drawPillButton(
      gp,
      `🛡 ${this.gateHp}/${this.gateMaxHp}`,
      this.gateHp <= 5 ? '#4a1414' : 'rgba(24, 20, 14, 0.88)',
      this.gateHp <= 5 ? '#ff5757' : '#f5c418',
      this.gateHp <= 5 ? '#ff9d9d' : '#fff2bd',
      25
    );

    // Max Level Pill
    const mp = this.maxLvlPillRect;
    const lvlColor = this.runMaxLevel >= 10 ? '#ff6978' : this.runMaxLevel >= 7 ? '#ffe55c' : '#a6f4ff';
    this.drawPillButton(
      mp,
      `★ МАКС УР. ${this.runMaxLevel}/${CITADEL_MAX_LEVEL}`,
      'rgba(24, 18, 34, 0.88)',
      lvlColor,
      lvlColor,
      22
    );

    // Early Next Wave Button during breather
    if (this.waitingNextWave) {
      const nb = this.nextWaveBtnRect;
      const secs = Math.max(0, Math.ceil(this.interWaveTimer));
      this.drawPillButton(
        nb,
        `▶ СЛЕД. ВОЛНА (${secs}с)  +БОНУС`,
        '#1b6e35',
        '#73ff9d',
        '#ffffff',
        25
      );
    }
  }

  private renderBottomDeck(): void {
    const ctx = this.ctx;

    // 3 Iconic Shop Cards: B / A / S
    const tierStyles: Record<CitadelCardTier, { badgeBg: string; border: string; title: string }> = {
      B: { badgeBg: '#2b82d9', border: '#66b8ff', title: 'B' },
      A: { badgeBg: '#9b42e8', border: '#cf8aff', title: 'A' },
      S: { badgeBg: '#e8a215', border: '#ffe46b', title: 'S' },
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

      // Outer white/stone card frame (vivid when affordable, dimmed gray when locked!)
      ctx.fillStyle = affordable ? '#f5efe2' : '#7f8389';
      ctx.strokeStyle = affordable ? st.border : '#45484f';
      ctx.lineWidth = affordable ? 6 : 4;
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 24);
      ctx.fill();
      ctx.stroke();

      // Inner portrait box
      const grad = ctx.createLinearGradient(rect.x, rect.y + 18, rect.x, rect.y + 236);
      if (affordable) {
        grad.addColorStop(0, `${lvlSpec.color}55`);
        grad.addColorStop(1, `${lvlSpec.color}cc`);
      } else {
        grad.addColorStop(0, '#9fa3a8');
        grad.addColorStop(1, '#5d6166');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(rect.x + 16, rect.y + 18, rect.w - 32, 212, 16);
      ctx.fill();

      // Dragon portrait preview (color when affordable, crisp grayscale when not!)
      const dummy: CitadelUnit = {
        id: 0, col: 0, row: 0, level: cardSpec.level, attackCooldown: 0, bladeAngle: 0,
        bladeHitCooldowns: new Map(), springScaleX: 1, springScaleY: 1, springVelX: 0, springVelY: 0,
        recoil: 0, idleClock: this.totalTime, idleOffset: 0, blinkTimer: 9, blinkRemaining: 0,
        doubleBlinkQueued: false, investedGold: 0, totalDamage: 0, spawnFlash: 0, flipX: false,
      };
      const spr = this.getUnitSprite(lvlSpec, dummy);
      if (spr) {
        ctx.save();
        if (!affordable) ctx.filter = 'grayscale(100%) brightness(0.9)';
        this.drawSpriteAnchored(spr, rect.x + rect.w * 0.5, rect.y + 204, cardSpec.level >= 6 ? 158 : 148);
        ctx.filter = 'none';
        ctx.restore();
      }

      // Level pill top-right inside portrait
      ctx.fillStyle = 'rgba(18, 12, 8, 0.85)';
      ctx.beginPath();
      ctx.roundRect(rect.x + rect.w - 114, rect.y + 28, 88, 38, 12);
      ctx.fill();
      this.drawOutlinedText(`УР.${cardSpec.level}`, rect.x + rect.w - 70, rect.y + 54, affordable ? '#ffe55c' : '#d2d4d6', 21, 'center');

      // Card tier star badge top-left (iconic B / A / S!)
      ctx.save();
      ctx.translate(rect.x + 30, rect.y + 30);
      ctx.fillStyle = affordable ? st.badgeBg : '#6f7378';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const rad = i % 2 === 0 ? 34 : 26;
        const a = (Math.PI * 2 * i) / 16;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText(st.title, 0, 12, '#ffffff', 36, 'center', '#1b1d24', 5);
      ctx.restore();

      // Unit name small strip
      this.drawFittedOutlinedText(
        lvlSpec.nameRu,
        rect.x + rect.w * 0.5,
        rect.y + 218,
        rect.w - 48,
        affordable ? '#ffffff' : '#e0e0e0',
        20,
        'center'
      );

      // Price bar at bottom of card
      const px = rect.x + 18;
      const py = rect.y + 244;
      const pw = rect.w - 36;
      const ph = 64;
      ctx.fillStyle = affordable ? '#261e12' : '#41444a';
      ctx.strokeStyle = affordable ? '#ffd54f' : '#2e3136';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 16);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      if (!affordable) ctx.filter = 'grayscale(100%) opacity(0.75)';
      this.drawGoldCoin(px + 38, py + ph * 0.5, 22);
      ctx.filter = 'none';
      ctx.restore();
      this.drawOutlinedText(formatCompactNum(cost), px + pw * 0.5 + 16, py + 43, affordable ? '#ffe96b' : '#d0d3d6', 32, 'center');

      ctx.restore();
    }

    // Action Row: Upgrade Shop | Smart Merge All | Sell
    const ub = this.upgradeShopBtnRect;
    if (this.shopTier < 4) {
      const upCost = SHOP_TIERS[this.shopTier].upgradeCost;
      const canUp = this.gold >= upCost;
      ctx.fillStyle = canUp ? '#2e6b28' : '#25292d';
      ctx.strokeStyle = canUp ? '#8aff73' : '#586068';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(ub.x, ub.y, ub.w, ub.h, 20);
      ctx.fill();
      ctx.stroke();
      this.drawOutlinedText(`⬆ ЛАВКА ${this.shopTier}→${this.shopTier + 1}`, ub.x + ub.w * 0.5, ub.y + 46, canUp ? '#e6ffe0' : '#b8c0c8', 24, 'center');
      this.drawGoldCoin(ub.x + ub.w * 0.5 - 48, ub.y + 82, 13);
      this.drawOutlinedText(formatCompactNum(upCost), ub.x + ub.w * 0.5 + 8, ub.y + 92, canUp ? '#ffe55c' : '#9aa3ac', 29, 'center');
    } else {
      this.drawPillButton(ub, '✦ МАКС. ЛАВКА', '#3d2c10', '#ffe55c', '#ffe55c', 23);
    }

    // Merge All button
    const mb = this.mergeAllBtnRect;
    const pairs = this.countMergeablePairs();
    ctx.fillStyle = pairs > 0 ? '#b85d00' : '#24292e';
    ctx.strokeStyle = pairs > 0 ? '#ffe55c' : '#525b64';
    ctx.lineWidth = pairs > 0 ? 5 : 3;
    ctx.beginPath();
    ctx.roundRect(mb.x, mb.y, mb.w, mb.h, 20);
    ctx.fill();
    ctx.stroke();
    this.drawOutlinedText(pairs > 0 ? `⚡ МЕРЖ (${pairs})` : '⚡ МЕРЖ', mb.x + mb.w * 0.5, mb.y + 52, pairs > 0 ? '#ffffff' : '#9aa4ae', 30, 'center');
    this.drawOutlinedText(pairs > 0 ? 'КАСКАД ВСЕХ ПАР' : 'НЕТ ПАР', mb.x + mb.w * 0.5, mb.y + 92, pairs > 0 ? '#ffe55c' : '#7a838d', 18, 'center');

    // Sell / Drop-to-sell button
    const sb = this.sellBtnRect;
    const dragU = this.draggingUnitId !== null ? this.units.find((u) => u.id === this.draggingUnitId) : null;
    const selU = this.selectedUnitId !== null ? this.units.find((u) => u.id === this.selectedUnitId) : null;
    const targetSellU = dragU ?? selU;
    const activeSell = Boolean(targetSellU);
    ctx.fillStyle = this.overSellZone ? '#b81d24' : activeSell ? '#6d1b20' : '#24292e';
    ctx.strokeStyle = this.overSellZone ? '#ffe55c' : activeSell ? '#ff6b6b' : '#525b64';
    ctx.lineWidth = this.overSellZone ? 6 : 3.5;
    ctx.beginPath();
    ctx.roundRect(sb.x, sb.y, sb.w, sb.h, 20);
    ctx.fill();
    ctx.stroke();
    this.drawOutlinedText(dragU ? 'БРОСЬ СЮДА' : 'ПРОДАТЬ', sb.x + sb.w * 0.5, sb.y + 50, activeSell ? '#ffe0e0' : '#9aa4ae', 25, 'center');
    if (targetSellU) {
      this.drawGoldCoin(sb.x + sb.w * 0.5 - 40, sb.y + 82, 13);
      this.drawOutlinedText(`+${formatCompactNum(this.getSellValue(targetSellU))}`, sb.x + sb.w * 0.5 + 12, sb.y + 92, '#ffe55c', 28, 'center');
    } else {
      this.drawOutlinedText('ВЫБЕРИ ЮНИТА', sb.x + sb.w * 0.5, sb.y + 92, '#7a838d', 18, 'center');
    }

    // Bottom Info Strip
    const info = this.infoStripRect;
    ctx.fillStyle = 'rgba(18, 22, 18, 0.86)';
    ctx.strokeStyle = '#6f8f5c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(info.x, info.y, info.w, info.h, 20);
    ctx.fill();
    ctx.stroke();

    if (selU) {
      const spec = CITADEL_LEVELS[selU.level];
      this.drawOutlinedText(
        `УР.${selU.level} [${spec.tierLabel}] · ${spec.nameRu}`,
        info.x + 28,
        info.y + 48,
        spec.color,
        29,
        'left'
      );
      this.drawOutlinedText(
        `DPS: ${formatCompactNum(spec.dps)} · Урон за бой: ${formatCompactNum(selU.totalDamage)}`,
        info.x + info.w - 28,
        info.y + 48,
        '#ffe55c',
        23,
        'right'
      );
      this.drawFittedOutlinedText(
        `${spec.roleRu} · Перетащи на такого же для УР.${Math.min(CITADEL_MAX_LEVEL, selU.level + 1)}`,
        info.x + 28,
        info.y + 98,
        info.w - 56,
        '#e8f5e0',
        23,
        'left'
      );
    } else {
      this.drawOutlinedText(
        '✦ ЦИТАДЕЛЬ 5×5 · МЕРЖ ДО УР. 15 ✦',
        info.x + info.w * 0.5,
        info.y + 50,
        '#ffe55c',
        27,
        'center'
      );
      this.drawFittedOutlinedText(
        'Покупай B/A/S · Разбивай мешки и сундуки на дороге · Ур.10+ крутят серпы!',
        info.x + info.w * 0.5,
        info.y + 98,
        info.w - 48,
        '#d7ebd2',
        22,
        'center'
      );
    }
  }

  private renderFtueHand(): void {
    if (this.status !== 'playing' || this.atlasOpen || this.totalMerges >= 2 || this.draggingUnitId !== null) return;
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
      const a = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
      ctx.save();
      ctx.globalAlpha = a;
      this.drawOutlinedText(ft.text, ft.x, ft.y, ft.color, ft.fontSize, 'center', ft.strokeColor, 6);
      ctx.restore();
    }
  }

  private renderCenterBanner(text: string, alpha: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = 'rgba(20, 14, 8, 0.88)';
    ctx.strokeStyle = '#ffe55c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(140, 292, 800, 82, 22);
    ctx.fill();
    ctx.stroke();
    this.drawFittedOutlinedText(text, CITADEL_WIDTH * 0.5, 344, 760, '#ffe55c', 32, 'center');
    ctx.restore();
  }

  private renderDiscoveryBanner(): void {
    if (!this.discoveryBanner) return;
    const b = this.discoveryBanner;
    const ctx = this.ctx;
    const a = Math.min(1, b.timer / 0.4, (b.maxTimer - b.timer + 0.05) / 0.25);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(18, 12, 28, 0.94)';
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(130, 620, 820, 118, 26);
    ctx.fill();
    ctx.stroke();
    this.drawOutlinedText(
      b.level >= 10 ? `✦ ОТКРЫТ УРОВЕНЬ ${b.level}! ✦` : `★ НОВЫЙ УРОВЕНЬ ${b.level}!`,
      CITADEL_WIDTH * 0.5,
      670,
      b.color,
      32,
      'center'
    );
    this.drawOutlinedText(b.nameRu, CITADEL_WIDTH * 0.5, 714, '#ffffff', 30, 'center');
    ctx.restore();
  }

  private renderAtlasModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 18, 0.82)';
    ctx.fillRect(0, 0, CITADEL_WIDTH, CITADEL_HEIGHT);

    ctx.fillStyle = '#1b1a24';
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(54, 150, 972, 1610, 30);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText('АТЛАС ЭВОЛЮЦИИ (1 → 15)', CITADEL_WIDTH * 0.5, 224, '#ffe55c', 36, 'center');
    const discovered = new Set(Storage.citadelDiscoveredLevels);
    this.drawOutlinedText(
      `Открыто: ${discovered.size}/${CITADEL_MAX_LEVEL} · Макс. уровень: ${Storage.citadelMaxLevel}`,
      CITADEL_WIDTH * 0.5,
      268,
      '#b7e0ff',
      22,
      'center'
    );

    const cols = 3;
    const cardW = 296;
    const cardH = 248;
    const gapX = 18;
    const gapY = 18;
    const startX = 78;
    const startY = 300;

    for (let lvl = 1; lvl <= CITADEL_MAX_LEVEL; lvl++) {
      const idx = lvl - 1;
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const x = startX + c * (cardW + gapX);
      const y = startY + r * (cardH + gapY);
      const spec = CITADEL_LEVELS[lvl];
      const unlocked = discovered.has(lvl) || lvl <= this.runMaxLevel;

      ctx.fillStyle = unlocked ? '#2a2638' : '#181820';
      ctx.strokeStyle = unlocked ? spec.color : '#444650';
      ctx.lineWidth = unlocked ? 3.5 : 2;
      ctx.beginPath();
      ctx.roundRect(x, y, cardW, cardH, 16);
      ctx.fill();
      ctx.stroke();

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

      // Level pill
      ctx.fillStyle = unlocked ? spec.color : '#3f424a';
      ctx.beginPath();
      ctx.roundRect(x + 12, y + 12, 68, 32, 10);
      ctx.fill();
      this.drawOutlinedText(`${lvl}`, x + 46, y + 36, '#ffffff', 22, 'center');

      this.drawOutlinedText(spec.tierLabel, x + cardW - 14, y + 34, unlocked ? '#ffe55c' : '#7a7d84', 18, 'right');

      this.drawFittedOutlinedText(
        unlocked ? spec.nameRu : '???',
        x + cardW * 0.5,
        y + 178,
        cardW - 22,
        unlocked ? '#ffffff' : '#80848c',
        21,
        'center'
      );
      this.drawFittedOutlinedText(
        unlocked ? `DPS ${formatCompactNum(spec.dps)}` : 'Слейте до этого ур.',
        x + cardW * 0.5,
        y + 206,
        cardW - 20,
        unlocked ? '#ffe55c' : '#6f737d',
        18,
        'center'
      );
      this.drawFittedOutlinedText(
        unlocked ? spec.roleRu : '',
        x + cardW * 0.5,
        y + 232,
        cardW - 18,
        '#cfe4ff',
        14.5,
        'center'
      );
    }

    this.drawPillButton(this.atlasCloseRect, 'ЗАКРЫТЬ', '#266b3a', '#73ff9d', '#ffffff', 30);
    ctx.restore();
  }

  private renderPauseModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 18, 0.72)';
    ctx.fillRect(0, 0, CITADEL_WIDTH, CITADEL_HEIGHT);

    ctx.fillStyle = '#241b14';
    ctx.strokeStyle = '#d4a353';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(220, 620, 640, 740, 28);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText('ПАУЗА · ЦИТАДЕЛЬ', CITADEL_WIDTH * 0.5, 706, '#ffe55c', 36, 'center');
    this.drawOutlinedText(
      `Волна ${this.waveNumber} · Макс Ур. ${this.runMaxLevel}/15`,
      CITADEL_WIDTH * 0.5,
      748,
      '#c8ffd6',
      22,
      'center'
    );

    this.drawPillButton(this.modalBtn1, 'Продолжить', '#2e7d32', '#73ff9d', '#ffffff', 28);
    this.drawPillButton(this.modalBtn2, 'Начать заново', '#8a5216', '#ffd54f', '#ffffff', 28);
    this.drawPillButton(this.modalBtn3, audioEngine.musicEnabled ? 'Музыка: ВКЛ' : 'Музыка: ВЫКЛ', '#2b3a4f', '#7ec8ff', '#ffffff', 26);
    this.drawPillButton(this.modalBtn4, audioEngine.sfxEnabled ? 'Звуки: ВКЛ' : 'Звуки: ВЫКЛ', '#2b3a4f', '#7ec8ff', '#ffffff', 26);
    this.drawPillButton(this.modalBtn5, '← Вернуться в Арену', '#522436', '#ff87b2', '#ffffff', 26);
    ctx.restore();
  }

  private renderEndModal(): void {
    const ctx = this.ctx;
    const isWin = this.status === 'victory';
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 18, 0.78)';
    ctx.fillRect(0, 0, CITADEL_WIDTH, CITADEL_HEIGHT);

    ctx.fillStyle = isWin ? '#1e2c1a' : '#2e1616';
    ctx.strokeStyle = isWin ? '#73ff9d' : '#ff6b6b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(160, 560, 760, 860, 30);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText(isWin ? '✦ ПОБЕДА! ✦' : 'БАРЬЕР ПАЛ', CITADEL_WIDTH * 0.5, 670, isWin ? '#ffe55c' : '#ff7b7b', 50, 'center');
    this.drawOutlinedText(
      isWin ? 'Цитадель выдержала 15 волн!' : `Оборона держалась до Волны ${this.waveNumber}`,
      CITADEL_WIDTH * 0.5,
      732,
      '#ffffff',
      26,
      'center'
    );

    const rows = [
      ['Достигнута волна', `${this.waveNumber}`],
      ['Макс. уровень дракона', `${this.runMaxLevel} / ${CITADEL_MAX_LEVEL}`],
      ['Всего слияний', `${this.totalMerges}`],
      ['Повержено врагов', `${this.totalKills}`],
      ['Счёт забега', formatCompactNum(this.runScore)],
      ['Рекорд Цитадели', `В${Storage.citadelBestWave} · Ур.${Storage.citadelMaxLevel}`],
    ];
    rows.forEach(([k, v], i) => {
      const y = 824 + i * 52;
      this.drawOutlinedText(k, 230, y, '#dfd6c5', 24, 'left');
      this.drawOutlinedText(v, 850, y, '#ffe55c', 26, 'right');
    });

    if (isWin) {
      this.drawPillButton(this.endEndlessRect, '∞ БЕСКОНЕЧНАЯ ОСАДА', '#5b248a', '#d988ff', '#ffffff', 28);
    }
    this.drawPillButton(this.endReplayRect, 'Играть снова', '#2e7d32', '#73ff9d', '#ffffff', 27);
    this.drawPillButton(this.endArenaRect, '← Арена', '#243a4d', '#7ec8ff', '#ffffff', 27);
    ctx.restore();
  }

  // ---------- DRAW PRIMITIVES ----------
  private drawSpriteAnchored(spr: SpriteAsset, x: number, y: number, drawH: number): void {
    const drawW = (spr.width / spr.height) * drawH;
    this.ctx.drawImage(
      spr.canvas,
      x - drawW * (spr.anchorX ?? 0.5),
      y - drawH * (spr.anchorY ?? 0.5),
      drawW,
      drawH
    );
  }

  private drawSpriteCentered(spr: SpriteAsset, cx: number, cy: number, drawH: number): void {
    const drawW = (spr.width / spr.height) * drawH;
    this.ctx.drawImage(spr.canvas, cx - drawW * 0.5, cy - drawH * 0.5, drawW, drawH);
  }

  private drawGoldCoin(x: number, y: number, r: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = '#d48b0c';
    ctx.strokeStyle = '#3b2100';
    ctx.lineWidth = Math.max(2, r * 0.14);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffe159';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d48b0c';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPillButton(
    r: Rect,
    label: string,
    bg: string,
    stroke: string,
    color: string,
    fontSize: number
  ): void {
    const ctx = this.ctx;
    ctx.fillStyle = bg;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 18);
    ctx.fill();
    ctx.stroke();
    this.drawFittedOutlinedText(
      label,
      r.x + r.w * 0.5,
      r.y + r.h * 0.5 + fontSize * 0.34,
      r.w - 20,
      color,
      fontSize,
      'center'
    );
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
