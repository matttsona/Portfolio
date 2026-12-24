// What the lesson's demos draw with: a field of points told apart by the shape of their group, and a row for each method.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Axis, type Plot, type Shape } from "@/scripts/learn/kit/plot";
import { METHODS } from "./runs";
import type { Point } from "./shapes";
import "./view.css";

export type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;

export const words = {
  it: { kmeans: "K-means", ward: "Gerarchico", hdbscan: "HDBSCAN", mixture: "Campane", round: "Tondi", sizes: "Grande e piccolo", strips: "Strisce", ring: "Anello", noisy: "Con disturbo", empty: "Niente" },
  en: { kmeans: "K-means", ward: "Hierarchical", hdbscan: "HDBSCAN", mixture: "Bells", round: "Round", sizes: "Large and small", strips: "Strips", ring: "Ring", noisy: "With noise", empty: "Nothing" },
};
export function element(tag: string, className = "", text = ""): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
export const isWide = () => innerWidth >= 768;
/** px for a drawing: what is left when `rest` px of other things are on screen with it. */
export const share = (context: Pick<Context, "room">, rest: number, least = 200, most = 360) => Math.max(least, Math.min(most, Math.floor(context.room() - rest)));

/** The square from 0 to 10, where a unit is as long across as up. */
export function createField(context: Context, height: () => number, paint: (plot: Plot) => void) {
  const canvas = document.createElement("canvas"), pad = 6;
  canvas.setAttribute("aria-hidden", "true");
  function range(across: boolean): Axis {
    const width = canvas.clientWidth - 2 * pad, tall = canvas.clientHeight - 2 * pad, more = ((across ? width : tall) / Math.min(width, tall) - 1) * 5;
    return { min: -more, max: 10 + more, step: 0 };
  }
  const plot = createPlot(canvas, { x: () => range(true), y: () => range(false), padding: { top: pad, right: pad, bottom: pad, left: pad }, height, paint }, context);
  return { canvas, plot };
}
const SHAPES: Shape[] = ["disc", "triangle", "square", "ring", "frame"];
/** Those left alone (-1) as small crosses. */
export function drawGroups(plot: Plot, points: readonly Point[], groups: readonly number[], size: number): void {
  for (const g of [...new Set(groups)].sort((a, b) => a - b)) {
    const own = points.filter((_, i) => groups[i] === g);
    plot.points(own, g < 0 ? { shape: "cross", size: size - 1, quiet: true, packed: true } : { shape: SHAPES[g % SHAPES.length], size, packed: true });
  }
}

/** A row for each method, its name over it. `paint` gets the height of a row's middle. */
export function createRows(context: Context, { axis, height, paint }: { axis: Axis; height: () => number; paint(plot: Plot, rowOf: (m: number) => number): void }) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const rowOf = (m: number) => METHODS.length - m;
  const plot = createPlot(canvas, {
    x: axis, y: { min: 0.55, max: METHODS.length + 0.75, step: 0 }, height, padding: { top: 6, left: 12, right: 14 },
    paint(plot) {
      plot.axes();
      METHODS.forEach((method, m) => {
        plot.line([{ x: axis.min, y: rowOf(m) }, { x: axis.max, y: rowOf(m) }], { thin: true });
        plot.text(words[context.locale][method], { x: axis.min, y: rowOf(m) + 0.42 }, { align: "left", dy: 4 });
      });
      paint(plot, rowOf);
    },
  }, context);
  return { canvas, plot };
}
