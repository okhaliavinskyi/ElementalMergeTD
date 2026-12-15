import {
  BOARD_CELL_UV,
  BOARD_RECT,
  ELEMENTS,
  GRID_COLS,
  GRID_ROWS,
} from './constants';
import { ElementType, Match3Cell, TileKind, Vec2 } from './types';

export interface MatchGroup {
  element: ElementType;
  cells: { row: number; col: number; x: number; y: number }[];
  count: number;
  isLineFive: boolean;
}

export interface MatchResolution {
  groups: MatchGroup[];
  brokenStones: Vec2[];
  comboIndex: number;
}

export class Match3Board {
  public grid: (Match3Cell | null)[][] = [];
  public selected: { row: number; col: number } | null = null;
  public state: 'idle' | 'swapping' | 'reverting' | 'resolving' = 'idle';
  public comboIndex = 0;
  public cellWidth: number;
  public cellHeight: number;

  private swapPair: {
    a: { row: number; col: number };
    b: { row: number; col: number };
    timer: number;
  } | null = null;
  private resolveTimer = 0;

  public onMatchResolved?: (res: MatchResolution) => void;
  public onSwapStart?: () => void;
  public onSwapInvalid?: () => void;
  public onPlayerAction?: () => void;

  constructor() {
    this.cellWidth = ((BOARD_CELL_UV.right - BOARD_CELL_UV.left) * BOARD_RECT.w) / GRID_COLS;
    this.cellHeight = ((BOARD_CELL_UV.bottom - BOARD_CELL_UV.top) * BOARD_RECT.h) / GRID_ROWS;
    this.initBoard();
  }

  public getCellCenter(row: number, col: number): Vec2 {
    const u =
      BOARD_CELL_UV.left + (col + 0.5) * ((BOARD_CELL_UV.right - BOARD_CELL_UV.left) / GRID_COLS);
    const v =
      BOARD_CELL_UV.top + (row + 0.5) * ((BOARD_CELL_UV.bottom - BOARD_CELL_UV.top) / GRID_ROWS);
    return {
      x: BOARD_RECT.x + u * BOARD_RECT.w,
      y: BOARD_RECT.y + v * BOARD_RECT.h,
    };
  }

  public hitTest(x: number, y: number): { row: number; col: number } | null {
    const left = BOARD_RECT.x + BOARD_CELL_UV.left * BOARD_RECT.w;
    const right = BOARD_RECT.x + BOARD_CELL_UV.right * BOARD_RECT.w;
    const top = BOARD_RECT.y + BOARD_CELL_UV.top * BOARD_RECT.h;
    const bottom = BOARD_RECT.y + BOARD_CELL_UV.bottom * BOARD_RECT.h;

    if (x < left || x > right || y < top || y > bottom) return null;
    const col = Math.min(GRID_COLS - 1, Math.max(0, Math.floor((x - left) / this.cellWidth)));
    const row = Math.min(GRID_ROWS - 1, Math.max(0, Math.floor((y - top) / this.cellHeight)));
    return { row, col };
  }

  public initBoard(): void {
    this.selected = null;
    this.state = 'idle';
    this.comboIndex = 0;

    // 3 or 4 stone blockers in lower rows (row 4..6)
    const stonePositions = new Set<string>();
    const stoneCount = 3 + Math.floor(Math.random() * 2);
    while (stonePositions.size < stoneCount) {
      const r = 4 + Math.floor(Math.random() * (GRID_ROWS - 4));
      const c = Math.floor(Math.random() * GRID_COLS);
      stonePositions.add(`${r},${c}`);
    }

    for (let attempt = 0; attempt < 50; attempt++) {
      this.grid = [];
      for (let r = 0; r < GRID_ROWS; r++) {
        const rowArr: (Match3Cell | null)[] = [];
        for (let c = 0; c < GRID_COLS; c++) {
          const pos = this.getCellCenter(r, c);
          if (stonePositions.has(`${r},${c}`)) {
            rowArr.push({
              row: r,
              col: c,
              kind: 'stone',
              x: pos.x,
              y: pos.y,
              targetX: pos.x,
              targetY: pos.y,
              scale: 1,
              alpha: 1,
              removing: false,
            });
          } else {
            const forbidden = new Set<TileKind>();
            if (c >= 2 && rowArr[c - 1]?.kind === rowArr[c - 2]?.kind) {
              forbidden.add(rowArr[c - 1]!.kind);
            }
            if (r >= 2 && this.grid[r - 1][c]?.kind === this.grid[r - 2][c]?.kind) {
              forbidden.add(this.grid[r - 1][c]!.kind);
            }
            const candidates = ELEMENTS.filter((e) => !forbidden.has(e));
            const kind = candidates[Math.floor(Math.random() * candidates.length)];
            rowArr.push({
              row: r,
              col: c,
              kind,
              x: pos.x,
              y: pos.y,
              targetX: pos.x,
              targetY: pos.y,
              scale: 1,
              alpha: 1,
              removing: false,
            });
          }
        }
        this.grid.push(rowArr);
      }

      if (this.countValidMoves() >= 2) break;
    }
  }

