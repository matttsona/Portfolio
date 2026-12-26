// What the lesson's demos draw with: the days and a curve cut at the edges of the plot, rows of bars, and the names of
// the columns.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Locale } from "@/scripts/learn/kit/format";
import { type Axis, createPlot, type Plot, type Point } from "@/scripts/learn/kit/plot";
import { answers, type Fit, powersOf, TEN_DAYS } from "./samples";
import "./view.css";

export type Context = Pick<DemoContext<object, unknown>, "locale" | "symbols" | "signal">;
/** The height left to a drawing when the rest of the demo takes `rest`: on a phone, less, so that the sentence is seen with it. */
export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least = 180, most = 320) => Math.max(least, Math.min(innerWidth < 768 ? 0.8 * most : most, Math.floor(room() - rest)));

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

/** The columns of the days, in the order of the file; short, for a drawing. */
export const NAMES: Record<Locale, string[]> = {
  it: ["temp. media", "temp. massima", "temp. minima", "rugiada", "umidità", "vento medio", "vento massimo", "visibilità", "sole", "pioggia, mm", "ore di pioggia", "neve", "festa", "fine settimana"],
  en: ["mean temp.", "highest temp.", "lowest temp.", "dew point", "humidity", "mean wind", "strongest wind", "visibility", "sun", "rain, mm", "hours of rain", "snow", "holiday", "weekend"],
};
/** The same, whole, for a sentence. */
export const nameOf = (j: number, locale: Locale) => NAMES[locale][j].replace("temp.", locale === "it" ? "temperatura" : "temperature");
/** A number that can be enormous: from 1000 up, whole, with the thousands told apart as the texts do. */
export function amount(value: number, locale: Locale): string {
  const size = Math.abs(value);
  if (size < 100) return new Intl.NumberFormat(locale, { maximumFractionDigits: size < 10 ? 2 : 1 }).format(value).replace("-", "−");
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0, useGrouping: locale === "it" ? size >= 10_000 : true }).format(value).replace("-", "−");
}

/** The pieces of a line between two heights, each ending exactly on the edge it crosses. */
export function inside(points: readonly Point[], min: number, max: number): Point[][] {
  const pieces: Point[][] = [];
  let piece: Point[] = [];
  const isIn = ({ y }: Point) => y >= min && y <= max;
  points.forEach((point, i) => {
    const last = points[i - 1];
    if (last && isIn(last) !== isIn(point)) {
      const out = isIn(last) ? point : last, edge = out.y > max ? max : min;
      piece.push({ x: last.x + ((edge - last.y) / (point.y - last.y)) * (point.x - last.x), y: edge });
    }
    if (isIn(point)) piece.push(point);
    else if (piece.length) {
      pieces.push(piece);
      piece = [];
    }
  });
  if (piece.length) pieces.push(piece);
  return pieces.filter(({ length }) => length > 1);
}

/** The pieces of a closed line that are inside a window of the plot (its points are close together). */
export function framed(points: readonly (readonly number[])[], x: Axis, y: Axis): Point[][] {
  const pieces: Point[][] = [[]];
  for (const [a, b] of points) {
    if (a >= x.min && a <= x.max && b >= y.min && b <= y.max) pieces.at(-1)!.push({ x: a, y: b });
    else if (pieces.at(-1)!.length) pieces.push([]);
  }
  return pieces.filter(({ length }) => length > 1);
}

const DEGREES: Axis = { min: -15, max: 35, step: 10 }, BIKES: Axis = { min: 0, max: 45, step: 10 };
const across = Array.from({ length: 1001 }, (_, i) => DEGREES.min + i / 20), rows = across.map(powersOf);
/** The curve of a fit on the first powers of the temperature. */
export function curveOf(fit: Fit): Point[] {
  const x = fit.w.map((_, k) => rows.map((row) => row[k]));
  return answers(fit, x).map((y, i) => ({ x: across[i], y }));
}
const daysOf = ({ x, y }: { x: number[][]; y: number[] }): Point[] => x[0].map((tens, i) => ({ x: 10 * tens, y: y[i] }));
const learnt = daysOf(TEN_DAYS.seen), others = daysOf(TEN_DAYS.rest);
export const dayWords = {
  it: { degrees: "temperatura media, °C", bikes: "bici, migliaia" },
  en: { degrees: "mean temperature, °C", bikes: "bikes, thousands" },
};
/** The ten days, the 229 others in a soft ink, and one curve or two. */
export function createDays(context: Context, { labels, height, curves }: { labels: { degrees: string; bikes: string }; height(): number; curves(): { fit: Fit; quiet?: boolean }[] }): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = drawing();
  const plot = createPlot(canvas, {
    x: { ...DEGREES, label: labels.degrees }, y: { ...BIKES, label: labels.bikes }, padding: { top: 24, right: 12, bottom: 36, left: 30 }, height,
    paint(plot) {
      plot.axes();
      plot.points(others.filter(({ y }) => y <= BIKES.max), { size: 3, quiet: true, packed: true });
      for (const { fit, quiet } of curves()) for (const piece of inside(curveOf(fit), BIKES.min, BIKES.max)) plot.line(piece, quiet ? { thin: true, dashed: true } : {});
      plot.points(learnt, { size: 10 });
    },
  }, context);
  return { canvas, plot };
}
