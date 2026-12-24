// What the lesson's demos draw with: the invented mushrooms, the squares that say good or poisonous, and a field of
// points shaded where a method answers 1.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot } from "@/scripts/learn/kit/plot";
import type { Row, Rule } from "./methods";
import type { Kind, Sample } from "./samples";
import "./view.css";

export type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;

export const words = {
  it: { near: "Il più simile", cut: "Una soglia", common: "La più comune", opposite: "Al contrario", good: "buono", poison: "velenoso" },
  en: { near: "Most alike", cut: "A threshold", common: "Most common", opposite: "The opposite", good: "good", poison: "toxic" },
};
export function element(tag: string, className = "", text = ""): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
/** px for a drawing: what is left when `rest` px of other things are on screen with it. */
export const share = (context: Pick<Context, "room">, rest: number, least: number, most: number) => Math.max(least, Math.min(most, Math.floor(context.room() - rest)));

/** Sixteen pixels by sixteen: "o" is ink unless the cap has spots, "r" only if the stem has a ring. */
const STEM = ["......#..#......", "......#..#......", "....rr#rr#rr....", "...rrr#rr#rrr...", "......#..#......", "......#..#......", ".....######....."];
const ROUND = ["................", "................", ".....######.....", "...###oo#####...", "..####oo######..", ".##oo######oo##.", ".##oo######oo##.", ".#######oo#####.", ".#######oo#####.", ...STEM];
const POINTED = [".......##.......", ".......##.......", "......####......", "......####......", ".....##oo##.....", "....###oo###....", "...#oo####oo#...", "..##oo####oo##..", ".##############.", ...STEM];
const SVG = "http://www.w3.org/2000/svg";
export function createMushroom([spots, ring, point]: Kind): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg"), path = document.createElementNS(SVG, "path"), ink = `#${spots ? "" : "o"}${ring ? "r" : ""}`;
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("class", "mushroom");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", (point ? POINTED : ROUND).flatMap((row, y) => [...row].map((pixel, x) => (ink.includes(pixel) ? `M${x} ${y}h1v1h-1z` : ""))).join(""));
  svg.append(path);
  return svg;
}
/** A square for each label: full if poisonous. `right`: which of them were guessed. */
export function createLabels(labels: readonly number[], right?: readonly boolean[]): HTMLElement {
  const box = element("span", "labels");
  box.append(...labels.map((label, i) => element("i", `${label ? "poison" : "good"}${right?.[i] ? " hit" : ""}`)));
  return box;
}
export function createLabelKey(locale: Context["locale"]): HTMLElement {
  const key = element("p", "demo-key label-key");
  for (const [label, word] of [words[locale].good, words[locale].poison].entries()) {
    const entry = element("span");
    entry.append(createLabels([label]), ` ${word}`);
    key.append(entry);
  }
  return key;
}

const CELLS = 48;
/** The rule's answers all over a square, in rows of cells that say 1. `inside`: the cells that count. */
function answersOf(rule: Rule, from: number, side: number, inside: (row: Row) => boolean): { x0: number; x1: number; y0: number; y1: number }[] {
  const cell = side / CELLS, runs = [];
  for (let line = 0; line < CELLS; line++) {
    const y0 = from + line * cell;
    let start = -1;
    for (let i = 0; i <= CELLS; i++) {
      const at = [from + (i + 0.5) * cell, y0 + cell / 2], on = i < CELLS && inside(at) && rule(at) === 1;
      if (on && start < 0) start = i;
      if (on || start < 0) continue;
      runs.push({ x0: from + start * cell, x1: from + i * cell, y0, y1: y0 + cell });
      start = -1;
    }
  }
  return runs;
}
export interface Field {
  sample: Sample;
  rule: Rule;
}
/** A square field from `from`, `side` wide: shaded where the rule answers 1; discs are 1, frames are 0. */
export function createField(context: Context, { from, side, now, inside = () => true }: { from: number; side: number; now(): Field; inside?(row: Row): boolean }): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas"), axis = { min: from, max: from + side, step: 0 };
  canvas.setAttribute("aria-hidden", "true");
  let shown: Rule | undefined, shade: ReturnType<typeof answersOf> = [];
  const plot = createPlot(canvas, {
    x: axis, y: axis, padding: { top: 0, right: 0, bottom: 0, left: 0 }, height: (width) => width,
    paint(plot) {
      const { sample, rule } = now();
      if (rule !== shown) [shown, shade] = [rule, answersOf(rule, from, side, inside)];
      for (const area of shade) plot.region(area, { level: 0.1 });
      const points = sample.rows.map(([x, y]) => ({ x, y })), size = 6;
      plot.points(points.filter((_, i) => !sample.labels[i]), { shape: "frame", size, packed: true });
      plot.points(points.filter((_, i) => sample.labels[i]), { shape: "disc", size, packed: true });
    },
  }, context);
  return { canvas, plot };
}
