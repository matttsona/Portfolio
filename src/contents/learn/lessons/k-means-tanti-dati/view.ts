// What the lesson's demos draw with: the map of the city, buttons, whole numbers with their thousands, and long work done a little at a time.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import type { Locale } from "@/scripts/learn/kit/format";
import { createPlot, type Plot } from "@/scripts/learn/kit/plot";
import type { Point } from "./model";
import "./view.css";

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}
export function createButton({ signal }: { signal: AbortSignal }, text: string, act: () => void): HTMLButtonElement {
  const button = Object.assign(element("button", "many-button", text), { type: "button" });
  button.addEventListener("click", () => button.getAttribute("aria-disabled") !== "true" && act(), { signal });
  return button;
}
export function box(className: string, ...parts: HTMLElement[]): HTMLElement {
  const all = element("div", className);
  all.append(...parts);
  return all;
}
export function createCanvas(): HTMLCanvasElement {
  const canvas = element("canvas");
  canvas.setAttribute("aria-hidden", "true");
  return canvas;
}
type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;
type Room = Pick<Context, "room">;
/** How tall a drawing may be, with `rest` px of other things to be seen with it. */
export const tall = ({ room }: Room, rest: number, least: number, most: number) => Math.max(least, Math.min(most, Math.floor(room() - rest)));

/** A whole number, with its thousands marked as in the text: 4491 in Italian, 4,491 in English. */
export const big = (value: number, locale: Locale, digits = 0) =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits, useGrouping: locale === "en" ? "always" : "min2" }).format(value).replace("-", "−");

export const on = ([x, y]: Point) => ({ x, y });
/** A map with the same kilometre across and up, whole on the narrowest screen: from `low` to `high` km, and what is left to the sides. */
export function createMap(context: Context, { low, high, height, paint }: { low: number; high: number; height(): number; paint(plot: Plot): void }): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = createCanvas(), pad = 6;
  const across = () => {
    const more = (((canvas.clientWidth - 2 * pad) / Math.max(1, canvas.clientHeight - 2 * pad)) * (high - low) - (high - low)) / 2;
    return { min: low - more, max: high + more, step: 0 };
  };
  const plot = createPlot(canvas, { x: across, y: { min: low, max: high, step: 0 }, padding: { top: pad, right: pad, bottom: pad, left: pad }, height: (width) => Math.min(width, height()), paint }, context);
  return { canvas, plot };
}

/** ms of work in one go, so that the page stays alive. */
const SLICE = 20;
/** Takes a job on, a slice at a time, until its end; what it yields goes to `each`, once a slice. Returns what stops it: then `done` is not called. */
export function inSlices<T, R>(job: Generator<T, R>, { each, done }: { each?(now: T): void; done(result: R): void }): () => void {
  let timer = 0;
  const work = () => {
    const from = performance.now();
    let last: IteratorResult<T, R>;
    do last = job.next();
    while (!last.done && performance.now() - from < SLICE);
    if (last.done) return done(last.value);
    timer = window.setTimeout(work);
    each?.(last.value);
  };
  timer = window.setTimeout(work);
  return () => clearTimeout(timer);
}
