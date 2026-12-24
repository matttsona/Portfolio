// What the lesson's demos draw with: the flippers as bars under their bells, points told apart by the shape of their
// group, and hills seen from above.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot, type Shape } from "@/scripts/learn/kit/plot";
import { bell, type Bell } from "./model";
import { FLIPPERS } from "./penguins";
import { outline, type Hill, type Point } from "./plane";
import "./view.css";

export type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;

export function element(tag: string, className = "", text = ""): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
export function beside(className: string, ...children: HTMLElement[]): HTMLElement {
  const box = element("div", className);
  box.append(...children);
  return box;
}
export const isWide = () => innerWidth >= 768;
/** px for a drawing: what is left when `rest` px of other things are on screen with it. */
export const share = (context: Pick<Context, "room">, rest: number, least = 200, most = 380) => Math.max(least, Math.min(most, Math.floor(context.room() - rest)));

/** A field where a unit is as long across as up, so that distances can be seen. */
export function createField(context: Context, { x, y, height, paint }: { x: [number, number]; y: [number, number]; height: () => number; paint(plot: Plot): void }) {
  const canvas = document.createElement("canvas"), pad = 8;
  canvas.setAttribute("aria-hidden", "true");
  function range(axis: 0 | 1) {
    const spans = [x, y].map(([min, max]) => max - min), px = [canvas.clientWidth - 2 * pad, canvas.clientHeight - 2 * pad];
    const unit = Math.min(px[0] / spans[0], px[1] / spans[1]), more = (px[axis] / unit - spans[axis]) / 2, [min, max] = axis ? y : x;
    return { min: min - more, max: max + more, step: 0 };
  }
  const plot = createPlot(canvas, { x: () => range(0), y: () => range(1), padding: { top: pad, right: pad, bottom: pad, left: pad }, height, paint }, context);
  return { canvas, plot };
}
export const SQUARE = { x: [0, 10] as [number, number], y: [0, 10] as [number, number] };

const SHAPES: Shape[] = ["disc", "triangle", "square", "ring", "frame"];
/** Groups past the fifth take the marks again from the first. */
export function drawGroups(plot: Plot, points: readonly Point[], groups: readonly number[], size: number): void {
  for (let g = 0; g <= Math.max(...groups); g++) {
    const own = points.filter((_, i) => groups[i] === g);
    if (own.length) plot.points(own, { shape: SHAPES[g % SHAPES.length], size, packed: size < 8 });
  }
}
/** A hill seen from above: one and two spreads from its top. */
export function drawHill(plot: Plot, hill: Hill): void {
  plot.line(outline(hill, 2));
  plot.line(outline(hill, 1), { dashed: true });
}

const BIN = 3, BARS = Array.from({ length: 21 }, (_, i) => {
  const from = 171 + BIN * i, own = FLIPPERS.map((_, j) => j).filter((j) => FLIPPERS[j] >= from && FLIPPERS[j] < from + BIN);
  return { from, own, height: own.length / FLIPPERS.length / BIN };
}).filter(({ own }) => own.length);
export const heightOf = (x: number, bells: readonly Bell[]) => bells.reduce((sum, { weight, mean, spread }) => sum + weight * bell(x, mean, spread), 0);
/** The 342 flippers as bars, with the bells over them. `own`: each bar split between two bells. `more`: drawn on top. */
export function createBars(context: Context, { bells, own, label, height, more }: { bells(): readonly Bell[]; own?(): readonly (readonly number[])[]; label: string; height: () => number; more?(plot: Plot): void }) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const top = () => Math.max(0.05, ...bells().map(({ weight, spread }) => (weight * 1.1) / (spread * Math.sqrt(2 * Math.PI))));
  const plot = createPlot(canvas, {
    x: { min: 168, max: 236, step: 10, label }, y: () => ({ min: 0, max: top(), step: 0 }), height, padding: { top: 16, left: 8, right: 8 },
    paint(plot) {
      const parts = own?.();
      for (const { from, own, height } of BARS) {
        const first = parts ? (height * own.reduce((sum, i) => sum + parts[i][0], 0)) / own.length : 0, x0 = from + 0.15, x1 = from + BIN - 0.15;
        if (first) plot.region({ x0, x1, y0: 0, y1: first }, { level: 0.75 });
        if (height > first) plot.region({ x0, x1, y0: first, y1: height }, { level: 0.25 });
      }
      plot.axes();
      const across = Array.from({ length: 137 }, (_, i) => 168 + i / 2), some = bells();
      some.forEach((one, g) => {
        plot.line(across.map((x) => ({ x, y: heightOf(x, [one]) })), { dashed: g === 1 });
      });
      more?.(plot);
    },
  }, context);
  return { canvas, plot };
}
/** The two bells EM finds in the flippers. */
export const TWO: Bell[] = [{ weight: 0.601, mean: 190.91, spread: 6.49 }, { weight: 0.399, mean: 215.97, spread: 7.29 }];
