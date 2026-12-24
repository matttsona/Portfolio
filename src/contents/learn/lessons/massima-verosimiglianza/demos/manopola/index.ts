// Ten tosses that have already been made, and a knob: how often would exactly these come out? Each value tried leaves
// its mark, so that the curve comes out by trying.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { logLikelihood, tosses } from "../../model";
import { tall } from "../../view";

const times = (percent: number) => 10000 * Math.exp(logLikelihood(tosses, percent / 100));

export default defineDemo({
  initial: { percent: 50 },
  text: {
    it: { knob: "Probabilità di «su»", x: "probabilità di «su», %", y: "volte su 10 000", say: "Con {percent}% questi dieci lanci, in quest’ordine, uscirebbero {times} volte su 10 000." },
    en: { knob: "Probability of “up”", x: "probability of “up”, %", y: "times in 10,000", say: "With {percent}% these ten tosses, in this order, would come out {times} times in 10,000." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas"), tried = new Set<number>();
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0, max: 100, step: 25, label: t("x") }, y: { min: 0, max: 25, step: 5, label: t("y") },
      padding: { top: 26, right: 14, bottom: 38, left: 38 }, height: () => tall(context, 250),
      paint(plot) {
        const { percent } = store.get();
        plot.axes();
        plot.points([...tried].map((x) => ({ x, y: times(x) })), { shape: "ring", size: 7, quiet: true });
        plot.line([{ x: percent, y: 0 }, { x: percent, y: times(percent) }]);
        plot.points([{ x: percent, y: times(percent) }], { size: 10 });
      },
    }, context);
    const slider = createSlider(context, "percent", { label: t("knob"), min: 5, max: 95, step: 5, show: (n) => `${n}%` });
    root.append(slider.element, canvas);
    return () => {
      tried.add(store.get().percent);
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { percent } = store.get();
    return t("say", { percent, times: number(times(percent), 1) });
  },
  goals: { top: ({ percent }) => percent === 70 },
});
