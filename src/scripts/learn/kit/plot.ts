// A small plot in the site's inks: axes, points told apart by shape, lines, dithered regions. The demo gives a
// `paint` that draws everything from its present state; the plot calls it again when its size, the theme or the
// lit symbol changes, and the demo with redraw(). Nothing runs in between.
import { PatternCache } from "@/scripts/hub/harbour/dither";
import type { Locale } from "./format";
import { formatNumber } from "./format";
import { ticks, type Axis } from "./scale";
import type { Symbols } from "./symbols";

export type { Axis } from "./scale";

export interface Point {
  x: number;
  y: number;
}
export type Shape = "disc" | "ring" | "square" | "frame" | "triangle" | "cross";

export interface PlotOptions {
  /** A function when the range follows the data. */
  x: Axis | (() => Axis);
  y: Axis | (() => Axis);
  /** px around the plotted area, for the ticks and the labels. */
  padding?: Partial<Padding> | (() => Partial<Padding>);
  /** The canvas's height for its width, in px, when it follows the data; the stylesheet's, if left out. */
  height?(width: number): number;
  paint(plot: Plot): void;
}
interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
/** A finger goes this far sideways (px) before it drags: until then it may be starting a scroll. */
const SLOP = 6;

/** What the plot needs from the demo's context. */
export interface PlotContext {
  readonly locale: Locale;
  readonly symbols: Symbols;
  readonly signal: AbortSignal;
}
/** `symbol`: what the mark stands for in the formula. */
export interface Mark {
  symbol?: string;
}

export interface Plot {
  /** Draws it all again, now. */
  redraw(): void;
  /** The grid lines, the ticks and the labels. */
  axes(): void;
  /** `quiet`: in a softer ink. `packed`: side by side, 1 px apart, with a margin that does not bite the neighbours. */
  points(points: readonly Point[], mark?: Mark & { shape?: Shape; size?: number; quiet?: boolean; packed?: boolean }): void;
  line(points: readonly Point[], mark?: Mark & { dashed?: boolean; thin?: boolean }): void;
  /** Dithered ink over a part of the plot, `level` from 0 to 1; a side left out reaches the edge. */
  region(area: Partial<Record<"x0" | "x1" | "y0" | "y1", number>>, mark?: Mark & { level?: number }): void;
  /** A ring around the point the step is about. */
  highlight(point: Point, radius?: number): void;
  text(text: string, at: Point, mark?: Mark & { align?: CanvasTextAlign; dy?: number }): void;
  toData(event: { clientX: number; clientY: number }): Point;
  /** px from one x to another. */
  distanceX(a: number, b: number): number;
  /**
   * Lets the reader drag things sideways. `grab` says what is under the pointer (an object with its x), `move`
   * where it goes; a gesture the browser takes for a scroll puts it back. Vertical swipes scroll the page.
   */
  dragX<T extends { x: number }>(drag: { grab(at: Point, touch: boolean): T | null; move(target: T, x: number): void }): void;
}

const INK = ["--background", "--foreground", "--muted", "--line", "--rail-tick"] as const;
type Ink = Record<(typeof INK)[number], string>;

