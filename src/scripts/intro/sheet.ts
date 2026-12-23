// The sheet the intro is written on: a grid of characters with a depth each, and the strokes that write
// them (pure: no DOM). A line becomes the character that has its direction and its place in the cell
// ("_.-'" for the town's gentle iso slopes, "/" and "\" for the steep ones, "|" upright). What stands in
// front blanks what is behind it, as it does in the scene. A stroke is a hand: its cells are written one
// after another, in the order the hand meets them.
import { BLOCK, codeOf, type Cell } from "./glyphs";

export interface Dot {
  x: number;
  y: number;
}

/** One hand at work: when it starts, and how long it takes over its cells (ms). */
export interface Hand {
  start: number;
  duration: number;
}

export class Sheet {
  readonly cols: number;
  readonly rows: number;
  private readonly code: Uint8Array;
  private readonly depth: Float32Array;
  private readonly owner: Int16Array;
  private readonly order: Int32Array;
  private readonly hands: Hand[] = [];
  private count = 0;

  /** `left`, `top`: the point of the drawing at the sheet's corner; `scale`: canvas px for each of its units. */
  constructor(width: number, height: number, readonly cell: Cell, readonly left: number, readonly top: number, readonly scale = 1) {
    this.cols = Math.ceil(width / cell.width);
    this.rows = Math.ceil(height / cell.height);
    const n = this.cols * this.rows;
    this.code = new Uint8Array(n);
    this.depth = new Float32Array(n).fill(-Infinity);
    this.owner = new Int16Array(n).fill(-1);
    this.order = new Int32Array(n);
  }

  hand(start: number, duration: number): number {
    return this.hands.push({ start, duration }) - 1;
  }

  /** The grid's own coordinates (cells, with fractions) of a point of the drawing. */
  private u(x: number): number {
    return ((x - this.left) * this.scale) / this.cell.width;
  }
  private v(y: number): number {
    return ((y - this.top) * this.scale) / this.cell.height;
  }
  /** The middle of a cell, in the drawing. */
  at(col: number, row: number): Dot {
    return { x: this.left + ((col + 0.5) * this.cell.width) / this.scale, y: this.top + ((row + 0.5) * this.cell.height) / this.scale };
  }
  colOf(x: number): number {
    return Math.floor(this.u(x));
  }
  rowOf(y: number): number {
    return Math.floor(this.v(y));
  }

  /** Writes a character in a cell unless something nearer is there; a space blanks it. */
  put(col: number, row: number, character: string, depth: number, hand: number): void {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return;
    const i = row * this.cols + col;
    if (depth < this.depth[i]) return;
    this.depth[i] = depth;
    this.code[i] = codeOf(character);
    this.owner[i] = hand;
    this.order[i] = this.count++;
  }

  /** Whether nothing has been written or blanked in a cell. */
  free(col: number, row: number): boolean {
    return col >= 0 && row >= 0 && col < this.cols && row < this.rows && this.depth[row * this.cols + col] === -Infinity;
  }

  /** A line through points of the drawing, each cell in the character that looks like it. */
  line(points: readonly Dot[], depth: number, hand: number): void {
    for (let i = 0; i + 1 < points.length; i++) this.segment(points[i], points[i + 1], depth, hand);
  }

  private segment(p: Dot, q: Dot, depth: number, hand: number): void {
    const x0 = this.u(p.x), y0 = this.v(p.y), x1 = this.u(q.x), y1 = this.v(q.y);
    const dx = x1 - x0, dy = y1 - y0;
    if (Math.abs(dy) > Math.abs(dx)) {
      // Steep: a character a row, where the line crosses the row's middle.
      const upright = Math.abs(dx) < Math.abs(dy) * 0.34;
      let last = 0;
      const way = Math.sign(dy), from = Math.floor(Math.min(y0, y1) + 0.35), to = Math.ceil(Math.max(y0, y1) - 0.35);
      for (let k = 0; k < to - from; k++) {
        const row = way > 0 ? from + k : to - 1 - k;
        const t = Math.max(0, Math.min(1, (row + 0.5 - y0) / dy));
        const col = Math.floor(x0 + dx * t);
        // (An upright that leans steps from a column to the next with a slash.)
        const steps = k > 0 && col !== last;
        last = col;
        this.put(col, row, upright && !steps ? "|" : dx * dy > 0 ? "\\" : "/", depth, hand);
      }
      return;
    }
    const slope = dx === 0 ? 0 : dy / dx;
    const way = Math.sign(dx) || 1, from = Math.floor(Math.min(x0, x1) + 0.35), to = Math.ceil(Math.max(x0, x1) - 0.35);
    for (let k = 0; k < to - from; k++) {
      const col = way > 0 ? from + k : to - 1 - k;
      const y = y0 + slope * (Math.max(Math.min(x0, x1), Math.min(Math.max(x0, x1), col + 0.5)) - x0);
      this.level(col, y, slope, depth, hand);
    }
  }

