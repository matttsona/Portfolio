// What the lesson's demos draw with: canvases, the two groups, and how much of a phone a drawing may take.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Plot, Point } from "@/scripts/learn/kit/plot";
import "./view.css";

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
/** A curve, only where its height is inside the drawing. */
export function within(plot: Plot, points: readonly Point[], low: number, high: number, mark?: Parameters<Plot["line"]>[1]): void {
  let run: Point[] = [];
  for (const point of [...points, { x: 0, y: NaN }]) {
    if (point.y >= low && point.y <= high) run.push(point);
    else {
      if (run.length > 1) plot.line(run, mark);
      run = [];
    }
  }
}
/** The first group full, the other hollow. */
export function groups(plot: Plot, points: readonly Point[], y: readonly number[], size = 10): void {
  plot.points(points.filter((_, i) => y[i] < 0), { shape: "ring", size, packed: true });
  plot.points(points.filter((_, i) => y[i] > 0), { size, packed: true });
}
