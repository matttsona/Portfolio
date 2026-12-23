// What the lesson's demos draw with: the penguins, each species with its mark, the new one, the threads to its
// neighbours, and the map of the answers.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot, type Shape } from "@/scripts/learn/kit/plot";
import { createKey } from "@/scripts/learn/kit/strip";
import type { Point } from "./model";
import type { Penguin, Species } from "./penguins";
import "./view.css";

export type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;

export const words = {
  it: { flipper: "pinna, mm", bill: "becco, mm", A: "Adelia", C: "Chinstrap", G: "papua", unknown: "da indovinare" },
  en: { flipper: "flipper, mm", bill: "bill, mm", A: "Adélie", C: "Chinstrap", G: "Gentoo", unknown: "to guess" },
};
export const SPECIES: readonly Species[] = ["A", "C", "G"];
const SHAPES: Record<Species, Shape> = { A: "disc", C: "cross", G: "square" };

export function element(tag: string, className = "", text = ""): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
export const figures = (texts: readonly string[], line = element("p", "figures")) => (line.replaceChildren(...texts.map((text) => element("span", "", text))), line);
/** Two measures together: "187; 36" where the comma is for the decimals. */
export const pair = ({ locale, number }: Pick<Context, "locale" | "number">, { x, y }: Point) => `(${number(x)}${locale === "it" ? ";" : ","} ${number(y)})`;
/** px for a drawing: what is left when `rest` px of other things are on screen with it. */
export const share = (context: Pick<Context, "room">, rest: number, least = 200, most = 380) => Math.max(least, Math.min(most, Math.floor(context.room() - rest)));

/** The species' marks, and what they mean. */
export const createSpeciesKey = ({ locale }: Pick<Context, "locale">, guess = true) => createKey([
  { mark: "disc", text: words[locale].A }, { mark: "cross", text: words[locale].C }, { mark: "square", text: words[locale].G }, ...(guess ? [{ mark: "ring" as const, text: words[locale].unknown }] : []),
]);

export interface Box {
  x: { min: number; max: number };
  y: { min: number; max: number };
}
export const FEW: Box = { x: { min: 180, max: 216 }, y: { min: 34, max: 55 } };
export const MANY: Box = { x: { min: 170, max: 234 }, y: { min: 30, max: 62 } };
export function createField(context: Context, { box, height, paint }: { box: Box; height: () => number; paint(plot: Plot): void }): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const plot = createPlot(canvas, {
    x: { ...box.x, step: 10, label: words[context.locale].flipper }, y: { ...box.y, step: 10, label: words[context.locale].bill }, height,
    paint(plot) {
      plot.axes();
      paint(plot);
    },
  }, context);
  return { canvas, plot };
}
export function drawPenguins(plot: Plot, penguins: readonly Penguin[], size: number): void {
  for (const species of SPECIES) plot.points(penguins.filter((p) => p.species === species), { shape: SHAPES[species], size: SHAPES[species] === "cross" ? size - 1 : size, packed: size < 8 });
}
/** The new penguin, and a thread to each of its neighbours. */
export function drawNew(plot: Plot, p: Point, neighbours: readonly Point[]): void {
  for (const q of neighbours) plot.line([p, q], { thin: true });
  for (const q of neighbours) plot.highlight(q, 10);
  plot.points([p], { shape: "ring", size: 14 });
}
/** "2 Adelia, 1 Chinstrap": the votes, the most first. */
export function votes({ locale }: Pick<Context, "locale">, labels: readonly string[]): string {
  return SPECIES.map((species) => ({ species, count: labels.filter((label) => label === species).length })).filter(({ count }) => count).sort((a, b) => b.count - a.count).map(({ species, count }) => `${count} ${words[locale][species]}`).join(", ");
}
