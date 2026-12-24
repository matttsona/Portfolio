// What the lesson's demos draw with: points told apart by the shape of their group, a circle around one of them, and the
// ones left alone as small crosses.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot, type Shape } from "@/scripts/learn/kit/plot";
import type { Point } from "./space";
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
  const alone = points.filter((_, i) => groups[i] < 0);
  if (alone.length) plot.points(alone, { shape: "cross", size: size - 3, quiet: true, packed: size < 8 });
  for (let g = 0; g <= Math.max(...groups); g++) {
    const own = points.filter((_, i) => groups[i] === g);
    if (own.length) plot.points(own, { shape: SHAPES[g % SHAPES.length], size, packed: size < 8 });
  }
}
export function drawCircle(plot: Plot, { x, y }: Point, radius: number, thin = false): void {
  plot.line(Array.from({ length: 61 }, (_, i) => ({ x: x + radius * Math.cos((i * Math.PI) / 30), y: y + radius * Math.sin((i * Math.PI) / 30) })), { thin });
}
