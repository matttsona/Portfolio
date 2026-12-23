// What the lesson's demos draw with: a field of messages, one mark each, spam on the left and good ones on the right,
// those with the word at the top; and a few probabilities as bars.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot, type Point } from "@/scripts/learn/kit/plot";
import "./view.css";

type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;

export function element(tag: string, className = "", text = ""): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
/** "87,5%" */
export const percent = ({ number }: Pick<Context, "number">, share: number, digits = 1) => `${number(100 * share, digits)}%`;

/** How a mark looks: it counts, it is only one of those being counted, or it is out of the question. */
export type Look = "strong" | "soft" | "dot";
export interface Block {
  count: number;
  /** How many of them have the word: the first. */
  marked: number;
  looks: [marked: Look, rest: Look];
}

/** `most`: the px it may take from top to bottom. */
export function createField(context: Context, blocks: () => Block[], most: () => number): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  let cell = 0, rows = 0, across: number[] = [], width = 0;
  /** The biggest marks with which everybody fits, the two groups a mark apart. */
  function lay(room: number): number {
    const all = blocks(), tall = most();
    width = room;
    for (cell = 14; cell > 2; cell -= 0.1) {
      rows = Math.floor(tall / cell);
      across = all.map(({ count }) => Math.ceil(count / rows));
      if ((across.reduce((a, b) => a + b, 0) + 1.5) * cell <= room) break;
    }
    return Math.ceil(rows * cell);
  }
  const plot = createPlot(canvas, {
    x: () => ({ min: 0, max: Math.max(1, width), step: 0 }),
    y: () => ({ min: 0, max: Math.max(1, rows * cell), step: 0 }),
    padding: { top: 0, right: 0, bottom: 0, left: 0 },
    height: lay,
    paint(plot) {
      let left = 0;
      blocks().forEach(({ count, marked, looks }, b) => {
        const places = Array.from({ length: count }, (_, i): Point => ({ x: left + ((i % across[b]) + 0.5) * cell, y: (rows - Math.floor(i / across[b]) - 0.5) * cell }));
        [places.slice(0, marked), places.slice(marked)].forEach((points, i) => {
          if (looks[i] === "dot") plot.points(points, { size: Math.max(1, cell * 0.22), quiet: true, packed: true });
          else plot.points(points, { shape: "square", size: cell - (cell > 6 ? 1.5 : 0.8), quiet: looks[i] === "soft", packed: true });
        });
        left += (across[b] + 1.5) * cell;
      });
    },
  }, context);
  return { canvas, plot };
}

/** What stands on the left and on the right of the field. */
export function createSides(): { element: HTMLElement; update(left: string, right: string): void } {
  const line = element("p", "sides"), sides = [element("span"), element("span")];
  line.append(...sides);
  return {
    element: line,
    update: (...texts) => texts.forEach((text, i) => (sides[i].textContent = text)),
  };
}

/** Probabilities on one scale, from 0 to 1. A bar with no value yet is empty. */
export function createBars(context: Context, names: readonly { name: string; strong?: boolean; symbol?: string }[]): { element: HTMLElement; update(values: readonly (number | null)[], names?: readonly string[]): void } {
  const table = element("div", "bars");
  const bars = names.map(({ name, strong, symbol }) => {
    const label = element("span", "", name), bar = element("i", strong ? "strong" : ""), value = element("b");
    if (symbol) label.dataset.symbol = symbol;
    table.append(label, bar, value);
    return { label, bar, value };
  });
  return {
    element: table,
    update(values, names) {
      bars.forEach(({ label, bar, value }, i) => {
        const now = values[i];
        if (names) label.textContent = names[i];
        bar.style.setProperty("--value", String(100 * (now ?? 0)));
        value.textContent = now === null ? "" : percent(context, now);
      });
    },
  };
}
