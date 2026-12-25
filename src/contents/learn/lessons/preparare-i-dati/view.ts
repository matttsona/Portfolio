// What the lesson's demos draw with: a small table whose cells change, and columns as tall as the ages that fall in them.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot } from "@/scripts/learn/kit/plot";
import type { Bin } from "./samples";
import "./view.css";

type Context = Pick<DemoContext<object, unknown>, "locale" | "symbols" | "signal">;
export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least = 180, most = 320) => Math.max(least, Math.min(most, Math.floor(room() - rest)));

export interface Cell {
  text: string;
  /** "gap": nothing is written there; "new": it has just been worked out; "quiet": it does not count now. */
  look?: "gap" | "new" | "quiet";
}
/** `set` fills it: a row for each list of cells, the first of them its name; `lit` says which rows stand out. */
export function createTable(headings: readonly string[], caption: string): { element: HTMLElement; set(rows: readonly (readonly Cell[])[], lit?: (row: number) => boolean): void } {
  const element = document.createElement("table"), head = document.createElement("thead"), top = document.createElement("tr"), body = document.createElement("tbody");
  element.className = "cells";
  element.createCaption().textContent = caption;
  element.caption!.className = "sr-only";
  for (const text of headings) top.append(Object.assign(document.createElement("th"), { scope: "col", textContent: text }));
  head.append(top);
  element.append(head, body);
  return {
    element,
    set(rows, lit = () => false) {
      body.replaceChildren(...rows.map((cells, i) => {
        const row = document.createElement("tr");
        row.toggleAttribute("data-lit", lit(i));
        row.append(...cells.map(({ text, look }, k) => {
          const cell = document.createElement(k ? "td" : "th");
          if (!k) cell.setAttribute("scope", "row");
          cell.textContent = text;
          if (look) cell.dataset.look = look;
          return cell;
        }));
        return row;
      }));
    },
  };
}

export interface Histogram {
  /** Everybody, only as an outline. */
  all?: readonly Bin[];
  bins: readonly Bin[];
  most: number;
  label: string;
  count: string;
}
/** `over` draws on the columns. */
export function createHistogram(context: Context, { now, over, height }: { now(): Histogram; over?(plot: Plot, top: number): void; height(): number }): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const outline = (plot: Plot, bins: readonly Bin[], dashed = false) => plot.line(bins.flatMap(({ from, to, count }) => [{ x: from, y: count }, { x: to, y: count }]), { thin: true, dashed });
  const plot = createPlot(canvas, {
    x: () => ({ min: 0, max: 82, step: 20, label: now().label }), y: () => ({ min: 0, max: now().most, label: now().count }),
    padding: { top: 34, right: 14, bottom: 38, left: 38 }, height,
    paint(plot) {
      const { all, bins, most } = now();
      plot.axes();
      for (const { from, to, count } of bins) if (count) plot.region({ x0: from, x1: to, y0: 0, y1: count }, { level: 0.375 });
      if (all) outline(plot, all);
      outline(plot, bins);
      over?.(plot, most);
    },
  }, context);
  return { canvas, plot };
}
