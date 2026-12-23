// What the lesson's demos draw with: days at their temperature (across) and their bikes (up), an answer made of steps,
// and the errors as the trees are added.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Axis, type Plot, type Point } from "@/scripts/learn/kit/plot";
import type { Locale } from "@/scripts/learn/kit/format";
import { answer, boost, type Day, type Tree } from "./model";
import "./view.css";

/** The words every demo needs. */
export const words = {
  it: { temperature: "temperatura, °C", bikes: "bici, migliaia", trees: "alberi", error: "RMSE, migliaia di bici", seen: "addestramento", fresh: "validazione", share: "Quota", depth: "Domande in fila" },
  en: { temperature: "temperature, °C", bikes: "bikes, thousands", trees: "trees", error: "RMSE, thousands of bikes", seen: "training", fresh: "validation", share: "Share", depth: "Questions in a row" },
};
type Word = keyof (typeof words)["it"];
type Context = Omit<DemoContext<object, unknown, Word>, "store" | "stepper">;

export const DEGREES: Axis = { min: -12, max: 34, step: 10 };
export const THOUSANDS: Axis = { min: 0, max: 40, step: 10 };

export function element(tag: string, className = "", ...inside: (string | Node)[]): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  el.append(...inside);
  return el;
}
export const isWide = () => innerWidth >= 768;
/** px for a drawing: `part` of what is left when the control bar and `rest` px of other things are on screen with it. */
export const room = (context: Pick<Context, "room">, rest: number, part = 1, least = 150, most = 340) => Math.max(least, Math.min(most, Math.floor((context.room() - rest) * part)));
/** Always with this many decimals: numbers that change on the spot do not jump. */
export const fixed = (value: number, locale: Locale, digits = 2) => value.toFixed(digits).replace("-", "−").replace(".", locale === "it" ? "," : ".");
/** In brackets after a sign, if it is below zero. */
export const after = (written: string) => (written.startsWith("−") ? `(${written})` : written);

function createCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  return canvas;
}
export interface Drawing {
  canvas: HTMLCanvasElement;
  plot: Plot;
}
export function createDays(context: Context, { height, paint, x = DEGREES }: { height(): number; paint(plot: Plot): void; x?: Axis }): Drawing {
  const canvas = createCanvas();
  const plot = createPlot(canvas, {
    x: { label: context.t("temperature"), ...x }, y: { label: context.t("bikes"), ...THOUSANDS }, padding: { top: 24, right: 12, bottom: 36, left: 30 }, height,
    paint(plot) {
      plot.axes();
      paint(plot);
    },
  }, context);
  return { canvas, plot };
}
export const pointsOf = (days: readonly Day[]): Point[] => days.map(({ x, y }) => ({ x: x[0], y }));
/** Every question of these trees, in order: between two of them the answer stays the same. */
function places(trees: readonly Tree[]): number[] {
  const all = new Set<number>(), waiting = [...trees];
  for (const tree of waiting) if (tree.k !== undefined) {
    all.add(tree.t!);
    waiting.push(tree.no!, tree.yes!);
  }
  return [...all].sort((a, b) => a - b);
}
/** The answer at every temperature, as a stair: `start`, plus the share of each tree. */
export function stairs(start: number, row: readonly Tree[], share: number, { min, max }: Axis = DEGREES): Point[] {
  const edges = [min, ...places(row).filter((t) => t > min && t < max), max];
  return edges.slice(1).flatMap((to, i) => {
    // (Anywhere between two questions.)
    const from = edges[i], y = row.reduce((sum, tree) => sum + share * answer(tree, [(from + to) / 2]), start);
    return [{ x: from, y }, { x: to, y }];
  });
}
/** A stair on its way to another, `progress` from 0 to 1. Both change only where `to` does. */
export function between(from: (x: number) => number, to: readonly Point[], progress: number): Point[] {
  return to.flatMap((point, i) => (i % 2 ? [] : [point, to[i + 1]].map(({ x, y }) => {
    const old = from((point.x + to[i + 1].x) / 2);
    return { x, y: old + (y - old) * progress };
  })));
}

