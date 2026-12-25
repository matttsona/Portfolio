// What the lesson's demos share: how tall a drawing may be, a canvas with its plot, a small table.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot, type PlotOptions } from "@/scripts/learn/kit/plot";
import "./view.css";

type Context = Pick<DemoContext<object, unknown>, "locale" | "symbols" | "signal">;
/** The height left by the controls (`rest`, px), between the least and the most. */
export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least = 200, most = 320) => Math.max(least, Math.min(most, Math.floor(room() - rest)));
export const percent = (value: number) => 100 * value;

export function createDrawing(context: Context, options: PlotOptions): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  return { canvas, plot: createPlot(canvas, options, context) };
}

/** A table with its heads; `fill` writes the rows, the first cell of each is its name. */
export function createTable(heads: readonly string[]): { element: HTMLElement; fill(rows: readonly (readonly string[])[]): void } {
  const table = document.createElement("table"), head = table.createTHead().insertRow(), body = table.createTBody();
  table.className = "counts";
  for (const text of heads) head.append(Object.assign(document.createElement("th"), { scope: "col", textContent: text }));
  return {
    element: table,
    fill(rows) {
      body.replaceChildren(...rows.map(([name, ...cells]) => {
        const row = document.createElement("tr");
        row.append(Object.assign(document.createElement("th"), { scope: "row", textContent: name }));
        for (const text of cells) row.insertCell().textContent = text;
        return row;
      }));
    },
  };
}
