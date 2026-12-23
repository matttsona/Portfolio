// What the lesson's demos draw with: the two species along one axis, the curve of the errors under them, and the
// written comparisons. The Adélies pile up from the middle line, the Gentoos hang from it, so every penguin has its
// place at its own length; those the model gets wrong are in full ink, the others step back.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Axis, type Plot, type Point } from "@/scripts/learn/kit/plot";
import { pile } from "@/scripts/learn/kit/swarm";
import { predict } from "./model";
import type { Penguins } from "./penguins";
import "./view.css";

/** The words every demo needs. */
export const words = {
  it: { adelie: "Adelia", gentoo: "Papua", label: "Etichetta: {name}", wrong: "in evidenza: sbagliati", side: "qui il modello risponde Papua", length: "lunghezza della pinna, mm", errors: "errori", threshold: "soglia t, mm", yes: "Sì", no: "No", one: "1 errore", many: "{n} errori" },
  en: { adelie: "Adélie", gentoo: "Gentoo", label: "Label: {name}", wrong: "standing out: wrong", side: "where the model answers Gentoo", length: "flipper length, mm", errors: "errors", threshold: "threshold t, mm", yes: "Yes", no: "No", one: "1 error", many: "{n} errors" },
};
type Word = keyof (typeof words)["it"];
type Context = Omit<DemoContext<object, unknown, Word>, "store" | "stepper">;

export const speciesName = ({ t }: Pick<Context, "t">, y: number) => t(y ? "gentoo" : "adelie");
/** What the sentence of a step takes under the drawings, px: three lines of it, and its count. */
export const sentenceHeight = ({ more }: Pick<Context, "more">) => {
  const say = more.parentElement?.querySelector<HTMLElement>("[data-demo-say]");
  return say ? 60 + 3 * Number.parseFloat(getComputedStyle(say).lineHeight) : 0;
};
export const errorCount = ({ t }: Pick<Context, "t">, n: number) => (n === 1 ? t("one") : t("many", { n }));

/** The worked example's axis, and the one of all the penguins. */
export const FEW: Axis = { min: 181, max: 226 };
export const ALL: Axis = { min: 170, max: 233 };
/** The strip and the curve share their sides: one threshold is at the same place in both. */
const SIDES = { left: 30, right: 12 };

function element(tag: string, className: string, text = ""): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}

/** What the marks mean. */
export function createKey(context: Context, { symbols = {} }: { symbols?: { adelie?: string; side?: string } } = {}): HTMLElement {
  const key = element("p", "demo-key penguin-key");
  const add = (mark: string, word: Word, symbol?: string) => {
    const item = element("span", "");
    if (symbol) item.dataset.symbol = symbol;
    if (mark) item.append(element("i", `mark ${mark}`));
    item.append(context.t(word));
    key.append(item);
  };
  add("disc", "adelie", symbols.adelie);
  add("frame", "gentoo", symbols.adelie);
  add("disc strong", "wrong");
  add("side", "side", symbols.side);
  return key;
}

export interface StripOptions {
  axis: Axis;
  penguins(): Penguins;
  /** Where the line stands now, if there is one. */
  threshold(): number | null;
  /** Not in the drawing yet. */
  hidden?(i: number): boolean;
  /** Not judged yet: neither right nor wrong. */
  waiting?(i: number): boolean;
  /** The penguin the step is about. */
  ring?(): number | undefined;
  /** The smallest and the biggest mark, px: between them, as wide as a millimetre allows. */
  size: [least: number, most: number];
  /** Has the last word on that size, given how tall the strip is with each, and its width. */
  fit?(size: number, height: (size: number) => number, width: number): number;
  /** Room for this many rows on each side, whatever the data: the height stands still while they move. */
  rows?: number;
  /** What is written over the line: "t = 200", if left out. */
  mark?(t: string): string;
  symbols?: { x?: string; t?: string; side?: string };
}
export interface Strip {
  canvas: HTMLCanvasElement;
  plot: Plot;
  /** The penguin under the pointer. */
  under(at: Point, touch: boolean): number | null;
}

