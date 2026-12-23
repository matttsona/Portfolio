// What the lesson's demos draw with: the curve of the error over one parameter, its map over two, the line among the
// days, and the marks of a descent.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { formatNumber, formatResult, type Locale } from "@/scripts/learn/kit/format";
import { createPlot, type Axis, type Plot, type Point } from "@/scripts/learn/kit/plot";
import { createRelief } from "@/scripts/learn/kit/relief";
import { BOTTOM, BOTTOM_SCALED, degrees, errorOf, x, y, type Line } from "./model";
import "./view.css";

export type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;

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
/** The height of two drawings: side by side, or one over the other. */
export const half = (context: Pick<Context, "room">, rest: number) => (isWide() ? share(context, rest, 1, 220, 360) : share(context, rest, 0.5, 145, 280));
/**
 * Two drawings where the first says it all: side by side, or on a phone the first with the controls and the second
 * after the sentence. `rest`: px of the other things on screen, on a wide screen and on a phone.
 */
export function pair(context: Context, root: HTMLElement, first: (height: () => number) => Sheet, second: (height: () => number) => Sheet, rest: [wide: number, phone: number]): { redraw(): void } {
  const wide = isWide(), height = () => (wide ? share(context, rest[0], 1, 220, 360) : share(context, rest[1], 1, 170, 320));
  const sheets = [first(height), second(wide ? height : () => 210)];
  if (wide) root.append(beside("drawings", ...sheets.map(({ canvas }) => canvas)));
  else {
    root.append(sheets[0].canvas);
    context.more.append(sheets[1].canvas);
  }
  return { redraw: () => sheets.forEach(({ plot }) => plot.redraw()) };
}
export const between = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
/** To the nearest `step`, without the last bits of a double. */
export const snap = (value: number, step: number) => Number((Math.round(value / step) * step).toFixed(6));

/** Numbers inside a calculation, in the reader's language. */
export function writer(locale: Locale) {
  const plain = (value: number, digits = 2) => {
    const size = Math.abs(value);
    // (The steps get small: two digits of them are left, not a 0.)
    const written = size && size < 10 ** -digits ? formatNumber(value, locale) : formatNumber(value, locale, digits);
    return size < 5e-7 ? "0" : written;
  };
  return {
    plain,
    /** In brackets after a sign, if it is below zero. */
    after: (value: number, digits = 2) => (plain(value, digits).startsWith("−") ? `(${plain(value, digits)})` : plain(value, digits)),
    /** "= 13", or "≈ 15,33". */
    result: (value: number, digits = 2) => (Math.abs(value) < 5e-7 ? "= 0" : Math.abs(value) < 10 ** -digits ? formatResult(value, locale) : formatResult(value, locale, digits)),
  };
}

export interface Sheet {
  canvas: HTMLCanvasElement;
  plot: Plot;
  /** px of one unit, across and up. */
  unit(): Point;
  /** What goes past the axes is cut off. */
  within(draw: () => void): void;
}
export interface SheetOptions {
  x: Axis | (() => Axis);
  y: Axis | (() => Axis);
  height(): number;
  paint(sheet: Sheet): void;
  /** Under the grid. */
  under?(sheet: Sheet): void;
  left?: number;
}
export function createSheet(context: Context, { x, y, height, paint, under, left = 36 }: SheetOptions): Sheet {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const pad = { top: 24, right: 12, bottom: 36, left };
  const now = (axis: Axis | (() => Axis)) => (typeof axis === "function" ? axis() : axis);
  const sheet = {
    canvas,
    unit() {
      const across = now(x), up = now(y);
      return { x: (canvas.clientWidth - pad.left - pad.right) / (across.max - across.min), y: (canvas.clientHeight - pad.top - pad.bottom) / (up.max - up.min) };
    },
    within(draw) {
      const pen = canvas.getContext("2d")!;
      pen.save();
      pen.beginPath();
      pen.rect(pad.left, pad.top, canvas.clientWidth - pad.left - pad.right, canvas.clientHeight - pad.top - pad.bottom);
      pen.clip();
      draw();
      pen.restore();
    },
  } as Sheet;
  sheet.plot = createPlot(canvas, {
    x, y, padding: pad, height,
    paint(plot) {
      under?.(sheet);
      plot.axes();
      paint(sheet);
    },
  }, context);
  return sheet;
}

/** A curve, from one side of the drawing to the other. */
export function drawCurve({ plot }: Sheet, curve: (value: number) => number, { min, max }: Axis, mark?: { thin?: boolean; dashed?: boolean; symbol?: string }): void {
  plot.line(Array.from({ length: 121 }, (_, i) => min + ((max - min) * i) / 120).map((v) => ({ x: v, y: curve(v) })), mark);
}
/** The slope under the feet: a straight piece, `size` px to each side of the point. */
export function drawSlope({ plot, unit }: Sheet, at: Point, slope: number, size = 34, mark?: { symbol?: string }): void {
  const { x: across, y: up } = unit(), far = size / Math.hypot(across, slope * up);
  plot.line([-far, far].map((d) => ({ x: at.x + d, y: at.y + slope * d })), mark);
}

// ---- The line among the six days ----

export const DEGREES: Axis = { min: -10, max: 27, step: 5 };
export const days = degrees.map((v, i): Point => ({ x: v, y: y[i] }));
export const dayWords = { it: { temperature: "temperatura, °C", bikes: "bici, migliaia" }, en: { temperature: "temperature, °C", bikes: "bikes, thousands" } };

