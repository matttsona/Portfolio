// It rains with one probability and somebody believes another: the mean surprise, and how much of it could be spared.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { entropy } from "../../model";
import { cross, extra } from "../../samples";
import { tall } from "../../view";

const MOST = 2.5;

export default defineDemo({
  initial: { real: 20, said: 50 },
  text: {
    it: { real: "Piove davvero", said: "Il modello dice", x: "quello che dice il modello, %", y: "sorpresa media, bit", say: "Entropia incrociata {cross} bit: {entropy} sono inevitabili, {extra} vengono dalla credenza sbagliata." },
    en: { real: "It really rains", said: "The model says", x: "what the model says, %", y: "mean surprise, bits", say: "Cross-entropy, in bits: {cross}. Of these, {entropy} cannot be avoided, {extra} come from the wrong belief." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0, max: 100, step: 25, label: t("x") }, y: { min: 0, max: MOST, step: 0.5, label: t("y") },
      padding: { top: 26, right: 14, bottom: 38, left: 38 }, height: () => tall(context, 330),
      paint(plot) {
        const { real, said } = store.get(), p = real / 100, q = said / 100, floor = entropy([p, 1 - p]);
        plot.axes();
        plot.line([{ x: 0, y: floor }, { x: 100, y: floor }], { dashed: true });
        plot.line(Array.from({ length: 397 }, (_, i) => 0.5 + i / 4).map((x) => ({ x, y: cross(p, x / 100) })).filter(({ y }) => y <= MOST));
        const y = Math.min(MOST, cross(p, q));
        plot.line([{ x: said, y: floor }, { x: said, y }]);
        plot.points([{ x: said, y }], { size: 10 });
      },
    }, context);
    const sliders = [
      createSlider(context, "real", { label: t("real"), min: 5, max: 95, step: 5, show: (n) => `${n}%` }),
      createSlider(context, "said", { label: t("said"), min: 1, max: 99, show: (n) => `${n}%` }),
    ];
    root.append(...sliders.map(({ element }) => element), canvas);
    return () => {
      for (const slider of sliders) slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { real, said } = store.get(), p = real / 100, q = said / 100;
    return t("say", { cross: number(cross(p, q), 3), entropy: number(entropy([p, 1 - p]), 3), extra: number(Math.abs(extra(p, q)), 3) });
  },
  goals: { none: ({ real, said }) => real === said },
});
