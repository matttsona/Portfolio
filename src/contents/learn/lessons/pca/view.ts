// What the lesson's demos draw with: canvases, a line to turn by hand, a year month by month.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import type { Locale } from "@/scripts/learn/kit/format";
import { pair, type Plane } from "@/scripts/learn/kit/plane";
import type { Plot, Point } from "@/scripts/learn/kit/plot";
import { arrowAt } from "./samples";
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

/** A line through the centre, from edge to edge of the plane. */
export function lineAt({ side }: Plane, degrees: number, reach: number): Point[] {
  const [c, s] = arrowAt(degrees), long = Math.min(side() / Math.abs(c || 1e-9), reach / Math.abs(s || 1e-9));
  return [pair([-long * c, -long * s]), pair([long * c, long * s])];
}
/** Where the square is that turns the line. */
export const handleAt = (degrees: number, far: number) => pair(arrowAt(degrees).map((value) => value * far));
/** Lets the reader turn the line by its square, from 0 to 179 degrees. */
export function turnByHand({ canvas, plot }: Plane, far: number, angle: () => number, set: (degrees: number) => void, signal: AbortSignal): void {
  const handle = {};
  dragPoint(canvas, plot, {
    grab(at, touch) {
      const { x, y } = handleAt(angle(), far);
      return Math.hypot(at.x - x, at.y - y) < far * (touch ? 0.35 : 0.2) ? handle : null;
    },
    from: () => handleAt(angle(), far),
    move: (_, { x, y }) => set((Math.round((Math.atan2(y, x) * 180) / Math.PI) + 180) % 180),
  }, signal);
}

const LETTERS: Record<Locale, string> = { it: "GFMAMGLASOND", en: "JFMAMJJASOND" };
/** The months along the foot of a year's plot, by their first letter. */
export const months = (plot: Plot, low: number, locale: Locale) => [...LETTERS[locale]].forEach((letter, j) => plot.text(letter, { x: j + 1, y: low }, { dy: 16 }));
export const yearOf = (values: readonly number[]): Point[] => values.map((y, j) => ({ x: j + 1, y }));
