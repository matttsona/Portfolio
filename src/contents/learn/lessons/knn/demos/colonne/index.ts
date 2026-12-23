// Columns that say nothing, beside the two measures: everybody ends up equally far, and the errors grow.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import file from "../../data/colonne.json";
import { KNOWN } from "../../penguins";
import { figures, share } from "../../view";

export const ROWS = file.counts.map((count, i) => ({ count, errors: (100 * file.errors[i]) / KNOWN.length, near: 100 * file.near[i] }));

export default defineDemo({
  initial: { notch: 1 },
  text: {
    it: { slider: "Colonne inutili, da 0 a 100", x: "colonne inutili", errors: "errori, %", near: "distanza del più vicino, in % di quella media", say: "Con {count} colonne inutili gli errori sono il {errors}%, e il pinguino più vicino è lontano il {near}% della distanza media." },
    en: { slider: "Useless columns, 0 to 100", x: "useless columns", errors: "errors, %", near: "distance of the nearest, as % of the mean one", say: "With {count} useless columns the errors are {errors}%, and the nearest penguin is at {near}% of the mean distance." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0, max: 100, step: 20, label: t("x") }, y: { min: 0, max: 100, step: 20, label: "%" }, height: () => share(context, 270, 190, 320),
      paint(plot) {
        const now = ROWS[store.get().notch - 1];
        plot.axes();
        plot.line(ROWS.map(({ count, near }) => ({ x: count, y: near })), { dashed: true });
        plot.line(ROWS.map(({ count, errors }) => ({ x: count, y: errors })));
        plot.points([{ x: now.count, y: now.near }], { shape: "ring", size: 10 });
        plot.points([{ x: now.count, y: now.errors }], { shape: "square", size: 10 });
      },
    }, context);
    const slider = createSlider(context, "notch", { label: t("slider"), min: 1, max: ROWS.length, show: (notch) => String(ROWS[notch - 1].count) });
    root.append(canvas, figures([`— ${t("errors")}`, `--- ${t("near")}`]), slider.element);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { count, errors, near } = ROWS[store.get().notch - 1];
    return t("say", { count, errors: number(errors, 1), near: number(near, 0) });
  },
  goals: { third: ({ notch }) => ROWS[notch - 1].errors > 100 / 3 },
});