  public trySwap(a: { row: number; col: number }, b: { row: number; col: number }): boolean {
    if (this.state !== 'idle') return false;
    const dr = Math.abs(a.row - b.row);
    const dc = Math.abs(a.col - b.col);
    if (dr + dc !== 1) return false;

    const cellA = this.grid[a.row]?.[a.col];
    const cellB = this.grid[b.row]?.[b.col];
    if (!cellA || !cellB) return false;
    if (cellA.kind === 'stone' || cellB.kind === 'stone') {
      this.onSwapInvalid?.();
      return false;
    }

    this.selected = null;
    this.onPlayerAction?.();
    this.onSwapStart?.();

    this.swapCellsInGrid(a, b);
    this.swapPair = { a, b, timer: 0.16 };
    this.state = 'swapping';
    return true;
  }

  private swapCellsInGrid(a: { row: number; col: number }, b: { row: number; col: number }): void {
    const cellA = this.grid[a.row][a.col]!;
    const cellB = this.grid[b.row][b.col]!;
    this.grid[a.row][a.col] = cellB;
    this.grid[b.row][b.col] = cellA;

    cellA.row = b.row;
    cellA.col = b.col;
    const posA = this.getCellCenter(b.row, b.col);
    cellA.targetX = posA.x;
    cellA.targetY = posA.y;

    cellB.row = a.row;
    cellB.col = a.col;
    const posB = this.getCellCenter(a.row, a.col);
    cellB.targetX = posB.x;
    cellB.targetY = posB.y;
  }