export function createDays(context: Context, height: () => number, line: () => Line, faded?: () => Line | undefined): Sheet {
  const words = dayWords[context.locale];
  return createSheet(context, {
    x: { ...DEGREES, label: words.temperature }, y: { min: 0, max: 40, step: 10, label: words.bikes }, height,
    paint(sheet) {
      const { plot, within } = sheet, now = line(), old = faded?.();
      within(() => {
        for (const day of days) plot.line([day, { x: day.x, y: now.a * day.x + now.b }], { thin: true });
        if (old) drawCurve(sheet, (v) => old.a * v + old.b, DEGREES, { dashed: true, thin: true });
        drawCurve(sheet, (v) => now.a * v + now.b, DEGREES);
      });
      plot.points(days, { size: 9 });
    },
  });
}

// ---- The map of the errors ----

const LEVELS = [50, 100, 200, 400, 800, 1600];
/** The map of the previous lesson, a little wider; and the same errors with the temperature on the common scale. */
export const MAPS = {
  degrees: { a: { min: -0.4, max: 2.4, step: 0.4 }, b: { min: -2, max: 20, step: 5 }, bottom: BOTTOM, error: (a: number, b: number) => errorOf(degrees, y, { a, b }), spread: degrees.reduce((sum, v) => sum + v * v, 0) },
  scaled: { a: { min: -4, max: 20, step: 4 }, b: { min: -4, max: 40, step: 10 }, bottom: BOTTOM_SCALED, error: (a: number, b: number) => errorOf(x, y, { a, b }), spread: x.reduce((sum, v) => sum + v * v, 0) },
} as const;
export const mapWords = { it: { a: "pendenza a", b: "intercetta b" }, en: { a: "slope a", b: "intercept b" } };

export function createMap(context: Context, kind: keyof typeof MAPS, height: () => number, paint: (sheet: Sheet) => void, labels = mapWords[context.locale]): Sheet {
  const map = MAPS[kind], relief = createRelief(map.error, LEVELS), { bottom, error, spread } = map;
  /** Where a level crosses the height of the bottom, to its right: there its number is written. */
  const crossing = (level: number) => bottom.a + Math.sqrt((level - error(bottom.a, bottom.b)) / spread);
  return createSheet(context, {
    x: { ...map.a, label: labels.a }, y: { ...map.b, label: labels.b }, height,
    under: ({ canvas }) => relief.paint(canvas, map.a, map.b, { top: 24, right: 12, bottom: 36, left: 36 }),
    paint(sheet) {
      for (const level of [100, 400, 1600]) if (crossing(level) < map.a.max) sheet.plot.text(String(level), { x: crossing(level), y: bottom.b }, { dy: 4 });
      sheet.plot.points([{ x: bottom.a, y: bottom.b }], { shape: "cross", size: 9 });
      paint(sheet);
    },
  });
}
/** The steps taken: a thread through small marks, the start a square, the last ringed. */
export function drawTrail({ plot, within }: Sheet, points: readonly Point[], { shape = "disc", thin = true }: { shape?: "disc" | "frame"; thin?: boolean } = {}): void {
  within(() => {
    if (points.length > 1) plot.line(points, { thin });
    plot.points(points.slice(1), { size: shape === "disc" ? 5 : 7, shape, packed: true });
    const last = points.at(-1)!;
    plot.points([points[0]], { shape: "square", size: 9 });
    plot.points([last], { size: 9, shape: shape === "disc" ? "disc" : "square" });
    plot.highlight(last, 10);
  });
}
export const pointOf = ({ a, b }: Line): Point => ({ x: a, y: b });

/** The error after each step (or against anything else that grows). */
export function createHistory(context: Context, { height, points, x, max, label, floor, until }: {
  height(): number; points(): readonly Point[]; x: Axis | (() => Axis); max: number | (() => number); label: string;
  /** The lowest there is, dashed. */
  floor: number;
  /** Where the descent stops. */
  until?(): number | undefined;
}): Sheet {
  const top = () => (typeof max === "function" ? max() : max);
  const across = () => (typeof x === "function" ? x() : x);
  return createSheet(context, {
    x, y: () => ({ min: 0, max: top(), label }), height, left: 44,
    paint({ plot, within }) {
      const all = points(), stop = until?.(), { min, max } = across();
      plot.line([{ x: min, y: floor }, { x: max, y: floor }], { dashed: true, thin: true });
      if (stop !== undefined) plot.line([{ x: stop, y: 0 }, { x: stop, y: top() }], { dashed: true });
      within(() => {
        if (all.length > 1) plot.line(all);
        if (all.length <= 61) plot.points(all, { size: 5, packed: true });
      });
      const last = all.at(-1)!;
      if (last.y <= top()) plot.points([last], { size: 9 });
    },
  });
}

/** A table of numbers under the demo: a row for each step. */
export function createTable(heads: { text: string; symbol?: string }[], name: string): { element: HTMLElement; update(rows: string[][], now?: number): void } {
  const box = element("div", "sums-box"), table = document.createElement("table");
  table.className = "sums";
  table.append(element("caption", "sr-only", name));
  const head = table.createTHead().insertRow(), body = table.createTBody();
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


/** The updates to stop at: all of the first ones, then further and further apart. */
export function stops(last: number, singles = 10): number[] {
  const out = Array.from({ length: Math.min(last, singles) + 1 }, (_, i) => i);
  for (let power = singles; out.at(-1)! < last; power *= 10) for (const k of [2, 5, 10]) if (out.at(-1)! < last) out.push(Math.min(last, k * power));
  return out;
}

/** What only the first visit does: a demo that opens on its last step does so once, not at a change of language. */
export function openAtEnd(opened: WeakSet<object>, stepper: { seek(index: number): void }): void {
  if (opened.has(stepper)) return;
  opened.add(stepper);
  stepper.seek(Infinity);
}
