// What the lesson's demos draw with: the people along the measurement, the table of the four outcomes and a curve
// under them. The strip and the table have the same arrangement: donors above and patients below, the answer "no" on
// the left of the threshold and "yes" on the right. The people the model gets wrong are in full ink.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Axis, type Plot, type Point } from "@/scripts/learn/kit/plot";
import { pile } from "@/scripts/learn/kit/swarm";
import type { Cell, Cells } from "./model";
import type { People } from "./people";
import "./view.css";

/** The words every demo needs. */
export const words = {
  it: {
    donor: "donatore", patient: "paziente", wrong: "in evidenza: sbagliati", side: "qui il modello dice positivo", ast: "AST, U/L", beyond: "oltre 120",
    no: "dice negativo", yes: "dice positivo", tp: "trovati", fp: "falsi allarmi", fn: "sfuggiti", tn: "esclusi",
    tpName: "veri positivi", fpName: "falsi positivi", fnName: "falsi negativi", tnName: "veri negativi",
    tpShort: "VP", fpShort: "FP", fnShort: "FN", tnShort: "VN", table: "Le quattro caselle: quante persone in ognuna",
  },
  en: {
    donor: "donor", patient: "patient", wrong: "standing out: wrong", side: "where the model says positive", ast: "AST, U/L", beyond: "over 120",
    no: "says negative", yes: "says positive", tp: "found", fp: "false alarms", fn: "missed", tn: "cleared",
    tpName: "true positives", fpName: "false positives", fnName: "false negatives", tnName: "true negatives",
    tpShort: "TP", fpShort: "FP", fnShort: "FN", tnShort: "TN", table: "The four cells: how many people in each",
  },
};
type Word = keyof (typeof words)["it"];
type Context = Omit<DemoContext<object, unknown, Word>, "store" | "stepper">;

/** The twelve of the worked example, and everybody: beyond `EDGE` the marks are side by side, not to scale. */
export const FEW: Axis = { min: 15, max: 100, step: 20 };
export const ALL: Axis = { min: 10, max: 134, step: 20 };
const EDGE = 120;
/** The strip and the curve share their sides: one threshold is at the same place in both. */
const SIDES = { left: 36, right: 12 };

export function element(tag: string, className = "", text = ""): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
/** "87,5%" */
export const percent = ({ number }: Pick<Context, "number">, share: number) => `${number(100 * share, 1)}%`;

/** What the marks mean. `side`: the dithered part too, which only the strip of the twelve has. */
export function createKey({ t }: Context, { side = false } = {}): HTMLElement {
  const key = element("p", "demo-key people-key");
  for (const [mark, text] of [["disc", t("donor")], ["frame", t("patient")], ["disc strong", t("wrong")], ["side", t("side")]]) {
    if (mark === "side" && !side) continue;
    const item = element("span");
    item.append(element("i", `mark ${mark}`), text);
    key.append(item);
  }
  return key;
}

export interface StripOptions {
  axis: Axis;
  people(): People;
  /** Where the line stands; null: nobody gets a "yes". */
  threshold(): number | null;
  /** Not judged yet. */
  waiting?(i: number): boolean;
  /** The person the step is about. */
  ring?(): number | undefined;
  /** The smallest and the biggest mark, px. */
  size: [least: number, most: number];
  /** The px the strip may take, if the marks can be that small. */
  budget?(): number;
  mark?(t: string): string;
}
export interface Strip {
  canvas: HTMLCanvasElement;
  plot: Plot;
  /** Where a person's mark is, in px from the canvas's corner. */
  place(i: number): Point;
}

