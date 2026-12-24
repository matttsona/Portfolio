// What the lesson's demos draw with: points told apart by the shape of their group, and the tree of the joins.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Locale } from "@/scripts/learn/kit/format";
import { createPlot, type Axis, type Plot, type Shape } from "@/scripts/learn/kit/plot";
import type { Join } from "./model";
import { brackets, type Point } from "./tree";
import "./view.css";

export type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;

/** The words every demo needs. */
export const words = {
  it: { flipper: "pinna, mm", bill: "becco, mm", far: "distanza", nearest: "Più vicini", farthest: "Più lontani", average: "Media", ward: "Ward" },
  en: { flipper: "flipper, mm", bill: "bill, mm", far: "distance", nearest: "Nearest", farthest: "Farthest", average: "Average", ward: "Ward" },
};
export function element(tag: string, className = "", text = ""): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
/** Side by side, or one over the other where there is no room. */
export function beside(className: string, ...children: HTMLElement[]): HTMLElement {
  const box = element("div", className);
  box.append(...children);
  return box;
}
export const isWide = () => innerWidth >= 768;
/** px for a drawing: what is left when `rest` px of other things are on screen with it; two on a phone share it. */
export const share = (context: Pick<Context, "room">, rest: number, least = 170, most = 360) => Math.max(least, Math.min(most, Math.floor((context.room() - rest) / (isWide() ? 1 : 2))));

export interface Box {
  x: Axis;
  y: Axis;
}
export const FEW: Box = { x: { min: 178, max: 236, step: 10 }, y: { min: 30, max: 60, step: 10 } };
export const MANY: Box = { x: { min: 170, max: 234, step: 10 }, y: { min: 30, max: 62, step: 10 } };
export const SQUARE: Box = { x: { min: 0, max: 10, step: 0 }, y: { min: 0, max: 10, step: 0 } };

function canvasOf(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  return canvas;
}
/** A field where a unit is as long across as up, so that distances can be seen. */
export function createField(context: Context, { box, height, paint }: { box: Box; height: () => number; paint(plot: Plot): void }) {
  const canvas = canvasOf(), named = box.x.step !== 0, side = named ? { top: 24, right: 14, bottom: 36, left: 34 } : { top: 8, right: 8, bottom: 8, left: 8 };
  function now(): Box {
    const out = { x: { ...box.x, label: named ? words[context.locale].flipper : undefined }, y: { ...box.y, label: named ? words[context.locale].bill : undefined } };
    const wide = canvas.clientWidth - side.left - side.right, tall = canvas.clientHeight - side.top - side.bottom;
    const size = Math.min(wide / (box.x.max - box.x.min), tall / (box.y.max - box.y.min));
    for (const [axis, px] of [[out.x, wide], [out.y, tall]] as const) {
      const more = (px / size - (axis.max - axis.min)) / 2;
      axis.min -= more;
      axis.max += more;
    }
    return out;
  }
  const plot = createPlot(canvas, { x: () => now().x, y: () => now().y, padding: side, height, paint(plot) {
    if (named) plot.axes();
    paint(plot);
  } }, context);
  return { canvas, plot };
}

/** The marks of the groups, in order. */
const SHAPES: Shape[] = ["disc", "triangle", "square", "ring", "cross", "frame"];
export function drawGroups(plot: Plot, points: readonly Point[], groups: readonly number[], size: number): void {
  for (let g = 0; g <= Math.max(...groups); g++) {
    const own = points.filter((_, i) => groups[i] === g), shape = SHAPES[g % SHAPES.length];
    if (own.length) plot.points(own, { shape, size: shape === "cross" ? size - 2 : size, packed: size < 8 });
  }
}

export interface TreeOptions {
  joins(): readonly Join[];
  /** How many joins are made so far; all, if left out. */
  made?(): number;
  top: number | (() => number);
  step: number | (() => number);
  label: string;
  /** The names of the points, under their leaves: only where they fit. */
  names?: (i: number) => string;
  /** The height of the cut, if there is one. */
  cut?(): number | null;
  height: () => number;
}
/** The tree of the joins, leaves at the bottom: how high a bracket is says how far apart the two groups were. */
export function createTree(context: Context, { joins, made, top, step, label, names, cut, height }: TreeOptions) {
  const canvas = canvasOf(), read = (value: number | (() => number)) => (typeof value === "function" ? value() : value);
  const plot = createPlot(canvas, {
    x: () => ({ min: 0.2, max: joins().length + 1.8, step: 0 }), y: () => ({ min: 0, max: read(top), step: read(step), label }), height,
    padding: { top: 24, right: 8, bottom: names ? 26 : 12, left: 34 },
    paint(plot) {
      const all = joins(), { order, drawn } = brackets(all), done = made?.() ?? drawn.length;
      plot.axes();
      const at = cut?.();
      if (at != null) plot.line([{ x: 0.2, y: at }, { x: all.length + 1.8, y: at }], { dashed: true });
      drawn.slice(0, done).forEach(({ left, right, height }, i) => {
        const y = Math.min(height, read(top));
        plot.line([left, { x: left.x, y }, { x: right.x, y }, right], { thin: !(made && i === done - 1) });
      });
      if (names) order.forEach((i, x) => plot.text(names(i), { x: x + 1, y: 0 }, { align: "center", dy: 16 }));
    },
  }, context);
  return { canvas, plot };
}

/** "1, 4 e 7" */
export function listed(items: readonly (string | number)[], locale: Locale): string {
  const all = items.map(String);
  return all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} ${locale === "it" ? "e" : "and"} ${all.at(-1)}`;
}
