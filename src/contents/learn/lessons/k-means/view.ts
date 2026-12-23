// What the lesson's demos draw with: points told apart by the shape of their group, centres as numbered discs, the
// threads from a point to its centre and the borders between the groups.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { formatNumber, type Locale } from "@/scripts/learn/kit/format";
import { createPlot, type Axis, type Plot, type Point, type Shape } from "@/scripts/learn/kit/plot";
import { borders } from "./walk";
import "./view.css";

export type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;

/** The words every demo needs. */
export const words = {
  it: { flipper: "pinna, mm", bill: "becco, mm", total: "Totale {total}", table: "Le distanze al quadrato" },
  en: { flipper: "flipper, mm", bill: "bill, mm", total: "Total {total}", table: "The squared distances" },
};

export function element(tag: string, className = "", text = ""): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
/** Side by side, or one over the other where there is no room. */
export function beside(className: string, ...children: HTMLElement[]): HTMLElement {
  const box = element("div", className);
  box.append(...children);
  return box;
}
/** px for a drawing: what is left when the control bar and `rest` px of other things are on screen with it. */
export const share = (context: Pick<Context, "room">, rest: number, least = 180, most = 380) => Math.max(least, Math.min(most, Math.floor(context.room() - rest)));
export const isWide = () => innerWidth >= 768;
export const between = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export const snap = (value: number, step: number) => Number((Math.round(value / step) * step).toFixed(6));
/** Numbers inside a calculation. */
export const writer = (locale: Locale) => (value: number, digits = 2) => formatNumber(Math.abs(value) < 5e-7 ? 0 : value, locale, digits);

/** Two measures together: "187; 36" where the comma is for the decimals. */
export const pairs = (locale: Locale) => ({ x, y }: Point) => [x, y].map((value) => writer(locale)(value)).join(locale === "it" ? "; " : ", ");

// ---- The field ----

export interface Box {
  x: Axis;
  y: Axis;
}
/** The twelve penguins, and all of them. */
export const FEW: Box = { x: { min: 178, max: 236, step: 10 }, y: { min: 30, max: 60, step: 10 } };
export const MANY: Box = { x: { min: 170, max: 234, step: 10 }, y: { min: 30, max: 62, step: 10 } };
export const SQUARE: Box = { x: { min: 0, max: 10, step: 0 }, y: { min: 0, max: 10, step: 0 } };

/** The marks of the groups, in order. */
export const SHAPES: Shape[] = ["disc", "triangle", "square", "ring", "cross", "frame"];

export interface Field {
  canvas: HTMLCanvasElement;
  plot: Plot;
  /** px of one unit, across and up. */
  unit(): Point;
  /** The axes as they are drawn. */
  box(): Box;
}
export interface FieldOptions {
  box: Box | (() => Box);
  /** A millimetre is as long across as up: distances can be seen. */
  equal?: boolean;
  labels?: { x: string; y: string } | (() => { x: string; y: string } | undefined);
  height(): number;
  paint(field: Field): void;
}
const millimetres = (locale: Locale) => ({ x: words[locale].flipper, y: words[locale].bill });
const PAD = { top: 24, right: 14, bottom: 36, left: 34 }, BARE = { top: 8, right: 8, bottom: 8, left: 8 };
export function createField(context: Context, { box, equal = false, labels = millimetres(context.locale), height, paint }: FieldOptions): Field {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const names = () => (typeof labels === "function" ? labels() : labels), pad = () => (names() ? PAD : BARE);
  function now(): Box {
    const { x, y } = typeof box === "function" ? box() : box, { x: across, y: up } = names() ?? { x: undefined, y: undefined }, side = pad();
    const out = { x: { ...x, label: across }, y: { ...y, label: up } };
    if (!equal) return out;
    const wide = canvas.clientWidth - side.left - side.right, tall = canvas.clientHeight - side.top - side.bottom;
    const size = Math.min(wide / (x.max - x.min), tall / (y.max - y.min));
    for (const [axis, px] of [[out.x, wide], [out.y, tall]] as const) {
      const more = (px / size - (axis.max - axis.min)) / 2;
      axis.min -= more;
      axis.max += more;
    }
    return out;
  }
  const field = {
    canvas, box: now,
    unit() {
      const { x, y } = now(), side = pad();
      return { x: (canvas.clientWidth - side.left - side.right) / (x.max - x.min), y: (canvas.clientHeight - side.top - side.bottom) / (y.max - y.min) };
    },
  } as Field;
  field.plot = createPlot(canvas, {
    x: () => now().x, y: () => now().y, padding: pad, height,
    paint(plot) {
      if (names()) plot.axes();
      paint(field);
    },
  }, context);
  return field;
}
/** Where a point is on the canvas, px. */
export function toPx(field: Field, { x, y }: Point): Point {
  const box = field.box(), unit = field.unit(), left = box.x.label ? PAD.left : BARE.left, top = box.y.label ? PAD.top : BARE.top;
  return { x: left + (x - box.x.min) * unit.x, y: top + (box.y.max - y) * unit.y };
}

