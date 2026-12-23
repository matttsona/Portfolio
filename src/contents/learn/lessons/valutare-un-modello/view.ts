// What the lesson's demos draw with: the penguins along the weights with the model's answers behind them, the knob,
// the curves of the errors as it turns, and the board of the rounds.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot, type Point, type Shape } from "@/scripts/learn/kit/plot";
import { createKey, createStrip, SIDES, type StripOptions } from "@/scripts/learn/kit/strip";
import { intervalOf, type Penguin } from "./model";
import { KNOB, RANGE } from "./penguins";
import "./view.css";

/** The words every demo needs. */
export const words = {
  it: {
    female: "femmina", male: "maschio", females: "femmine", males: "maschi", wrong: "in evidenza: sbagliati", side: "qui il modello risponde maschio",
    weight: "peso, g", knob: "Intervalli", errorsAxis: "errore, %", knobAxis: "intervalli m", none: "nessun errore", one: "1 errore", many: "{n} errori",
    right: "Giusto", mistake: "Sbagliato", round: "Giro {j}", mean: "Media", result: "{n} su {all}, {share}%", learns: "impara", judged: "viene giudicato",
  },
  en: {
    female: "female", male: "male", females: "females", males: "males", wrong: "standing out: wrong", side: "where the model answers male",
    weight: "body mass, g", knob: "Intervals", errorsAxis: "error, %", knobAxis: "intervals m", none: "no errors", one: "1 error", many: "{n} errors",
    right: "Right", mistake: "Wrong", round: "Round {j}", mean: "Mean", result: "{n} out of {all}, {share}%", learns: "learns", judged: "is judged",
  },
};
type Word = keyof (typeof words)["it"];
type Context = Omit<DemoContext<object, unknown, Word>, "store" | "stepper">;

export const sexName = ({ t }: Pick<Context, "t">, y: number) => t(y ? "male" : "female");
export const errorCount = ({ t }: Pick<Context, "t">, n: number) => (n === 0 ? t("none") : n === 1 ? t("one") : t("many", { n }));
/** A share as a percentage, always with one decimal: "18,5", "17,0". */
export const percent = ({ locale }: Pick<Context, "locale">, share: number) => (100 * share).toFixed(1).replace(".", locale === "it" ? "," : ".");
/**
 * One step on, the drawing goes from the last state to this one (0 to 1); anywhere else it is there at once. A new
 * one for each drawing.
 */
export function followSteps({ stepper, glide }: Pick<DemoContext<object, unknown>, "stepper" | "glide">): (draw: (progress: number) => void) => void {
  let last = stepper.index;
  return (draw) => {
    const next = stepper.index === last + 1;
    last = stepper.index;
    if (next) glide(draw);
    else draw(1);
  };
}
export const isWrong = (p: Penguin, answers: readonly number[]) => answers[intervalOf(p.x, answers.length)] !== p.y;
export const countWrong = (judged: readonly Penguin[], answers: readonly number[]) => judged.filter((p) => isWrong(p, answers)).length;

export const sexKey = ({ t }: Context, side?: string) => createKey([
  { mark: "disc", text: t("females") }, { mark: "frame", text: t("males") },
  { mark: "disc", text: t("wrong"), strong: true }, { mark: "shade", text: side ?? t("side"), strong: true },
]);

/** px of the drawing that the sentence and the controls leave free. */
export const PLOT = 170;

/**
 * The penguins with the answers of the model behind them, one for each equal interval; null: not learned yet.
 * `now`: the interval the step is about, marked above and below.
 */
export function createAnswers(context: Context, { answers, now, ...options }: Omit<StripOptions, "axis" | "behind" | "wrong"> & { answers(): readonly (number | null)[]; now?(): number; wrong?: StripOptions["wrong"] }): { canvas: HTMLCanvasElement; plot: Plot } {
  const { items } = options;
  return createStrip(context, {
    wrong: (i) => {
      const p = items()[i], answer = answers()[intervalOf(p.x, answers().length)];
      return answer !== null && answer !== p.y;
    },
    ...options,
    axis: { ...RANGE, label: context.t("weight") },
    behind(plot, y0, y1) {
      const all = answers(), wide = (RANGE.max - RANGE.min) / all.length;
      const edge = (b: number) => RANGE.min + b * wide;
      for (let b = 0; b < all.length; b++) {
        if (!all[b]) continue;
        let end = b;
        while (all[end + 1]) end++;
        plot.region({ x0: edge(b), x1: edge(end + 1) }, { level: 0.0625, symbol: "yhat" });
        b = end;
      }
      // (Too close to tell apart, the edges would be a grey wash.)
      if (plot.distanceX(edge(0), edge(1)) >= 7) for (let b = 0; b <= all.length; b++) plot.line([{ x: edge(b), y: y0 }, { x: edge(b), y: y1 }], { thin: true, symbol: "m" });
      const b = now?.() ?? -1;
      if (b >= 0) for (const y of [y0, y1]) plot.line([{ x: edge(b), y }, { x: edge(b + 1), y }]);
    },
  });
}

