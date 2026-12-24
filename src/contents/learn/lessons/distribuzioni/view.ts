// What the lesson's demos draw with: columns as tall as the values that fall in them, and what is laid over them.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot } from "@/scripts/learn/kit/plot";
import type { Bin } from "./samples";
import "./view.css";

export const words = {
  it: { pounds: "prezzo del biglietto, sterline", passengers: "passeggeri", mm: "lunghezza della pinna, mm", penguins: "pinguini", fares: "Prezzi", flippers: "Pinne", data: "Dati", mean: "media", median: "mediana" },
  en: { pounds: "price of the ticket, pounds", passengers: "passengers", mm: "length of the flipper, mm", penguins: "penguins", fares: "Prices", flippers: "Flippers", data: "Data", mean: "mean", median: "median" },
};
type Context = Pick<DemoContext<object, unknown>, "locale" | "symbols" | "signal">;

export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least = 200, most = 340) => Math.max(least, Math.min(most, Math.floor(room() - rest)));

export interface Histogram {
  bins: readonly Bin[];
  from: number;
  to: number;
  label: string;
  count: string;
  /** The top of the drawing, in values; a little more than the tallest column, if left out. */
  most?: number;
}
/** `over` draws on the columns; `lit` says which part of the line below stands out (all of it, if left out). */
export function createHistogram(context: Context, { now, lit, over, height }: { now(): Histogram; lit?(): [number, number]; over?(plot: Plot, top: number): void; height(): number }): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const top = () => now().most ?? 1.15 * Math.max(1, ...now().bins.map(({ count }) => count));
  const plot = createPlot(canvas, {
    x: () => ({ min: now().from, max: now().to, label: now().label }), y: () => ({ min: 0, max: top(), label: now().count }),
    padding: { top: 26, right: 14, bottom: 38, left: 38 }, height,
    paint(plot) {
      const { bins, from, to } = now(), [low, high] = lit?.() ?? [from, to];
      plot.axes();
      for (const { from, to, count } of bins) {
        if (!count) continue;
        plot.region({ x0: from, x1: to, y0: 0, y1: count }, { level: 0.0625 });
        const x0 = Math.max(from, low), x1 = Math.min(to, high);
        if (x1 > x0) plot.region({ x0, x1, y0: 0, y1: count }, { level: 0.5 });
      }
      // The outline, column by column.
      plot.line(bins.flatMap(({ from, to, count }) => [{ x: from, y: count }, { x: to, y: count }]), { thin: true });
      over?.(plot, top());
    },
  }, context);
  return { canvas, plot };
}
