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
interface Shade {
  /** Rows of cells where the rule says 1. */
  runs: { x0: number; x1: number; y0: number; y1: number }[];
  /** Where the answer changes: the points can hide the runs, not these lines. */
  edges: { x: number; y: number }[][];
}
/** The rule's answers all over a square. `inside`: the cells that count. */
function answersOf(rule: Rule, from: number, side: number, inside: (row: Row) => boolean): Shade {
  const cell = side / CELLS, runs: Shade["runs"] = [];
  const answers = Array.from({ length: CELLS }, (_, j) => Array.from({ length: CELLS }, (_, i) => {
    const at = [from + (i + 0.5) * cell, from + (j + 0.5) * cell];
    return inside(at) ? rule(at) : undefined;
  }));
  answers.forEach((row, j) => {
    let start = -1;
    for (let i = 0; i <= CELLS; i++) {
      const on = row[i] === 1;
      if (on && start < 0) start = i;
      if (on || start < 0) continue;
      runs.push({ x0: from + start * cell, x1: from + i * cell, y0: from + j * cell, y1: from + (j + 1) * cell });
      start = -1;
    }
  });
  return { runs, edges: edgesOf(answers).map((edge) => edge.map(([i, j]) => ({ x: from + i * cell, y: from + j * cell }))) };
}
/** The sides between two cells with different answers, joined into lines through their middles: no steps on a slant. */
function edgesOf(answers: readonly (readonly (number | undefined)[])[]): [number, number][][] {
  const WIDE = CELLS + 1, next = new Map<number, number[]>();
  const link = (a: number, b: number) => next.set(a, [...(next.get(a) ?? []), b]);
  const differ = (a?: number, b?: number) => a !== undefined && b !== undefined && a !== b;
  for (let j = 0; j < CELLS; j++) {
    for (let i = 0; i < CELLS; i++) {
      const corner = j * WIDE + i, sides = [];
      if (differ(answers[j][i], answers[j][i + 1])) sides.push([corner + 1, corner + 1 + WIDE]);
      if (differ(answers[j][i], answers[j + 1]?.[i])) sides.push([corner + WIDE, corner + WIDE + 1]);
      for (const [a, b] of sides) [link(a, b), link(b, a)];
    }
  }
  const walk = (start: number) => {
    const path = [start];
    for (let to = next.get(start)!.pop(); to !== undefined; to = next.get(to)!.pop()) {
      const back = next.get(to)!;
      back.splice(back.indexOf(path.at(-1)!), 1);
      path.push(to);
    }
    return path.map((corner): [number, number] => [corner % WIDE, Math.floor(corner / WIDE)]);
  };
  // The open lines from one of their ends, then the closed ones.
  const ends = [...next.keys()].filter((corner) => next.get(corner)!.length % 2), lines = [];
  for (const start of [...ends, ...next.keys()]) {
    while (next.get(start)!.length) {
      const path = walk(start), first = path[0], last = path.at(-1)!;
      const middles = path.slice(1).map(([i, j], k): [number, number] => [(i + path[k][0]) / 2, (j + path[k][1]) / 2]);
      lines.push(first.join() === last.join() ? [...middles, middles[0]] : [first, ...middles, last]);
    }
  }
  return lines;
}
export interface Field {
  sample: Sample;
  rule: Rule;
}
/** A square field from `from`, `side` wide: shaded where the rule answers 1, with the edge drawn over the points; discs are 1, frames are 0. */
export function createField(context: Context, { from, side, now, inside = () => true }: { from: number; side: number; now(): Field; inside?(row: Row): boolean }): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas"), axis = { min: from, max: from + side, step: 0 };
  canvas.setAttribute("aria-hidden", "true");
  let shown: Rule | undefined, shade: Shade = { runs: [], edges: [] };
  const plot = createPlot(canvas, {
    x: axis, y: axis, padding: { top: 0, right: 0, bottom: 0, left: 0 }, height: (width) => width,
    paint(plot) {
      const { sample, rule } = now();
      if (rule !== shown) [shown, shade] = [rule, answersOf(rule, from, side, inside)];
      for (const area of shade.runs) plot.region(area, { level: 0.1 });
      const points = sample.rows.map(([x, y]) => ({ x, y })), size = 6;
      plot.points(points.filter((_, i) => !sample.labels[i]), { shape: "frame", size, packed: true });
      plot.points(points.filter((_, i) => sample.labels[i]), { shape: "disc", size, packed: true });
      for (const edge of shade.edges) plot.line(edge);
    },
  }, context);
  return { canvas, plot };
}
