// The same share, 70%, out of more and more tosses: the top stays there and gets narrower.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { against, COUNTS, plausible } from "../../samples";
import { curve, tall } from "../../view";

export default defineDemo({
  initial: { notch: 0 },
  text: {
    it: { tosses: "Lanci", x: "probabilità di «su», %", y: "in confronto alla cima", say: "{up} volte su, in {all} lanci. Sono plausibili i valori da {low}% a {high}%: {wide} punti." },
    en: { tosses: "Tosses", x: "probability of “up”, %", y: "compared with the top", say: "{up} times up, in {all} tosses. The values from {low}% to {high}% are plausible: {wide} points." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 20, max: 100, step: 20, label: t("x") }, y: { min: 0, max: 1.1, step: 0.5, label: t("y") },
      padding: { top: 26, right: 14, bottom: 38, left: 38 }, height: () => tall(context, 250),
      paint(plot) {
        const all = COUNTS[store.get().notch], [low, high] = plausible(all);
        plot.region({ x0: 100 * low, x1: 100 * high, y0: 0 }, { level: 0.0625 });
        plot.axes();
        plot.line(curve((p) => against(all, p), 20, 99.9, 640));
        for (const x of [100 * low, 100 * high]) plot.line([{ x, y: 0 }, { x, y: 1.1 }], { thin: true });
      },
    }, context);
    const slider = createSlider(context, "notch", { label: t("tosses"), min: 0, max: COUNTS.length - 1, show: (notch) => String(COUNTS[notch]) });
    root.append(slider.element, canvas);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const all = COUNTS[store.get().notch], [low, high] = plausible(all);
    return t("say", { up: 0.7 * all, all, low: number(100 * low, 0), high: number(100 * high, 0), wide: number(100 * (high - low), 0) });
  },
  goals: {
    narrow({ notch }) {
      const [low, high] = plausible(COUNTS[notch]);
      return high - low < 0.1;
    },
  },
});
