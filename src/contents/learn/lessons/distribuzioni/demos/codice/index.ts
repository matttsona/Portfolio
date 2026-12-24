// The reader's own values: mean, median, and the distance typical of them.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { deviation, mean, median, values } from "../../model";
import { tall, words } from "../../view";

export default defineDemo({
  initial: { values },
  text: {
    it: { ...words.it, x: "valori", say: "Media {center}, mediana {middle}. Varianza {variance}, deviazione standard {spread}." },
    en: { ...words.en, x: "values", say: "Mean {center}, median {middle}. Variance {variance}, standard deviation {spread}." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: -1, max: 21, step: 5, label: t("x") }, y: () => ({ min: -3.4, max: Math.max(4, store.get().values.length) + 0.4, step: 0 }),
      padding: { top: 12, right: 14, bottom: 38, left: 14 }, height: () => tall(context, 230, 190, 260),
      paint(plot) {
        const { values } = store.get(), center = mean(values), spread = deviation(values), rows = Math.max(4, values.length);
        plot.region({ x0: center - spread, x1: center + spread, y0: 0 }, { level: 0.0625 });
        plot.axes();
        plot.line([{ x: center, y: 0 }, { x: center, y: rows + 0.4 }]);
        plot.line([{ x: median(values), y: 0 }, { x: median(values), y: rows + 0.4 }], { dashed: true });
        // Each value on its own row, tied to the mean.
        values.forEach((x, i) => plot.line([{ x: center, y: rows - i - 0.5 }, { x, y: rows - i - 0.5 }], { thin: true }));
        plot.points(values.map((x, i) => ({ x, y: rows - i - 0.5 })), { size: 9 });
        plot.text(t("mean"), { x: center, y: -1.2 }, { dy: 4 });
        plot.text(t("median"), { x: median(values), y: -2.6 }, { dy: 4 });
      },
    }, context);
    root.append(canvas);
    return plot.redraw;
  },
  say({ store, t, number }) {
    const { values } = store.get(), spread = deviation(values);
    return t("say", { center: number(mean(values), 2), middle: number(median(values), 2), variance: number(spread ** 2, 2), spread: number(spread, 2) });
  },
  goals: {
    /** The same mean as at the start, and the values much further from it. */
    wider: ({ values: now }) => Math.abs(mean(now) - mean(values)) < 1e-9 && deviation(now) > 4,
  },
});
