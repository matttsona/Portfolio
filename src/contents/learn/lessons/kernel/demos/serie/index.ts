// The bell around a point as a sum of columns: with few of them it is a poor copy, with fourteen the eye finds no gap.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { CENTRE, firstColumns, gapOf, HALF, SPAN } from "../../samples";
import { drawing, tall } from "../../view";

export const MOST = 16;

export default defineDemo({
  initial: { columns: 1 },
  text: {
    it: { x: "x", y: "somiglianza con il punto 2", columns: "Colonne", one: "Con la prima colonna sola lo scarto più grande, nel disegno, è {gap}.", say: "Con le prime {n} colonne lo scarto più grande, nel disegno, è {gap}." },
    en: { x: "x", y: "likeness to the point 2", columns: "Columns", one: "With the first column alone the largest gap, in the drawing, is {gap}.", say: "With the first {n} columns the largest gap, in the drawing, is {gap}." },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: SPAN[0], max: SPAN.at(-1)!, step: 1, label: t("x") }, y: { min: 0, max: 1.1, step: 0.5, label: t("y") }, padding: { top: 24, right: 12, bottom: 46, left: 32 }, height: () => tall(context, 210, 200, 300),
      paint(plot) {
        const { columns } = store.get();
        plot.axes();
        plot.line(SPAN.map((x) => ({ x, y: Math.exp(-HALF * (x - CENTRE) ** 2) })), { dashed: true });
        // (Below 0 with few columns: only what is inside the drawing.)
        let run: { x: number; y: number }[] = [];
        const end = () => {
          if (run.length > 1) plot.line(run);
          run = [];
        };
        for (const x of SPAN) {
          const y = firstColumns(x, columns);
          if (y >= 0 && y <= 1.1) run.push({ x, y });
          else end();
        }
        end();
      },
    }, context);
    const slider = createSlider(context, "columns", { label: t("columns"), min: 1, max: MOST, show: (value) => number(value, 0) });
    root.append(canvas, slider.element);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say: ({ store, t, number }) => t(store.get().columns === 1 ? "one" : "say", { n: store.get().columns, gap: number(gapOf(store.get().columns), 3) }),
  goals: { close: ({ columns }) => gapOf(columns) < 0.01 },
});