/** The points, each with the mark of its group; -1: not yet in one. */
export function drawPoints({ plot }: Field, points: readonly Point[], groups: readonly number[], size = 10): void {
  const waiting = points.filter((_, i) => groups[i] < 0);
  if (waiting.length) plot.points(waiting, { shape: "ring", size: size - 2, quiet: true });
  for (let g = 0; g <= Math.max(-1, ...groups); g++) {
    const own = points.filter((_, i) => groups[i] === g);
    if (own.length) plot.points(own, { shape: SHAPES[g % SHAPES.length], size: SHAPES[g % SHAPES.length] === "cross" ? size - 2 : size, packed: size < 8 });
  }
}
/** A centre: a disc with its number, or a mark on its own. */
export function drawCentres(field: Field, centres: readonly Point[], { size = 11, bare = false }: { size?: number; bare?: boolean } = {}): void {
  const pen = field.canvas.getContext("2d")!, style = getComputedStyle(document.documentElement);
  const ink = style.getPropertyValue("--foreground").trim(), paper = style.getPropertyValue("--background").trim();
  pen.save();
  pen.setLineDash([]);
  centres.forEach((centre, g) => {
    const { x, y } = toPx(field, centre);
    pen.beginPath();
    pen.arc(x, y, size, 0, 2 * Math.PI);
    pen.fillStyle = ink;
    pen.strokeStyle = paper;
    pen.lineWidth = 5;
    pen.stroke();
    pen.fill();
    if (bare) return;
    pen.fillStyle = paper;
    pen.font = `bold ${size + 2}px ${style.getPropertyValue("--font-mono") || "monospace"}`;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(String(g + 1), x, y + 1);
  });
  pen.restore();
}
/** From each point to the centre of its group. */
export function drawThreads({ plot }: Field, points: readonly Point[], groups: readonly number[], centres: readonly Point[], symbol?: string): void {
  points.forEach((p, i) => groups[i] >= 0 && plot.line([p, centres[groups[i]]], { thin: true, symbol }));
}
/** Between the groups. `to`, `from`: the numbers the algorithm works on, if they are not the ones drawn. */
export function drawBorders(field: Field, centres: readonly Point[], { to = (p) => p, from = (p) => p }: { to?(p: Point): Point; from?(p: Point): Point } = {}): void {
  const { x, y } = field.box();
  const area = { min: to({ x: x.min, y: y.min }), max: to({ x: x.max, y: y.max }) };
  for (const piece of borders(centres.map(to), area)) field.plot.line(piece.map(from), { dashed: true });
}
/** The way a centre has gone, from where it started. */
export function drawWay({ plot }: Field, steps: readonly (readonly Point[])[]): void {
  steps[0].forEach((start, g) => {
    plot.points([start], { shape: "frame", size: 11 });
    if (steps.length > 1) plot.line(steps.map((centres) => centres[g]));
  });
}

/** A table of numbers under the demo. */
export function createTable(heads: string[], name: string): { element: HTMLElement; update(rows: string[][], now?: number): void } {
  const box = element("div", "sums-box"), table = document.createElement("table");
  table.className = "sums";
  table.append(element("caption", "sr-only", name));
  const head = table.createTHead().insertRow(), body = table.createTBody();
  for (const text of heads) head.append(Object.assign(document.createElement("th"), { scope: "col", textContent: text }));
  // (It scrolls sideways on a small phone: from the keyboard too.)
  box.tabIndex = 0;
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", name);
  box.append(table);
  return {
    element: box,
    update(rows, now) {
      body.replaceChildren(...rows.map((cells, i) => {
        const row = document.createElement("tr");
        row.toggleAttribute("data-now", i === now);
        for (const text of cells) row.insertCell().textContent = text;
        return row;
      }));
    },
  };
}
/** What only the first visit does: a demo that opens on its last step does so once, not at a change of language. */
export function openAtEnd(opened: WeakSet<object>, stepper: { seek(index: number): void }): void {
  if (opened.has(stepper)) return;
  opened.add(stepper);
  stepper.seek(Infinity);
}
