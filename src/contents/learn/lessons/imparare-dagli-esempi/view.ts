// What the lesson's demos draw with: cases as marks side by side, and shares piled up from 0 to 100%.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot, type PlotOptions, type Point } from "@/scripts/learn/kit/plot";
import { createKey } from "@/scripts/learn/kit/strip";
import { pile } from "@/scripts/learn/kit/swarm";
import "./view.css";

type Context = Pick<DemoContext<object, unknown>, "locale" | "symbols" | "signal">;
export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least = 180, most = 300) => Math.max(least, Math.min(most, Math.floor(room() - rest)));

export function createCanvas(context: Context, options: PlotOptions): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  return { canvas, plot: createPlot(canvas, options, context) };
}

/** The key to lines, whole and dashed, and to the band around them if there is one. */
export function createLineKey(lines: ["line" | "dashes", string][], band?: string): HTMLElement {
  const key = createKey(band ? [{ mark: "shade", text: band, strong: true }] : []);
  key.prepend(...lines.map(([name, text]) => {
    const item = document.createElement("span"), sign = document.createElement("i");
    sign.className = `mark strong mark-${name}`;
    item.append(sign, text);
    return item;
  }));
  return key;
}

/** Marks in rows, as large as they can be in a box `high` px tall: in ink if `full`, or an outline; a dot if not known yet.
 *  The `key` shows a dot too, when the marks are too small for an outline. */
export function createMarks(context: Context, { high, count, full, key }: { high: number; count(): number; full(i: number): boolean | undefined; key?: HTMLElement }): { canvas: HTMLCanvasElement; plot: Plot } {
  const { canvas, plot } = createCanvas(context, {
    x: () => ({ min: 0, max: canvas.clientWidth }), y: { min: 0, max: high }, padding: { top: 0, right: 0, bottom: 0, left: 0 }, height: () => high,
    paint(plot) {
      const all = count(), width = canvas.clientWidth;
      let pitch = 20;
      while (Math.floor(width / pitch) * Math.floor(high / pitch) < all && pitch > 3) pitch -= 0.25;
      const columns = Math.floor(width / pitch), rows = Math.ceil(all / columns), top = high / 2 + (rows * pitch) / 2;
      const at = (i: number): Point => ({ x: ((i % columns) + 0.5) * pitch, y: top - (Math.floor(i / columns) + 0.5) * pitch });
      const places = Array.from({ length: all }, (_, i) => i);
      // (Under a certain size an outline is a blot: a dot stands for it too.)
      key?.classList.toggle("tiny-marks", pitch < 8);
      const outlined = (i: number) => pitch >= 8 && full(i) === false;
      plot.points(places.filter((i) => !full(i) && !outlined(i)).map(at), { size: 1.5, packed: true, quiet: true });
      plot.points(places.filter(outlined).map(at), { shape: "ring", size: pitch - 3, packed: true, quiet: true });
      plot.points(places.filter((i) => full(i)).map(at), { size: Math.max(3, pitch - (pitch < 8 ? 1.5 : 3)), packed: true });
    },
  });
  return { canvas, plot };
}

/** Shares, in percent, as dots on an axis: those already there are piled up. `room` for as many as `most`. */
export function pileOf(shares: readonly number[], most: readonly number[], width: number, height: number): { size: number; top: number; rows: number[] } {
  let size = 9;
  const rowsOf = (all: readonly number[]) => pile(all, (100 * size) / width);
  while (size > 3 && (Math.max(...rowsOf(most)) + 1) * size > height) size -= 0.5;
  return { size, top: height / size, rows: rowsOf(shares) };
}