export function createPlot(canvas: HTMLCanvasElement, options: PlotOptions, context: PlotContext): Plot {
  const pen = canvas.getContext("2d")!;
  const patterns = new PatternCache(pen, (width, height) => Object.assign(document.createElement("canvas"), { width, height }));
  const readPadding = (): Padding => ({ top: 28, right: 16, bottom: 46, left: 40, ...(typeof options.padding === "function" ? options.padding() : options.padding) });
  let pad = readPadding();
  const { symbols, signal, locale } = context;
  let ink: Ink;
  let font = "";
  let density = 1, width = 0, height = 0;
  let x: Axis, y: Axis;
  /** The symbols this drawing has: one it has not leaves it as it is. */
  let known = new Set<string>(), used = known;

  const span = ({ min, max }: Axis) => max - min || 1;
  const px = (value: number) => pad.left + ((value - x.min) / span(x)) * (width - pad.left - pad.right);
  const py = (value: number) => height - pad.bottom - ((value - y.min) / span(y)) * (height - pad.top - pad.bottom);
  /** On the device's own pixels, so that a 1px line is one pixel. */
  const crisp = (value: number) => (Math.round(value * density - 0.5) + 0.5) / density;

  /** Lit, or as it is, or stepping back while another symbol is lit. */
  function stateOf(symbol?: string): "lit" | "plain" | "faded" {
    if (symbol) used.add(symbol);
    if (!symbols.lit || !known.has(symbols.lit)) return "plain";
    return symbol === symbols.lit ? "lit" : "faded";
  }
  const inkOf = (state: string) => (state === "faded" ? ink["--rail-tick"] : ink["--foreground"]);

  /** A margin of bare paper around the mark about to be drawn: it stands out from the dithering under it. */
  function inPaper(width: number): void {
    const { lineWidth, strokeStyle } = pen;
    pen.lineWidth = width;
    pen.strokeStyle = ink["--background"];
    pen.stroke();
    pen.lineWidth = lineWidth;
    pen.strokeStyle = strokeStyle;
  }
  function readInks(): void {
    const style = getComputedStyle(document.documentElement);
    ink = Object.fromEntries(INK.map((name) => [name, style.getPropertyValue(name).trim()])) as Ink;
    font = `11px ${style.getPropertyValue("--font-mono") || "monospace"}`;
    patterns.clear();
  }
  function redraw(): void {
    width = canvas.clientWidth;
    if (options.height && width) canvas.style.height = `${options.height(width)}px`;
    height = canvas.clientHeight;
    pad = readPadding();
    if (!width || !height) return;
    density = window.devicePixelRatio || 1;
    const across = Math.round(width * density), down = Math.round(height * density);
    if (canvas.width !== across || canvas.height !== down) Object.assign(canvas, { width: across, height: down });
    x = typeof options.x === "function" ? options.x() : options.x;
    y = typeof options.y === "function" ? options.y() : options.y;
    pen.setTransform(density, 0, 0, density, 0, 0);
    pen.clearRect(0, 0, width, height);
    used = new Set();
    options.paint(plot);
    // The first drawing finds out which symbols it has: with one of them lit already, once more.
    const first = symbols.lit && used.has(symbols.lit) && !known.has(symbols.lit);
    known = used;
    if (first) redraw();
  }

  const plot: Plot = {
    redraw,
    axes() {
      const bottom = height - pad.bottom, right = width - pad.right;
      pen.lineWidth = 1 / density;
      pen.strokeStyle = ink["--line"];
      pen.fillStyle = ink["--muted"];
      pen.font = font;
      pen.beginPath();
      if (y.step !== 0) {
        pen.textAlign = "right";
        pen.textBaseline = "middle";
        for (const value of ticks(y.min, y.max, (bottom - pad.top) / 44, y.step)) {
          const at = crisp(py(value));
          pen.moveTo(pad.left, at);
          pen.lineTo(right, at);
          pen.fillText(formatNumber(value, locale), pad.left - 8, at);
        }
      }
      pen.moveTo(pad.left, crisp(bottom));
      pen.lineTo(right, crisp(bottom));
      if (x.step !== 0) {
        pen.textAlign = "center";
        pen.textBaseline = "top";
        for (const value of ticks(x.min, x.max, (right - pad.left) / 56, x.step)) {
          const at = crisp(px(value));
          pen.moveTo(at, bottom);
          pen.lineTo(at, bottom + 5);
          pen.fillText(formatNumber(value, locale), at, bottom + 9);
        }
      }
      pen.stroke();
      pen.textBaseline = "alphabetic";
      if (y.label) {
        pen.textAlign = "left";
        pen.fillText(y.label, 0, 11);
      }
      if (x.label) {
        pen.textAlign = "right";
        pen.fillText(x.label, right, height - 4);
      }
    },
    points(points, { symbol, shape = "disc", size = 9, quiet = false, packed = false } = {}) {
      const state = stateOf(symbol);
      const r = (state === "lit" ? size + 4 : size) / 2;
      const stroke = size < 8 ? 1.25 : 2;
      pen.fillStyle = pen.strokeStyle = quiet && state === "plain" ? ink["--muted"] : inkOf(state);
      pen.lineWidth = stroke;
      pen.setLineDash([]);
      const trace = (point: Point) => {
        const cx = px(point.x), cy = py(point.y);
        pen.beginPath();
        if (shape === "disc" || shape === "ring") pen.arc(cx, cy, shape === "ring" ? r - stroke / 2 : r, 0, 2 * Math.PI);
        else if (shape === "square") pen.rect(cx - r, cy - r, 2 * r, 2 * r);
        else if (shape === "frame") pen.rect(cx - r + stroke / 2, cy - r + stroke / 2, 2 * r - stroke, 2 * r - stroke);
        else if (shape === "triangle") {
          pen.moveTo(cx, cy - r);
          pen.lineTo(cx + r, cy + r);
          pen.lineTo(cx - r, cy + r);
          pen.closePath();
        } else {
          pen.moveTo(cx - r, cy - r);
          pen.lineTo(cx + r, cy + r);
          pen.moveTo(cx + r, cy - r);
          pen.lineTo(cx - r, cy + r);
        }
      };
      // All the margins first: none falls on a neighbour.
      for (const point of points) {
        trace(point);
        inPaper(packed ? 2 : 5);
      }
      for (const point of points) {
        trace(point);
        if (shape === "disc" || shape === "square" || shape === "triangle") pen.fill();
        else pen.stroke();
      }
    },
    line(points, { symbol, dashed = false, thin = false } = {}) {
      const state = stateOf(symbol);
      pen.strokeStyle = inkOf(state);
      pen.lineWidth = state === "lit" ? 3 : thin ? 1 / density : 1.5;
      pen.setLineDash(dashed ? [4, 4] : []);
      pen.beginPath();
      for (const point of points) pen.lineTo(px(point.x), py(point.y));
      inPaper(pen.lineWidth + 3);
      pen.stroke();
      pen.setLineDash([]);
    },
    region({ x0 = x.min, x1 = x.max, y0 = y.min, y1 = y.max }, { symbol, level = 0.125 } = {}) {
      const state = stateOf(symbol);
      const fill = patterns.get(state === "lit" ? Math.min(1, level * 2.5) : level, inkOf(state));
      if (!fill) return;
      // Whole cells of 2 px, laid from the canvas's corner: the texture stands still while the region moves.
      const cell = Math.max(1, Math.round(2 * density));
      const cells = (value: number) => Math.round((value * density) / cell);
      const left = cells(px(Math.min(x0, x1))), top = cells(py(Math.max(y0, y1)));
      pen.save();
      pen.setTransform(cell, 0, 0, cell, 0, 0);
      pen.imageSmoothingEnabled = false;
      pen.fillStyle = fill;
      pen.fillRect(left, top, cells(px(Math.max(x0, x1))) - left, cells(py(Math.min(y0, y1))) - top);
      pen.restore();
    },
    highlight(point, radius = 11) {
      pen.strokeStyle = ink["--foreground"];
      pen.lineWidth = 1.5;
      pen.beginPath();
      pen.arc(px(point.x), py(point.y), radius, 0, 2 * Math.PI);
      pen.stroke();
    },
    text(text, at, { symbol, align = "center", dy = 0 } = {}) {
      pen.fillStyle = inkOf(stateOf(symbol));
      pen.font = `bold ${font}`;
      pen.textAlign = align;
      pen.textBaseline = "alphabetic";
      // (On a margin of paper: a line may pass behind it.)
      pen.lineWidth = 5;
      pen.lineJoin = "round";
      pen.strokeStyle = ink["--background"];
      pen.strokeText(text, px(at.x), py(at.y) + dy);
      pen.lineJoin = "miter";
      pen.fillText(text, px(at.x), py(at.y) + dy);
    },
    toData({ clientX, clientY }) {
      const box = canvas.getBoundingClientRect();
      return {
        x: x.min + ((clientX - box.left - pad.left) / (width - pad.left - pad.right)) * span(x),
        y: y.min + ((height - pad.bottom - (clientY - box.top)) / (height - pad.top - pad.bottom)) * span(y),
      };
    },
    distanceX: (a, b) => Math.abs(px(a) - px(b)),
    dragX<T extends { x: number }>({ grab, move }: { grab(at: Point, touch: boolean): T | null; move(target: T, x: number): void }) {
      let held: { target: T; pointer: number; from: number; at: number; start: number; moving: boolean } | null = null;
      // The browser keeps the vertical swipes and the pinch, and tells us (pointercancel) when it takes one.
      canvas.style.touchAction = "pan-y pinch-zoom";
      canvas.addEventListener("pointerdown", (event) => {
        if (held || !event.isPrimary || event.button !== 0) return;
        const at = plot.toData(event), target = grab(at, event.pointerType === "touch");
        if (!target) return;
        held = { target, pointer: event.pointerId, from: target.x, at: at.x, start: event.clientX, moving: event.pointerType === "mouse" };
        canvas.setPointerCapture(event.pointerId);
        canvas.style.cursor = "grabbing";
      }, { signal });
      canvas.addEventListener("pointermove", (event) => {
        if (!held) canvas.style.cursor = grab(plot.toData(event), false) ? "grab" : "";
        else if (event.pointerId !== held.pointer) return;
        else if (!held.moving) {
          if (Math.abs(event.clientX - held.start) < SLOP) return;
          held.moving = true;
          held.at = plot.toData(event).x;
        } else move(held.target, held.from + plot.toData(event).x - held.at);
      }, { signal });
      const drop = (event: PointerEvent) => {
        if (event.pointerId !== held?.pointer) return;
        if (event.type === "pointercancel" && held.moving) move(held.target, held.from);
        held = null;
        canvas.style.cursor = "";
      };
      canvas.addEventListener("pointerup", drop, { signal });
      canvas.addEventListener("pointercancel", drop, { signal });
    },
  };

  readInks();
  const sizes = new ResizeObserver(redraw);
  sizes.observe(canvas);
  // (A window moved to a screen of another density keeps its size in CSS px.)
  window.addEventListener("resize", redraw, { signal });
  const theme = new MutationObserver(() => {
    readInks();
    redraw();
  });
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const forget = symbols.subscribe(redraw);
  signal.addEventListener("abort", () => {
    sizes.disconnect();
    theme.disconnect();
    forget();
  }, { once: true });
  return plot;
}
