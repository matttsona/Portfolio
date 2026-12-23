// The pointer, or a finger, is a boat that goes by: what it leaves on the water, for a moment. (What it does
// to the letters is theirs: digits.ts.)
import { hash2 } from "../hub/harbour/art/noise";

interface Trace {
  x: number;
  y: number;
  /** Across its way. */
  nx: number;
  ny: number;
  age: number;
}

/** Seconds a trace lasts; how fast its two sides part (CSS px a second); the way between two traces (CSS px). */
const LASTS = 1.3, PARTS = 26, EVERY = 9;
const MOST = 60;

export class Wake {
  private readonly traces: Trace[] = [];
  private last: { x: number; y: number } | null = null;

  constructor(private readonly unit: number) {}

  get busy(): boolean {
    return this.traces.length > 0;
  }

  /** The boat is here now. */
  pass(x: number, y: number): void {
    const { last, unit } = this;
    if (!last) return void (this.last = { x, y });
    const dx = x - last.x, dy = y - last.y, way = Math.hypot(dx, dy) * unit;
    if (way < EVERY) return;
    const n = Math.min(12, Math.floor(way / EVERY));
    for (let k = 1; k <= n; k++) this.traces.push({ x: last.x + (dx * k) / n, y: last.y + (dy * k) / n, nx: (-dy * unit) / way, ny: (dx * unit) / way, age: ((n - k) / n) * 0.03 });
    this.traces.splice(0, Math.max(0, this.traces.length - MOST));
    this.last = { x, y };
  }

  /** It is gone: the next one starts elsewhere. */
  leave(): void {
    this.last = null;
  }

  clear(): void {
    this.traces.length = 0;
    this.last = null;
  }

  step(seconds: number): void {
    for (const trace of this.traces) trace.age += seconds;
    while (this.traces.length && this.traces[0].age > LASTS) this.traces.shift();
  }

  /** On the water, from the row `horizon` down: two lines of foam parting, calm water between them. */
  draw(context: CanvasRenderingContext2D, ink: string, horizon: number): void {
    if (!this.traces.length) return;
    const { unit } = this, px = (css: number) => Math.max(1, Math.round(css / unit));
    const sides = (visit: (x: number, y: number, left: number, i: number) => void) => this.traces.forEach(({ x, y, nx, ny, age }, i) => {
      const left = 1 - age / LASTS, off = (2 + age * PARTS) / unit;
      // (The water lies flat: what goes away from the viewer looks half as far.)
      for (const side of [-1, 1]) if (y + ny * off * side * 0.5 > horizon + 3) visit(Math.round(x + nx * off * side), Math.round(y + ny * off * side * 0.5), left, i);
    });
    context.globalCompositeOperation = "destination-out";
    context.fillStyle = "#000";
    sides((x, y, left) => context.fillRect(x - px(5 * left + 2), y - px(1), px(10 * left + 4), px(3)));
    context.globalCompositeOperation = "source-over";
    context.fillStyle = ink;
    sides((x, y, left, i) => {
      if (hash2(i, Math.round(x), 81) > left + 0.35) return;
      context.fillRect(x - px(3 * left + 1), y, px(6 * left + 2), px(1));
    });
  }
}