export function createStrip(context: Context, { axis, penguins, threshold, hidden = () => false, waiting = () => false, ring, size: [least, most], fit = (size) => size, rows = 1, mark = (t) => `t = ${t}`, symbols = {} }: StripOptions): Strip {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const pad = { top: 22, bottom: 34, ...SIDES };
  let size = 0, up = rows, down = rows;
  let places: Point[] = [];

  /** Lays the marks for this width; the height they take. */
  function lay(width: number, given?: number): number {
    const { x, y } = penguins(), scale = (width - pad.left - pad.right) / (axis.max - axis.min);
    size = given ?? fit(Math.max(least, Math.min(most, Math.floor(scale) - 1)), (size) => lay(width, size), width);
    places = new Array(x.length);
    [up, down] = [0, 1].map((species) => {
      const own = x.map((_, i) => i).filter((i) => y[i] === species);
      const piled = pile(own.map((i) => x[i]), (size + 1) / scale);
      own.forEach((i, k) => (places[i] = { x: x[i], y: (piled[k] + 1) * (species ? -1 : 1) }));
      return Math.max(rows, ...piled.map((row) => row + 1));
    });
    return Math.round((up + down + 1.5) * (size + 1)) + pad.top + pad.bottom;
  }
  const plot = createPlot(canvas, {
    x: { ...axis, label: context.t("length") },
    y: () => ({ min: -down - 0.75, max: up + 0.75, step: 0 }),
    padding: pad,
    height: (width) => lay(width),
    paint(plot) {
      const { x, y } = penguins(), t = threshold();
      if (t !== null) plot.region({ x0: Math.max(axis.min, Math.min(axis.max, t)) }, { symbol: symbols.side, level: 0.0625 });
      plot.axes();
      if (t !== null) plot.line([{ x: t, y: -down - 0.75 }, { x: t, y: up + 0.75 }], { symbol: symbols.t });
      plot.line([{ x: axis.min, y: 0 }, { x: axis.max, y: 0 }], { thin: true });
      for (const species of [0, 1]) for (const wrong of [false, true]) {
        const points = places.filter((_, i) => y[i] === species && !hidden(i) && (t !== null && !waiting(i) && predict(x[i], t) !== species) === wrong);
        plot.points(points, { shape: species ? "frame" : "disc", size, packed: true, quiet: !wrong, symbol: symbols.x });
      }
      const at = ring?.();
      if (at !== undefined && !hidden(at)) plot.highlight(places[at], size / 2 + 4);
      if (t === null) return;
      const part = (t - axis.min) / (axis.max - axis.min);
      plot.text(mark(context.number(t)), { x: t, y: up + 0.75 }, { symbol: symbols.t, dy: -9, align: part < 0.15 ? "left" : part > 0.85 ? "right" : "center" });
    },
  }, context);
  return {
    canvas,
    plot,
    under(at, touch) {
      const reach = touch ? 22 : 12;
      let found: number | null = null, nearest = reach;
      places.forEach((place, i) => {
        const distance = Math.hypot(plot.distanceX(at.x, place.x), (at.y - place.y) * (size + 1));
        if (distance <= nearest) [found, nearest] = [i, distance];
      });
      return found;
    },
  };
}

/** Lets the reader drag the threshold, a whole number of mm at a time. */
export function dragThreshold({ plot }: Strip, get: () => number, set: (t: number) => void, [min, max]: [number, number]): void {
  plot.dragX({
    grab: (at, touch) => (plot.distanceX(at.x, get()) < (touch ? 28 : 14) ? { x: get() } : null),
    move: (_, x) => set(Math.max(min, Math.min(max, Math.round(x)))),
  });
}

export interface CurveOptions {
  axis: Axis;
  /** The errors counted so far, one point for each threshold tried. */
  tried(): Point[];
  most(): number;
  threshold(): number;
  best(): Point | null;
  /** px; with little of it the drawing does without its x label: the strip over it has the same axis. */
  height?(): number;
  symbols?: { errors?: string; t?: string; best?: string };
}
/** From this height (px) up the curve has an x label. */
const ROOMY = 130;
/** The errors of each threshold, under the strip. */
export function createCurve(context: Context, { axis, tried, most, threshold, best, height = () => 200, symbols = {} }: CurveOptions): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const plot = createPlot(canvas, {
    x: () => ({ ...axis, label: height() < ROOMY ? undefined : context.t("threshold") }),
    y: () => ({ min: 0, max: most(), step: most() <= 8 ? Math.ceil(most() / 4) : undefined, label: context.t("errors") }),
    padding: () => ({ ...SIDES, top: 34, bottom: height() < ROOMY ? 20 : 36 }),
    height,
    paint(plot) {
      const points = tried(), t = threshold(), lowest = best();
      plot.axes();
      plot.line([{ x: t, y: 0 }, { x: t, y: most() }], { dashed: true, symbol: symbols.t });
      if (lowest) plot.line([{ x: lowest.x, y: 0 }, { x: lowest.x, y: most() }], { thin: true, symbol: symbols.best });
      if (points.length > 1) plot.line(points, { symbol: symbols.errors });
      plot.points(points, { shape: "square", size: points.length > 20 ? 5 : 7, symbol: symbols.errors });
      if (lowest) {
        plot.highlight(lowest, 10);
        const part = (lowest.x - axis.min) / (axis.max - axis.min);
        plot.text(`t* = ${context.number(lowest.x)}`, { x: lowest.x, y: most() }, { symbol: symbols.best, dy: -8, align: part > 0.85 ? "right" : part < 0.15 ? "left" : "center" });
      }
    },
  }, context);
  return { canvas, plot };
}

/** The comparison of each penguin, written out, the penguins of each species together. */
export function createTally(context: Context): { element: HTMLElement; update(penguins: Penguins, t: number, read?: number): void } {
  const { t: text, number } = context;
  const root = element("div", "tally");
  const groups = [0, 1].map((species) => {
    const title = element("p", "tally-title", text("label", { name: speciesName(context, species) })), list = element("ul", "");
    root.append(title, list);
    return list;
  });
  return {
    element: root,
    update({ x, y }, t, read = x.length) {
      for (const list of groups) list.replaceChildren();
      x.forEach((length, i) => {
        const cell = element("li", ""), answer = predict(length, t);
        cell.append(element("span", "", `${number(length)} ≥ ${number(t)}?`));
        if (i < read) {
          const wrong = answer !== y[i];
          cell.append(element("b", "", `${text(answer ? "yes" : "no")}: ${speciesName(context, answer)} ${wrong ? "✗" : "✓"}`));
          cell.toggleAttribute("data-wrong", wrong);
        } else {
          cell.append(element("b", "", "…"));
          cell.toggleAttribute("data-waiting", true);
        }
        groups[y[i]].append(cell);
      });
    },
  };
}
