// What the lesson's demos draw with: a straight border cut at the edges of a drawing, its street, and the two groups.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlane, pair, type Plane } from "@/scripts/learn/kit/plane";
import type { Plot, Point } from "@/scripts/learn/kit/plot";
import { type Border, type Cases, scoreOf } from "./samples";
import "./view.css";

export type Context = Pick<DemoContext<object, unknown>, "locale" | "symbols" | "signal">;
/** The height left to a drawing when the rest of the demo takes `rest`: on a phone, less, so that the sentence is seen with it. */
export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least = 200, most = 340) => Math.max(least, Math.min(innerWidth < 768 ? 0.88 * most : most, Math.floor(room() - rest)));

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
export function drawing(): HTMLCanvasElement {
  const canvas = element("canvas");
  canvas.setAttribute("aria-hidden", "true");
  return canvas;
}

export interface Window {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
/** Where the score is `level`, from one edge of the window to the other; null when it does not cross it. */
export function lineAt({ w: [a, b], b: c }: Border, level: number, { x0, x1, y0, y1 }: Window): [Point, Point] | null {
  const ends: Point[] = [], at = (point: Point) => {
    if (!ends.some(({ x, y }) => Math.hypot(x - point.x, y - point.y) < 1e-9)) ends.push(point);
  };
  if (b) for (const x of [x0, x1]) {
    const y = (level - c - a * x) / b;
    if (y >= y0 && y <= y1) at({ x, y });
  }
  if (a) for (const y of [y0, y1]) {
    const x = (level - c - b * y) / a;
    if (x >= x0 && x <= x1) at({ x, y });
  }
  return ends.length > 1 ? [ends[0], ends[1]] : null;
}
/** The border, and the two edges of its street dashed. */
export function rule(plot: Plot, border: Border, window: Window, { edges = 1, dashed = false } = {}): void {
  const middle = lineAt(border, 0, window);
  if (edges) for (const level of [-edges, edges]) {
    const edge = lineAt(border, level, window);
    if (edge) plot.line(edge, { dashed: true, thin: true });
  }
  if (middle) plot.line(middle, { dashed });
}
/** The first group full, the other hollow. */
export function groups(plot: Plot, { x, y }: Cases, size = 10, quiet = false): void {
  const of = (side: number): Point[] => x.filter((_, i) => y[i] === side).map(pair);
  plot.points(of(-1), { shape: "ring", size, quiet, packed: size < 9 });
  plot.points(of(1), { size, quiet, packed: size < 9 });
}

/** A plane with a border, its street shaded, and the cases. */
export function createStreet(context: Context, { reach, height, labels, border, edges = 1, paint }: { reach: number; edges?: number; height(): number; labels: { x: string; y: string }; border(): Border | null; paint(plane: Plane, window: Window): void }): Plane {
  return createPlane(context, {
    reach, height, labels,
    paint(plane) {
      const now = border(), window = { x0: -plane.side(), x1: plane.side(), y0: -reach, y1: reach };
      if (now) {
        plane.shade((x, y) => Math.abs(scoreOf(now, [x, y])) < 1);
        rule(plane.plot, now, window, { edges });
      }
      paint(plane, window);
    },
  });
}
