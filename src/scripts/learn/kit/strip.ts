// Data of two groups along one axis: the first group piles up from the middle line, the second hangs from it, so
// each mark is at its own value and none covers another. The marks the model gets wrong are in full ink, the others
// step back. What the model answers is drawn behind, by whoever uses the strip. And the key to the marks.
import type { DemoContext } from "./demo";
import { createPlot, type Axis, type Plot, type Point } from "./plot";
import { pile } from "./swarm";
import "./strip.css";

type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;

export interface Item {
  x: number;
  /** 0 above the line, 1 under it. */
  y: number;
}
export interface StripOptions {
  axis: Axis;
  items(): readonly Item[];
  wrong(i: number): boolean;
  /** Not judged yet: it neither stands out nor is wrong. */
  hidden?(i: number): boolean;
  /** The mark the step is about. */
  ring?(): number | undefined;
  /** The smallest and the biggest mark, px. */
  size: [least: number, most: number];
  /** px the strip may take: the marks shrink for it, down to the smallest. */
  tallest?(): number;
  /** Room for this many rows on each side, whatever the data. */
  rows?: number;
  /** px over the marks, for what `behind` writes there. */
  top?: number;
  /** Under the marks: the answers. The strip goes from `low` to `high`. */
  behind?(plot: Plot, low: number, high: number): void;
  symbol?: string;
}

/** The sides, px: a drawing with the same ones has the same x under this. */
export const SIDES = { left: 30, right: 12 };

export function createStrip(context: Context, { axis, items, wrong, hidden = () => false, ring, size: [least, most], tallest = () => Infinity, rows = 1, top = 22, behind, symbol }: StripOptions): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const pad = { top, bottom: axis.label ? 34 : 20, ...SIDES };
  let size = most, up = rows, down = rows;
  let places: Point[] = [], laid = "", laidFor: readonly Item[] | undefined;

  function lay(width: number, mark: number): number {
    const all = items(), scale = (width - pad.left - pad.right) / (axis.max - axis.min);
    size = mark;
    places = new Array(all.length);
    [up, down] = [0, 1].map((group) => {
      const own = all.map((_, i) => i).filter((i) => all[i].y === group);
      const piled = pile(own.map((i) => all[i].x), (mark + 1) / scale);
      own.forEach((i, k) => (places[i] = { x: all[i].x, y: (piled[k] + 1) * (group ? -1 : 1) }));
      return Math.max(rows, ...piled.map((row) => row + 1));
    });
    return Math.round((up + down + 1.5) * (mark + 1)) + pad.top + pad.bottom;
  }
  let height = 0;
  const plot = createPlot(canvas, {
    x: axis,
    y: () => ({ min: -down - 0.75, max: up + 0.75, step: 0 }),
    padding: pad,
    height(width) {
      const all = items(), limit = tallest(), question = `${width} ${limit}`;
      // (Asked at every frame of a glide.)
      if (question === laid && all === laidFor) return height;
      [laid, laidFor] = [question, all];
      let mark = most;
      while ((height = lay(width, mark)) > limit && mark > least) mark -= 0.5;
      return height;
    },
    paint(plot) {
      const all = items(), low = -down - 0.75, high = up + 0.75;
      behind?.(plot, low, high);
      plot.axes();
      plot.line([{ x: axis.min, y: 0 }, { x: axis.max, y: 0 }], { thin: true });
      for (const group of [0, 1]) for (const mistaken of [false, true]) {
        const points = places.filter((_, i) => all[i].y === group && !hidden(i) && wrong(i) === mistaken);
        plot.points(points, { shape: group ? "frame" : "disc", size, packed: true, quiet: !mistaken, symbol });
      }
      const at = ring?.();
      if (at !== undefined && !hidden(at)) plot.highlight(places[at], size / 2 + 4);
    },
  }, context);
  return { canvas, plot };
}

export type MarkName = "disc" | "frame" | "square" | "ring" | "cross" | "shade";
/** What the marks mean. `strong`: in full ink. */
export function createKey(entries: { mark: MarkName; text: string; strong?: boolean; symbol?: string }[]): HTMLElement {
  const key = document.createElement("p");
  key.className = "demo-key marks-key";
  for (const { mark, text, strong, symbol } of entries) {
    const item = document.createElement("span"), sign = document.createElement("i");
    sign.className = `mark mark-${mark}`;
    if (strong) sign.classList.add("strong");
    if (symbol) item.dataset.symbol = symbol;
    item.append(sign, text);
    key.append(item);
  }
  return key;
}
