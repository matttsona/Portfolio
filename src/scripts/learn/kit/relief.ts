// A quantity over a plane, as a map in relief: dithered bands, thicker where the value is higher, with a line at each
// level. Worked out once for a size, a theme and a set of numbers, then only copied: what moves over it costs nothing.
import { dithered } from "@/scripts/hub/harbour/dither";
import type { Axis } from "./scale";

export interface Relief {
  /**
   * Draws it on the canvas of a plot, inside `padding` px: call it first in the plot's paint. `key`: changes when
   * the numbers behind `value` do.
   */
  paint(canvas: HTMLCanvasElement, x: Axis, y: Axis, padding: { top: number; right: number; bottom: number; left: number }, key?: string): void;
}
/** css px of a cell. */
const CELL = 2;

export function createRelief(value: (x: number, y: number) => number, levels: readonly number[], darkest = 0.5): Relief {
  const sheet = document.createElement("canvas");
  let drawn = "";

  function draw(across: number, down: number, x: Axis, y: Axis, ink: string, line: string): void {
    Object.assign(sheet, { width: across, height: down });
    const pen = sheet.getContext("2d")!;
    const bands = new Uint8Array(across * down);
    for (let row = 0; row < down; row++) {
      const vy = y.max - ((row + 0.5) / down) * (y.max - y.min);
      for (let column = 0; column < across; column++) {
        const v = value(x.min + ((column + 0.5) / across) * (x.max - x.min), vy);
        let band = 0;
        while (band < levels.length && v >= levels[band]) band++;
        bands[row * across + column] = band;
      }
    }
    for (const [colour, isInk] of [
      [ink, (i: number, column: number, row: number) => dithered(column, row, (bands[i] / levels.length) * darkest)],
      [line, (i: number, column: number, row: number) => (column + 1 < across && bands[i] !== bands[i + 1]) || (row + 1 < down && bands[i] !== bands[i + across])],
    ] as const) {
      pen.fillStyle = colour;
      for (let row = 0, i = 0; row < down; row++) for (let column = 0; column < across; column++, i++) if (isInk(i, column, row)) pen.fillRect(column, row, 1, 1);
    }
  }
  return {
    paint(canvas, x, y, { top, right, bottom, left }, key = "") {
      const width = canvas.clientWidth - left - right, height = canvas.clientHeight - top - bottom;
      const across = Math.round(width / CELL), down = Math.round(height / CELL);
      if (across < 2 || down < 2) return;
      const style = getComputedStyle(document.documentElement), ink = style.getPropertyValue("--rail-tick").trim(), line = style.getPropertyValue("--muted").trim();
      const now = [across, down, x.min, x.max, y.min, y.max, ink, line, key].join(" ");
      if (now !== drawn) {
        draw(across, down, x, y, ink, line);
        drawn = now;
      }
      const pen = canvas.getContext("2d")!;
      pen.imageSmoothingEnabled = false;
      pen.drawImage(sheet, left, top, width, height);
    },
  };
}