/** The trees of a boosted row, grown when something asks for them, once for every drawing. */
export function createRow(days: Day[], share: number, depth: number, most: number): { start: number; first(m: number): Tree[] } {
  const steps = boost(days, most, share, depth), { start, row } = steps.next().value!;
  return {
    start,
    first(m) {
      while (row.length < m && !steps.next().done);
      return row.slice(0, m);
    },
  };
}

export interface Line {
  points: Point[];
  dashed?: boolean;
  thin?: boolean;
  /** Written at its end. */
  name?: string;
  /** px up or down, for a name too near another. */
  dy?: number;
}
export interface ErrorsOptions {
  /** How many trees the axis has room for. */
  trees(): number;
  height(): number;
  y: Axis;
  lines(): Line[];
  /** A point to set apart: the lowest error so far. */
  best?(): Point | undefined;
  right?: number;
}
export function createErrors(context: Context, { trees, height, y, lines, best, right = 12 }: ErrorsOptions): Drawing {
  const canvas = createCanvas();
  const plot = createPlot(canvas, {
    x: () => ({ min: 0, max: Math.max(2, trees()), label: context.t("trees") }), y: { label: context.t("error"), ...y }, padding: { top: 24, right, bottom: 36, left: 30 }, height,
    paint(plot) {
      plot.axes();
      const all = lines().map((line) => ({ ...line, points: line.points.map((point) => ({ x: point.x, y: Math.min(y.max, point.y) })) }));
      for (const { points, dashed, thin } of all) plot.line(points, { dashed, thin });
      for (const { points } of all) plot.points([points.at(-1)!], { size: 7 });
      for (const { points, name, dy = 4 } of all) if (name) plot.text(` ${name}`, points.at(-1)!, { align: "left", dy });
      const low = best?.();
      if (low) plot.highlight({ x: low.x, y: Math.min(y.max, low.y) }, 8);
    },
  }, context);
  return { canvas, plot };
}

/** One after another, those of a stepper up to now. */
export const until = <S>({ index, at }: { index: number; at(i: number): S | undefined }): S[] => Array.from({ length: index + 1 }, (_, i) => at(i)!);
export const mark = (name: "disc" | "ring" | "line" | "dashes") => element("i", `mark-${name}`);
export const keyOf = (...entries: [Node, string][]) => element("p", "demo-key row-key", ...entries.map(([sign, text]) => element("span", "", sign, text)));

/** A table of numbers under the demo: a row for each day, and a foot with the sums. */
export function createTable(heads: { text: string; symbol?: string }[], name: string): { element: HTMLElement; update(rows: string[][], foot?: string[], now?: (row: number, column: number) => boolean): void } {
  const box = element("div", "sums-box"), table = document.createElement("table");
  table.className = "sums";
  table.append(element("caption", "sr-only", name));
  const head = table.createTHead().insertRow(), body = table.createTBody(), foot = table.createTFoot();
  for (const { text, symbol } of heads) {
    const cell = Object.assign(document.createElement("th"), { scope: "col", textContent: text });
    if (symbol) cell.dataset.symbol = symbol;
    head.append(cell);
  }
  // (It may scroll sideways on a small phone: from the keyboard too.)
  box.tabIndex = 0;
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", name);
  box.append(table);
  return {
    element: box,
    update(rows, sums, now) {
      body.replaceChildren();
      foot.replaceChildren();
      rows.forEach((cells, i) => {
        const row = body.insertRow();
        cells.forEach((text, j) => {
          const cell = row.insertCell();
          cell.textContent = text;
          cell.toggleAttribute("data-now", now?.(i, j) ?? false);
        });
      });
      if (sums) for (const [row, text] of [[foot.insertRow(), sums]] as const) for (const one of text) row.insertCell().textContent = one;
    },
  };
}
