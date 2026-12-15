import { GameAssets } from './AssetManager';
import { audioEngine } from './AudioEngine';
import {
  BOARD_RECT,
  BOARD_Y,
  ELEMENT_COLORS,
  ELEMENT_LABELS,
  ELEMENTS,
  GAME_HEIGHT,
  GAME_WIDTH,
  GUARDIAN_STATS,
  HUD_HEIGHT,
  HUD_Y,
  PAD_POSITIONS_FULL_UV,
  TD_ARENA_HEIGHT,
  WAVES,
} from './constants';
import {
  ALL_T2_DRAGONS,
  DragonT2Id,
  DragonT2Spec,
  ELEMENT_NAMES_RU,
  getDragonById,
  getDragonByMergePair,
  getEffectiveDps,
  getMergePreviewText,
  normalizeMergeKey,
} from './DragonRegistry';
import { Match3Board, MatchResolution } from './Match3Board';
import { PathSpline } from './PathSpline';
import { Storage } from './Storage';
import {
  ElementType,
  Enemy,
  EnemyKind,
  FloatingText,
  GameStatus,
  GroundPuddle,
  Guardian,
  ManaOrbParticle,
  MergeVfxEntity,
  Projectile,
  SpriteAsset,
  Vec2,
  VfxEffect,
} from './types';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private assets: GameAssets;
  private spline = new PathSpline();
  private board = new Match3Board();

  private status: GameStatus = 'playing';
  private timeScale: 1 | 2 = 1;
  private baseHp = 20;
  private baseMaxHp = 20;

  private mana: Record<ElementType, number> = {
    fire: 0,
    water: 0,
    nature: 0,
    light: 0,
    dark: 0,
  };
  private manaFlash: Record<ElementType, number> = {
    fire: 0,
    water: 0,
    nature: 0,
    light: 0,
    dark: 0,
  };

  private guardians: Guardian[] = [];
  private activeMergeAnimations: MergeVfxEntity[] = [];
  private groundPuddles: GroundPuddle[] = [];
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private manaOrbs: ManaOrbParticle[] = [];
  private vfx: VfxEffect[] = [];
  private floatingTexts: FloatingText[] = [];

  private nextId = 1;
  private waveIndex = 0;
  private waveGroupIndex = 0;
  private waveSpawnedInGroup = 0;
  private waveSpawnTimer = 1.8;
  private betweenWaveTimer = 0;
  private waitingNextWave = false;
  private bossMusicActive = false;

  private screenShake = 0;
  private idleTimer = 0;
  private totalTime = 0;

  // Input & UI state
  private dragBoardStart: { row: number; col: number; x: number; y: number } | null = null;
  private draggingGuardian: {
    guardian: Guardian;
    startX: number;
    startY: number;
    x: number;
    y: number;
    moved: boolean;
  } | null = null;
  private selectedGuardianId: number | null = null;
  private dragonBookOpen = false;
  private dragonBookSelectedId: DragonT2Id = 'fire_water';
  private dragonBookOpenedFromPause = false;

  // UI hitboxes
  private pauseBtnRect: Rect = { x: GAME_WIDTH - 120, y: 24, w: 96, h: 96 };
  private bookBtnRect: Rect = { x: GAME_WIDTH - 230, y: 24, w: 96, h: 96 };
  private speedBtnRect: Rect = { x: 862, y: HUD_Y + 34, w: 196, h: 102 };
  private modalPrimaryBtnRect: Rect = { x: 340, y: 890, w: 400, h: 92 };
  private modalSecondaryBtnRect: Rect = { x: 340, y: 1002, w: 400, h: 92 };
  private modalBookBtnRect: Rect = { x: 340, y: 1114, w: 400, h: 92 };
  private modalMusicBtnRect: Rect = { x: 340, y: 1226, w: 400, h: 86 };
  private modalSfxBtnRect: Rect = { x: 340, y: 1330, w: 400, h: 86 };

  // Inspector & Dragon Book hitboxes
  private inspectorRect: Rect = { x: 70, y: 1085, w: 940, h: 410 };
  private inspectorDismissBtnRect: Rect = { x: 640, y: 1388, w: 330, h: 84 };
  private inspectorCloseBtnRect: Rect = { x: 938, y: 1102, w: 54, h: 54 };
  private bookCloseBtnRect: Rect = { x: 920, y: 116, w: 80, h: 80 };
  private bookCardRects: { id: DragonT2Id; rect: Rect }[] = [];

  private victoryAnimTimer = 0;
  private fireworkTimer = 0;
  public useBoarForImp = false;
  private manaSlotPositions: Record<ElementType, Vec2> = {
    fire: { x: 0, y: 0 },
    water: { x: 0, y: 0 },
    nature: { x: 0, y: 0 },
    light: { x: 0, y: 0 },
    dark: { x: 0, y: 0 },
  };

  private lastTimestamp = 0;

  constructor(canvas: HTMLCanvasElement, assets: GameAssets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.assets = assets;

    this.computeManaSlotPositions();
    this.computeBookCardRects();
    this.setupBoardCallbacks();
    this.setupInput();
    this.resetGame();
  }

  private computeBookCardRects(): void {
    this.bookCardRects = [];
    const cols = 3;
    const startX = 68;
    const startY = 232;
    const cardW = 302;
    const cardH = 228;
    const gapX = 19;
    const gapY = 16;

    ALL_T2_DRAGONS.forEach((spec, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      this.bookCardRects.push({
        id: spec.id,
        rect: {
          x: startX + col * (cardW + gapX),
          y: startY + row * (cardH + gapY),
          w: cardW,
          h: cardH,
        },
      });
    });
  }

  private computeManaSlotPositions(): void {
    const panelW = 600;
    const panelX = 240;
    const panelY = HUD_Y + 20;
    const slotSpan = panelW / 5;
    ELEMENTS.forEach((el, idx) => {
      this.manaSlotPositions[el] = {
        x: panelX + slotSpan * (idx + 0.5),
        y: panelY + 56,
      };
    });
  }

  private setupBoardCallbacks(): void {
    this.board.onSwapStart = () => {
      audioEngine.playSfx('sfx_tile_swap', { x: GAME_WIDTH * 0.5, cooldownMs: 45 });
    };
    this.board.onSwapInvalid = () => {
      audioEngine.playSfx('sfx_tile_swap', {
        x: GAME_WIDTH * 0.5,
        playbackRate: 0.82,
        pitchJitter: 0.02,
        cooldownMs: 45,
      });
    };
    this.board.onPlayerAction = () => {
      this.idleTimer = 0;
    };
    this.board.onMatchResolved = (res: MatchResolution) => {
      const firstCell = res.groups[0]?.cells[0];
      const matchX = firstCell?.x ?? GAME_WIDTH * 0.5;
      const cascadeRate = 1.0 + Math.min(res.comboIndex * 0.06, 0.35);

      audioEngine.playSfx('sfx_match_mana_whoosh', {
        x: matchX,
        playbackRate: cascadeRate,
        pitchJitter: 0.03,
        cooldownMs: 55,
      });

      if (res.comboIndex >= 1) {
        audioEngine.playSfx('sfx_board_cascade', {
          x: matchX,
          playbackRate: cascadeRate,
          volume: 0.9,
          cooldownMs: 65,
        });
      }

      const comboMult = 1 + 0.25 * res.comboIndex;
      if (res.comboIndex > 0 && firstCell) {
        this.addFloatingText(
          `COMBO x${comboMult.toFixed(2).replace(/\.00$/, '')}`,
          firstCell.x,
          firstCell.y - 40,
          '#ffe066',
          34
        );
      }

      if (res.brokenStones.length > 0) {
        audioEngine.playSfx('sfx_ice_shatter', {
          x: res.brokenStones[0].x,
          pitchJitter: 0.05,
          cooldownMs: 60,
        });
      }

      for (const stonePos of res.brokenStones) {
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
          const spd = 120 + Math.random() * 140;
          this.vfx.push({
            kind: 'shard',
            x: stonePos.x,
            y: stonePos.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 80,
            color: '#9b8b7a',
            size: 10 + Math.random() * 8,
            t: 0,
            duration: 0.55,
            rotation: Math.random() * Math.PI,
            rotSpeed: (Math.random() - 0.5) * 10,
          });
        }
      }

      for (const group of res.groups) {
        const el = group.element;
        const target = this.manaSlotPositions[el];

        let totalMana = group.count * 20 * comboMult;
        // Hybrid synergy bonus: +10% mana per active hybrid T2 sharing this element (max +30%)
        const hybridCount = this.guardians.filter(
          (g) =>
            g.state === 'active' &&
            g.tier === 2 &&
            g.secondaryElement &&
            (g.element === el || g.secondaryElement === el)
        ).length;
        if (hybridCount > 0) {
          totalMana *= 1 + Math.min(0.3, hybridCount * 0.1);
        }
        if (group.count === 4) {
          totalMana = Math.max(totalMana, 100);
          audioEngine.playSfx('sfx_booster_create', { x: matchX, cooldownMs: 65 });
          this.triggerBonusPulse(el);
        } else if (group.isLineFive) {
          totalMana = Math.max(totalMana, 150);
          audioEngine.playSfx('sfx_booster_create', { x: matchX, playbackRate: 1.12, cooldownMs: 65 });
          audioEngine.playSfx('sfx_board_cascade', { x: matchX, playbackRate: 1.15, cooldownMs: 65 });
          this.triggerLineFiveFlash(el, group.cells);
        }

        const perOrb = totalMana / group.cells.length;
        for (const cell of group.cells) {
          this.vfx.push({
            kind: 'tile_match_glow',
            x: cell.x,
            y: cell.y,
            size: this.board.cellWidth * 1.45,
            t: 0,
            duration: 0.34,
          });

          const midX = (cell.x + target.x) * 0.5 + (Math.random() - 0.5) * 180;
          const midY = Math.min(cell.y, target.y) - 120;
          this.manaOrbs.push({
            element: el,
            startX: cell.x,
            startY: cell.y,
            ctrlX: midX,
            ctrlY: midY,
            endX: target.x,
            endY: target.y,
            t: 0,
            duration: 0.44 + Math.random() * 0.14,
            amount: perOrb,
            size: group.count >= 4 ? 22 : 17,
            trailTimer: 0,
          });
        }
      }
    };
  }

  public setImpVariant(variant: 'imp' | 'boar'): void {
    this.useBoarForImp = variant === 'boar';
  }

  private getEggAnimFrames(el: ElementType): SpriteAsset[] {
    const frames = this.assets.eggsAnim[el];
    if (frames && frames.length === 12) return frames;
    return this.assets.eggUniversalAnim;
  }

  private getEnemyAnimFrames(kind: EnemyKind): SpriteAsset[] {
    if (kind === 'imp' && this.useBoarForImp && this.assets.enemyBoarAnimFrames.length === 12) {
      return this.assets.enemyBoarAnimFrames;
    }
    return this.assets.enemiesAnim[kind];
  }

  private isEnemyAlive(e: Enemy): boolean {
    return e.hp > 0 && e.deathTimer <= 0 && !e.attackingBase;
  }

  private triggerBonusPulse(el: ElementType): void {
    const targets = this.enemies.filter((e) => this.isEnemyAlive(e)).slice(0, 3);
    for (const enemy of targets) {
      this.damageEnemy(enemy, 30, el, false, true);
    }
  }

  private triggerLineFiveFlash(el: ElementType, cells: { x: number; y: number }[]): void {
    const color = ELEMENT_COLORS[el];
    for (const c of cells) {
      this.vfx.push({
        kind: 'ring',
        x: c.x,
        y: c.y,
        color,
        size: 95,
        t: 0,
        duration: 0.45,
      });
    }
    this.addFloatingText(`${ELEMENT_LABELS[el].toUpperCase()} SURGE!`, GAME_WIDTH * 0.5, BOARD_Y + 90, color, 40);
  }

  public resetGame(): void {
    this.status = 'playing';
    this.baseHp = 20;
    this.baseMaxHp = 20;
    this.mana = { fire: 0, water: 0, nature: 0, light: 0, dark: 0 };
    this.manaFlash = { fire: 0, water: 0, nature: 0, light: 0, dark: 0 };
    this.guardians = [];
    this.activeMergeAnimations = [];
    this.groundPuddles = [];
    this.enemies = [];
    this.projectiles = [];
    this.manaOrbs = [];
    this.vfx = [];
    this.floatingTexts = [];
    this.selectedGuardianId = null;
    this.draggingGuardian = null;
    this.dragonBookOpen = false;
    this.waveIndex = 0;
    this.waveGroupIndex = 0;
    this.waveSpawnedInGroup = 0;
    this.waveSpawnTimer = 1.6;
    this.betweenWaveTimer = 0;
    this.waitingNextWave = false;
    this.bossMusicActive = false;
    this.screenShake = 0;
    this.idleTimer = 0;
    this.victoryAnimTimer = 0;
    this.fireworkTimer = 0;
    this.board.initBoard();
    audioEngine.switchMusic('amb_arena_loop', 1.0);
  }

  public start(): void {
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      const rawDt = Math.min(0.05, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;
      this.update(rawDt);
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private getPedestalPos(padIndex: number): Vec2 {
    const uv = PAD_POSITIONS_FULL_UV[padIndex];
    return {
      x: uv.x * GAME_WIDTH,
      y: uv.y * GAME_HEIGHT,
    };
  }

  private addMana(el: ElementType, amount: number): void {
    this.mana[el] += amount;
    while (this.mana[el] >= 100) {
      this.mana[el] -= 100;
      this.manaFlash[el] = 0.65;
      this.summonOrUltimate(el);
    }
  }

  private summonOrUltimate(el: ElementType): void {
    const occupied = new Set<number>([
      ...this.guardians.map((g) => g.padIndex),
      ...this.activeMergeAnimations.map((m) => m.padIndex),
    ]);
    const freePads = [0, 1, 2, 3, 4, 5].filter((i) => !occupied.has(i));

    if (freePads.length > 0) {
      const padIndex = freePads[Math.floor(Math.random() * freePads.length)];
      const pos = this.getPedestalPos(padIndex);
      this.guardians.push({
        id: this.nextId++,
        padIndex,
        element: el,
        tier: 1,
        stars: 0,
        state: 'egg',
        stateTimer: 0.75, // 0.20s materialize/land (0..1) + 0.55s wobble/crack (2..7)
        attackCooldown: 0.3,
        attackAnimTimer: 0,
        attackAnimDuration: 0.48,
        shotsFired: 0,
        idlePhase: Math.random() * 4,
        blinkTimer: 3.5 + Math.random() * 2.0,
        blinkRemaining: 0,
        flipX: false,
        recoil: 0,
        victoryJumpPhase: Math.random() * Math.PI * 2,
      });
      audioEngine.playSfx('sfx_egg_crack', { x: pos.x, volume: 0.9, cooldownMs: 65 });
      this.vfx.push({
        kind: 'egg_beam',
        x: pos.x,
        y: pos.y,
        color: ELEMENT_COLORS[el],
        size: 110,
        t: 0,
        duration: 0.75,
      });
      if (el === 'nature') {
        this.healBase(2, pos.x, pos.y - 60);
      }
    } else {
      this.triggerUltimate(el);
    }
  }

  private healBase(amount: number, x: number, y: number): void {
    this.baseHp += amount;
    audioEngine.playSfx('sfx_water_splash', { x, playbackRate: 1.15, volume: 0.7, cooldownMs: 65 });
    this.addFloatingText(`+${amount} HP`, x, y, '#6aff88', 32);
  }

  private triggerUltimate(el: ElementType): void {
    audioEngine.playSfx('sfx_water_torrent', { x: GAME_WIDTH * 0.5, volume: 0.95, cooldownMs: 70 });
    const color = ELEMENT_COLORS[el];
    this.addFloatingText(`${ELEMENT_LABELS[el].toUpperCase()} ULTIMATE!`, GAME_WIDTH * 0.5, 220, color, 44);
    this.screenShake = Math.max(this.screenShake, 10);

    const aliveEnemies = this.enemies.filter((e) => this.isEnemyAlive(e));

    if (el === 'fire') {
      audioEngine.playSfx('sfx_explosion_impact', { x: GAME_WIDTH * 0.5, volume: 1.0, cooldownMs: 55 });
      for (const e of aliveEnemies) {
        this.vfx.push({ kind: 'explosion_fire', x: e.x, y: e.y, size: 120, t: 0, duration: 0.45 });
        this.damageEnemy(e, 140, 'fire', false, true);
      }
    } else if (el === 'water') {
      audioEngine.playSfx('sfx_frost_breath', { x: GAME_WIDTH * 0.5, volume: 1.0, cooldownMs: 65 });
      for (const e of aliveEnemies) {
        e.freezeTimer = Math.max(e.freezeTimer, 3.0);
        this.vfx.push({ kind: 'splash_water', x: e.x, y: e.y, size: 95, t: 0, duration: 0.45 });
        this.damageEnemy(e, 70, 'water', false, true);
      }
    } else if (el === 'nature') {
      this.healBase(4, 150, HUD_Y + 40);
      for (const e of aliveEnemies) {
        e.poisonTimer = 4.0;
        e.poisonDps = 22;
        e.hitRecoilTimer = Math.max(e.hitRecoilTimer, 0.14);
      }
    } else if (el === 'light') {
      audioEngine.playSfx('sfx_chain_lightning', { x: GAME_WIDTH * 0.5, volume: 1.0, cooldownMs: 65 });
      if (aliveEnemies.length > 0) {
        const pts: Vec2[] = [{ x: GAME_WIDTH * 0.5, y: 120 }];
        for (const e of aliveEnemies) {
          pts.push({ x: e.x, y: e.y });
          this.damageEnemy(e, 110, 'light', false, true);
        }
        this.vfx.push({
          kind: 'light_chain',
          x: 0,
          y: 0,
          points: pts,
          color: '#fff494',
          size: 8,
          t: 0,
          duration: 0.35,
        });
      }
    } else if (el === 'dark') {
      audioEngine.playSfx('sfx_fireball_cast', { x: GAME_WIDTH * 0.5, playbackRate: 0.78, volume: 1.0 });
      for (const e of aliveEnemies) {
        const mult = e.kind === 'stone_golem' || e.kind === 'magma_golem' ? 1.75 : 1.0;
        this.vfx.push({ kind: 'ring', x: e.x, y: e.y, color: '#b05cff', size: 100, t: 0, duration: 0.4 });
        this.damageEnemy(e, 130 * mult, 'dark', true, true);
      }
    }
  }

  private syncBossMusic(): void {
    const hasBoss = this.enemies.some(
      (e) => e.kind === 'stone_golem' || e.kind === 'magma_golem'
    );
    if (hasBoss && !this.bossMusicActive) {
      this.bossMusicActive = true;
      audioEngine.switchMusic('bgm_boss_loop', 1.0);
    } else if (!hasBoss && this.bossMusicActive) {
      this.bossMusicActive = false;
      audioEngine.switchMusic('amb_arena_loop', 1.0);
    }
  }

  private update(rawDt: number): void {
    this.totalTime += rawDt;

    if (this.status === 'victory') {
      this.victoryAnimTimer += rawDt;
      this.fireworkTimer -= rawDt;
      if (this.fireworkTimer <= 0) {
        this.fireworkTimer = 0.35;
        this.spawnFirework();
      }
      this.updateVfxAndText(rawDt);
      for (const g of this.guardians) {
        g.victoryJumpPhase += rawDt * 7;
      }
      return;
    }

    if (this.status !== 'playing' || this.dragonBookOpen) return;

    const dt = rawDt * this.timeScale;
    this.idleTimer += rawDt;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - rawDt * 35);

    for (const el of ELEMENTS) {
      if (this.manaFlash[el] > 0) this.manaFlash[el] = Math.max(0, this.manaFlash[el] - rawDt);
    }

    this.board.update(rawDt * (this.timeScale === 2 ? 1.35 : 1));

    for (let i = this.manaOrbs.length - 1; i >= 0; i--) {
      const orb = this.manaOrbs[i];
      orb.t += rawDt * 1.15;
      orb.trailTimer += rawDt;
      if (orb.trailTimer >= 0.025) {
        orb.trailTimer = 0;
        const p = Math.min(1, orb.t / orb.duration);
        const omp = 1 - p;
        const ox = omp * omp * orb.startX + 2 * omp * p * orb.ctrlX + p * p * orb.endX;
        const oy = omp * omp * orb.startY + 2 * omp * p * orb.ctrlY + p * p * orb.endY;
        this.vfx.push({
          kind: 'spark',
          x: ox + (Math.random() - 0.5) * 8,
          y: oy + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 24,
          vy: (Math.random() - 0.5) * 24,
          color: ELEMENT_COLORS[orb.element],
          size: 10,
          t: 0,
          duration: 0.22,
        });
      }
      if (orb.t >= orb.duration) {
        this.addMana(orb.element, orb.amount);
        this.manaOrbs.splice(i, 1);
      }
    }

    this.updateWaves(dt);
    this.updateMergeAnimations(dt);
    this.updateGuardians(dt);
    this.updateProjectiles(dt);
    this.updateGroundPuddles(dt);
    this.updateEnemies(dt);
    this.syncBossMusic();
    this.updateVfxAndText(dt);
  }

  private updateWaves(dt: number): void {
    if (this.waveIndex >= WAVES.length) return;

    if (this.waitingNextWave) {
      if (this.enemies.length === 0) {
        this.betweenWaveTimer -= dt;
        if (this.betweenWaveTimer <= 0) {
          this.waitingNextWave = false;
          this.waveIndex++;
          if (this.waveIndex >= WAVES.length) {
            this.status = 'victory';
            Storage.recordVictory();
            audioEngine.switchMusic('amb_arena_loop', 1.0);
            audioEngine.playSfx('sfx_victory_fanfare', { x: GAME_WIDTH * 0.5, volume: 1.0, cooldownMs: 100 });
            return;
          }
          Storage.recordWave(this.waveIndex + 1);
          this.waveGroupIndex = 0;
          this.waveSpawnedInGroup = 0;
          this.waveSpawnTimer = 1.0;
          this.addFloatingText(`WAVE ${this.waveIndex + 1}/8`, GAME_WIDTH * 0.5, 190, '#ffe885', 48);
        }
      }
      return;
    }

    const wave = WAVES[this.waveIndex];
    const group = wave[this.waveGroupIndex];
    if (!group) {
      this.waitingNextWave = true;
      this.betweenWaveTimer = 1.8;
      return;
    }

    this.waveSpawnTimer -= dt;
    if (this.waveSpawnTimer <= 0) {
      this.spawnEnemy(group.kind, group.hpScale ?? 1.0);
      this.waveSpawnedInGroup++;
      if (this.waveSpawnedInGroup >= group.count) {
        this.waveGroupIndex++;
        this.waveSpawnedInGroup = 0;
        const nextGroup = wave[this.waveGroupIndex];
        this.waveSpawnTimer = nextGroup ? nextGroup.interval : 0;
      } else {
        this.waveSpawnTimer = group.interval;
      }
    }
  }

  private spawnEnemy(kind: EnemyKind, hpScale: number): void {
    const pt = this.spline.getPointAtDistance(0);
    let hp = 70;
    let speed = 96;
    let armor = 0;
    let baseDamage = 1;

    if (kind === 'slime') {
      hp = Math.round(70 * hpScale);
      speed = 104;
      baseDamage = 1;
      audioEngine.playSfx('sfx_summon_pop', { x: pt.x, volume: 0.45, pitchJitter: 0.06, cooldownMs: 70 });
    } else if (kind === 'imp') {
      hp = Math.round(140 * hpScale);
      speed = 135;
      baseDamage = 2;
      audioEngine.playSfx('sfx_summon_pop', { x: pt.x, volume: 0.5, playbackRate: 0.92, cooldownMs: 70 });
    } else if (kind === 'shield_knight') {
      hp = Math.round(240 * hpScale);
      speed = 82;
      armor = 0.35;
      baseDamage = 2;
      audioEngine.playSfx('sfx_summon_pop', { x: pt.x, volume: 0.55, playbackRate: 0.85, cooldownMs: 70 });
    } else if (kind === 'stone_golem') {
      hp = Math.round(900 * hpScale);
      speed = 50;
      armor = 0.25;
      baseDamage = 5;
      this.screenShake = Math.max(this.screenShake, 8);
      audioEngine.playSfx('sfx_boss_horn', { x: pt.x, volume: 1.0, cooldownMs: 120 });
    } else if (kind === 'magma_golem') {
      hp = Math.round(900 * hpScale);
      speed = 68;
      armor = 0.25;
      baseDamage = 5;
      this.screenShake = Math.max(this.screenShake, 12);
      audioEngine.playSfx('sfx_boss_horn', { x: pt.x, volume: 1.0, playbackRate: 0.9, cooldownMs: 120 });
    }

    this.enemies.push({
      id: this.nextId++,
      kind,
      hp,
      maxHp: hp,
      speed,
      armor,
      baseDamage,
      pathDist: 0,
      x: pt.x,
      y: pt.y,
      flipX: pt.dx < -0.05,
      slowTimer: 0,
      slowStrength: 0.4,
      freezeTimer: 0,
      stunTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      poisonTimer: 0,
      poisonDps: 0,
      poisonLowHpDouble: false,
      wildfireDetonateDamage: 0,
      hitFlash: 0,
      hitRecoilTimer: 0,
      idlePauseTimer: 0,
      attackTimer: 0,
      deathTimer: 0,
      bossSlamCooldown: kind === 'stone_golem' || kind === 'magma_golem' ? 6.5 : 0,
      attackingBase: false,
      transformed: kind === 'magma_golem',
      walkPhase: Math.random(),
    });
  }

  // ==================== MERGE & EVOLUTION HELPERS ====================
  private getGuardianT2Spec(g: Guardian): DragonT2Spec | null {
    if (g.tier !== 2) return null;
    const id: DragonT2Id = g.dragonId ?? g.element;
    return getDragonById(id);
  }

  private getGuardianCombatStats(g: Guardian): { damage: number; cooldown: number; range: number } {
    if (g.tier === 1) {
      return GUARDIAN_STATS[g.element].t1;
    }
    const spec = this.getGuardianT2Spec(g)!;
    return { damage: spec.damage, cooldown: spec.cooldown, range: spec.range };
  }

  private arePedestalsNeighbors(padA: number, padB: number): boolean {
    if (padA === padB) return false;
    const a = this.getPedestalPos(padA);
    const b = this.getPedestalPos(padB);
    return Math.hypot(a.x - b.x, a.y - b.y) <= 365;
  }

  private getNeighborHasteMult(g: Guardian): number {
    let bonus = 0;
    for (const other of this.guardians) {
      if (other.id === g.id || other.state !== 'active' || other.tier !== 2) continue;
      const spec = this.getGuardianT2Spec(other);
      if (!spec?.neighborHasteBonus) continue;
      if (this.arePedestalsNeighbors(g.padIndex, other.padIndex)) {
        bonus += spec.neighborHasteBonus;
      }
    }
    return 1 + bonus;
  }

  private canMergeGuardians(a: Guardian, b: Guardian): boolean {
    if (a.id === b.id || a.state !== 'active' || b.state !== 'active') return false;
    // Any T1 can merge with ANY other T1 (same -> mono T2, different -> cross hybrid T2)
    if (a.tier === 1 && b.tier === 1) return true;
    // Two identical T2 dragons merge to upgrade star rank (T2★)
    if (a.tier === 2 && b.tier === 2) {
      const idA = a.dragonId ?? a.element;
      const idB = b.dragonId ?? b.element;
      return idA === idB;
    }
    return false;
  }

  private executeGuardianMerge(source: Guardian, target: Guardian): void {
    const targetPad = target.padIndex;
    const targetPos = this.getPedestalPos(targetPad);
    this.selectedGuardianId = null;

    if (source.tier === 1 && target.tier === 1) {
      // Remove both T1 guardians and launch 18-frame MergeVfxEntity (1.35s) on targetPad
      this.guardians = this.guardians.filter((g) => g.id !== source.id && g.id !== target.id);
      const mergeKey = normalizeMergeKey(source.element, target.element);
      const spec = getDragonByMergePair(source.element, target.element);

      this.activeMergeAnimations.push({
        id: this.nextId++,
        padIndex: targetPad,
        mergeKey,
        resultDragonId: spec.id,
        elA: source.element,
        elB: target.element,
        stars: 0,
        t: 0,
        duration: 1.35,
        peakFlashTriggered: false,
        x: targetPos.x,
        y: targetPos.y,
      });

      audioEngine.playSfx('sfx_merge_evolve', { x: targetPos.x, volume: 1.0, cooldownMs: 70 });
      this.vfx.push({
        kind: 'ring',
        x: targetPos.x,
        y: targetPos.y - 25,
        color: spec.color,
        size: 145,
        t: 0,
        duration: 0.55,
      });
      return;
    }

    // T2 + T2 -> T2★ rank upgrade (+50% damage, golden aura & crown/star)
    const idx = this.guardians.indexOf(source);
    if (idx !== -1) this.guardians.splice(idx, 1);
    target.stars = Math.max(source.stars, target.stars) + 1;
    target.pendingAttack = undefined;
    const spec = this.getGuardianT2Spec(target);

    audioEngine.playSfx('sfx_merge_evolve', { x: targetPos.x, volume: 1.0, cooldownMs: 70 });
    audioEngine.playSfx('sfx_guardian_aura_chord', { x: targetPos.x, volume: 0.85, cooldownMs: 70 });
    this.screenShake = Math.max(this.screenShake, 6);
    this.vfx.push({
      kind: 'hatch_glow',
      x: targetPos.x,
      y: targetPos.y - 42,
      size: 260,
      t: 0,
      duration: 0.55,
    });
    this.vfx.push({
      kind: 'ring',
      x: targetPos.x,
      y: targetPos.y - 25,
      color: '#ffd747',
      size: 165,
      t: 0,
      duration: 0.55,
    });
    this.addFloatingText(
      `${spec?.nameRu ?? 'Дракон'} ★${target.stars}!`,
      targetPos.x,
      targetPos.y - 125,
      '#ffe36e',
      34
    );
  }

  private dismissGuardian(g: Guardian): void {
    const idx = this.guardians.indexOf(g);
    if (idx === -1) return;
    const pos = this.getPedestalPos(g.padIndex);
    this.guardians.splice(idx, 1);
    if (this.selectedGuardianId === g.id) this.selectedGuardianId = null;

    audioEngine.playSfx('sfx_guardian_drag', { x: pos.x, playbackRate: 0.85, volume: 0.8 });

    if (g.tier === 2) {
      const spec = this.getGuardianT2Spec(g)!;
      const [elA, elB] = spec.recipe;
      // Refund +25% mana of each of its two component elements (+50% total)
      const refundPairs: ElementType[] = [elA, elB];
      refundPairs.forEach((el, i) => {
        const target = this.manaSlotPositions[el];
        this.manaOrbs.push({
          element: el,
          startX: pos.x + (i === 0 ? -18 : 18),
          startY: pos.y - 35,
          ctrlX: (pos.x + target.x) * 0.5 + (i === 0 ? -70 : 70),
          ctrlY: pos.y - 120,
          endX: target.x,
          endY: target.y,
          t: 0,
          duration: 0.48,
          amount: 25,
          size: 20,
          trailTimer: 0,
        });
      });
      const label =
        elA === elB
          ? `+50% ${ELEMENT_NAMES_RU[elA]}`
          : `+25% ${ELEMENT_NAMES_RU[elA]} / +25% ${ELEMENT_NAMES_RU[elB]}`;
      this.addFloatingText(label, pos.x, pos.y - 80, '#ffe48a', 28);
    } else {
      const target = this.manaSlotPositions[g.element];
      this.manaOrbs.push({
        element: g.element,
        startX: pos.x,
        startY: pos.y - 35,
        ctrlX: (pos.x + target.x) * 0.5,
        ctrlY: pos.y - 110,
        endX: target.x,
        endY: target.y,
        t: 0,
        duration: 0.45,
        amount: 25,
        size: 18,
        trailTimer: 0,
      });
      this.addFloatingText(`+25% ${ELEMENT_NAMES_RU[g.element]}`, pos.x, pos.y - 80, ELEMENT_COLORS[g.element], 28);
    }
  }

  private updateMergeAnimations(dt: number): void {
    for (let i = this.activeMergeAnimations.length - 1; i >= 0; i--) {
      const m = this.activeMergeAnimations[i];
      m.t += dt;
      const frameIdx = Math.min(17, Math.floor((m.t / m.duration) * 18));

      // Frame 6: peak evolution flash + micro camera shake
      if (frameIdx >= 6 && !m.peakFlashTriggered) {
        m.peakFlashTriggered = true;
        this.screenShake = Math.max(this.screenShake, 6);
        audioEngine.playSfx('sfx_guardian_aura_chord', { x: m.x, volume: 0.85, cooldownMs: 65 });
        this.vfx.push({
          kind: 'hatch_glow',
          x: m.x,
          y: m.y - 46,
          size: 270,
          t: 0,
          duration: 0.48,
        });
      }

      if (m.t >= m.duration) {
        this.activeMergeAnimations.splice(i, 1);
        const spec = getDragonById(m.resultDragonId);
        const newGuardian: Guardian = {
          id: this.nextId++,
          padIndex: m.padIndex,
          element: spec.primaryElement,
          secondaryElement: spec.secondaryElement,
          dragonId: spec.id,
          tier: 2,
          stars: m.stars,
          state: 'active',
          stateTimer: 0,
          attackCooldown: 0.25,
          attackAnimTimer: 0,
          attackAnimDuration: 0.9,
          shotsFired: 0,
          idlePhase: 0,
          blinkTimer: 3.5 + Math.random() * 1.5,
          blinkRemaining: 0,
          flipX: false,
          recoil: 0,
          victoryJumpPhase: Math.random() * Math.PI * 2,
        };
        this.guardians.push(newGuardian);
        this.addFloatingText(`${spec.nameRu} T2!`, m.x, m.y - 125, spec.color, 34);
        if (spec.elements.includes('nature')) {
          this.healBase(2, m.x, m.y - 75);
        }
      }
    }
  }

  private updateGroundPuddles(dt: number): void {
    for (let i = this.groundPuddles.length - 1; i >= 0; i--) {
      const p = this.groundPuddles[i];
      p.t += dt;
      if (p.t >= p.duration) {
        this.groundPuddles.splice(i, 1);
        continue;
      }
      for (const e of this.enemies) {
        if (!this.isEnemyAlive(e)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= p.radius) {
          e.burnTimer = Math.max(e.burnTimer, 0.8);
          e.burnDps = Math.max(e.burnDps, p.dps);
        }
      }
    }
  }

  private updateGuardians(dt: number): void {
    for (const g of this.guardians) {
      g.idlePhase += dt;
      if (g.recoil > 0) g.recoil = Math.max(0, g.recoil - dt * 6);
      if (g.attackAnimTimer > 0) g.attackAnimTimer = Math.max(0, g.attackAnimTimer - dt);

      if (g.state === 'active') {
        if (g.blinkRemaining > 0) {
          g.blinkRemaining = Math.max(0, g.blinkRemaining - dt);
        } else {
          g.blinkTimer -= dt;
          if (g.blinkTimer <= 0) {
            g.blinkRemaining = g.tier === 2 ? 0.16 : 0.14;
            g.blinkTimer = 3.5 + Math.random() * 1.5;
          }
        }
      }

      if (g.state === 'egg') {
        g.stateTimer -= dt;
        if (g.stateTimer <= 0) {
          g.state = 'hatching';
          g.stateTimer = 0.24; // frames 8..9 explosive split + dragon leap on frame 8
          const pos = this.getPedestalPos(g.padIndex);
          audioEngine.playSfx('sfx_dragon_hatch', { x: pos.x, volume: 0.95, cooldownMs: 65 });
          this.vfx.push({
            kind: 'hatch_glow',
            x: pos.x,
            y: pos.y - 35,
            size: 240,
            t: 0,
            duration: 0.45,
          });
        }
        continue;
      }

      if (g.state === 'hatching') {
        g.stateTimer -= dt;
        if (g.stateTimer <= 0) {
          g.state = 'active';
          const pos = this.getPedestalPos(g.padIndex);
          audioEngine.playSfx('sfx_guardian_aura_chord', { x: pos.x, volume: 0.85, cooldownMs: 65 });
          // Frames 10..11: empty shell halves rest on the pedestal for 0.45s and fade out
          this.vfx.push({
            kind: 'egg_shell_fade',
            element: g.element,
            x: pos.x,
            y: pos.y,
            size: 162,
            t: 0,
            duration: 0.45,
          });
        }
        continue;
      }

      if (this.draggingGuardian?.guardian.id === g.id && this.draggingGuardian.moved) {
        g.pendingAttack = undefined;
        continue;
      }

      if (g.pendingAttack) {
        g.pendingAttack.delay -= dt;
        if (g.pendingAttack.delay <= 0) {
          const pending = g.pendingAttack;
          g.pendingAttack = undefined;
          const pos = this.getPedestalPos(g.padIndex);
          const stats = this.getGuardianCombatStats(g);
          let target = this.enemies.find((e) => e.id === pending.targetId && this.isEnemyAlive(e)) ?? null;
          if (!target) {
            for (const e of this.enemies) {
              if (!this.isEnemyAlive(e)) continue;
              const d = Math.hypot(e.x - pos.x, e.y - (pos.y - 30));
              if (d <= stats.range && (!target || e.pathDist > target.pathDist)) {
                target = e;
              }
            }
          }
          if (target) {
            g.flipX = target.x < pos.x;
            g.recoil = 1;
            if (g.tier === 2) {
              this.fireGuardianT2Attack(g, pos.x, pos.y, target, pending.damage);
            } else {
              this.fireGuardianAttack(g, pos.x, pos.y - 48, target, pending.damage);
            }
          }
        }
      }

      g.attackCooldown -= dt;
      if (g.attackCooldown <= 0 && this.enemies.length > 0) {
        const pos = this.getPedestalPos(g.padIndex);
        const stats = this.getGuardianCombatStats(g);
        const hasteMult = this.getNeighborHasteMult(g);
        const effectiveCooldown = stats.cooldown / hasteMult;
        const dmgMult = 1 + g.stars * 0.5;
        const damage = Math.round(stats.damage * dmgMult);

        let best: Enemy | null = null;
        for (const e of this.enemies) {
          if (!this.isEnemyAlive(e)) continue;
          const d = Math.hypot(e.x - pos.x, e.y - (pos.y - 30));
          if (d <= stats.range) {
            if (!best || e.pathDist > best.pathDist) {
              best = e;
            }
          }
        }

        if (best) {
          g.flipX = best.x < pos.x;
          g.attackCooldown = effectiveCooldown;
          if (g.tier === 1) {
            // 8-frame T1 attack sequence: anticipation [4,5,6,7], active [8,9], recover [10,11]
            const atkDur = Math.min(0.48, effectiveCooldown * 0.85);
            g.attackAnimDuration = atkDur;
            g.attackAnimTimer = atkDur;
            g.pendingAttack = {
              targetId: best.id,
              damage,
              delay: atkDur * (4 / 8),
            };
          } else {
            // 18-frame T2 combat state machine:
            // anticipation [6..9] (0.26s) -> attack [10..13] (0.36s) -> recover [14..17] (0.28s)
            const totalTarget = 0.26 + 0.36 + 0.28; // 0.90s
            const scale = effectiveCooldown < totalTarget ? Math.max(0.62, (effectiveCooldown * 0.96) / totalTarget) : 1;
            const antDur = 0.26 * scale;
            const actDur = 0.36 * scale;
            const recDur = 0.28 * scale;
            const totalDur = antDur + actDur + recDur;
            g.t2AnticipationDur = antDur;
            g.t2AttackDur = actDur;
            g.t2RecoverDur = recDur;
            g.attackAnimDuration = totalDur;
            g.attackAnimTimer = totalDur;
            g.pendingAttack = {
              targetId: best.id,
              damage,
              delay: antDur,
            };
          }
        }
      }
    }
  }

  private fireGuardianT2Attack(
    g: Guardian,
    padX: number,
    padY: number,
    target: Enemy,
    damage: number
  ): void {
    const spec = this.getGuardianT2Spec(g)!;
    // Mouth emission point bound to 3/4-right dragon pose (mirrored when flipX)
    const mouthX = padX + (g.flipX ? -58 : 58);
    const mouthY = padY - 46;

    g.shotsFired++;

    // Periodic base healing for Nature T2 (every 12 shots) and Lagoon Water+Nature (every 10 shots)
    if (spec.healEveryNShots && g.shotsFired % spec.healEveryNShots === 0) {
      this.healBase(1, mouthX, mouthY - 24);
      this.vfx.push({
        kind: 'spark',
        x: mouthX,
        y: mouthY,
        vx: (90 - mouthX) * 1.4,
        vy: (HUD_Y + 50 - mouthY) * 1.4,
        color: '#6aff9a',
        size: 16,
        t: 0,
        duration: 0.55,
      });
    }

    const applyStatusToEnemy = (e: Enemy) => {
      if (spec.burnDps && spec.burnDuration) {
        e.burnTimer = Math.max(e.burnTimer, spec.burnDuration);
        e.burnDps = Math.max(e.burnDps, spec.burnDps);
      }
      if (spec.poisonDps && spec.poisonDuration) {
        e.poisonTimer = Math.max(e.poisonTimer, spec.poisonDuration);
        e.poisonDps = Math.max(e.poisonDps, spec.poisonDps);
        if (spec.poisonLowHpDouble) e.poisonLowHpDouble = true;
      }
      if (spec.wildfireDetonateDamage) {
        e.wildfireDetonateDamage = Math.max(e.wildfireDetonateDamage, spec.wildfireDetonateDamage);
      }
      if (spec.slowDuration && spec.slowStrength) {
        e.slowTimer = Math.max(e.slowTimer, spec.slowDuration);
        e.slowStrength = Math.max(e.slowStrength, spec.slowStrength);
      }
      if (spec.freezeDuration && spec.freezeChance && Math.random() < spec.freezeChance) {
        e.freezeTimer = Math.max(e.freezeTimer, spec.freezeDuration);
      }
      if (spec.pullBackDist && e.kind !== 'stone_golem' && e.kind !== 'magma_golem') {
        e.pathDist = Math.max(0, e.pathDist - spec.pullBackDist);
        const pt = this.spline.getPointAtDistance(e.pathDist);
        e.x = pt.x;
        e.y = pt.y;
      } else if (spec.pullBackDist) {
        // Bosses get half pull-back
        e.pathDist = Math.max(0, e.pathDist - spec.pullBackDist * 0.45);
        const pt = this.spline.getPointAtDistance(e.pathDist);
        e.x = pt.x;
        e.y = pt.y;
      }
    };

    const computeHitDamage = (e: Enemy, baseDmg: number): { dmg: number; isCrit: boolean } => {
      let d = baseDmg;
      const isBoss = e.kind === 'stone_golem' || e.kind === 'magma_golem';
      if (spec.armoredBonusMult && e.armor > 0) d *= spec.armoredBonusMult;
      if (spec.bossBonusMult && isBoss) d *= spec.bossBonusMult;
      let isCrit = false;
      if (spec.critChance && spec.critMult && Math.random() < spec.critChance) {
        d *= spec.critMult;
        isCrit = true;
      }
      return { dmg: Math.round(d), isCrit };
    };

    const armorPen = spec.armorPenetration ?? 0;

    // 1. Beam & instant AoE styles
    if (spec.attackStyle === 'beam_fire') {
      audioEngine.playSfx('sfx_fireball_cast', { x: mouthX, volume: 0.82, cooldownMs: 55 });
      audioEngine.playSfx('sfx_explosion_impact', { x: target.x, volume: 0.85, cooldownMs: 55 });
      this.vfx.push({
        kind: 'beam_fire',
        x: mouthX,
        y: mouthY,
        targetX: target.x,
        targetY: target.y,
        size: Math.max(185, Math.hypot(target.x - mouthX, target.y - mouthY) + 35),
        t: 0,
        duration: 0.3,
      });
      this.vfx.push({ kind: 'explosion_fire', x: target.x, y: target.y, size: 125, t: 0, duration: 0.36 });
      const radius = spec.aoeRadius ?? 130;
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= radius) {
          applyStatusToEnemy(e);
          this.damageEnemy(e, damage, 'fire', armorPen, true);
        }
      }
      return;
    }

    if (spec.attackStyle === 'beam_frost') {
      audioEngine.playSfx('sfx_frost_breath', { x: mouthX, volume: 0.88, cooldownMs: 60 });
      audioEngine.playSfx('sfx_water_torrent', { x: target.x, volume: 0.72, cooldownMs: 65 });
      this.vfx.push({
        kind: 'beam_frost',
        x: mouthX,
        y: mouthY,
        targetX: target.x,
        targetY: target.y,
        size: Math.max(185, Math.hypot(target.x - mouthX, target.y - mouthY) + 35),
        t: 0,
        duration: 0.32,
      });
      const radius = spec.aoeRadius ?? 120;
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= radius) {
          applyStatusToEnemy(e);
          this.damageEnemy(e, damage, 'water', armorPen, true);
        }
      }
      return;
    }

    if (spec.attackStyle === 'steam_geyser') {
      audioEngine.playSfx('sfx_frost_breath', { x: mouthX, playbackRate: 1.18, volume: 0.8, cooldownMs: 60 });
      audioEngine.playSfx('sfx_explosion_impact', { x: target.x, playbackRate: 1.25, volume: 0.72, cooldownMs: 60 });
      this.vfx.push({
        kind: 'beam_steam',
        x: mouthX,
        y: mouthY,
        targetX: target.x,
        targetY: target.y,
        color: spec.color,
        secondaryColor: spec.secondaryColor,
        size: Math.max(185, Math.hypot(target.x - mouthX, target.y - mouthY) + 35),
        t: 0,
        duration: 0.32,
      });
      this.vfx.push({ kind: 'splash_water', x: target.x, y: target.y, size: 115, t: 0, duration: 0.38 });
      this.vfx.push({ kind: 'ring', x: target.x, y: target.y, color: '#ff9c66', size: 120, t: 0, duration: 0.38 });
      const radius = spec.aoeRadius ?? 125;
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= radius) {
          applyStatusToEnemy(e);
          const { dmg } = computeHitDamage(e, damage);
          this.damageEnemy(e, dmg, 'fire', armorPen, true);
        }
      }
      return;
    }

    if (spec.attackStyle === 'lagoon_vortex' || spec.attackStyle === 'abyssal_vortex') {
      const isAbyss = spec.attackStyle === 'abyssal_vortex';
      audioEngine.playSfx('sfx_water_torrent', {
        x: target.x,
        playbackRate: isAbyss ? 0.78 : 1.08,
        volume: 0.85,
        cooldownMs: 60,
      });
      this.vfx.push({
        kind: isAbyss ? 'vortex_abyssal' : 'vortex_lagoon',
        x: target.x,
        y: target.y,
        color: spec.color,
        secondaryColor: spec.secondaryColor,
        size: (spec.aoeRadius ?? 118) * 1.15,
        t: 0,
        duration: 0.45,
      });
      this.vfx.push({
        kind: 'beam_frost',
        x: mouthX,
        y: mouthY,
        targetX: target.x,
        targetY: target.y,
        size: Math.max(165, Math.hypot(target.x - mouthX, target.y - mouthY) + 25),
        t: 0,
        duration: 0.25,
      });
      const radius = spec.aoeRadius ?? 118;
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= radius) {
          applyStatusToEnemy(e);
          const { dmg } = computeHitDamage(e, damage);
          this.damageEnemy(e, dmg, isAbyss ? 'dark' : 'water', armorPen, true);
        }
      }
      return;
    }

    if (spec.attackStyle === 'sunbloom_ray') {
      audioEngine.playSfx('sfx_chain_lightning', { x: mouthX, playbackRate: 1.28, volume: 0.62, cooldownMs: 55 });
      this.vfx.push({
        kind: 'beam_sunbloom',
        x: mouthX,
        y: mouthY,
        targetX: target.x,
        targetY: target.y,
        color: '#63e26c',
        secondaryColor: '#ffe259',
        size: 10,
        t: 0,
        duration: 0.24,
      });
      this.vfx.push({ kind: 'ring', x: target.x, y: target.y, color: '#9dff73', size: 65, t: 0, duration: 0.28 });
      applyStatusToEnemy(target);
      this.damageEnemy(target, damage, 'nature', armorPen, false);
      return;
    }

    // 2. Chain lightning styles (Light T2, Solar Phoenix, Aurora Prismatic, Eclipse)
    if (
      spec.attackStyle === 'chain_light' ||
      spec.attackStyle === 'solar_chain' ||
      spec.attackStyle === 'aurora_chain' ||
      spec.attackStyle === 'eclipse_chain'
    ) {
      audioEngine.playSfx('sfx_chain_lightning', {
        x: mouthX,
        volume: 0.88,
        playbackRate: spec.attackStyle === 'eclipse_chain' ? 0.84 : spec.attackStyle === 'aurora_chain' ? 1.12 : 1.0,
        pitchJitter: 0.04,
        cooldownMs: 60,
      });
      const totalTargets = spec.chainTargets ?? 4;
      const hitList: Enemy[] = [target];
      const hitIds = new Set<number>([target.id]);
      let curr: Enemy = target;

      for (let j = 1; j < totalTargets; j++) {
        let next: Enemy | null = null;
        let bestD = 265;
        for (const cand of this.enemies) {
          if (hitIds.has(cand.id) || !this.isEnemyAlive(cand)) continue;
          const d = Math.hypot(cand.x - curr.x, cand.y - curr.y);
          if (d < bestD) {
            bestD = d;
            next = cand;
          }
        }
        if (!next) break;
        hitIds.add(next.id);
        hitList.push(next);
        curr = next;
      }

      const pts: Vec2[] = [{ x: mouthX, y: mouthY }, ...hitList.map((e) => ({ x: e.x, y: e.y }))];
      const chainColor =
        spec.attackStyle === 'solar_chain'
          ? '#ffae42'
          : spec.attackStyle === 'aurora_chain'
            ? '#7ef0ff'
            : spec.attackStyle === 'eclipse_chain'
              ? '#d48cff'
              : '#fff280';

      this.vfx.push({
        kind: 'light_chain',
        x: mouthX,
        y: mouthY,
        points: pts,
        color: chainColor,
        size: 9,
        t: 0,
        duration: 0.28,
      });

      hitList.forEach((e, idx) => {
        const falloff = idx === 0 ? 1.0 : spec.attackStyle === 'solar_chain' ? 0.9 : 0.82;
        const { dmg, isCrit } = computeHitDamage(e, damage * falloff);
        applyStatusToEnemy(e);
        this.damageEnemy(e, dmg, spec.primaryElement, armorPen, true);
        if (isCrit) {
          this.addFloatingText('КРИТ ×2!', e.x, e.y - 78, '#ffeb6b', 28);
          this.vfx.push({ kind: 'ring', x: e.x, y: e.y, color: '#d48cff', size: 95, t: 0, duration: 0.3 });
        }
        // Solar Phoenix: fire explosion AoE at EVERY chained point!
        if (spec.attackStyle === 'solar_chain') {
          audioEngine.playSfx('sfx_explosion_impact', { x: e.x, volume: 0.65, cooldownMs: 65 });
          this.vfx.push({ kind: 'explosion_fire', x: e.x, y: e.y, size: 105, t: 0, duration: 0.34 });
          const blastR = spec.aoeRadius ?? 95;
          for (const near of [...this.enemies]) {
            if (near.id !== e.id && this.isEnemyAlive(near) && Math.hypot(near.x - e.x, near.y - e.y) <= blastR) {
              this.damageEnemy(near, Math.round(dmg * 0.5), 'fire', armorPen, false);
            }
          }
        }
      });
      return;
    }

    // 3. Projectile styles: Nature T2 (triple thorn), Dark T2 (abyss orb), Wildfire (spores), Shadowflame (black flame), Nightshade (cursed thorns)
    if (spec.attackStyle === 'triple_thorn') {
      audioEngine.playSfx('sfx_tile_swap', { x: mouthX, volume: 0.55, playbackRate: 1.22, cooldownMs: 55 });
      const candidates = this.enemies
        .filter((e) => this.isEnemyAlive(e) && Math.hypot(e.x - padX, e.y - (padY - 30)) <= spec.range)
        .sort((a, b) => b.pathDist - a.pathDist);
      const t1 = target;
      const t2 = candidates[1] ?? t1;
      const t3 = candidates[2] ?? t1;
      this.spawnT2Projectile(spec, mouthX - 12, mouthY - 8, t1, damage);
      this.spawnT2Projectile(spec, mouthX, mouthY, t2, damage);
      this.spawnT2Projectile(spec, mouthX + 12, mouthY + 8, t3, damage);
      return;
    }

    if (spec.attackStyle === 'dark_orb' || spec.attackStyle === 'shadowflame_bolt') {
      audioEngine.playSfx('sfx_fireball_cast', { x: mouthX, volume: 0.78, playbackRate: 0.82, cooldownMs: 55 });
    } else if (spec.attackStyle === 'wildfire_spores') {
      audioEngine.playSfx('sfx_fireball_cast', { x: mouthX, volume: 0.72, playbackRate: 1.12, cooldownMs: 55 });
    } else {
      audioEngine.playSfx('sfx_tile_swap', { x: mouthX, volume: 0.55, playbackRate: 0.92, cooldownMs: 55 });
    }
    this.spawnT2Projectile(spec, mouthX, mouthY, target, damage);
  }

  private spawnT2Projectile(
    spec: DragonT2Spec,
    sx: number,
    sy: number,
    target: Enemy,
    damage: number
  ): void {
    const dx = target.x - sx;
    const dy = target.y - sy;
    const len = Math.max(1, Math.hypot(dx, dy));
    const speed =
      spec.attackStyle === 'triple_thorn' || spec.attackStyle === 'nightshade_thorn'
        ? 720
        : spec.attackStyle === 'dark_orb' || spec.attackStyle === 'shadowflame_bolt'
          ? 560
          : 620;

    this.projectiles.push({
      id: this.nextId++,
      element: spec.primaryElement,
      secondaryElement: spec.secondaryElement,
      dragonId: spec.id,
      tier: 2,
      x: sx,
      y: sy,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      speed,
      targetId: target.id,
      damage,
      aoeRadius: spec.aoeRadius ?? 0,
      slowDuration: spec.slowDuration ?? 0,
      slowStrength: spec.slowStrength ?? 0.4,
      freezeChance: spec.freezeChance ?? 0,
      freezeDuration: spec.freezeDuration ?? 0,
      burnDps: spec.burnDps ?? 0,
      burnDuration: spec.burnDuration ?? 0,
      poisonDps: spec.poisonDps ?? 0,
      poisonDuration: spec.poisonDuration ?? 0,
      poisonLowHpDouble: Boolean(spec.poisonLowHpDouble),
      wildfireDetonateDamage: spec.wildfireDetonateDamage ?? 0,
      armorPenetration: spec.armorPenetration ?? 0,
      armoredBonusMult: spec.armoredBonusMult ?? 1.0,
      armorMultGolem: spec.bossBonusMult ?? 1.0,
      pullBackDist: spec.pullBackDist ?? 0,
      puddleDuration: spec.puddleDuration ?? 0,
      puddleDps: spec.puddleDps ?? 0,
      puddleRadius: spec.puddleRadius ?? 0,
      critChance: spec.critChance ?? 0,
      critMult: spec.critMult ?? 1.0,
      rotation: Math.atan2(dy, dx),
      life: 2.6,
    });
  }

  private fireGuardianAttack(g: Guardian, sx: number, sy: number, target: Enemy, damage: number): void {
    const mouthOffsetX = 52;
    const mouthX = sx + (g.flipX ? -mouthOffsetX : mouthOffsetX);
    const mouthY = sy;

    if (g.element === 'light') {
      audioEngine.playSfx('sfx_chain_lightning', { x: mouthX, volume: 0.85, pitchJitter: 0.04, cooldownMs: 60 });
      const maxJumps = 2;
      const hitIds = new Set<number>([target.id]);
      const pts: Vec2[] = [{ x: mouthX, y: mouthY }, { x: target.x, y: target.y }];
      this.damageEnemy(target, damage, 'light', 0);

      let curr: Enemy = target;
      for (let j = 0; j < maxJumps; j++) {
        let next: Enemy | null = null;
        let bestD = 240;
        for (const cand of this.enemies) {
          if (hitIds.has(cand.id) || !this.isEnemyAlive(cand)) continue;
          const d = Math.hypot(cand.x - curr.x, cand.y - curr.y);
          if (d < bestD) {
            bestD = d;
            next = cand;
          }
        }
        if (!next) break;
        hitIds.add(next.id);
        pts.push({ x: next.x, y: next.y });
        this.damageEnemy(next, Math.round(damage * 0.78), 'light', 0, false);
        curr = next;
      }

      this.vfx.push({
        kind: 'light_chain',
        x: mouthX,
        y: mouthY,
        points: pts,
        color: '#fff280',
        size: 5,
        t: 0,
        duration: 0.25,
      });
      return;
    }

    // Cast SFX for T1 projectile guardians
    if (g.element === 'fire' || g.element === 'dark') {
      audioEngine.playSfx('sfx_fireball_cast', {
        x: mouthX,
        volume: 0.65,
        playbackRate: g.element === 'dark' ? 0.85 : 1.0,
        cooldownMs: 55,
      });
    } else if (g.element === 'water') {
      audioEngine.playSfx('sfx_water_splash', { x: mouthX, volume: 0.55, cooldownMs: 55 });
    } else if (g.element === 'nature') {
      audioEngine.playSfx('sfx_tile_swap', { x: mouthX, volume: 0.5, playbackRate: 1.18, cooldownMs: 55 });
    }

    this.spawnProjectile(g, mouthX, mouthY, target, damage);
  }

  private spawnProjectile(g: Guardian, sx: number, sy: number, target: Enemy, damage: number): void {
    const dx = target.x - sx;
    const dy = target.y - sy;
    const len = Math.max(1, Math.hypot(dx, dy));
    const speed = g.element === 'nature' ? 680 : g.element === 'dark' ? 540 : 600;

    this.projectiles.push({
      id: this.nextId++,
      element: g.element,
      tier: g.tier,
      x: sx,
      y: sy,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      speed,
      targetId: target.id,
      damage,
      aoeRadius: g.element === 'fire' ? 110 : g.element === 'water' ? 65 : 0,
      slowDuration: g.element === 'water' ? 2.5 : 0,
      slowStrength: 0.4,
      freezeChance: 0,
      freezeDuration: 0,
      burnDps: 0,
      burnDuration: 0,
      poisonDps: g.element === 'nature' ? 8 : 0,
      poisonDuration: g.element === 'nature' ? 3.0 : 0,
      poisonLowHpDouble: false,
      wildfireDetonateDamage: 0,
      armorPenetration: g.element === 'dark' ? 1.0 : 0,
      armoredBonusMult: 1.0,
      armorMultGolem: g.element === 'dark' ? 1.75 : 1.0,
      pullBackDist: 0,
      puddleDuration: 0,
      puddleDps: 0,
      puddleRadius: 0,
      critChance: 0,
      critMult: 1.0,
      rotation: Math.atan2(dy, dx),
      life: 2.5,
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const target = this.enemies.find((e) => e.id === p.targetId && this.isEnemyAlive(e));
      if (target) {
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 28) {
          this.onProjectileHit(p, target);
          this.projectiles.splice(i, 1);
          continue;
        }
        p.vx = (dx / dist) * p.speed;
        p.vy = (dy / dist) * p.speed;
        p.rotation = Math.atan2(dy, dx);
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (!target) {
        const hit = this.enemies.find((e) => this.isEnemyAlive(e) && Math.hypot(e.x - p.x, e.y - p.y) < 30);
        if (hit) {
          this.onProjectileHit(p, hit);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private onProjectileHit(p: Projectile, target: Enemy): void {
    const applyHit = (e: Enemy) => {
      if (p.burnDuration > 0 && p.burnDps > 0) {
        e.burnTimer = Math.max(e.burnTimer, p.burnDuration);
        e.burnDps = Math.max(e.burnDps, p.burnDps);
      }
      if (p.poisonDuration > 0 && p.poisonDps > 0) {
        e.poisonTimer = Math.max(e.poisonTimer, p.poisonDuration);
        e.poisonDps = Math.max(e.poisonDps, p.poisonDps);
        if (p.poisonLowHpDouble) e.poisonLowHpDouble = true;
      }
      if (p.wildfireDetonateDamage > 0) {
        e.wildfireDetonateDamage = Math.max(e.wildfireDetonateDamage, p.wildfireDetonateDamage);
      }
      if (p.slowDuration > 0) {
        e.slowTimer = Math.max(e.slowTimer, p.slowDuration);
        e.slowStrength = Math.max(e.slowStrength, p.slowStrength || 0.4);
      }
      if (p.freezeDuration > 0 && (p.freezeChance <= 0 || Math.random() < p.freezeChance)) {
        e.freezeTimer = Math.max(e.freezeTimer, p.freezeDuration);
      }
      const isGolem = e.kind === 'stone_golem' || e.kind === 'magma_golem';
      let dmg = p.damage;
      if (isGolem && p.armorMultGolem > 1) dmg = Math.round(dmg * p.armorMultGolem);
      if (e.armor > 0 && p.armoredBonusMult > 1) dmg = Math.round(dmg * p.armoredBonusMult);
      this.damageEnemy(e, dmg, p.element, p.armorPenetration, isGolem || p.tier === 2);
    };

    // Shadowflame puddle on impact (fire_dark)
    if (p.puddleDuration > 0 && p.puddleRadius > 0) {
      this.groundPuddles.push({
        x: target.x,
        y: target.y,
        radius: p.puddleRadius,
        dps: p.puddleDps,
        t: 0,
        duration: p.puddleDuration,
        color: '#a24dff',
        secondaryColor: '#ff4838',
      });
    }

    // Wildfire spores (fire_nature): toxic ash AoE cloud
    if (p.dragonId === 'fire_nature') {
      audioEngine.playSfx('sfx_explosion_impact', { x: target.x, volume: 0.78, playbackRate: 1.08, cooldownMs: 55 });
      this.vfx.push({ kind: 'explosion_fire', x: target.x, y: target.y, size: 120, t: 0, duration: 0.4 });
      this.vfx.push({ kind: 'ring', x: target.x, y: target.y, color: '#58df5e', size: p.aoeRadius, t: 0, duration: 0.42 });
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= p.aoeRadius) {
          applyHit(e);
        }
      }
      return;
    }

    if (p.dragonId === 'fire_dark') {
      audioEngine.playSfx('sfx_explosion_impact', { x: target.x, volume: 0.85, playbackRate: 0.82, cooldownMs: 55 });
      this.vfx.push({ kind: 'explosion_fire', x: target.x, y: target.y, size: 110, t: 0, duration: 0.36 });
      this.vfx.push({ kind: 'ring', x: target.x, y: target.y, color: '#a24dff', size: 95, t: 0, duration: 0.36 });
      applyHit(target);
      return;
    }

    if (p.dragonId === 'nature_dark') {
      audioEngine.playSfx('sfx_water_splash', { x: target.x, volume: 0.55, playbackRate: 0.9, cooldownMs: 55 });
      this.vfx.push({ kind: 'ring', x: target.x, y: target.y, color: '#8f4aff', size: 68, t: 0, duration: 0.28 });
      applyHit(target);
      return;
    }

    if (p.element === 'fire') {
      audioEngine.playSfx('sfx_explosion_impact', { x: target.x, volume: 0.78, cooldownMs: 55 });
      this.vfx.push({ kind: 'explosion_fire', x: target.x, y: target.y, size: 115, t: 0, duration: 0.38 });
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= p.aoeRadius) {
          applyHit(e);
        }
      }
    } else if (p.element === 'water') {
      audioEngine.playSfx('sfx_water_splash', { x: target.x, volume: 0.75, cooldownMs: 55 });
      this.vfx.push({ kind: 'splash_water', x: target.x, y: target.y, size: 88, t: 0, duration: 0.35 });
      for (const e of [...this.enemies]) {
        if (this.isEnemyAlive(e) && Math.hypot(e.x - target.x, e.y - target.y) <= p.aoeRadius) {
          applyHit(e);
        }
      }
    } else if (p.element === 'nature') {
      audioEngine.playSfx('sfx_water_splash', { x: target.x, volume: 0.45, playbackRate: 1.25, cooldownMs: 60 });
      applyHit(target);
    } else if (p.element === 'dark') {
      audioEngine.playSfx('sfx_explosion_impact', { x: target.x, volume: 0.7, playbackRate: 0.85, cooldownMs: 55 });
      this.vfx.push({ kind: 'ring', x: target.x, y: target.y, color: '#b05cff', size: 75, t: 0, duration: 0.28 });
      applyHit(target);
    }
  }

  private triggerEnemyDeath(enemy: Enemy, element: ElementType): void {
    enemy.hp = 0;
    enemy.deathTimer = 0.30; // Show slumped/stunned frame 11 for 0.30s before dissolving
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6;
      this.vfx.push({
        kind: 'spark',
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(ang) * 95,
        vy: Math.sin(ang) * 95,
        color: ELEMENT_COLORS[element],
        size: 8,
        t: 0,
        duration: 0.35,
      });
    }

    // Wildfire (fire_nature) secondary explosion when a burning+poisoned enemy dies!
    if (enemy.burnTimer > 0 && enemy.poisonTimer > 0 && enemy.wildfireDetonateDamage > 0) {
      const detDmg = enemy.wildfireDetonateDamage;
      enemy.wildfireDetonateDamage = 0;
      audioEngine.playSfx('sfx_explosion_impact', { x: enemy.x, volume: 0.85, playbackRate: 1.12, cooldownMs: 55 });
      this.vfx.push({ kind: 'explosion_fire', x: enemy.x, y: enemy.y, size: 135, t: 0, duration: 0.42 });
      this.vfx.push({ kind: 'ring', x: enemy.x, y: enemy.y, color: '#6eff66', size: 120, t: 0, duration: 0.38 });
      this.addFloatingText('ВЗРЫВ СПОР!', enemy.x, enemy.y - 72, '#ff8e3b', 28);
      for (const near of [...this.enemies]) {
        if (near.id !== enemy.id && this.isEnemyAlive(near) && Math.hypot(near.x - enemy.x, near.y - enemy.y) <= 120) {
          this.damageEnemy(near, detDmg, 'fire', 0, true);
        }
      }
    }
  }

  private damageEnemy(
    enemy: Enemy,
    rawDamage: number,
    element: ElementType,
    armorPenetration: boolean | number,
    triggerRecoil = false
  ): void {
    if (!this.isEnemyAlive(enemy)) return;
    const pen = typeof armorPenetration === 'boolean' ? (armorPenetration ? 1 : 0) : Math.max(0, Math.min(1, armorPenetration));
    const effectiveArmor = enemy.armor * (1 - pen);
    const effective = Math.max(1, Math.round(rawDamage * (1 - effectiveArmor)));
    enemy.hp -= effective;
    enemy.hitFlash = 0.14;
    if (triggerRecoil || effective >= 45) {
      enemy.hitRecoilTimer = Math.max(enemy.hitRecoilTimer, 0.14);
    }

    this.addFloatingText(
      `-${effective}`,
      enemy.x + (Math.random() - 0.5) * 24,
      enemy.y - 45,
      ELEMENT_COLORS[element],
      24
    );

    if (
      enemy.kind === 'stone_golem' &&
      !enemy.transformed &&
      enemy.hp > 0 &&
      enemy.hp / enemy.maxHp < 0.4
    ) {
      enemy.transformed = true;
      enemy.kind = 'magma_golem';
      enemy.speed *= 1.35;
      enemy.idlePauseTimer = 0.42;
      enemy.bossSlamCooldown = 6.0;
      this.screenShake = Math.max(this.screenShake, 9);
      audioEngine.playSfx('sfx_boss_horn', { x: enemy.x, volume: 1.0, playbackRate: 1.08, cooldownMs: 120 });
      this.vfx.push({ kind: 'explosion_fire', x: enemy.x, y: enemy.y, size: 140, t: 0, duration: 0.45 });
      this.addFloatingText('ENRAGE!', enemy.x, enemy.y - 75, '#ff4d24', 32);
    }

    if (enemy.hp <= 0) {
      this.triggerEnemyDeath(enemy, element);
    }
  }

  private triggerBossSlam(e: Enemy): void {
    e.attackTimer = 0.42;
    this.screenShake = Math.max(this.screenShake, e.kind === 'magma_golem' ? 11 : 7);
    audioEngine.playSfx('sfx_explosion_impact', {
      x: e.x,
      volume: 0.85,
      playbackRate: e.kind === 'magma_golem' ? 0.72 : 0.62,
      cooldownMs: 90,
    });
    this.vfx.push({
      kind: 'ring',
      x: e.x,
      y: e.y,
      color: e.kind === 'magma_golem' ? '#ff6a2b' : '#7ae7ff',
      size: 135,
      t: 0,
      duration: 0.4,
    });

    const blockerPos = this.board.spawnStoneBlocker(6);
    if (blockerPos) {
      this.vfx.push({
        kind: 'ring',
        x: blockerPos.x,
        y: blockerPos.y,
        color: e.kind === 'magma_golem' ? '#ff7d3b' : '#b8a99a',
        size: 85,
        t: 0,
        duration: 0.4,
      });
      this.addFloatingText('SLAM!', e.x, e.y - 110, e.kind === 'magma_golem' ? '#ff6a2b' : '#a8e6ff', 30);
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      // Death dissolve phase (0.30s showing frame 11 before removal)
      if (e.deathTimer > 0) {
        e.deathTimer -= dt;
        if (e.deathTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Base strike animation at the end of the path (frame 9 before removal)
      if (e.attackingBase) {
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.hitRecoilTimer > 0) e.hitRecoilTimer = Math.max(0, e.hitRecoilTimer - dt);
      if (e.slowTimer > 0) {
        e.slowTimer = Math.max(0, e.slowTimer - dt);
        if (e.slowTimer <= 0) e.slowStrength = 0.4;
      }
      if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
      if (e.attackTimer > 0) e.attackTimer = Math.max(0, e.attackTimer - dt);

      // Burn DoT (status_burn_flame)
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.hp -= e.burnDps * dt;
        if (e.hp <= 0) {
          this.triggerEnemyDeath(e, 'fire');
          continue;
        }
        if (e.burnTimer <= 0) e.burnDps = 0;
      }

      // Poison DoT (status_poison_cloud; x2 when Nightshade cursed poison and HP < 50%)
      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt;
        const poisonMult = e.poisonLowHpDouble && e.hp < e.maxHp * 0.5 ? 2.0 : 1.0;
        e.hp -= e.poisonDps * poisonMult * dt;
        if (e.hp <= 0) {
          this.triggerEnemyDeath(e, 'nature');
          continue;
        }
        if (e.poisonTimer <= 0) {
          e.poisonDps = 0;
          e.poisonLowHpDouble = false;
        }
      }

      const isCrowdControlled = e.freezeTimer > 0 || e.stunTimer > 0;

      // Boss idle windup (frame 8) -> ground slam attack (frame 9)
      if (!isCrowdControlled && (e.kind === 'stone_golem' || e.kind === 'magma_golem')) {
        if (e.idlePauseTimer > 0) {
          e.idlePauseTimer -= dt;
          if (e.idlePauseTimer <= 0) {
            e.idlePauseTimer = 0;
            this.triggerBossSlam(e);
          }
          continue;
        }
        if (e.attackTimer <= 0) {
          e.bossSlamCooldown -= dt;
          if (e.bossSlamCooldown <= 0 && e.pathDist > 120 && e.pathDist < this.spline.totalLength - 140) {
            e.idlePauseTimer = 0.45; // short combat-idle pause (frame 8) before slam (frame 9)
            e.bossSlamCooldown = e.kind === 'magma_golem' ? 7.5 : 9.5;
            continue;
          }
        }
      }

      const speedMult =
        isCrowdControlled || e.attackTimer > 0 || e.idlePauseTimer > 0
          ? 0
          : e.slowTimer > 0
            ? Math.max(0.25, 1 - (e.slowStrength || 0.4))
            : 1.0;

      e.pathDist += e.speed * speedMult * dt;
      const walkCycleRate =
        e.kind === 'slime'
          ? 1.25
          : e.kind === 'imp'
            ? 1.65
            : e.kind === 'shield_knight'
              ? 1.15
              : e.kind === 'stone_golem'
                ? 0.8
                : 1.0;
      e.walkPhase += dt * walkCycleRate * speedMult;

      if (e.pathDist >= this.spline.totalLength) {
        e.pathDist = this.spline.totalLength;
        e.attackingBase = true;
        e.attackTimer = 0.34; // display attack frame 9 striking the base
        e.flipX = true;
        this.baseHp = Math.max(0, this.baseHp - e.baseDamage);
        this.screenShake = Math.max(this.screenShake, 10);
        audioEngine.playSfx('sfx_explosion_impact', { x: 110, volume: 0.85, playbackRate: 0.8, cooldownMs: 65 });
        this.addFloatingText(`-${e.baseDamage} HP`, 110, TD_ARENA_HEIGHT - 60, '#ff4444', 34);
        if (this.baseHp <= 0) {
          this.status = 'defeat';
          audioEngine.switchMusic('amb_arena_waterfall', 1.0);
          audioEngine.playSfx('sfx_boss_horn', { x: GAME_WIDTH * 0.5, playbackRate: 0.72, volume: 0.95 });
          return;
        }
        continue;
      }

      const pt = this.spline.getPointAtDistance(e.pathDist);
      e.x = pt.x;
      e.y = pt.y;
      if (pt.dx < -0.05) e.flipX = true;
      else if (pt.dx > 0.05) e.flipX = false;
    }
  }

  private updateVfxAndText(dt: number): void {
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      const v = this.vfx[i];
      v.t += dt;
      if (v.vx) v.x += v.vx * dt;
      if (v.vy) {
        v.y += v.vy * dt;
        if (v.kind === 'shard' || v.kind === 'confetti') v.vy += 260 * dt;
      }
      if (v.rotation !== undefined && v.rotSpeed !== undefined) {
        v.rotation += v.rotSpeed * dt;
      }
      if (v.t >= v.duration) this.vfx.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.t += dt;
      ft.y += ft.vy * dt;
      if (ft.t >= ft.duration) this.floatingTexts.splice(i, 1);
    }
  }

  private spawnFirework(): void {
    const cx = 140 + Math.random() * (GAME_WIDTH - 280);
    const cy = 110 + Math.random() * 440;
    audioEngine.playSfx('sfx_fireworks', { x: cx, volume: 0.8, cooldownMs: 65 });
    this.vfx.push({
      kind: 'firework_burst',
      x: cx,
      y: cy,
      size: 240 + Math.random() * 110,
      t: 0,
      duration: 0.9,
      rotation: Math.random() * Math.PI * 2,
    });
    const colors = ['#ff5e2b', '#36b5ff', '#42d65c', '#ffd94a', '#b05cff', '#ff4fa3'];
    for (let i = 0; i < 10; i++) {
      const ang = (Math.PI * 2 * i) / 10 + Math.random() * 0.2;
      const spd = 110 + Math.random() * 180;
      this.vfx.push({
        kind: 'confetti',
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 80,
        color: colors[i % colors.length],
        size: 11 + Math.random() * 5,
        t: 0,
        duration: 1.2,
        rotation: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 12,
      });
    }
  }

  private addFloatingText(text: string, x: number, y: number, color: string, size = 28): void {
    this.floatingTexts.push({
      text,
      x,
      y,
      vy: -55,
      color,
      size,
      t: 0,
      duration: 0.85,
    });
  }

  // ==================== INPUT ====================
  private toGameCoords(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * GAME_WIDTH,
      y: ((clientY - rect.top) / rect.height) * GAME_HEIGHT,
    };
  }

  private hitRect(p: Vec2, r: Rect): boolean {
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  private setupInput(): void {
    const unlockAudio = () => audioEngine.unlock();
    this.canvas.addEventListener('touchstart', unlockAudio, { passive: true });

    this.canvas.addEventListener('pointerdown', (e) => {
      audioEngine.unlock();
      this.idleTimer = 0;
      const p = this.toGameCoords(e.clientX, e.clientY);

      // 1. Dragon Book Encyclopedia overlay
      if (this.dragonBookOpen) {
        if (this.hitRect(p, this.bookCloseBtnRect)) {
          this.dragonBookOpen = false;
          audioEngine.playSfx('sfx_tile_swap', { x: p.x });
          if (this.dragonBookOpenedFromPause) {
            this.status = 'paused';
          }
          return;
        }
        for (const item of this.bookCardRects) {
          if (this.hitRect(p, item.rect)) {
            this.dragonBookSelectedId = item.id;
            audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.12 });
            return;
          }
        }
        return;
      }

      if (this.status === 'paused') {
        if (this.hitRect(p, this.modalPrimaryBtnRect)) {
          this.status = 'playing';
          audioEngine.playSfx('sfx_tile_swap', { x: p.x });
          audioEngine.switchMusic(this.bossMusicActive ? 'bgm_boss_loop' : 'amb_arena_loop', 0.8);
        } else if (this.hitRect(p, this.modalSecondaryBtnRect)) {
          audioEngine.playSfx('sfx_tile_swap', { x: p.x });
          this.resetGame();
        } else if (this.hitRect(p, this.modalBookBtnRect)) {
          audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.1 });
          this.dragonBookOpen = true;
          this.dragonBookOpenedFromPause = true;
        } else if (this.hitRect(p, this.modalMusicBtnRect)) {
          audioEngine.setMusicEnabled(!audioEngine.musicEnabled);
          audioEngine.playSfx('sfx_tile_swap', { x: p.x });
        } else if (this.hitRect(p, this.modalSfxBtnRect)) {
          const next = !audioEngine.sfxEnabled;
          audioEngine.setSfxEnabled(next);
          if (next) audioEngine.playSfx('sfx_tile_swap', { x: p.x });
        }
        return;
      }

      if (this.status === 'victory' || this.status === 'defeat') {
        if (this.hitRect(p, this.modalPrimaryBtnRect)) {
          audioEngine.playSfx('sfx_tile_swap', { x: p.x });
          this.resetGame();
        }
        return;
      }

      if (this.hitRect(p, this.pauseBtnRect)) {
        this.selectedGuardianId = null;
        this.status = 'paused';
        audioEngine.playSfx('sfx_guardian_drag', { x: p.x, volume: 0.7 });
        audioEngine.switchMusic('amb_arena_waterfall', 0.8);
        return;
      }

      if (this.hitRect(p, this.bookBtnRect)) {
        this.selectedGuardianId = null;
        this.dragonBookOpen = true;
        this.dragonBookOpenedFromPause = false;
        audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.12 });
        return;
      }

      if (this.hitRect(p, this.speedBtnRect)) {
        this.timeScale = this.timeScale === 1 ? 2 : 1;
        audioEngine.playSfx('sfx_tile_swap', {
          x: p.x,
          playbackRate: this.timeScale === 2 ? 1.15 : 0.95,
        });
        return;
      }

      // Guardian Inspector panel clicks (rendered over top of board when a guardian is selected)
      if (this.selectedGuardianId !== null) {
        const selG = this.guardians.find((g) => g.id === this.selectedGuardianId && g.state === 'active');
        if (!selG) {
          this.selectedGuardianId = null;
        } else if (this.hitRect(p, this.inspectorRect)) {
          if (this.hitRect(p, this.inspectorDismissBtnRect)) {
            this.dismissGuardian(selG);
            return;
          }
          if (this.hitRect(p, this.inspectorCloseBtnRect)) {
            this.selectedGuardianId = null;
            audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 0.9 });
            return;
          }
          return;
        }
      }

      if (p.y < TD_ARENA_HEIGHT) {
        for (const g of this.guardians) {
          if (g.state !== 'active') continue;
          const pos = this.getPedestalPos(g.padIndex);
          if (Math.hypot(p.x - pos.x, p.y - (pos.y - 35)) < 78) {
            this.draggingGuardian = {
              guardian: g,
              startX: p.x,
              startY: p.y,
              x: p.x,
              y: p.y,
              moved: false,
            };
            audioEngine.playSfx('sfx_guardian_drag', { x: pos.x, volume: 0.85, cooldownMs: 55 });
            return;
          }
        }
        // Clicked empty arena space -> close inspector
        this.selectedGuardianId = null;
        return;
      }

      // Clicking board closes inspector and interacts with Match-3
      this.selectedGuardianId = null;
      if (p.y >= BOARD_Y) {
        const hit = this.board.hitTest(p.x, p.y);
        if (!hit) {
          this.board.selected = null;
          return;
        }
        const cell = this.board.grid[hit.row][hit.col];
        if (!cell || cell.kind === 'stone') {
          this.board.selected = null;
          return;
        }

        if (this.board.selected) {
          const prev = this.board.selected;
          if (prev.row === hit.row && prev.col === hit.col) {
            this.board.selected = null;
            return;
          }
          if (Math.abs(prev.row - hit.row) + Math.abs(prev.col - hit.col) === 1) {
            this.board.trySwap(prev, hit);
            this.dragBoardStart = null;
            return;
          }
        }

        this.board.selected = hit;
        this.dragBoardStart = { row: hit.row, col: hit.col, x: p.x, y: p.y };
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.status !== 'playing' || this.dragonBookOpen) return;
      const p = this.toGameCoords(e.clientX, e.clientY);

      if (this.draggingGuardian) {
        this.draggingGuardian.x = p.x;
        this.draggingGuardian.y = p.y;
        if (
          !this.draggingGuardian.moved &&
          Math.hypot(p.x - this.draggingGuardian.startX, p.y - this.draggingGuardian.startY) > 14
        ) {
          this.draggingGuardian.moved = true;
          this.selectedGuardianId = null;
        }
        return;
      }

      if (this.dragBoardStart && this.board.state === 'idle') {
        const dx = p.x - this.dragBoardStart.x;
        const dy = p.y - this.dragBoardStart.y;
        const thresh = 28;
        if (Math.abs(dx) > thresh || Math.abs(dy) > thresh) {
          let tr = this.dragBoardStart.row;
          let tc = this.dragBoardStart.col;
          if (Math.abs(dx) > Math.abs(dy)) {
            tc += dx > 0 ? 1 : -1;
          } else {
            tr += dy > 0 ? 1 : -1;
          }
          this.board.trySwap(
            { row: this.dragBoardStart.row, col: this.dragBoardStart.col },
            { row: tr, col: tc }
          );
          this.dragBoardStart = null;
        }
      }
    });

    const endDrag = (e: PointerEvent) => {
      if (this.draggingGuardian) {
        const p = this.toGameCoords(e.clientX, e.clientY);
        const dragState = this.draggingGuardian;
        const dragged = dragState.guardian;
        this.draggingGuardian = null;

        if (!dragState.moved) {
          // Clean tap on guardian: click-merge if a compatible guardian was already selected, else inspect/select
          if (this.selectedGuardianId !== null && this.selectedGuardianId !== dragged.id) {
            const prevSel = this.guardians.find(
              (g) => g.id === this.selectedGuardianId && g.state === 'active'
            );
            if (prevSel && this.canMergeGuardians(prevSel, dragged)) {
              this.executeGuardianMerge(prevSel, dragged);
              this.dragBoardStart = null;
              return;
            }
          }
          this.selectedGuardianId = this.selectedGuardianId === dragged.id ? null : dragged.id;
          audioEngine.playSfx('sfx_tile_swap', { x: p.x, playbackRate: 1.08 });
          this.dragBoardStart = null;
          return;
        }

        // Drag-and-drop onto target pedestal
        let targetPad = -1;
        let bestD = 108;
        for (let i = 0; i < 6; i++) {
          const padPos = this.getPedestalPos(i);
          const d = Math.hypot(p.x - padPos.x, p.y - (padPos.y - 25));
          if (d < bestD) {
            bestD = d;
            targetPad = i;
          }
        }

        if (targetPad !== -1 && targetPad !== dragged.padIndex) {
          const padMerging = this.activeMergeAnimations.some((m) => m.padIndex === targetPad);
          const occupant = this.guardians.find((g) => g.padIndex === targetPad);
          const targetPos = this.getPedestalPos(targetPad);
          if (padMerging) {
            audioEngine.playSfx('sfx_tile_swap', { x: targetPos.x, playbackRate: 0.78 });
          } else if (!occupant) {
            dragged.padIndex = targetPad;
            audioEngine.playSfx('sfx_guardian_place', { x: targetPos.x, volume: 0.9, cooldownMs: 55 });
          } else if (this.canMergeGuardians(dragged, occupant)) {
            this.executeGuardianMerge(dragged, occupant);
          } else {
            audioEngine.playSfx('sfx_tile_swap', { x: targetPos.x, playbackRate: 0.78 });
          }
        }
      }
      this.dragBoardStart = null;
    };

    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  // ==================== RENDERING ====================
  private drawSprite(
    sprite: SpriteAsset,
    x: number,
    y: number,
    targetW: number,
    targetH: number,
    anchorX = 0.5,
    anchorY = 0.5,
    flipX = false,
    rotation = 0,
    scaleX = 1,
    scaleY = 1
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    if (rotation !== 0) ctx.rotate(rotation);
    ctx.scale((flipX ? -1 : 1) * scaleX, scaleY);
    ctx.drawImage(sprite.canvas, -targetW * anchorX, -targetH * anchorY, targetW, targetH);
    ctx.restore();
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    ctx.save();
    if (this.screenShake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * this.screenShake,
        (Math.random() - 0.5) * this.screenShake
      );
    }

    ctx.drawImage(this.assets.arenaBgFull, 0, 0, GAME_WIDTH, GAME_HEIGHT);

    this.renderTDArena();
    this.renderHUD();
    this.renderMatch3Board();
    this.renderManaOrbs();
    this.renderVfxAndFloatingText();
    this.renderIdleHint();

    ctx.restore();

    if (this.status === 'playing' && !this.dragonBookOpen && this.selectedGuardianId !== null) {
      this.renderGuardianInspector();
    }

    if (this.dragonBookOpen) this.renderDragonBookModal();
    else if (this.status === 'paused') this.renderPauseModal();
    else if (this.status === 'victory') this.renderVictoryModal();
    else if (this.status === 'defeat') this.renderDefeatModal();
  }

  private renderTDArena(): void {
    const ctx = this.ctx;

    const logoW = 248;
    const logoH = (this.assets.gameLogo.height / this.assets.gameLogo.width) * logoW;
    ctx.drawImage(this.assets.gameLogo, 22, 16, logoW, logoH);

    // Compact "Книга Драконов" button beside Pause
    this.renderCompactBookButton();

    this.drawSprite(
      this.assets.btnPause,
      this.pauseBtnRect.x + this.pauseBtnRect.w * 0.5,
      this.pauseBtnRect.y + this.pauseBtnRect.h * 0.5,
      this.pauseBtnRect.w,
      this.pauseBtnRect.h
    );

    // Ground puddles (Shadowflame burning pools) drawn underneath characters
    for (const p of this.groundPuddles) {
      const ratio = Math.min(1, p.t / p.duration);
      const alpha = ratio > 0.78 ? (1 - ratio) / 0.22 : Math.min(1, p.t / 0.2);
      const pulse = 1 + Math.sin(this.totalTime * 11 + p.x) * 0.06;
      ctx.save();
      ctx.globalAlpha = 0.72 * alpha;
      const grad = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, p.radius * pulse);
      grad.addColorStop(0, 'rgba(255, 86, 56, 0.92)');
      grad.addColorStop(0.52, 'rgba(155, 58, 255, 0.78)');
      grad.addColorStop(1, 'rgba(55, 10, 95, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.radius * pulse, p.radius * 0.55 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Pedestal merge / move highlights when dragging OR selecting a guardian
    const activeSource =
      this.draggingGuardian && this.draggingGuardian.moved
        ? this.draggingGuardian.guardian
        : this.selectedGuardianId !== null
          ? this.guardians.find((g) => g.id === this.selectedGuardianId && g.state === 'active') ?? null
          : null;

    let hoveredMergeTarget: { padIndex: number; occupant: Guardian } | null = null;
    if (this.draggingGuardian && this.draggingGuardian.moved) {
      let bestD = 108;
      for (let i = 0; i < 6; i++) {
        if (i === this.draggingGuardian.guardian.padIndex) continue;
        const padPos = this.getPedestalPos(i);
        const d = Math.hypot(this.draggingGuardian.x - padPos.x, this.draggingGuardian.y - (padPos.y - 25));
        if (d < bestD) {
          const occ = this.guardians.find((g) => g.padIndex === i);
          if (occ && this.canMergeGuardians(this.draggingGuardian.guardian, occ)) {
            bestD = d;
            hoveredMergeTarget = { padIndex: i, occupant: occ };
          }
        }
      }
    }

    if (activeSource) {
      const pulse = 1 + Math.sin(this.totalTime * 7) * 0.06;
      for (let i = 0; i < 6; i++) {
        if (i === activeSource.padIndex) continue;
        if (this.activeMergeAnimations.some((m) => m.padIndex === i)) continue;
        const occ = this.guardians.find((g) => g.padIndex === i);
        const pos = this.getPedestalPos(i);
        const isMergeable = occ ? this.canMergeGuardians(activeSource, occ) : false;
        const isEmptyMove = !occ && Boolean(this.draggingGuardian?.moved);

        if (isMergeable || isEmptyMove) {
          const isHovered = hoveredMergeTarget?.padIndex === i;
          ctx.save();
          if (isMergeable) {
            const grad = ctx.createLinearGradient(pos.x - 62, pos.y, pos.x + 62, pos.y);
            grad.addColorStop(0, '#5eff88');
            grad.addColorStop(0.5, '#ffe55c');
            grad.addColorStop(1, '#5eff88');
            ctx.strokeStyle = grad;
            ctx.lineWidth = isHovered ? 7 : 5;
            ctx.shadowColor = '#ffe55c';
            ctx.shadowBlur = isHovered ? 20 : 10;
          } else {
            ctx.strokeStyle = '#73ff9d';
            ctx.lineWidth = 4;
          }
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y + 4, 62 * pulse, 30 * pulse, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    const renderables: { y: number; draw: () => void }[] = [];

    // Empty hatched egg shells (frames 10..11) lingering on pedestals for 0.45s while fading out
    for (const v of this.vfx) {
      if (v.kind === 'egg_shell_fade' && v.element) {
        const el = v.element;
        const p = Math.max(0, Math.min(1, v.t / v.duration));
        renderables.push({
          y: v.y - 1,
          draw: () => {
            const eggFrames = this.getEggAnimFrames(el);
            if (!eggFrames || eggFrames.length !== 12) return;
            const shellIdx = p < 0.5 ? 10 : 11;
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - p);
            this.drawGridFrame(eggFrames[shellIdx], v.x, v.y + 6, v.size, false);
            ctx.restore();
          },
        });
      }
    }

    // Active 18-frame pedestal merge animations (1.35s)
    for (const m of this.activeMergeAnimations) {
      renderables.push({
        y: m.y + 1,
        draw: () => this.renderMergeAnimation(m),
      });
    }

    for (const g of this.guardians) {
      const isDragged = this.draggingGuardian?.guardian.id === g.id && this.draggingGuardian.moved;
      const pos = isDragged
        ? { x: this.draggingGuardian!.x, y: this.draggingGuardian!.y + 30 }
        : this.getPedestalPos(g.padIndex);

      renderables.push({
        y: isDragged ? 9999 : pos.y,
        draw: () => this.renderGuardian(g, pos.x, pos.y),
      });
    }

    for (const e of this.enemies) {
      renderables.push({
        y: e.y,
        draw: () => this.renderEnemy(e),
      });
    }

    renderables.sort((a, b) => a.y - b.y);
    for (const r of renderables) r.draw();

    for (const p of this.projectiles) {
      const spr = this.assets.projectiles[p.element];
      const size = p.tier === 2 ? 66 : 50;
      const aspect = spr.width / spr.height;
      this.drawSprite(spr, p.x, p.y, size * aspect, size, 0.5, 0.5, false, p.rotation);
      // Secondary elemental rim glow for hybrid projectiles
      if (p.secondaryElement) {
        ctx.save();
        ctx.strokeStyle = ELEMENT_COLORS[p.secondaryElement];
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Mini-preview banner above hovered merge target
    if (hoveredMergeTarget && this.draggingGuardian) {
      const dg = this.draggingGuardian.guardian;
      const occ = hoveredMergeTarget.occupant;
      const pos = this.getPedestalPos(hoveredMergeTarget.padIndex);
      let previewText: string;
      let accentColor = '#ffe55c';
      if (dg.tier === 1 && occ.tier === 1) {
        previewText = getMergePreviewText(dg.element, occ.element);
        accentColor = getDragonByMergePair(dg.element, occ.element).color;
      } else {
        const spec = this.getGuardianT2Spec(occ)!;
        const nextStars = Math.max(dg.stars, occ.stars) + 1;
        previewText = `${spec.nameRu} T2${'★'.repeat(Math.min(3, nextStars))} (+50% ур.)`;
        accentColor = '#ffe55c';
      }
      this.renderMergePreviewPill(previewText, pos.x, pos.y - 148, accentColor);
    }
  }

  private renderCompactBookButton(): void {
    const ctx = this.ctx;
    const r = this.bookBtnRect;
    ctx.save();
    const grad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    grad.addColorStop(0, '#6a4124');
    grad.addColorStop(1, '#361f10');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#e8b959';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 20);
    ctx.fill();
    ctx.stroke();

    // Small open book glyph
    const cx = r.x + r.w * 0.5;
    const cy = r.y + r.h * 0.44;
    ctx.fillStyle = '#fff1cc';
    ctx.strokeStyle = '#5a3312';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 16);
    ctx.lineTo(cx - 24, cy - 22);
    ctx.lineTo(cx - 24, cy + 12);
    ctx.lineTo(cx, cy + 18);
    ctx.lineTo(cx + 24, cy + 12);
    ctx.lineTo(cx + 24, cy - 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - 16);
    ctx.lineTo(cx, cy + 18);
    ctx.stroke();

    this.drawOutlinedText('КНИГА', cx, r.y + r.h - 10, '#ffe49e', 17, 'center');
    ctx.restore();
  }

  private renderMergePreviewPill(text: string, x: number, y: number, accentColor: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = '900 24px Nunito, sans-serif';
    const tw = ctx.measureText(text).width;
    const padX = 22;
    const w = Math.min(GAME_WIDTH - 40, tw + padX * 2);
    const h = 48;
    const px = Math.max(20, Math.min(GAME_WIDTH - 20 - w, x - w * 0.5));
    const py = Math.max(24, y - h * 0.5);

    ctx.fillStyle = 'rgba(20, 14, 10, 0.92)';
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(px, py, w, h, 14);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText(text, px + w * 0.5, py + 32, '#fff5d1', 23, 'center');
    ctx.restore();
  }

  private renderMergeAnimation(m: MergeVfxEntity): void {
    const ctx = this.ctx;
    const frames = this.assets.mergesAnim[m.mergeKey];
    if (!frames || frames.length === 0) return;

    const progress = Math.max(0, Math.min(0.9999, m.t / m.duration));
    const frameIdx = Math.min(frames.length - 1, Math.floor(progress * 18));

    // Scale curve:
    // Frames 0..5 (Row 1): Yin-Yang swirl smoothly scales 0.95 -> 1.15
    // Frames 6..8 (early Row 2): peak flash & shell shatter (1.15 -> 1.04)
    // Frames 9..12 (late Row 2): elastic landing bounce on pedestal
    // Frames 13..17 (Row 3): triumphant roar settling into T2 base stance (1.0)
    let scale = 1.0;
    let scaleY = 1.0;
    if (frameIdx <= 5) {
      scale = 0.95 + (frameIdx / 5) * 0.2;
      scaleY = scale;
    } else if (frameIdx <= 8) {
      scale = 1.15 - ((frameIdx - 6) / 3) * 0.11;
      scaleY = scale;
    } else if (frameIdx === 11 || frameIdx === 12) {
      // Subtle elastic landing squash-stretch
      scale = frameIdx === 11 ? 1.06 : 0.98;
      scaleY = frameIdx === 11 ? 0.93 : 1.03;
    }

    // Golden/elemental base aura expanding under the merging pair
    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.4 + progress * 0.6);
    const auraScale = 0.8 + Math.min(1, progress * 1.4) * 0.35;
    this.drawSprite(this.assets.auraGold, m.x, m.y + 6, 148 * auraScale, 74 * auraScale, 0.5, 0.5);
    ctx.restore();

    // Draw the 6x3 merge animation frame using consistent anchor (0.5, 0.88)
    this.drawGridFrame(frames[frameIdx], m.x, m.y + 16, 212, false, 0, scale, scaleY);
  }

  /**
   * Draws a trimmed grid frame using its fixed cell-space baseline anchor,
   * keeping feet, paws, and egg bases locked solidly to the path/pedestal without vertical jitter.
   */
  private drawGridFrame(
    spr: SpriteAsset,
    x: number,
    y: number,
    targetCellH: number,
    flipX = false,
    rotation = 0,
    scaleX = 1,
    scaleY = 1
  ): void {
    const refCellH = spr.sourceHeight ?? 584;
    const unitScale = targetCellH / refCellH;
    const drawW = spr.width * unitScale;
    const drawH = spr.height * unitScale;
    const anchorX = spr.anchorX ?? 0.5;
    const anchorY = spr.anchorY ?? 0.9;
    this.drawSprite(spr, x, y, drawW, drawH, anchorX, anchorY, flipX, rotation, scaleX, scaleY);
  }

  private drawGuardianT1Sprite(
    spr: SpriteAsset,
    x: number,
    y: number,
    flipX: boolean,
    scaleX = 1,
    scaleY = 1
  ): void {
    // Dragon paws sit at ~0.83 of the 4x3 cell height while baseline anchor is at 0.90;
    // offsetting +12px places paws squarely on the pedestal surface across all 12 frames.
    this.drawGridFrame(spr, x, y + 12, 172, flipX, 0, scaleX, scaleY);
  }

  private drawGuardianT2Sprite(
    spr: SpriteAsset,
    x: number,
    y: number,
    flipX: boolean,
    scaleX = 1,
    scaleY = 1
  ): void {
    // 6x3 T2 dragons use baseline anchor (0.5, 0.88) and sit slightly larger than T1 hatchlings
    this.drawGridFrame(spr, x, y + 16, 206, flipX, 0, scaleX, scaleY);
  }

  private getT2AnimFrameIndex(g: Guardian): number {
    if (this.status === 'victory') {
      const victorySeq = [7, 8, 12, 14];
      const hopProgress = (((g.victoryJumpPhase % Math.PI) + Math.PI) % Math.PI) / Math.PI;
      return victorySeq[Math.min(victorySeq.length - 1, Math.floor(hopProgress * victorySeq.length))];
    }

    if (g.attackAnimTimer > 0) {
      const antDur = g.t2AnticipationDur ?? 0.26;
      const actDur = g.t2AttackDur ?? 0.36;
      const recDur = g.t2RecoverDur ?? 0.28;
      const totalDur = g.attackAnimDuration > 0 ? g.attackAnimDuration : antDur + actDur + recDur;
      const elapsed = Math.max(0, totalDur - g.attackAnimTimer);

      if (elapsed < antDur) {
        // Anticipation: frames 6..9 (0.26s)
        const p = Math.min(0.9999, elapsed / Math.max(0.01, antDur));
        return 6 + Math.floor(p * 4);
      }
      if (elapsed < antDur + actDur) {
        // Active attack / breath: frames 10..13 (0.36s)
        const p = Math.min(0.9999, (elapsed - antDur) / Math.max(0.01, actDur));
        return 10 + Math.floor(p * 4);
      }
      // Recover: frames 14..17 (0.28s)
      const p = Math.min(0.9999, (elapsed - antDur - actDur) / Math.max(0.01, recDur));
      return 14 + Math.floor(p * 4);
    }

    if (g.blinkRemaining > 0) {
      // Frame 5: live eye blink every 3.5-5.0s
      return 5;
    }

    // Idle breathing loop: 0 -> 1 -> 2 -> 3 -> 4 -> 1 at 7 FPS
    const idleSeq = [0, 1, 2, 3, 4, 1];
    return idleSeq[Math.floor(g.idlePhase * 7) % idleSeq.length];
  }

  private renderGuardian(g: Guardian, x: number, y: number): void {
    const ctx = this.ctx;
    const animT1 = this.assets.guardiansT1Anim[g.element];
    const hasT1Anim = g.tier === 1 && animT1 && animT1.length === 12;
    const eggFrames = this.getEggAnimFrames(g.element);
    const hasEggAnim = eggFrames && eggFrames.length === 12;

    if (g.state === 'egg') {
      if (hasEggAnim) {
        const elapsed = Math.max(0, 0.75 - g.stateTimer);
        let fIdx: number;
        if (elapsed < 0.20) {
          fIdx = elapsed < 0.10 ? 0 : 1;
        } else {
          const crackP = Math.min(0.9999, (elapsed - 0.20) / 0.55);
          fIdx = 2 + Math.floor(crackP * 6);
        }
        ctx.save();
        if (elapsed < 0.07) {
          ctx.globalAlpha = Math.max(0.15, elapsed / 0.07);
        }
        this.drawGridFrame(eggFrames[fIdx], x, y + 6, 162, false);
        ctx.restore();
      } else {
        const wobble = Math.sin(this.totalTime * 20) * 0.08;
        const spr = this.assets.eggGlowing;
        const h = 112;
        const w = (spr.width / spr.height) * h;
        this.drawSprite(spr, x, y, w, h, 0.5, 0.75, false, wobble);
      }
      return;
    }

    if (g.state === 'hatching') {
      const p = Math.max(0, Math.min(1, 1 - g.stateTimer / 0.24));
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p * 0.65);
      const glowSize = 195 + p * 85;
      this.drawSprite(this.assets.vfxHatchGlow, x, y - 34, glowSize, glowSize);
      ctx.restore();

      if (hasEggAnim) {
        const shellIdx = p < 0.5 ? 8 : 9;
        this.drawGridFrame(eggFrames[shellIdx], x, y + 6, 162, false);
      } else {
        const sprShell = this.assets.eggHatched;
        const sh = 115;
        const sw = (sprShell.width / sprShell.height) * sh;
        this.drawSprite(sprShell, x, y, sw, sh, 0.5, 0.75, false, 0, 1.1, 1.1);
      }

      const popY = y - Math.sin(p * Math.PI) * 58;
      const popScale = 0.54 + p * 0.46;

      if (hasT1Anim) {
        const hatchSeq = [4, 6, 7, 0];
        const fIdx = hatchSeq[Math.min(hatchSeq.length - 1, Math.floor(p * hatchSeq.length))];
        this.drawGuardianT1Sprite(animT1[fIdx], x, popY, g.flipX, popScale, popScale);
      } else {
        const sprDragon = this.assets.guardiansT1[g.element];
        const dh = 120;
        const dw = (sprDragon.width / sprDragon.height) * dh;
        this.drawSprite(sprDragon, x, popY, dw, dh, 0.5, 0.75, false, 0, popScale, popScale);
      }
      return;
    }

    const t2Spec = this.getGuardianT2Spec(g);
    const showGoldAura = g.tier === 2 && (g.stars > 0 || Boolean(t2Spec?.hasGoldAura) || !t2Spec?.isHybrid);
    const aura = showGoldAura ? this.assets.auraGold : this.assets.auraGreen;
    const auraScale = g.stars > 0 || t2Spec?.hasGoldAura ? 1.16 : 1.0;
    this.drawSprite(aura, x, y + 6, 132 * auraScale, 66 * auraScale, 0.5, 0.5);

    // Selected indicator ring
    if (this.selectedGuardianId === g.id) {
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(x, y + 6, 66, 32, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const isAttacking = g.attackAnimTimer > 0;
    const recoilScale = 1 + g.recoil * 0.05;
    const jumpY =
      this.status === 'victory' ? Math.abs(Math.sin(g.victoryJumpPhase)) * -26 : 0;

    const baseH = g.tier === 1 ? 124 : 162;

    if (g.tier === 2) {
      const dragonId: DragonT2Id = g.dragonId ?? g.element;
      const animT2 = this.assets.dragonsT2Anim[dragonId];
      if (animT2 && animT2.length === 18) {
        const fIdx = this.getT2AnimFrameIndex(g);
        this.drawGuardianT2Sprite(
          animT2[fIdx],
          x,
          y + jumpY,
          g.flipX,
          recoilScale,
          recoilScale
        );
      } else {
        const spr = isAttacking ? this.assets.guardiansT2Atk[g.element] : this.assets.guardiansT2[g.element];
        const baseW = (spr.width / spr.height) * baseH;
        this.drawSprite(spr, x, y + jumpY, baseW, baseH, 0.5, 0.75, g.flipX, 0, recoilScale, recoilScale);
      }
    } else if (hasT1Anim) {
      let fIdx = 0;
      if (this.status === 'victory') {
        const victorySeq = [5, 6, 7, 2];
        const hopProgress = (((g.victoryJumpPhase % Math.PI) + Math.PI) % Math.PI) / Math.PI;
        fIdx = victorySeq[Math.min(victorySeq.length - 1, Math.floor(hopProgress * victorySeq.length))];
      } else if (isAttacking) {
        const atkSeq = [4, 5, 6, 7, 8, 9, 10, 11];
        const dur = g.attackAnimDuration > 0 ? g.attackAnimDuration : 0.48;
        const atkProgress = Math.max(0, Math.min(0.9999, 1 - g.attackAnimTimer / dur));
        fIdx = atkSeq[Math.floor(atkProgress * atkSeq.length)];
      } else if (g.blinkRemaining > 0) {
        fIdx = 3;
      } else {
        const idleSeq = [0, 1, 2, 1];
        fIdx = idleSeq[Math.floor(g.idlePhase * 6) % idleSeq.length];
      }

      this.drawGuardianT1Sprite(
        animT1[fIdx],
        x,
        y + jumpY,
        g.flipX,
        recoilScale,
        recoilScale
      );
    } else {
      const breathe = 1 + Math.sin(g.idlePhase * 3.2) * 0.025;
      const spr = isAttacking ? this.assets.guardiansT1Atk[g.element] : this.assets.guardiansT1[g.element];
      const baseW = (spr.width / spr.height) * baseH;
      this.drawSprite(
        spr,
        x,
        y + jumpY,
        baseW,
        baseH,
        0.5,
        0.75,
        g.flipX,
        0,
        recoilScale,
        breathe * recoilScale
      );
    }

    // Cooldown bar (dual-color gradient for hybrid T2s!)
    const stats = this.getGuardianCombatStats(g);
    const haste = this.getNeighborHasteMult(g);
    const effectiveCd = stats.cooldown / haste;
    const cdRatio = Math.max(0, Math.min(1, 1 - g.attackCooldown / effectiveCd));
    const barW = 76;
    const barX = x - barW * 0.5;
    const barY = y + 24;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(barX, barY, barW, 8);
    if (g.secondaryElement) {
      const barGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
      barGrad.addColorStop(0, ELEMENT_COLORS[g.element]);
      barGrad.addColorStop(1, ELEMENT_COLORS[g.secondaryElement]);
      ctx.fillStyle = barGrad;
    } else {
      ctx.fillStyle = ELEMENT_COLORS[g.element];
    }
    ctx.fillRect(barX + 1, barY + 1, (barW - 2) * cdRatio, 6);

    // Dual-element mini dots beside cooldown bar for hybrid T2s
    if (g.tier === 2 && g.secondaryElement) {
      ctx.save();
      ctx.fillStyle = ELEMENT_COLORS[g.element];
      ctx.strokeStyle = '#1b1109';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(barX - 8, barY + 4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = ELEMENT_COLORS[g.secondaryElement];
      ctx.beginPath();
      ctx.arc(barX + barW + 8, barY + 4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Crown + Stars badge above T2★ dragons
    if (g.tier === 2 && g.stars > 0) {
      ctx.save();
      ctx.font = '900 24px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#3a1f00';
      ctx.lineWidth = 5;
      const txt = `👑 ${'★'.repeat(Math.min(3, g.stars))}`;
      ctx.strokeText(txt, x, y - baseH * 0.84);
      ctx.fillStyle = '#ffe055';
      ctx.fillText(txt, x, y - baseH * 0.84);
      ctx.restore();
    }
  }

  private renderEnemy(e: Enemy): void {
    const ctx = this.ctx;
    const frames = this.getEnemyAnimFrames(e.kind);
    const hasAnim12 = frames && frames.length === 12;

    const targetCellH =
      e.kind === 'slime'
        ? 122
        : e.kind === 'imp'
          ? 148
          : e.kind === 'shield_knight'
            ? 132
            : e.kind === 'stone_golem'
              ? 178
              : 186;

    const hpBarOffsetH =
      e.kind === 'slime'
        ? 82
        : e.kind === 'imp'
          ? 94
          : e.kind === 'shield_knight'
            ? 112
            : 152;

    const fadeAlpha =
      e.deathTimer > 0
        ? Math.max(0, Math.min(1, e.deathTimer / 0.30))
        : e.attackingBase && e.attackTimer < 0.12
          ? Math.max(0, e.attackTimer / 0.12)
          : 1;

    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    if (e.freezeTimer > 0) {
      ctx.filter = 'hue-rotate(175deg) brightness(1.25) saturate(1.2)';
    } else if (e.slowTimer > 0) {
      ctx.filter = 'hue-rotate(155deg) saturate(1.35)';
    } else if (e.hitFlash > 0) {
      ctx.filter = 'brightness(1.75)';
    }

    if (hasAnim12) {
      let frameIdx: number;
      if (e.deathTimer > 0 || e.freezeTimer > 0 || e.stunTimer > 0) {
        frameIdx = 11; // stunned / frozen / dying slump
      } else if (e.hitRecoilTimer > 0) {
        frameIdx = 10; // heavy hit / bomb / ultimate recoil
      } else if (e.attackTimer > 0) {
        frameIdx = 9; // base strike or golem ground slam
      } else if (e.idlePauseTimer > 0) {
        frameIdx = 8; // boss combat idle stance before slam
      } else {
        frameIdx = Math.floor(e.walkPhase * 8) % 8; // seamless 8-frame movement cycle
      }

      this.drawGridFrame(frames[frameIdx], e.x, e.y, targetCellH, e.flipX);
    } else {
      const useAlt = Math.sin(e.walkPhase * Math.PI * 2) > 0 && this.assets.enemiesWalk2[e.kind];
      const spr = useAlt ? this.assets.enemiesWalk2[e.kind]! : this.assets.enemies[e.kind];
      const baseW = (spr.width / spr.height) * hpBarOffsetH;
      this.drawSprite(spr, e.x, e.y, baseW, hpBarOffsetH, 0.5, 0.9, e.flipX);
    }
    ctx.restore();

    // Translucent frozen ice block overlay (status_frozen_block) when frozen
    if (e.freezeTimer > 0 && e.deathTimer <= 0) {
      const blockW = e.kind === 'stone_golem' || e.kind === 'magma_golem' ? 116 : 76;
      const blockH = e.kind === 'stone_golem' || e.kind === 'magma_golem' ? 128 : 80;
      ctx.save();
      ctx.globalAlpha = 0.45 * fadeAlpha;
      const grad = ctx.createLinearGradient(e.x, e.y - blockH, e.x, e.y + 8);
      grad.addColorStop(0, '#c7f6ff');
      grad.addColorStop(0.5, '#5ad4ff');
      grad.addColorStop(1, '#1e88c8');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#e6fbff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(e.x - blockW * 0.5, e.y - blockH + 6, blockW, blockH, 12);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Burn flame overlay (status_burn_flame)
    if (e.burnTimer > 0 && e.deathTimer <= 0) {
      ctx.save();
      ctx.globalAlpha = 0.78 * fadeAlpha;
      const flick = Math.sin(this.totalTime * 18 + e.id) * 6;
      const fx = e.x - 16 + flick * 0.4;
      const fy = e.y - hpBarOffsetH * 0.55;
      ctx.fillStyle = '#ff6d1f';
      ctx.beginPath();
      ctx.arc(fx, fy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe55c';
      ctx.beginPath();
      ctx.arc(fx, fy + 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Poison cloud overlay (status_poison_cloud)
    if (e.poisonTimer > 0 && e.deathTimer <= 0) {
      ctx.save();
      ctx.globalAlpha = 0.72 * fadeAlpha;
      const bob = Math.sin(this.totalTime * 10 + e.id) * 5;
      const px = e.x + 18;
      const py = e.y - hpBarOffsetH * 0.62 + bob;
      ctx.fillStyle = e.poisonLowHpDouble ? '#a052ff' : '#4ce364';
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.arc(px + 9, py - 6, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (e.deathTimer > 0 || e.attackingBase) return;

    const barW = e.kind === 'stone_golem' || e.kind === 'magma_golem' ? 104 : 74;
    const barH = 16;
    const barX = e.x - barW * 0.5;
    const barY = e.y - hpBarOffsetH * 0.95 - 12;
    const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));

    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(barX + 3, barY + 3, barW - 6, barH - 6);
    ctx.fillStyle = ratio > 0.4 ? '#4ce364' : '#ff4d4d';
    ctx.fillRect(barX + 3, barY + 3, (barW - 6) * ratio, barH - 6);
    ctx.drawImage(this.assets.uiHpBar.canvas, barX, barY, barW, barH);
  }

  private renderHUD(): void {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, HUD_Y, 0, HUD_Y + HUD_HEIGHT);
    grad.addColorStop(0, 'rgba(42, 34, 29, 0.94)');
    grad.addColorStop(0.5, 'rgba(59, 46, 38, 0.94)');
    grad.addColorStop(1, 'rgba(30, 24, 21, 0.94)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, HUD_Y, GAME_WIDTH, HUD_HEIGHT);

    ctx.strokeStyle = '#a67d43';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, HUD_Y + 1.5);
    ctx.lineTo(GAME_WIDTH, HUD_Y + 1.5);
    ctx.moveTo(0, HUD_Y + HUD_HEIGHT - 1.5);
    ctx.lineTo(GAME_WIDTH, HUD_Y + HUD_HEIGHT - 1.5);
    ctx.stroke();

    this.drawSprite(this.assets.iconHeart, 58, HUD_Y + 50, 56, 56);
    this.drawOutlinedText(
      `${this.baseHp}/${this.baseMaxHp}`,
      96,
      HUD_Y + 60,
      this.baseHp > this.baseMaxHp ? '#73ff9d' : '#ffffff',
      32,
      'left'
    );

    this.drawSprite(this.assets.iconSkull, 58, HUD_Y + 122, 52, 52);
    this.drawOutlinedText(
      `${Math.min(this.waveIndex + 1, 8)}/8`,
      96,
      HUD_Y + 132,
      '#ffd98e',
      32,
      'left'
    );

    const panelX = 240;
    const panelY = HUD_Y + 16;
    const panelW = 600;
    const panelH = 114;
    ctx.drawImage(this.assets.hudManaPanel.canvas, panelX, panelY, panelW, panelH);

    for (const el of ELEMENTS) {
      const slot = this.manaSlotPositions[el];
      const pct = Math.min(1, this.mana[el] / 100);
      const radius = 38;

      ctx.save();
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(slot.x - radius, slot.y - radius, radius * 2, radius * 2);
      ctx.fillStyle = ELEMENT_COLORS[el];
      ctx.globalAlpha = 0.55;
      const fillH = radius * 2 * pct;
      ctx.fillRect(slot.x - radius, slot.y + radius - fillH, radius * 2, fillH);
      ctx.restore();

      const isCharged = pct >= 0.85 || this.manaFlash[el] > 0;
      const spr = isCharged ? this.assets.hudEggsCharged[el] : this.assets.hudEggs[el];
      const ch = isCharged ? 98 : 88;
      const cw = (spr.width / spr.height) * ch;
      const pulse = this.manaFlash[el] > 0 ? 1 + this.manaFlash[el] * 0.3 : 1;
      this.drawSprite(spr, slot.x, slot.y - 2, cw, ch, 0.5, 0.5, false, 0, pulse, pulse);

      this.drawOutlinedText(ELEMENT_LABELS[el], slot.x, HUD_Y + 154, '#f5e7c9', 21, 'center');
    }

    const sb = this.speedBtnRect;
    ctx.drawImage(this.assets.btnBlueAction.canvas, sb.x, sb.y, sb.w, sb.h);
    this.drawOutlinedText(
      `x${this.timeScale}`,
      sb.x + sb.w * 0.5,
      sb.y + sb.h * 0.62,
      '#ffffff',
      38,
      'center'
    );
  }

  private renderMatch3Board(): void {
    const ctx = this.ctx;
    ctx.drawImage(
      this.assets.boardBg7x7.canvas,
      BOARD_RECT.x,
      BOARD_RECT.y,
      BOARD_RECT.w,
      BOARD_RECT.h
    );

    const tileMaxSize = Math.min(this.board.cellWidth, this.board.cellHeight) * 0.84;

    for (let r = 0; r < this.board.grid.length; r++) {
      for (let c = 0; c < this.board.grid[r].length; c++) {
        const cell = this.board.grid[r][c];
        if (!cell || cell.alpha <= 0) continue;

        const isSelected =
          this.board.selected?.row === r && this.board.selected?.col === c;

        if (isSelected) {
          ctx.save();
          ctx.strokeStyle = '#ffe55c';
          ctx.lineWidth = 5;
          ctx.strokeRect(
            cell.x - this.board.cellWidth * 0.46,
            cell.y - this.board.cellHeight * 0.46,
            this.board.cellWidth * 0.92,
            this.board.cellHeight * 0.92
          );
          ctx.restore();
        }

        const spr = this.assets.tiles[cell.kind];
        const aspect = spr.width / spr.height;
        const drawH = aspect >= 1 ? tileMaxSize / aspect : tileMaxSize;
        const drawW = drawH * aspect;

        ctx.save();
        ctx.globalAlpha = cell.alpha;
        const selScale = isSelected ? 1.12 : 1.0;
        this.drawSprite(
          spr,
          cell.x,
          cell.y,
          drawW,
          drawH,
          0.5,
          0.5,
          false,
          0,
          cell.scale * selScale,
          cell.scale * selScale
        );
        ctx.restore();
      }
    }
  }

  private renderManaOrbs(): void {
    const ctx = this.ctx;
    for (const orb of this.manaOrbs) {
      const t = Math.min(1, orb.t / orb.duration);
      const omt = 1 - t;
      const x = omt * omt * orb.startX + 2 * omt * t * orb.ctrlX + t * t * orb.endX;
      const y = omt * omt * orb.startY + 2 * omt * t * orb.ctrlY + t * t * orb.endY;

      ctx.save();
      ctx.fillStyle = ELEMENT_COLORS[orb.element];
      ctx.shadowColor = ELEMENT_COLORS[orb.element];
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(x, y, orb.size, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, orb.size * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderVfxAndFloatingText(): void {
    const ctx = this.ctx;
    for (const v of this.vfx) {
      const p = Math.min(1, v.t / v.duration);
      ctx.save();
      if (v.kind === 'explosion_fire') {
        ctx.globalAlpha = 1 - p * p;
        const s = v.size * (0.6 + p * 0.65);
        this.drawSprite(this.assets.vfxExplosionFire, v.x, v.y, s, s);
      } else if (v.kind === 'splash_water') {
        ctx.globalAlpha = 1 - p;
        const s = v.size * (0.7 + p * 0.5);
        this.drawSprite(this.assets.vfxSplashWater, v.x, v.y, s, s);
      } else if (v.kind === 'beam_fire' || v.kind === 'beam_frost' || v.kind === 'beam_steam') {
        const spr = v.kind === 'beam_fire' ? this.assets.beamFireBreath : this.assets.beamFrostBreath;
        const ang = Math.atan2((v.targetY ?? v.y) - v.y, (v.targetX ?? v.x) - v.x);
        const aspect = spr.height / spr.width;
        const w = v.size * (0.8 + p * 0.25);
        const h = w * aspect;
        ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
        if (v.kind === 'beam_steam') {
          ctx.filter = 'hue-rotate(190deg) brightness(1.35) saturate(0.8)';
        }
        this.drawSprite(spr, v.x, v.y, w, h, 0.05, 0.5, false, ang);
      } else if (v.kind === 'beam_sunbloom') {
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = v.secondaryColor ?? '#ffe259';
        ctx.lineWidth = 14 * (1 - p * 0.5);
        ctx.shadowColor = v.color ?? '#63e26c';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(v.x, v.y);
        ctx.lineTo(v.targetX ?? v.x, v.targetY ?? v.y);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5 * (1 - p * 0.5);
        ctx.stroke();
      } else if (v.kind === 'vortex_lagoon' || v.kind === 'vortex_abyssal') {
        ctx.globalAlpha = 1 - p;
        const r = v.size * (0.45 + p * 0.6);
        const spin = p * Math.PI * 3.5;
        ctx.translate(v.x, v.y);
        ctx.rotate(spin);
        ctx.strokeStyle = v.color ?? '#36b5ff';
        ctx.lineWidth = 8 * (1 - p) + 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.85, 0, Math.PI * 1.45);
        ctx.stroke();
        ctx.strokeStyle = v.secondaryColor ?? '#b05cff';
        ctx.lineWidth = 6 * (1 - p) + 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.55, Math.PI, Math.PI * 2.45);
        ctx.stroke();
      } else if (v.kind === 'hatch_glow') {
        ctx.globalAlpha = 1 - p;
        const s = v.size * (0.7 + p * 0.4);
        this.drawSprite(this.assets.vfxHatchGlow, v.x, v.y, s, s);
      } else if (v.kind === 'tile_match_glow') {
        ctx.globalAlpha = 1 - p;
        const s = v.size * (0.85 + p * 0.3);
        this.drawSprite(this.assets.vfxTileMatchGlow, v.x, v.y, s, s);
      } else if (v.kind === 'firework_burst') {
        ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
        const s = v.size * (0.4 + p * 0.8);
        this.drawSprite(this.assets.vfxFireworkBurst, v.x, v.y, s, s, 0.5, 0.5, false, v.rotation ?? 0);
      } else if (v.kind === 'light_chain' && v.points && v.points.length >= 2) {
        ctx.globalAlpha = 1 - p;
        const a = v.points[0];
        const b = v.points[1];
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const spr = this.assets.beamLightChain;
        this.drawSprite(spr, a.x, a.y, dist, Math.max(48, dist * 0.35), 0.05, 0.5, false, ang);

        ctx.strokeStyle = v.color ?? '#fff280';
        ctx.lineWidth = v.size;
        ctx.shadowColor = v.color ?? '#ffe600';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(v.points[0].x, v.points[0].y);
        for (let i = 1; i < v.points.length; i++) {
          const prev = v.points[i - 1];
          const curr = v.points[i];
          const mx = (prev.x + curr.x) * 0.5 + (Math.random() - 0.5) * 26;
          const my = (prev.y + curr.y) * 0.5 + (Math.random() - 0.5) * 26;
          ctx.lineTo(mx, my);
          ctx.lineTo(curr.x, curr.y);
        }
        ctx.stroke();
      } else if (v.kind === 'ring') {
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = v.color ?? '#ffffff';
        ctx.lineWidth = 6 * (1 - p) + 1;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.size * (0.3 + p * 0.8), 0, Math.PI * 2);
        ctx.stroke();
      } else if (v.kind === 'egg_beam') {
        ctx.globalAlpha = (1 - p) * 0.7;
        const grad = ctx.createLinearGradient(v.x, v.y - 260, v.x, v.y);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(1, v.color ?? '#ffe066');
        ctx.fillStyle = grad;
        ctx.fillRect(v.x - 42, v.y - 260, 84, 260);
      } else if (v.kind === 'confetti' || v.kind === 'shard' || v.kind === 'spark') {
        ctx.globalAlpha = 1 - p;
        ctx.translate(v.x, v.y);
        if (v.rotation) ctx.rotate(v.rotation);
        ctx.fillStyle = v.color ?? '#ffffff';
        ctx.fillRect(-v.size * 0.5, -v.size * 0.5, v.size, v.size * (v.kind === 'confetti' ? 0.55 : 1));
      }
      ctx.restore();
    }

    for (const ft of this.floatingTexts) {
      const p = Math.min(1, ft.t / ft.duration);
      ctx.save();
      ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      this.drawOutlinedText(ft.text, ft.x, ft.y, ft.color, ft.size, 'center');
      ctx.restore();
    }
  }

  private renderIdleHint(): void {
    if (this.status !== 'playing' || this.dragonBookOpen || this.idleTimer < 5.0) return;

    let start: Vec2 | null = null;
    let end: Vec2 | null = null;

    for (let i = 0; i < this.guardians.length; i++) {
      const a = this.guardians[i];
      if (a.state !== 'active') continue;
      for (let j = i + 1; j < this.guardians.length; j++) {
        const b = this.guardians[j];
        if (this.canMergeGuardians(a, b)) {
          start = this.getPedestalPos(a.padIndex);
          end = this.getPedestalPos(b.padIndex);
          break;
        }
      }
      if (start) break;
    }

    if (!start) {
      const move = this.board.findValidMove();
      if (move) {
        start = this.board.getCellCenter(move.a.row, move.a.col);
        end = this.board.getCellCenter(move.b.row, move.b.col);
      }
    }

    if (!start || !end) return;

    const cycle = (this.idleTimer - 5.0) % 1.4;
    const t = Math.min(1, cycle / 0.9);
    const ease = t * t * (3 - 2 * t);
    const hx = start.x + (end.x - start.x) * ease;
    const hy = start.y + (end.y - start.y) * ease;

    this.ctx.save();
    this.ctx.globalAlpha = cycle > 1.1 ? (1.4 - cycle) / 0.3 : Math.min(1, cycle / 0.2);
    this.drawSprite(this.assets.uiPointerHand, hx + 28, hy + 38, 110, 110, 0.3, 0.2);
    this.ctx.restore();
  }

  // ==================== GUARDIAN INSPECTOR UI ====================
  private drawElementBadge(el: ElementType, x: number, y: number, compact = false): number {
    const ctx = this.ctx;
    const label = ELEMENT_NAMES_RU[el];
    const fontSize = compact ? 17 : 22;
    ctx.save();
    ctx.font = `900 ${fontSize}px Nunito, sans-serif`;
    const tw = ctx.measureText(label).width;
    const iconSize = compact ? 22 : 28;
    const w = iconSize + tw + (compact ? 22 : 30);
    const h = compact ? 30 : 38;

    ctx.fillStyle = 'rgba(20, 14, 10, 0.85)';
    ctx.strokeStyle = ELEMENT_COLORS[el];
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h * 0.5);
    ctx.fill();
    ctx.stroke();

    const icon = this.assets.mana[el];
    if (icon) {
      this.drawSprite(icon, x + iconSize * 0.5 + 8, y + h * 0.5, iconSize, iconSize);
    }
    this.drawOutlinedText(label, x + iconSize + 15, y + h * 0.72, ELEMENT_COLORS[el], fontSize, 'left');
    ctx.restore();
    return w;
  }

  private renderGuardianInspector(): void {
    const g = this.guardians.find((item) => item.id === this.selectedGuardianId && item.state === 'active');
    if (!g) {
      this.selectedGuardianId = null;
      return;
    }

    const ctx = this.ctx;
    const r = this.inspectorRect;
    const t2Spec = this.getGuardianT2Spec(g);
    const haste = this.getNeighborHasteMult(g);
    const stats = this.getGuardianCombatStats(g);
    const dps = t2Spec
      ? getEffectiveDps(t2Spec, g.stars, haste)
      : Math.round(((stats.damage * (1 + g.stars * 0.5)) / (stats.cooldown / haste)) * 10) / 10;

    ctx.save();
    // Backdrop card
    ctx.fillStyle = 'rgba(28, 20, 15, 0.96)';
    ctx.strokeStyle = t2Spec ? t2Spec.color : ELEMENT_COLORS[g.element];
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 24);
    ctx.fill();
    ctx.stroke();

    // Close button (X)
    const cb = this.inspectorCloseBtnRect;
    ctx.fillStyle = '#4a2b1d';
    ctx.strokeStyle = '#d9a452';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cb.x, cb.y, cb.w, cb.h, 14);
    ctx.fill();
    ctx.stroke();
    this.drawOutlinedText('✕', cb.x + cb.w * 0.5, cb.y + cb.h * 0.7, '#ffe6b3', 30, 'center');

    // Left portrait medallion with live idle dragon frame
    const px = r.x + 128;
    const py = r.y + 205;
    ctx.fillStyle = 'rgba(12, 16, 24, 0.75)';
    ctx.strokeStyle = '#c89b54';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(r.x + 26, r.y + 42, 204, 324, 18);
    ctx.fill();
    ctx.stroke();

    if (t2Spec) {
      const frames = this.assets.dragonsT2Anim[t2Spec.id];
      const idleSeq = [0, 1, 2, 3, 4, 1];
      const fIdx = idleSeq[Math.floor(this.totalTime * 7) % idleSeq.length];
      if (frames?.[fIdx]) {
        this.drawGridFrame(frames[fIdx], px, py + 95, 220, false);
      }
    } else {
      const frames = this.assets.guardiansT1Anim[g.element];
      const idleSeq = [0, 1, 2, 1];
      const fIdx = idleSeq[Math.floor(this.totalTime * 6) % idleSeq.length];
      if (frames?.[fIdx]) {
        this.drawGridFrame(frames[fIdx], px, py + 78, 195, false);
      }
    }

    // Header: Dragon name & rank
    const textX = r.x + 255;
    const starText = g.stars > 0 ? ` ${'★'.repeat(Math.min(3, g.stars))}` : '';
    const title = t2Spec
      ? `${t2Spec.nameRu} T2${starText}`
      : `Дракончик (${ELEMENT_NAMES_RU[g.element]}) T1`;
    this.drawOutlinedText(title, textX, r.y + 72, '#ffe89c', 33, 'left');

    // Element badges (2 badges for hybrids!)
    const badgeY = r.y + 92;
    if (t2Spec && t2Spec.isHybrid && t2Spec.secondaryElement) {
      const w1 = this.drawElementBadge(t2Spec.primaryElement, textX, badgeY);
      this.drawOutlinedText('+', textX + w1 + 14, badgeY + 27, '#ffe49e', 24, 'center');
      this.drawElementBadge(t2Spec.secondaryElement, textX + w1 + 28, badgeY);
    } else {
      this.drawElementBadge(g.element, textX, badgeY);
    }

    // Stats row: DPS, Damage, Cooldown, Haste
    const hasteNote = haste > 1 ? ` (Аура +${Math.round((haste - 1) * 100)}%)` : '';
    const dmgVal = Math.round(stats.damage * (1 + g.stars * 0.5));
    const shotsNote = t2Spec?.shotsPerAttack ? `×${t2Spec.shotsPerAttack}` : '';
    this.drawOutlinedText(
      `DPS: ${dps}   |   Урон: ${dmgVal}${shotsNote}   |   КД: ${(stats.cooldown / haste).toFixed(2)}с${hasteNote}`,
      textX,
      r.y + 174,
      '#9effb3',
      22,
      'left'
    );

    // Ability description wrapped cleanly into 2 lines
    const desc = t2Spec
      ? t2Spec.descriptionRu
      : 'Перетащи на ЛЮБОГО другого T1 стража, чтобы эволюционировать в T2 или гибрида!';
    this.drawWrappedText(desc, textX, r.y + 216, r.w - 280, 29, '#f2e4cc', 22);

    // Refund hint & Red Dismiss button (btn_red_dismiss)
    const refundHint =
      t2Spec && t2Spec.isHybrid && t2Spec.secondaryElement
        ? `Возврат: +25% ${ELEMENT_NAMES_RU[t2Spec.primaryElement]} и +25% ${ELEMENT_NAMES_RU[t2Spec.secondaryElement]}`
        : g.tier === 2
          ? `Возврат: +50% маны (${ELEMENT_NAMES_RU[g.element]})`
          : `Возврат: +25% маны (${ELEMENT_NAMES_RU[g.element]})`;
    this.drawOutlinedText(refundHint, textX, r.y + 340, '#ffd399', 21, 'left');

    const db = this.inspectorDismissBtnRect;
    ctx.drawImage(this.assets.btnRedDismiss.canvas, db.x, db.y, db.w, db.h);
    this.drawOutlinedText('Отпустить', db.x + db.w * 0.5, db.y + db.h * 0.62, '#ffffff', 28, 'center');

    ctx.restore();
  }

  // ==================== DRAGON BOOK ENCYCLOPEDIA MODAL ====================
  private renderDragonBookModal(): void {
    const ctx = this.ctx;
    ctx.save();

    ctx.fillStyle = 'rgba(10, 12, 20, 0.86)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Main book frame
    ctx.fillStyle = '#241a14';
    ctx.strokeStyle = '#d4a353';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(38, 96, GAME_WIDTH - 76, 1740, 28);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText('КНИГА ДРАКОНОВ T2', GAME_WIDTH * 0.5 - 24, 174, '#ffe599', 48, 'center');
    this.drawOutlinedText('5 Моно + 10 Кросс-гибридов · Нажми на карточку', GAME_WIDTH * 0.5 - 24, 210, '#d8c29d', 22, 'center');

    // Close button
    const cb = this.bookCloseBtnRect;
    ctx.fillStyle = '#6b221a';
    ctx.strokeStyle = '#f2c166';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(cb.x, cb.y, cb.w, cb.h, 18);
    ctx.fill();
    ctx.stroke();
    this.drawOutlinedText('✕', cb.x + cb.w * 0.5, cb.y + cb.h * 0.68, '#ffffff', 40, 'center');

    // 3x5 Grid of all 15 T2 Dragons with live idle animation frames
    const idleSeq = [0, 1, 2, 3, 4, 1];
    const idleFrameIdx = idleSeq[Math.floor(this.totalTime * 7) % idleSeq.length];

    for (const item of this.bookCardRects) {
      const spec = getDragonById(item.id);
      const r = item.rect;
      const isSelected = this.dragonBookSelectedId === spec.id;

      ctx.save();
      ctx.fillStyle = isSelected ? '#3b2b1e' : '#1b1410';
      ctx.strokeStyle = isSelected ? '#ffe55c' : spec.color;
      ctx.lineWidth = isSelected ? 5 : 2.5;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 16);
      ctx.fill();
      ctx.stroke();

      // Category tag (MONO / HYBRID)
      ctx.fillStyle = spec.isHybrid ? 'rgba(255, 198, 74, 0.2)' : 'rgba(130, 220, 255, 0.16)';
      ctx.beginPath();
      ctx.roundRect(r.x + 10, r.y + 10, spec.isHybrid ? 88 : 68, 24, 8);
      ctx.fill();
      this.drawOutlinedText(
        spec.isHybrid ? 'ГИБРИД' : 'МОНО',
        r.x + (spec.isHybrid ? 54 : 44),
        r.y + 28,
        spec.isHybrid ? '#ffe57f' : '#9ee5ff',
        15,
        'center'
      );

      // Animated T2 dragon idle sprite
      const frames = this.assets.dragonsT2Anim[spec.id];
      const spr = frames?.[idleFrameIdx] ?? frames?.[0];
      if (spr) {
        this.drawGridFrame(spr, r.x + r.w * 0.5, r.y + 148, 152, false);
      }

      // Dragon name
      this.drawOutlinedText(spec.nameRu, r.x + r.w * 0.5, r.y + 178, '#fff4d4', 19, 'center');

      // Recipe line with two element icons: Стихия A + Стихия B
      const [elA, elB] = spec.recipe;
      const recipeText = `${ELEMENT_NAMES_RU[elA]} + ${ELEMENT_NAMES_RU[elB]}`;
      const iconA = this.assets.mana[elA];
      const iconB = this.assets.mana[elB];
      if (iconA) this.drawSprite(iconA, r.x + 28, r.y + 206, 26, 26);
      if (iconB) this.drawSprite(iconB, r.x + r.w - 28, r.y + 206, 26, 26);
      this.drawOutlinedText(recipeText, r.x + r.w * 0.5, r.y + 213, '#e8d7b7', 17, 'center');
      ctx.restore();
    }

    // Selected dragon details footer panel
    const sel = getDragonById(this.dragonBookSelectedId);
    const fx = 68;
    const fy = 1468;
    const fw = GAME_WIDTH - 136;
    const fh = 336;
    ctx.fillStyle = '#18110c';
    ctx.strokeStyle = sel.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(fx, fy, fw, fh, 20);
    ctx.fill();
    ctx.stroke();

    const selFrames = this.assets.dragonsT2Anim[sel.id];
    if (selFrames?.[idleFrameIdx]) {
      this.drawGridFrame(selFrames[idleFrameIdx], fx + 122, fy + 264, 240, false);
    }

    const dx = fx + 242;
    this.drawOutlinedText(`${sel.nameRu} T2`, dx, fy + 58, '#ffe794', 34, 'left');
    const [rA, rB] = sel.recipe;
    const wA = this.drawElementBadge(rA, dx, fy + 76, true);
    this.drawOutlinedText('+', dx + wA + 12, fy + 98, '#ffe49e', 20, 'center');
    this.drawElementBadge(rB, dx + wA + 24, fy + 76, true);

    const dps = getEffectiveDps(sel, 0, 1);
    const shotsTxt = sel.shotsPerAttack ? `×${sel.shotsPerAttack}` : '';
    this.drawOutlinedText(
      `Урон: ${sel.damage}${shotsTxt}   |   КД: ${sel.cooldown.toFixed(2)}с   |   DPS: ${dps}`,
      dx,
      fy + 148,
      '#9effb3',
      23,
      'left'
    );
    this.drawOutlinedText(sel.shortAbilityRu, dx, fy + 186, '#ffd27d', 23, 'left');
    this.drawWrappedText(sel.descriptionRu, dx, fy + 224, fw - 270, 30, '#f4e6ce', 22);

    ctx.restore();
  }

  private drawWrappedText(
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    lineHeight: number,
    color: string,
    size: number
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `900 ${size}px Nunito, sans-serif`;
    const words = text.split(' ');
    let line = '';
    let currY = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        this.drawOutlinedText(line, x, currY, color, size, 'left');
        line = word;
        currY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) {
      this.drawOutlinedText(line, x, currY, color, size, 'left');
    }
    ctx.restore();
  }

  private renderPauseModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    this.drawModalBox(220, 720, 640, 748, 'ПАУЗА');

    this.drawButton(this.modalPrimaryBtnRect, 'Продолжить');
    this.drawButton(this.modalSecondaryBtnRect, 'Начать заново');
    this.drawButton(this.modalBookBtnRect, 'Книга Драконов');
    this.drawButton(
      this.modalMusicBtnRect,
      audioEngine.musicEnabled ? 'Музыка: ВКЛ' : 'Музыка: ВЫКЛ'
    );
    this.drawButton(
      this.modalSfxBtnRect,
      audioEngine.sfxEnabled ? 'Звуки: ВКЛ' : 'Звуки: ВЫКЛ'
    );
    ctx.restore();
  }

  private renderVictoryModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.52)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    const t = Math.min(1, this.victoryAnimTimer / 0.55);
    const bounce = t < 1 ? 1 + Math.sin(t * Math.PI * 2.5) * (1 - t) * 0.25 : 1;
    const scale = Math.min(1, t * 1.4) * bounce;

    const bannerW = 860;
    const bannerH = (this.assets.victoryBanner.height / this.assets.victoryBanner.width) * bannerW;
    ctx.save();
    ctx.translate(GAME_WIDTH * 0.5, 700);
    ctx.scale(scale, scale);
    ctx.drawImage(this.assets.victoryBanner, -bannerW * 0.5, -bannerH * 0.5, bannerW, bannerH);
    ctx.restore();

    this.drawButton(this.modalPrimaryBtnRect, 'Играть снова');
    ctx.restore();
  }

  private renderDefeatModal(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 20, 0.78)';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    this.drawModalBox(220, 660, 640, 440, 'ПОРАЖЕНИЕ');
    this.drawOutlinedText(
      `Волна ${Math.min(this.waveIndex + 1, 8)}/8 · Рекорд: ${Storage.bestWave}/8`,
      GAME_WIDTH * 0.5,
      860,
      '#ffd98e',
      32,
      'center'
    );
    this.drawButton(this.modalPrimaryBtnRect, 'Играть снова');
    ctx.restore();
  }

  private drawModalBox(x: number, y: number, w: number, h: number, title: string): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#2b211a';
    ctx.strokeStyle = '#c89b54';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 24);
    ctx.fill();
    ctx.stroke();

    this.drawOutlinedText(title, x + w * 0.5, y + 100, '#ffe399', 54, 'center');
  }

  private drawButton(r: Rect, label: string): void {
    this.ctx.drawImage(this.assets.btnBlueAction.canvas, r.x, r.y, r.w, r.h);
    this.drawOutlinedText(label, r.x + r.w * 0.5, r.y + r.h * 0.62, '#ffffff', 32, 'center');
  }

  private drawOutlinedText(
    text: string,
    x: number,
    y: number,
    color: string,
    size: number,
    align: CanvasTextAlign
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `900 ${size}px Nunito, sans-serif`;
    ctx.textAlign = align;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1b1109';
    ctx.lineWidth = Math.max(4, size * 0.18);
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }
}
