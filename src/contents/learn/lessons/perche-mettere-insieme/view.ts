// What the lesson's demos draw with: some answers on one line with the truth, the names of the models, small elements.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Locale } from "@/scripts/learn/kit/format";
import { createPlot, type Plot } from "@/scripts/learn/kit/plot";
import type { ModelName } from "./samples";
import "./view.css";

export type Context = Pick<DemoContext<object, unknown>, "locale" | "symbols" | "signal">;
export const isNarrow = () => innerWidth < 768;
/** The height left to a drawing when the rest of the demo takes `rest`: on a phone, less, so that the sentence is seen with it. */
export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least = 180, most = 320) => Math.max(least, Math.min(isNarrow() ? 0.8 * most : most, Math.floor(room() - rest)));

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

export const NAMES: Record<Locale, Record<ModelName, string>> = {
  it: { line: "retta", neighbours: "vicini", tree: "albero", forest: "foresta", boosting: "boosting" },
  en: { line: "line", neighbours: "neighbours", tree: "tree", forest: "forest", boosting: "boosting" },
};

export interface Row {
  name: string;
  value: number;
}
const LINE_OF = 26;
/** One answer in each row, with a line to the truth as long as its error; the average has the last row, a square. */
export function createAnswers(context: Context, { rows, average, truth, axis }: { rows(): Row[]; average(): Row; truth(): number; axis(): { min: number; max: number; label: string; truth: string } }): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = drawing(), padding = { top: 22, right: 14, bottom: 36, left: 78 };
  const plot = createPlot(canvas, {
    x: () => ({ min: axis().min, max: axis().max, label: axis().label }), y: () => ({ min: 0, max: rows().length + 1, step: 0 }), padding, height: () => padding.top + padding.bottom + LINE_OF * (rows().length + 1),
    paint(plot) {
      const all = [...rows(), average()], right = truth();
      plot.axes();
      plot.line([{ x: right, y: 0 }, { x: right, y: all.length }], { dashed: true, symbol: "truth" });
      plot.text(axis().truth, { x: right, y: all.length }, { dy: -8, symbol: "truth" });
      all.forEach(({ name, value }, i) => {
        const y = all.length - i - 0.5, last = i === all.length - 1, symbol = last ? "average" : "answer";
        if (Math.abs(value - right) > 1e-9) plot.line([{ x: right, y }, { x: value, y }], { symbol });
        plot.points([{ x: value, y }], { size: last ? 11 : 10, shape: last ? "square" : "disc", symbol });
        plot.text(`${name}\u00a0`, { x: axis().min, y }, { align: "right", dy: 4, symbol });
      });
    },
  }, context);
  return { canvas, plot };
}