/** The knob: each notch cuts every interval in two. */
export function createKnob<T extends { m: number }>({ store, t, number, signal }: { store: DemoContext<T, unknown>["store"]; t: Context["t"]; number: Context["number"]; signal: AbortSignal }): { element: HTMLElement; update(): void } {
  const element = document.createElement("label"), name = document.createElement("span"), input = document.createElement("input"), value = document.createElement("output");
  element.className = "demo-slider";
  name.textContent = t("knob");
  name.dataset.symbol = "m";
  Object.assign(input, { type: "range", min: "0", max: String(KNOB.length - 1), step: "1" });
  element.append(name, input, value);
  input.addEventListener("input", () => store.set({ m: KNOB[input.valueAsNumber] } as Partial<T>), { signal });
  return {
    element,
    update() {
      const { m } = store.get();
      input.value = String(KNOB.indexOf(m));
      value.textContent = number(m);
      input.setAttribute("aria-valuetext", number(m));
    },
  };
}

export interface Series {
  /** One share of errors for each notch of the knob, from the first. */
  errors: readonly number[];
  shape: Shape;
  /** Only the marks, or only a thin line. */
  line?: "full" | "dashed" | "thin" | "none";
  marks?: boolean;
  symbol?: string;
}
const between = (from: number, to: number, progress: number) => from + (to - from) * progress;
/** The error as the knob turns. The notches are at equal distances: from one to the next the intervals double. */
export function createCurves(context: Context, { series, now, best, height = () => PLOT, most = 60, progress = () => 1 }: { /** Of the way to the last point, from the one before. */ progress?(): number; series(): Series[]; now?(): number; best?(): { at: number; error: number } | null; height?(): number; most?: number }): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const plot = createPlot(canvas, {
    x: { min: -0.4, max: KNOB.length - 0.6, step: 0, label: context.t("knobAxis") },
    y: { min: 0, max: most, step: 20, label: context.t("errorsAxis") },
    padding: { ...SIDES, top: 24, bottom: 40 },
    height,
    paint(plot) {
      plot.axes();
      const at = now && between(Math.max(0, now() - 1), now(), progress());
      if (at !== undefined) plot.line([{ x: at, y: 0 }, { x: at, y: most }], { dashed: true, symbol: "m" });
      KNOB.forEach((m, i) => plot.text(context.number(m), { x: i, y: 0 }, { dy: 16, symbol: "m" }));
      for (const { errors, shape, line = "full", marks = true, symbol } of series()) {
        const points: Point[] = errors.map((error, x) => ({ x, y: 100 * error })), last = points.at(-1), before = points.at(-2);
        if (last && before) points[points.length - 1] = { x: between(before.x, last.x, progress()), y: between(before.y, last.y, progress()) };
        if (line !== "none" && points.length > 1) plot.line(points, { thin: line === "thin", dashed: line === "dashed", symbol });
        if (marks) plot.points(points, { shape, size: line === "none" ? 6 : 8, symbol, packed: line === "none", quiet: line === "none" });
      }
      const lowest = best?.();
      if (lowest) plot.highlight({ x: lowest.at, y: 100 * lowest.error }, 10);
    },
  }, context);
  return { canvas, plot };
}

export interface Round {
  /** Errors, out of how many. */
  errors: number;
  size: number;
}
/** The board of the rounds: in each row the k groups, the judged one in full ink, and its error when it has one. */
export function createBoard({ t, locale }: Context): { element: HTMLElement; update(k: number, rounds: readonly Round[], now: number, mean: number | null): void } {
  const element = document.createElement("div");
  element.className = "rounds";
  const cell = (className: string, text = "", symbol?: string) => {
    const el = document.createElement("span");
    el.className = className;
    el.textContent = text;
    if (symbol) el.dataset.symbol = symbol;
    return el;
  };
  return {
    element,
    update(k, rounds, now, mean) {
      element.replaceChildren(...Array.from({ length: k }, (_, j) => {
        const row = cell("round"), blocks = cell("blocks", "", "k"), round = rounds[j];
        blocks.setAttribute("aria-hidden", "true");
        blocks.append(...Array.from({ length: k }, (_, b) => cell(b === j ? "judged" : "", "", b === j ? "n" : undefined)));
        row.append(cell("name", t("round", { j: j + 1 })), blocks, cell("result", round ? t("result", { n: round.errors, all: round.size, share: percent({ locale }, round.errors / round.size) }) : "…", "e"));
        row.toggleAttribute("data-now", j === now);
        row.toggleAttribute("data-waiting", !round);
        return row;
      }));
      const last = cell("round mean", "", "cv");
      last.append(cell("name", t("mean")), cell("result", mean === null ? "…" : `${percent({ locale }, mean)}%`));
      last.toggleAttribute("data-waiting", mean === null);
      element.append(last);
    },
  };
}

/** A line of numbers under a drawing; the function returned writes them. */
export function createFigures(): { element: HTMLElement; write(...texts: (string | { strong: string })[]): void } {
  const element = document.createElement("p");
  element.className = "figures";
  return {
    element,
    write(...texts) {
      element.replaceChildren(...texts.map((text) => Object.assign(document.createElement(typeof text === "string" ? "span" : "b"), { textContent: typeof text === "string" ? text : text.strong })));
    },
  };
}
