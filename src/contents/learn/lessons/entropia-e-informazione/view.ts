// What the lesson's demos draw with: columns whose width is a probability, so that their area is a mean.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { type Axis, createPlot, type Plot } from "@/scripts/learn/kit/plot";
import "./view.css";

type Context = Pick<DemoContext<object, unknown>, "locale" | "symbols" | "signal">;
export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least = 200, most = 320) => Math.max(least, Math.min(most, Math.floor(room() - rest)));

export interface Column {
  /** From 0 to 1; the columns stand side by side from the left. */
  wide: number;
  high: number;
  name?: string;
  level?: number;
}
/** `lines`: across each column too, at every whole height (one line, one question). */
export function createColumns(context: Context, { now, y, x, height, lines = false, over }: { now(): readonly Column[]; x: string; y: () => Axis; height(): number; lines?: boolean; over?(plot: Plot): void }): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const plot = createPlot(canvas, {
    x: { min: 0, max: 100, step: 25, label: x }, y, padding: { top: 26, right: 14, bottom: 38, left: 38 }, height,
    paint(plot) {
      plot.axes();
      let from = 0;
      for (const { wide, high, name, level = 0.125 } of now()) {
        const to = from + 100 * wide;
        if (wide && high) {
          plot.region({ x0: from, x1: to, y0: 0, y1: high }, { level });
          plot.line([{ x: from, y: 0 }, { x: from, y: high }, { x: to, y: high }, { x: to, y: 0 }]);
          if (lines) for (let i = 1; i < high; i++) plot.line([{ x: from, y: i }, { x: to, y: i }], { thin: true });
        }
        if (name) plot.text(name, { x: (from + to) / 2, y: high }, { dy: -7 });
        from = to;
      }
      over?.(plot);
    },
  }, context);
  return { canvas, plot };
}