  public update(dt: number): void {
    const lerpSpeed = Math.min(1, dt * 16);
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const cell = this.grid[r][c];
        if (!cell) continue;
        cell.x += (cell.targetX - cell.x) * lerpSpeed;
        cell.y += (cell.targetY - cell.y) * lerpSpeed;
        if (cell.removing) {
          cell.scale = Math.max(0, cell.scale - dt * 5.2);
          cell.alpha = Math.max(0, cell.alpha - dt * 5.2);
        } else {
          cell.scale += (1 - cell.scale) * lerpSpeed;
        }
      }
    }

    if (this.state === 'swapping' && this.swapPair) {
      this.swapPair.timer -= dt;
      if (this.swapPair.timer <= 0) {
        const groups = this.findMatches();
        if (groups.length > 0) {
          this.comboIndex = 0;
          this.applyMatches(groups);
        } else {
          this.onSwapInvalid?.();
          this.swapCellsInGrid(this.swapPair.a, this.swapPair.b);
          this.swapPair.timer = 0.16;
          this.state = 'reverting';
        }
      }
    } else if (this.state === 'reverting' && this.swapPair) {
      this.swapPair.timer -= dt;
      if (this.swapPair.timer <= 0) {
        this.swapPair = null;
        this.state = 'idle';
      }
    } else if (this.state === 'resolving') {
      this.resolveTimer -= dt;
      if (this.resolveTimer <= 0) {
        this.dropAndRefill();
        const nextGroups = this.findMatches();
        if (nextGroups.length > 0) {
          this.comboIndex++;
          this.applyMatches(nextGroups);
        } else {
          this.state = 'idle';
          if (this.countValidMoves() === 0) {
            this.shuffleBoard();
          }
        }
      }
    }
  }

  private applyMatches(groups: MatchGroup[]): void {
    const toRemove = new Set<string>();
    const brokenStones: Vec2[] = [];

    for (const g of groups) {
      for (const cell of g.cells) {
        toRemove.add(`${cell.row},${cell.col}`);
      }
    }

    const stoneKeys = new Set<string>();
    for (const key of toRemove) {
      const [r, c] = key.split(',').map(Number);
      for (const [dr, dc] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < GRID_ROWS && nc >= 0 && nc < GRID_COLS) {
          const adj = this.grid[nr][nc];
          if (adj && adj.kind === 'stone' && !stoneKeys.has(`${nr},${nc}`)) {
            stoneKeys.add(`${nr},${nc}`);
            brokenStones.push({ x: adj.x, y: adj.y });
          }
        }
      }
    }

    for (const key of toRemove) {
      const [r, c] = key.split(',').map(Number);
      const cell = this.grid[r][c];
      if (cell) cell.removing = true;
    }
    for (const key of stoneKeys) {
      const [r, c] = key.split(',').map(Number);
      const cell = this.grid[r][c];
      if (cell) cell.removing = true;
    }

    this.onMatchResolved?.({
      groups,
      brokenStones,
      comboIndex: this.comboIndex,
    });

    this.state = 'resolving';
    this.resolveTimer = 0.24;
  }

  private dropAndRefill(): void {
    for (let c = 0; c < GRID_COLS; c++) {
      let writeRow = GRID_ROWS - 1;
      for (let r = GRID_ROWS - 1; r >= 0; r--) {
        const cell = this.grid[r][c];
        if (cell && !cell.removing) {
          if (writeRow !== r) {
            this.grid[writeRow][c] = cell;
            this.grid[r][c] = null;
            cell.row = writeRow;
            const pos = this.getCellCenter(writeRow, c);
            cell.targetX = pos.x;
            cell.targetY = pos.y;
          }
          writeRow--;
        } else if (cell && cell.removing) {
          this.grid[r][c] = null;
        }
      }

      let spawnOffset = 1;
      for (let r = writeRow; r >= 0; r--) {
        const kind = ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)];
        const target = this.getCellCenter(r, c);
        const startY =
          BOARD_RECT.y + BOARD_CELL_UV.top * BOARD_RECT.h - spawnOffset * this.cellHeight;
        spawnOffset++;
        this.grid[r][c] = {
          row: r,
          col: c,
          kind,
          x: target.x,
          y: startY,
          targetX: target.x,
          targetY: target.y,
          scale: 1,
          alpha: 1,
          removing: false,
        };
      }
    }
  }

  public findMatches(): MatchGroup[] {
    const matched = Array.from({ length: GRID_ROWS }, () => Array<boolean>(GRID_COLS).fill(false));

    for (let r = 0; r < GRID_ROWS; r++) {
      let c = 0;
      while (c < GRID_COLS) {
        const cell = this.grid[r][c];
        if (!cell || cell.kind === 'stone') {
          c++;
          continue;
        }
        let end = c + 1;
        while (end < GRID_COLS && this.grid[r][end]?.kind === cell.kind) {
          end++;
        }
        if (end - c >= 3) {
          for (let k = c; k < end; k++) matched[r][k] = true;
        }
        c = end;
      }
    }

    for (let c = 0; c < GRID_COLS; c++) {
      let r = 0;
      while (r < GRID_ROWS) {
        const cell = this.grid[r][c];
        if (!cell || cell.kind === 'stone') {
          r++;
          continue;
        }
        let end = r + 1;
        while (end < GRID_ROWS && this.grid[end][c]?.kind === cell.kind) {
          end++;
        }
        if (end - r >= 3) {
          for (let k = r; k < end; k++) matched[k][c] = true;
        }
        r = end;
      }
    }

    const visited = Array.from({ length: GRID_ROWS }, () => Array<boolean>(GRID_COLS).fill(false));
    const groups: MatchGroup[] = [];

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (!matched[r][c] || visited[r][c]) continue;
        const root = this.grid[r][c]!;
        if (root.kind === 'stone') continue;
        const element = root.kind;
        const queue: { row: number; col: number }[] = [{ row: r, col: c }];
        visited[r][c] = true;
        const cells: { row: number; col: number; x: number; y: number }[] = [];

        while (queue.length > 0) {
          const curr = queue.shift()!;
          const cObj = this.grid[curr.row][curr.col]!;
          cells.push({ row: curr.row, col: curr.col, x: cObj.x, y: cObj.y });

          for (const [dr, dc] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const nr = curr.row + dr;
            const nc = curr.col + dc;
            if (
              nr >= 0 &&
              nr < GRID_ROWS &&
              nc >= 0 &&
              nc < GRID_COLS &&
              !visited[nr][nc] &&
              matched[nr][nc] &&
              this.grid[nr][nc]?.kind === element
            ) {
              visited[nr][nc] = true;
              queue.push({ row: nr, col: nc });
            }
          }
        }

        groups.push({
          element,
          cells,
          count: cells.length,
          isLineFive: cells.length >= 5,
        });
      }
    }

    return groups;
  }

  public findValidMove(): { a: { row: number; col: number }; b: { row: number; col: number } } | null {
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const cell = this.grid[r][c];
        if (!cell || cell.kind === 'stone') continue;

        const neighbors = [
          { row: r, col: c + 1 },
          { row: r + 1, col: c },
        ];
        for (const n of neighbors) {
          if (n.row >= GRID_ROWS || n.col >= GRID_COLS) continue;
          const nCell = this.grid[n.row][n.col];
          if (!nCell || nCell.kind === 'stone' || nCell.kind === cell.kind) continue;

          this.grid[r][c] = nCell;
          this.grid[n.row][n.col] = cell;
          const hasMatch = this.hasAnyMatchAt(r, c) || this.hasAnyMatchAt(n.row, n.col);
          this.grid[r][c] = cell;
          this.grid[n.row][n.col] = nCell;

          if (hasMatch) return { a: { row: r, col: c }, b: n };
        }
      }
    }
    return null;
  }

  private countValidMoves(): number {
    let count = 0;
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const cell = this.grid[r][c];
        if (!cell || cell.kind === 'stone') continue;
        for (const [dr, dc] of [
          [0, 1],
          [1, 0],
        ]) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= GRID_ROWS || nc >= GRID_COLS) continue;
          const nCell = this.grid[nr][nc];
          if (!nCell || nCell.kind === 'stone' || nCell.kind === cell.kind) continue;

          this.grid[r][c] = nCell;
          this.grid[nr][nc] = cell;
          const hasMatch = this.hasAnyMatchAt(r, c) || this.hasAnyMatchAt(nr, nc);
          this.grid[r][c] = cell;
          this.grid[nr][nc] = nCell;
          if (hasMatch) count++;
        }
      }
    }
    return count;
  }

  private hasAnyMatchAt(r: number, c: number): boolean {
    const kind = this.grid[r][c]?.kind;
    if (!kind || kind === 'stone') return false;

    let h = 1;
    for (let dc = c - 1; dc >= 0 && this.grid[r][dc]?.kind === kind; dc--) h++;
    for (let dc = c + 1; dc < GRID_COLS && this.grid[r][dc]?.kind === kind; dc++) h++;
    if (h >= 3) return true;

    let v = 1;
    for (let dr = r - 1; dr >= 0 && this.grid[dr][c]?.kind === kind; dr--) v++;
    for (let dr = r + 1; dr < GRID_ROWS && this.grid[dr][c]?.kind === kind; dr++) v++;
    return v >= 3;
  }

  public spawnStoneBlocker(maxStones = 6): Vec2 | null {
    if (this.state !== 'idle') return null;

    let stoneCount = 0;
    const candidates: { r: number; c: number }[] = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const cell = this.grid[r][c];
        if (!cell) continue;
        if (cell.kind === 'stone') {
          stoneCount++;
        } else if (!cell.removing && r >= 2) {
          candidates.push({ r, c });
        }
      }
    }

    if (stoneCount >= maxStones || candidates.length === 0) return null;

    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    for (const cand of candidates) {
      const cell = this.grid[cand.r][cand.c];
      if (!cell || cell.kind === 'stone') continue;
      const prevKind = cell.kind;
      cell.kind = 'stone';
      if (this.countValidMoves() > 0) {
        if (this.selected?.row === cand.r && this.selected?.col === cand.c) {
          this.selected = null;
        }
        cell.scale = 0.35;
        return this.getCellCenter(cand.r, cand.c);
      }
      cell.kind = prevKind;
    }

    return null;
  }

  private shuffleBoard(): void {
    const elementCells: { r: number; c: number; kind: TileKind }[] = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const cell = this.grid[r][c];
        if (cell && cell.kind !== 'stone') {
          elementCells.push({ r, c, kind: cell.kind });
        }
      }
    }

    for (let attempt = 0; attempt < 30; attempt++) {
      const kinds = elementCells.map((e) => e.kind);
      for (let i = kinds.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
      }
      elementCells.forEach((e, idx) => {
        const cell = this.grid[e.r][e.c]!;
        cell.kind = kinds[idx];
        cell.scale = 0.4;
      });
      if (this.findMatches().length === 0 && this.countValidMoves() > 0) return;
    }

    this.initBoard();
  }
}