export function createStrip(context: Context, { axis, people, threshold, waiting = () => false, ring, size: [least, most], budget = () => Infinity, mark = (t) => `t = ${t}` }: StripOptions): Strip {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const pad = { top: 22, bottom: 34, ...SIDES };
  let size = most, up = 1, down = 1, places: Point[] = [], laid = "", laidFor: number[] | undefined, height = 0;

  function lay(width: number, wanted: number): number {
    const { x, y } = people(), scale = (width - pad.left - pad.right) / (axis.max - axis.min), gap = (wanted + 1) / scale;
    size = wanted;
    places = new Array(x.length);
    let beyond = 0;
    // (Three columns of them, whatever their value: the axis does not go that far.)
    const spots = x.map((v) => (v > EDGE ? EDGE + 4 + (beyond++ % 3) * Math.max(gap, 3) : v));
    [up, down] = [0, 1].map((label) => {
      const own = x.map((_, i) => i).filter((i) => y[i] === label), rows = pile(own.map((i) => spots[i]), gap);
      own.forEach((i, k) => (places[i] = { x: spots[i], y: (rows[k] + 1) * (label ? -1 : 1) }));
      return Math.max(1, ...rows.map((row) => row + 1));
    });
    return Math.round((up + down + 1.5) * (wanted + 1)) + pad.top + pad.bottom;
  }
  function fit(width: number): number {
    const room = budget(), { x } = people(), asked = `${width} ${room}`;
    if (laid === asked && laidFor === x) return height;
    [laid, laidFor] = [asked, x];
    for (let s = most; ; s -= 0.5) {
      height = lay(width, s);
      if (height <= room || s <= least) return height;
    }
  }
  const plot = createPlot(canvas, {
    x: { ...axis, label: context.t("ast") },
    y: () => ({ min: -down - 0.75, max: up + 0.75, step: 0 }),
    padding: pad,
    height: fit,
    paint(plot) {
      const { x, y } = people(), t = threshold();
      // (Not under everybody: their marks are as small as its dots.)
      if (t !== null && x.length < 50) plot.region({ x0: Math.max(axis.min, Math.min(axis.max, t)) }, { level: 0.0625 });
      plot.axes();
      if (axis.max > EDGE) plot.line([{ x: EDGE + 1.5, y: -down - 0.75 }, { x: EDGE + 1.5, y: up + 0.75 }], { thin: true, dashed: true });
      if (t !== null) plot.line([{ x: t, y: -down - 0.75 }, { x: t, y: up + 0.75 }]);
      plot.line([{ x: axis.min, y: 0 }, { x: axis.max, y: 0 }], { thin: true });
      for (const label of [0, 1]) for (const wrong of [false, true]) {
        const points = places.filter((_, i) => y[i] === label && (!waiting(i) && (t !== null && x[i] >= t ? 1 : 0) !== label) === wrong);
        plot.points(points, { shape: label ? "frame" : "disc", size, packed: true, quiet: !wrong });
      }
      const at = ring?.();
      if (at !== undefined) plot.highlight(places[at], size / 2 + 4);
      if (axis.max > EDGE) plot.text(context.t("beyond"), { x: axis.max, y: up + 0.75 }, { align: "right", dy: 10 });
      if (t !== null) plot.text(mark(context.number(t)), { x: t, y: up + 0.75 }, { dy: -9, align: t < axis.min + 12 ? "left" : t > axis.max - 24 ? "right" : "center" });
    },
  }, context);
  return {
    canvas,
    plot,
    place(i) {
      const { x, y } = places[i], width = canvas.clientWidth, tall = canvas.clientHeight;
      return {
        x: pad.left + ((x - axis.min) / (axis.max - axis.min)) * (width - pad.left - pad.right),
        y: tall - pad.bottom - ((y + down + 0.75) / (up + down + 1.5)) * (tall - pad.top - pad.bottom),
      };
    },
  };
}

/** Lets the reader drag the threshold, a whole number at a time. */
export function dragThreshold({ plot }: Strip, get: () => number, set: (t: number) => void, [min, max]: [number, number]): void {
  plot.dragX({
    grab: (at, touch) => (plot.distanceX(at.x, get()) < (touch ? 28 : 14) ? { x: get() } : null),
    move: (_, x) => set(Math.max(min, Math.min(max, Math.round(x)))),
  });
}