  /** The character for a line that crosses a column at height `y` (cells), going down `slope` cells a column. */
  private level(col: number, y: number, slope: number, depth: number, hand: number): void {
    const row = Math.floor(y), place = y - row;
    if (Math.abs(slope) > 0.6) this.put(col, row, slope > 0 ? "\\" : "/", depth, hand);
    else if (place < 0.16) this.put(col, row - 1, "_", depth, hand);
    else this.put(col, row, place < 0.38 ? "'" : place < 0.64 ? "-" : place < 0.84 ? "." : "_", depth, hand);
  }

  /**
   * An outline that has one height at each x (a shore, a terrace's edge), its points in either direction
   * along x, each with its depth: one character a column, never a gap, the drops joined upright.
   */
  profile(points: readonly (Dot & { depth: number })[], hand: number): void {
    const columns = new Map<number, { y: number; depth: number; n: number }>();
    for (const p of points) {
      const col = this.colOf(p.x), c = columns.get(col) ?? { y: 0, depth: 0, n: 0 };
      c.y += this.v(p.y);
      c.depth += p.depth;
      c.n++;
      columns.set(col, c);
    }
    const list = [...columns].map(([col, c]) => ({ col, y: c.y / c.n, depth: c.depth / c.n + 0.5 }));
    // A steady hand: the shore's smallest frets are below the size of a character.
    const smooth = list.map((c, i) => (i && i < list.length - 1 && Math.abs(list[i - 1].y - list[i + 1].y) < 1 ? (list[i - 1].y + c.y * 2 + list[i + 1].y) / 4 : c.y));
    for (const [i, { col, depth }] of list.entries()) {
      const y = smooth[i], before = smooth[Math.max(0, i - 1)], after = smooth[Math.min(list.length - 1, i + 1)];
      const way = list.length > 1 ? Math.sign(list[list.length - 1].col - list[0].col) : 1;
      this.level(col, y, i ? (Math.abs(after - y) > 1.2 ? 0 : ((after - before) / 2) * way) : 0, depth, hand);
      if (i + 1 >= list.length || Math.abs(after - y) < 1.2) continue;
      const down = Math.sign(after - y);
      for (let row = Math.floor(y) + down; down > 0 ? row <= Math.floor(after) : row >= Math.floor(after); row += down) this.put(col, row, "|", depth, hand);
    }
  }

  /** The cells whose middle lies in a polygon of the drawing, row by row (or column by column when `across`). */
  fill(points: readonly Dot[], character: (col: number, row: number) => string | null, depth: number, hand: number, across = false): void {
    const us = points.map((p) => this.u(p.x)), vs = points.map((p) => this.v(p.y));
    const c0 = Math.max(0, Math.floor(Math.min(...us))), c1 = Math.min(this.cols - 1, Math.ceil(Math.max(...us)));
    const r0 = Math.max(0, Math.floor(Math.min(...vs))), r1 = Math.min(this.rows - 1, Math.ceil(Math.max(...vs)));
    const inside = (u: number, v: number) => {
      let odd = false;
      for (let i = 0, j = us.length - 1; i < us.length; j = i++) {
        if (vs[i] > v !== vs[j] > v && u < ((us[j] - us[i]) * (v - vs[i])) / (vs[j] - vs[i]) + us[i]) odd = !odd;
      }
      return odd;
    };
    const visit = (col: number, row: number) => {
      if (!inside(col + 0.5, row + 0.5)) return;
      const c = character(col, row);
      if (c !== null) this.put(col, row, c, depth, hand);
    };
    if (across) for (let col = c0; col <= c1; col++) for (let row = r0; row <= r1; row++) visit(col, row);
    else for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) visit(col, row);
  }

  /**
   * What is left to see, as the hands write it: each cell is a block for a moment, the pen at work, and then
   * its character, so that every hand shows as a cursor running along its line.
   */
  script(): Script {
    const cells: number[][] = this.hands.map(() => []);
    for (let i = 0; i < this.code.length; i++) if (this.code[i] > 0 && this.owner[i] >= 0) cells[this.owner[i]].push(i);
    const marks: { cell: number; code: number; time: number }[] = [];
    const pen = codeOf(BLOCK);
    for (const [k, list] of cells.entries()) {
      list.sort((a, b) => this.order[a] - this.order[b]);
      const { start, duration } = this.hands[k];
      const pace = duration / list.length, held = Math.max(17, Math.min(60, pace * 1.6));
      for (const [n, cell] of list.entries()) {
        const time = start + pace * (n + 0.5);
        marks.push({ cell, code: pen, time }, { cell, code: this.code[cell], time: time + held });
      }
    }
    marks.sort((a, b) => a.time - b.time);
    return {
      cells: Int32Array.from(marks, (m) => m.cell),
      codes: Uint8Array.from(marks, (m) => m.code),
      times: Float32Array.from(marks, (m) => m.time),
    };
  }
}

/** The marks on the sheet in the order they are made: the cell, the character and the time (ms). */
export interface Script {
  cells: Int32Array;
  codes: Uint8Array;
  times: Float32Array;
}
