// What the lesson's demos draw with: a row for each method along one axis, and the names of the methods.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { createPlot, type Axis, type Plot, type Point } from "@/scripts/learn/kit/plot";
import { METHODS, type Method } from "./results";
import "./view.css";

export type Context = Omit<DemoContext<object, unknown>, "store" | "stepper" | "t">;

export const words = {
  it: { nb: "Naive Bayes", lr: "Logistica", knn: "KNN", rf: "Foresta" },
  en: { nb: "Naive Bayes", lr: "Logistic", knn: "KNN", rf: "Forest" },
};
export function element(tag: string, className = "", text = ""): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
/** px for a drawing: what is left when `rest` px of other things are on screen with it. */
export const share = (context: Pick<Context, "room">, rest: number, least = 200, most = 360) => Math.max(least, Math.min(most, Math.floor(context.room() - rest)));
/** "Naive Bayes, Foresta" */
export const names = ({ locale }: Pick<Context, "locale">, methods: readonly string[]) => methods.map((method) => words[locale][method as Method]).join(", ");

/** A row for each method, its name over it. `paint` gets the height of a row's middle. */
export function createRows(context: Context, { axis, height, paint }: { axis: Axis | (() => Axis); height: () => number; paint(plot: Plot, rowOf: (m: number) => number): void }) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const rowOf = (m: number) => METHODS.length - m;
  const plot = createPlot(canvas, {
    x: axis, y: { min: 0.55, max: METHODS.length + 0.75, step: 0 }, height, padding: { top: 6, left: 8, right: 14 },
    paint(plot) {
      const { min, max } = typeof axis === "function" ? axis() : axis;
      plot.axes();
      METHODS.forEach((method, m) => {
        plot.line([{ x: min, y: rowOf(m) }, { x: max, y: rowOf(m) }], { thin: true });
        plot.text(words[context.locale][method], { x: min, y: rowOf(m) + 0.42 }, { align: "left", dy: 4 });
      });
      paint(plot, rowOf);
    },
  }, context);
  return { canvas, plot };
}
/** Equal values one over the other, `up` apart. */
export function piled(values: readonly number[], base: number, up: number): Point[] {
  const seen = new Map<number, number>();
  return values.map((x) => {
    const under = seen.get(x) ?? 0;
    seen.set(x, under + 1);
    return { x, y: base + under * up };
  });
}
