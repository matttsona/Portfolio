// What the lesson's demos draw with: the shares of spam and a curve through them, bars, lines of figures.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot } from "@/scripts/learn/kit/plot";
import { groups } from "./messages";
import "./view.css";

type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;

export function element(tag: string, className = "", text = ""): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
/** "87,5%"; what is not quite nothing or everything is not written as if it were. */
export function percent({ number }: Pick<Context, "number">, share: number): string {
  const value = 100 * share;
  if (value > 0 && value < 0.01) return `< ${number(0.01)}%`;
  if (value < 100 && value > 99.99) return `> ${number(99.99)}%`;
  return `${number(value, (value > 0 && value < 1) || (value > 99 && value < 100) ? 2 : 1)}%`;
}
export const figures = (texts: readonly string[], line = element("p", "figures")) => (line.replaceChildren(...texts.map((text) => element("span", "", text))), line);

export const MOST = 30;
/** Digits across, probability of spam upwards: the squares are the real shares, the line is the model. */
export function createCurve(context: Context, { x, y, height, line, at, range = [0, 100] }: { x: string; y: string; height: () => number; line: (digits: number) => number; at?: () => number; range?: [number, number] }): { canvas: HTMLCanvasElement; plot: Plot } {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const plot = createPlot(canvas, {
    x: { min: 0, max: MOST, label: x }, y: { min: range[0], max: range[1], label: y }, height,
    paint(plot) {
      plot.axes();
      plot.line([{ x: 0, y: 50 }, { x: MOST, y: 50 }], { dashed: true, thin: true });
      if (range[1] > 100) plot.line([{ x: 0, y: 100 }, { x: MOST, y: 100 }], { dashed: true, thin: true });
      plot.points(groups.map(({ digits, share }) => ({ x: Math.min(digits, MOST), y: 100 * share })), { shape: "square", size: 8, quiet: true });
      plot.line(Array.from({ length: 241 }, (_, i) => ({ x: (i * MOST) / 240, y: 100 * line((i * MOST) / 240) })));
      if (at) plot.points([{ x: at(), y: 100 * line(at()) }], { shape: "ring", size: 11 });
    },
  }, context);
  return { canvas, plot };
}

/** Shares on one scale. */
export function createBars(context: Context, names: readonly { name: string; strong?: boolean }[]): { element: HTMLElement; update(values: readonly number[]): void } {
  const table = element("div", "bars");
  const bars = names.map(({ name, strong }) => {
    const bar = element("i", strong ? "strong" : ""), value = element("b");
    table.append(element("span", "", name), bar, value);
    return { bar, value };
  });
  return {
    element: table,
    update: (values) => bars.forEach(({ bar, value }, i) => {
      bar.style.setProperty("--value", String(100 * values[i]));
      value.textContent = percent(context, values[i]);
    }),
  };
}
