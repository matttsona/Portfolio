// What the lesson's demos draw with: days at their temperature (across) and their bikes (up), the line, and between the
// two the sticks and their squares.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { createPlot, type Axis, type Plot, type Point } from "@/scripts/learn/kit/plot";
import { predict, type Line } from "./model";
import "./view.css";

/** The words every demo needs. */
export const words = {
  it: { temperature: "temperatura, °C", bikes: "bici noleggiate, migliaia", slope: "Pendenza a", intercept: "Intercetta b" },
  en: { temperature: "temperature, °C", bikes: "bikes rented, thousands", slope: "Slope a", intercept: "Intercept b" },
};
type Word = keyof (typeof words)["it"];
type Context = Omit<DemoContext<object, unknown, Word>, "store" | "stepper">;

/** The axes of the six days, and of all of them. */
export const DEGREES: Axis = { min: -10, max: 27, step: 5 };
export const THOUSANDS: Axis = { min: 0, max: 40, step: 10 };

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
/** px for a drawing: `part` of what is left when the control bar and `rest` px of other things are on screen with it. */
export const share = (context: Pick<Context, "room">, rest: number, part = 1, least = 180, most = 340) =>
  Math.max(least, Math.min(most, Math.floor((context.room() - rest) * part)));
export const isWide = () => innerWidth >= 768;

export interface Chart {
  canvas: HTMLCanvasElement;
  plot: Plot;
  /** px of one unit, across and up. */
  unit(): Point;
  readonly padding: { top: number; right: number; bottom: number; left: number };
}
export interface ChartOptions {
  x?: Axis;
  y?: Axis;
  height(): number;
  paint(chart: Chart): void;
  /** Under the grid. */
  under?(chart: Chart): void;
  left?: number;
}
export function createChart(context: Context, { x, y, height, paint, under, left = 30 }: ChartOptions): Chart {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const across = { label: context.t("temperature"), ...(x ?? DEGREES) }, up = { label: context.t("bikes"), ...(y ?? THOUSANDS) };
  const padding = { top: 24, right: 12, bottom: 36, left };
  const chart = {
    canvas, padding,
    unit: () => ({ x: (canvas.clientWidth - padding.left - padding.right) / (across.max - across.min), y: (canvas.clientHeight - padding.top - padding.bottom) / (up.max - up.min) }),
  } as Chart;
  chart.plot = createPlot(canvas, {
    x: across, y: up, padding, height,
    paint(plot) {
      under?.(chart);
      plot.axes();
      paint(chart);
    },
  }, context);
  return chart;
}

/** The part of a line that is inside the axes. */
export function inside({ a, b }: Line, x: Axis = DEGREES, y: Axis = THOUSANDS): Point[] {
  let [from, to] = [x.min, x.max];
  if (a) {
    const [first, last] = [(y.min - b) / a, (y.max - b) / a].sort((p, q) => p - q);
    [from, to] = [Math.max(from, first), Math.min(to, last)];
  } else if (b < y.min || b > y.max) return [];
  return from < to ? [from, to].map((v) => ({ x: v, y: predict(v, a, b) })) : [];
}
export function drawLine(plot: Plot, line: Line, { x, y, ...mark }: { x?: Axis; y?: Axis; symbol?: string; dashed?: boolean; thin?: boolean } = {}): void {
  const points = inside(line, x, y);
  if (points.length) plot.line(points, mark);
}
export const daysOf = ({ x, y }: { x: readonly number[]; y: readonly number[] }): Point[] => x.map((v, i) => ({ x: v, y: y[i] }));

/** From the day to the line. */
export function drawStick({ plot }: Chart, day: Point, line: Line, symbol?: string): void {
  plot.line([day, { x: day.x, y: predict(day.x, line.a, line.b) }], { symbol });
}
/** The square on that stick: as wide on the screen as the stick is long. `grown`: from 0 to 1. */
export function drawSquare(chart: Chart, day: Point, line: Line, { strong = false, grown = 1, x = DEGREES, symbol }: { strong?: boolean; grown?: number; x?: Axis; symbol?: string } = {}): void {
  const { plot } = chart, guess = predict(day.x, line.a, line.b), unit = chart.unit();
  const wide = (Math.abs(day.y - guess) * unit.y * grown) / unit.x;
  if (!wide) return;
  // Away from the line, if there is room.
  let side = (day.y > guess) === line.a >= 0 ? -1 : 1;
  if (side < 0 ? day.x - wide < x.min : day.x + wide > x.max) side = -side;
  const to = day.x + side * wide;
  plot.region({ x0: day.x, x1: to, y0: day.y, y1: guess }, { level: strong ? 0.375 : 0.1875, symbol });
  plot.line([{ x: day.x, y: day.y }, { x: to, y: day.y }, { x: to, y: guess }, { x: day.x, y: guess }], { thin: !strong, symbol });
}

/** Lets the reader drag one of a few things up and down (or both ways: `free`). */
export function dragHandles<K extends string>(chart: Chart, handles: () => Record<K, Point>, move: (key: K, to: Point) => void, signal: AbortSignal): void {
  dragPoint(chart.canvas, chart.plot, {
    grab(at, touch) {
      const unit = chart.unit(), reach = touch ? 30 : 16;
      let found: { key: K } | null = null, nearest = reach;
      for (const [key, place] of Object.entries(handles()) as [K, Point][]) {
        const distance = Math.hypot((at.x - place.x) * unit.x, (at.y - place.y) * unit.y);
        if (distance <= nearest) [found, nearest] = [{ key }, distance];
      }
      return found;
    },
    from: ({ key }) => handles()[key],
    move: ({ key }, to) => move(key, to),
  }, signal);
}
export const between = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
/** To the nearest `step`, without the last bits of a double. */
export const snap = (value: number, step: number) => Number((Math.round(value / step) * step).toFixed(6));

/** A table of numbers under the demo: a row for each day, and a foot with the sums. */
export function createTable(heads: { text: string; symbol?: string }[], name: string): { element: HTMLElement; update(rows: string[][], foot: string[], now?: number): void } {
  const box = element("div", "sums-box"), table = document.createElement("table");
  table.className = "sums";
  table.append(element("caption", "sr-only", name));
  const head = table.createTHead().insertRow(), body = table.createTBody(), foot = table.createTFoot();
  for (const { text, symbol } of heads) {
    const cell = Object.assign(document.createElement("th"), { scope: "col", textContent: text });
    if (symbol) cell.dataset.symbol = symbol;
    head.append(cell);
  }
  // (It scrolls sideways on a small phone: from the keyboard too.)
  box.tabIndex = 0;
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", name);
  box.append(table);
  const fill = (row: HTMLTableRowElement, cells: string[]) => cells.forEach((text) => (row.insertCell().textContent = text));
  return {
    element: box,
    update(rows, sums, now) {
      body.replaceChildren();
      foot.replaceChildren();
      rows.forEach((cells, i) => {
        const row = body.insertRow();
        row.toggleAttribute("data-now", i === now);
        fill(row, cells);
      });
      fill(foot.insertRow(), sums);
    },
  };
}
