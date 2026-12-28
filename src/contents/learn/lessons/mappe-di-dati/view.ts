// What the lesson's demos draw with: a map that fills its canvas whatever its size, digits written as marks, and digits
// drawn square by square.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot, type Point } from "@/scripts/learn/kit/plot";
import "./view.css";

/** The height left to a drawing when the rest of the demo takes `rest`: on a phone at most `phone`, so that the sentence and the buttons are seen with it. */
export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least: number, most: number, phone: number) => Math.max(least, Math.min(innerWidth < 768 ? phone : most, Math.floor(room() - rest)));

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}

export interface Chart {
  canvas: HTMLCanvasElement;
  plot: Plot;
  /** Digits as marks, in the reader's ink. */
  write(signs: readonly (string | number)[], at: readonly Point[]): void;
}
const PAD = 14;
/** A map: no axes, as its numbers mean nothing; the same unit both ways; as large as its points need, but never less than `least` from side to side. */
export function chartOf(context: Pick<DemoContext<object, unknown>, "locale" | "symbols" | "signal">, { points, height, paint, least = 0 }: { points(): readonly Point[]; height(): number; paint(chart: Chart): void; least?: number }): Chart {
  const canvas = element("canvas");
  canvas.setAttribute("aria-hidden", "true");
  let x = { min: -1, max: 1, step: 0 }, y = x;
  function fit(): void {
    const all = points(), xs = all.map((p) => p.x), ys = all.map((p) => p.y), wide = canvas.clientWidth - 2 * PAD, high = canvas.clientHeight - 2 * PAD;
    const [left, right, low, top] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], unit = Math.max((right - left) / wide, (top - low) / high, least / Math.min(wide, high)) || 1;
    x = { min: (left + right - wide * unit) / 2, max: (left + right + wide * unit) / 2, step: 0 };
    y = { min: (low + top - high * unit) / 2, max: (low + top + high * unit) / 2, step: 0 };
  }
  const plot = createPlot(canvas, {
    x: () => {
      fit();
      return x;
    },
    y: () => y, padding: { top: PAD, right: PAD, bottom: PAD, left: PAD }, height, paint: () => paint(chart),
  }, context);
  const chart: Chart = {
    canvas, plot,
    write(signs, at) {
      const pen = canvas.getContext("2d")!, style = getComputedStyle(document.documentElement);
      pen.fillStyle = style.getPropertyValue("--foreground").trim();
      pen.font = `bold 12px ${style.getPropertyValue("--font-mono") || "monospace"}`;
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      at.forEach((point, i) => pen.fillText(String(signs[i]), PAD + ((point.x - x.min) / (x.max - x.min)) * (canvas.clientWidth - 2 * PAD), canvas.clientHeight - PAD - ((point.y - y.min) / (y.max - y.min)) * (canvas.clientHeight - 2 * PAD)));
      pen.textBaseline = "alphabetic";
    },
  };
  return chart;
}
export const pointsOf = (map: ArrayLike<number>): Point[] => Array.from({ length: map.length / 2 }, (_, i) => ({ x: map[2 * i], y: map[2 * i + 1] }));

/** A digit of 8 × 8 squares: the more ink, the larger the square. An image of its own, so that it can sit in a list. */
export function picture(pixels: readonly number[]): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  svg.setAttribute("viewBox", "0 0 8 8");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", pixels.map((ink, k) => {
    const side = Math.sqrt(ink / 16), x = (k % 8) + (1 - side) / 2, y = Math.floor(k / 8) + (1 - side) / 2;
    return ink ? `M${x.toFixed(2)} ${y.toFixed(2)}h${side.toFixed(2)}v${side.toFixed(2)}h${(-side).toFixed(2)}z` : "";
  }).join(""));
  svg.append(path);
  return svg;
}
