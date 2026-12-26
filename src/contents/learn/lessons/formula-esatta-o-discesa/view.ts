// What the lesson's demos draw with: buttons, numbers with many digits, bars on powers of ten, and long work done a little at a time.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { formatNumber, type Locale } from "@/scripts/learn/kit/format";
import "./view.css";

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}
export function createButton({ signal }: { signal: AbortSignal }, text: string, act: () => void): HTMLButtonElement {
  const button = Object.assign(element("button", "race-button", text), { type: "button" });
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
/** How tall a drawing may be, with `rest` px of other things to be seen with it. */
export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least: number, most: number) => Math.max(least, Math.min(most, Math.floor(room() - rest)));

/** A whole number, with its thousands marked as in the text: 4491 in Italian, 4,491 in English. */
export const big = (value: number, locale: Locale, digits = 0) =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits, useGrouping: locale === "en" ? "always" : "min2" }).format(value).replace("-", "−");
const SCALES: Record<Locale, [number, one: string, many: string][]> = {
  it: [[1e9, "miliardo", "miliardi"], [1e6, "milione", "milioni"]], en: [[1e9, "billion", "billion"], [1e6, "million", "million"]],
};
/** So many things, as one says it: 520, 41.600, 2,3 milioni. Three digits at most from a million on. */
export function many(value: number, locale: Locale): string {
  const [one, single, plural] = SCALES[locale].find(([one]) => value >= 0.9995 * one) ?? [1, "", ""];
  if (one === 1) return big(value, locale);
  const short = value / one, written = short < 999.5 ? formatNumber(short, locale, short < 9.95 ? 1 : 0) : big(short, locale);
  return `${written} ${written === "1" ? single : plural}`;
}
const SIZES: [string, number][] = [["TB", 1e12], ["GB", 1e9], ["MB", 1e6], ["kB", 1e3], ["byte", 1]];
export function bytesOf(bytes: number, locale: Locale): string {
  const [name, one] = SIZES.find(([, one]) => bytes >= one) ?? ["byte", 1];
  return bytes >= 1e15 ? `${big(bytes / 1e12, locale)} TB` : `${formatNumber(bytes / one, locale, bytes / one < 9.95 ? 1 : 0)} ${name}`;
}
/** A time of this device: in thousandths of a second under one second. */
export function timeOf(ms: number, locale: Locale): string {
  if (ms < 1000) return ms < 0.095 ? `${formatNumber(ms, locale, 2)} ms` : `${formatNumber(ms, locale, ms < 9.95 ? 1 : 0)} ms`;
  return `${formatNumber(ms / 1000, locale, 1)} s`;
}

/** ms of work in one go, so that the page stays alive. */
const SLICE = 20;
/** Counts the time spent working, not the pauses. */
export interface Clock {
  now(): number;
}
/** Takes a job on, a slice at a time, until its end; what it yields goes to `each`, once a slice. Returns what stops it: then `done` is not called. */
export function inSlices<T>(job: (clock: Clock) => Generator<T, void>, { each, done }: { each(now: T): void; done(): void }): () => void {
  let past = 0, since = 0, timer = 0;
  const running = job({ now: () => past + performance.now() - since });
  const work = () => {
    since = performance.now();
    let last: IteratorResult<T, void>;
    do last = running.next();
    while (!last.done && performance.now() - since < SLICE);
    past += performance.now() - since;
    if (last.done) return done();
    timer = window.setTimeout(work);
    each(last.value);
  };
  timer = window.setTimeout(work);
  return () => clearTimeout(timer);
}
