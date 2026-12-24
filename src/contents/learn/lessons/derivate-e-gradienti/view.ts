// What the lesson's demos draw with: the trail as a mountain seen from the side, a curve under it, the land as a map.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Plane } from "@/scripts/learn/kit/plane";
import { createPlot, type Plot, type Point } from "@/scripts/learn/kit/plot";
import { LANDS, level, LONG, type Land } from "./ground";
import { altitude } from "./model";
import "./view.css";

export const words = {
  it: { km: "km percorsi", height: "altezza, m", steep: "pendenza, %", east: "verso est, km", north: "verso nord, km", walk: "Dove sei" },
  en: { km: "km walked", height: "height, m", steep: "slope, %", east: "to the east, km", north: "to the north, km", walk: "Where you are" },
};
type Word = "km" | "height" | "steep" | "east" | "north" | "walk";
type Context = Omit<DemoContext<object, unknown, Word>, "store" | "stepper">;

export const tall = ({ room }: Pick<Context, "room">, rest: number, least = 200, most = 360) => Math.max(least, Math.min(most, Math.floor(room() - rest)));
type Drawing = { canvas: HTMLCanvasElement; plot: Plot };
export function newCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  return canvas;
}
export const sample = (f: (x: number) => number, from: number, to: number, count = 120): Point[] =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count).map((x) => ({ x, y: f(x) }));

/** The trail from the side: the ground dithered, a walker, and the straight line as steep as the ground there. */
export function createTrail(context: Context, { at, slope, height }: { at(): number; slope(): number; height(): number }): Drawing {
  const canvas = newCanvas(), low = 900, high = 1420;
  const plot = createPlot(canvas, {
    x: { min: 0, max: LONG, step: 1, label: context.t("km") }, y: { min: low, max: high, step: 100, label: context.t("height") },
    padding: { top: 24, right: 14, bottom: 38, left: 38 }, height,
    paint(plot) {
      const line = sample(altitude, 0, LONG), x = at(), y = altitude(x), m = slope();
      line.slice(1).forEach((point, i) => plot.region({ x0: line[i].x, x1: point.x, y0: low, y1: (line[i].y + point.y) / 2 }, { level: 0.125 }));
      plot.axes();
      plot.line(line);
      // (As far as it stays in the drawing.)
      const reach = Math.min(1.5, m > 0 ? (high - y) / m : Infinity, m < 0 ? (y - high) / m : Infinity), back = Math.min(1.5, m > 0 ? (y - low) / m : Infinity);
      const from = Math.max(-x, -back), to = Math.min(LONG - x, reach);
      plot.line([{ x: x + from, y: y + m * from }, { x: x + to, y: y + m * to }], { dashed: true, symbol: "slope" });
      plot.points([{ x, y }], { shape: "square", size: 10 });
    },
  }, context);
  return { canvas, plot };
}

/** A quantity along the trail, drawn as far as the walker has gone; 0 is marked. */
export function createTrace(context: Context, { value, at, label, min, max, step, height }: { value(x: number): number; at(): number; label: string; min: number; max: number; step: number; height(): number }): Drawing {
  const canvas = newCanvas();
  const plot = createPlot(canvas, {
    x: { min: 0, max: LONG, step: 1, label: context.t("km") }, y: { min, max, step, label },
    padding: { top: 24, right: 14, bottom: 38, left: 38 }, height,
    paint(plot) {
      const x = at();
      plot.axes();
      if (min < 0) plot.line([{ x: 0, y: 0 }, { x: LONG, y: 0 }], { thin: true });
      plot.line(sample(value, 0, LONG), { thin: true });
      if (x) plot.line(sample(value, 0, x));
      plot.points([{ x, y: value(x) }], { shape: "square", size: 10 });
    },
  }, context);
  return { canvas, plot };
}

/** The land from above: a line through all the points of the same height, every 100 m, with some of the heights. */
export function drawLand({ plot, trace, side }: Plane, land: Land): void {
  for (let height = 500; height <= 1900; height += 100) {
    for (const line of level(land, height)) trace(line, { thin: true });
    const off = height - LANDS[land](0, 0), diagonal = Math.sqrt(Math.abs(off) / 40);
    // (Every other line has its height: on a phone there is no room for more.)
    if ((off / 100) % 2 === 0) continue;
    // (On the diagonal of a peak or a bowl; on a saddle where the line crosses an axis.)
    const [x, y] = land !== "saddle" ? [-diagonal, diagonal] : off > 0 ? [-Math.sqrt(off / 10), 0] : [0, Math.sqrt(-off / 30)];
    if (level(land, height).length && Math.abs(x) < side() - 0.4 && y < 3.3) plot.text(String(height), { x, y }, { dy: 4 });
  }
}