const CELLS: [row: Word, Cell, Cell][] = [["donor", "tn", "fp"], ["patient", "fn", "tp"]];
export interface Matrix {
  element: HTMLElement;
  /** `whole`: the cells of the measure on screen; `part`: those of them that count on top of the fraction. */
  update(cells: Cells, measure?: { part: readonly Cell[]; whole: readonly Cell[] }): void;
  /** Where the chips of a cell go. */
  chips(cell: Cell): HTMLElement;
}
/** The confusion matrix, laid out as the strip is. `chips`: room for the people themselves. */
export function createMatrix(context: Context, { chips = false } = {}): Matrix {
  const { t, number } = context, table = document.createElement("table");
  table.className = "matrix";
  table.append(element("caption", "sr-only", t("table")));
  const head = table.createTHead().insertRow(), body = table.createTBody();
  head.append(element("td"), ...(["no", "yes"] as const).map((word) => Object.assign(document.createElement("th"), { scope: "col", textContent: t(word) })));
  const counts = {} as Record<Cell, HTMLElement>, boxes = {} as Record<Cell, HTMLElement>, trays = {} as Record<Cell, HTMLElement>;
  for (const [row, ...cells] of CELLS) {
    const line = body.insertRow();
    line.append(Object.assign(document.createElement("th"), { scope: "row", textContent: t(row) }));
    for (const cell of cells) {
      const box = line.insertCell();
      box.dataset.symbol = cell;
      box.append((counts[cell] = element("b")), element("span", "plain", t(cell)), element("span", "name", `${t(`${cell}Name`)} (${t(`${cell}Short`)})`));
      trays[cell] = element("div", "chips");
      if (chips) box.append(trays[cell]);
      boxes[cell] = box;
    }
  }
  return {
    element: table,
    chips: (cell) => trays[cell],
    update(cells, measure) {
      for (const cell of ["tp", "fp", "fn", "tn"] as const) {
        counts[cell].textContent = number(cells[cell]);
        if (measure) boxes[cell].dataset.role = measure.part.includes(cell) ? "part" : measure.whole.includes(cell) ? "whole" : "out";
      }
    },
  };
}
/** A person in a cell: the mark and the measurement. */
export const createChip = (context: Context, x: number, y: number) => {
  const chip = element("span", "chip");
  chip.append(element("i", `mark ${y ? "frame" : "disc"}`), context.number(x));
  return chip;
};

export interface CurveOptions {
  axis: Axis;
  /** Solid the first, dashed the second. */
  lines(): Point[][];
  most(): number;
  label(): string;
  threshold(): number;
  best?(): Point | null;
  height(): number;
}
/** What changes with the threshold, under the strip. */
export function createCurve(context: Context, { axis, lines, most, label, threshold, best, height }: CurveOptions): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const plot = createPlot(canvas, {
    x: axis,
    y: () => ({ min: 0, max: most(), label: label() }),
    padding: { ...SIDES, top: 30, bottom: 20 },
    height,
    paint(plot) {
      const t = threshold(), lowest = best?.();
      plot.axes();
      plot.line([{ x: t, y: 0 }, { x: t, y: most() }], { thin: true });
      lines().forEach((points, i) => {
        if (points.length > 1) plot.line(points, { dashed: i === 1 });
        if (points.length) plot.points([points.at(-1)!], { shape: i ? "frame" : "square", size: 8 });
      });
      if (lowest) {
        plot.highlight(lowest, 10);
        plot.text(`t* = ${context.number(lowest.x)}`, { x: lowest.x, y: most() }, { dy: -8 });
      }
    },
  }, context);
  return { canvas, plot };
}
/** The px left for the drawings when the control bar and `rest` (px of controls and tables) are on screen with them. */
export const share = (context: Pick<Context, "room">, rest: number, part: number, least: number, most: number) =>
  Math.max(least, Math.min(most, Math.floor((context.room() - rest) * part)));

