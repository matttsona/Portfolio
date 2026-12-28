// What the lesson's demos draw with: canvases, and the payments of the café by hour and euros.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot, type Point } from "@/scripts/learn/kit/plot";
import { EUROS, HOURS } from "./samples";
import type { Row } from "./model";
import "./view.css";

type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;

/** The height left to a drawing when the rest of the demo takes `rest`: on a phone, less, so that the sentence is seen with it. */
export const tall = ({ room }: Pick<Context, "room">, rest: number, least = 200, most = 340) => Math.max(least, Math.min(innerWidth < 768 ? 0.88 * most : most, Math.floor(room() - rest)));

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

export const pointOf = (row: Row): Point => ({ x: row[HOURS], y: row[EUROS] });
/** The hour of the day as a clock shows it. */
export const clock = (hour: number) => {
  const minutes = Math.round(hour * 60);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
};
export const FROM = 5, TO = 24;
/** The payments by hour and by euros. */
export function cafe(context: Context, options: { labels: { x: string; y: string }; most: number; height(): number; paint(plot: Plot): void }): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = drawing();
  return {
    canvas,
    plot: createPlot(canvas, {
      x: { min: FROM, max: TO, step: 3, label: options.labels.x }, y: { min: 0, max: options.most, step: options.most > 100 ? 40 : 20, label: options.labels.y },
      padding: { top: 22, right: 10, bottom: 42, left: 32 }, height: options.height, paint: options.paint,
    }, context),
  };
}
