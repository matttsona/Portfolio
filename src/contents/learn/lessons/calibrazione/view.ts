// What the lesson's demos draw with: the errors promised beside those made, one mark each; and the probability for each
// total, as a curve, with the real shares as dots.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot, type Point } from "@/scripts/learn/kit/plot";
import { groups } from "./filter";
import type { Rule } from "./model";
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
/** px for a drawing: what is left when the control bar and `rest` px of other things are on screen with it. */
export const tall = ({ room }: Pick<Context, "room">, rest: number, least = 200, most = 340) => Math.max(least, Math.min(most, Math.floor(room() - rest)));

/** The names of the two rows. */
export const pairWords = { it: { promised: "Errori promessi", made: "Errori fatti" }, en: { promised: "Errors promised", made: "Errors made" } };
/** Two rows of marks, one for each error: the promised ones empty (the last one in part), those made full. */
export function createPair({ number }: Context, words: { promised: string; made: string }, heading?: string): { element: HTMLElement; update(pair: { promised: number; made: number }): void } {
  const box = element("div", "pair");
  if (heading) box.append(element("p", "pair-name", heading));
  const rows = (["promised", "made"] as const).map((key) => {
    const row = element("div", `pair-row ${key}`), marks = element("span", "marks"), value = element("b");
    marks.setAttribute("aria-hidden", "true");
    row.append(element("span", "", words[key]), marks, value);
    box.append(row);
    return { key, marks, value };
  });
  return {
    element: box,
    update(pair) {
      for (const { key, marks, value } of rows) {
        const many = pair[key];
        marks.replaceChildren(...Array.from({ length: Math.ceil(many - 0.05) }, (_, i) => {
          const mark = element("i");
          mark.style.setProperty("--part", String(Math.min(1, many - i)));
          return mark;
        }));
        value.textContent = number(many, 1);
      }
    },
  };
}

const END = 18;
/** The probability for each total. The dots: groups of messages with a similar total, and the share of them that is spam. */
export function createCurves(context: Context, { labels, rules, shown = () => groups.length, height }: { labels: { x: string; y: string }; /** The first in full line, the others dashed. */ rules(): { rule: Rule; symbol?: string }[]; shown?(): number; height(): number }): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const plot = createPlot(canvas, {
    x: { min: -END, max: END, step: 6, label: labels.x }, y: { min: 0, max: 100, step: 25, label: labels.y },
    padding: { top: 24, right: 12, bottom: 38, left: 34 },
    height,
    paint(plot) {
      plot.axes();
      rules().forEach(({ rule, symbol }, i) => {
        const line: Point[] = Array.from({ length: 8 * END + 1 }, (_, k) => k / 4 - END).map((x) => ({ x, y: 100 * rule(x) }));
        plot.line(line, { dashed: i > 0, symbol });
      });
      const dots = groups.slice(0, shown()).map(({ total, share }) => ({ x: total, y: 100 * share }));
      plot.points(dots, { shape: "square", size: 8 });
      if (shown() < groups.length) plot.highlight(dots.at(-1)!, 10);
    },
  }, context);
  return { canvas, plot };
}
