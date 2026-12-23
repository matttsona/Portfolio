// The brake on the weights: too loose or too tight, cross-validation tells.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import file from "../../data/freno.json";
import { element, figures } from "../../view";

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
/** From the loosest to the tightest. */
export const BRAKES = [...file.brakes].reverse().map(({ alpha, learnt, folds, largest }) => ({ alpha, learnt, validation: sum(folds), largest }));
const least = Math.min(...BRAKES.map(({ validation }) => validation));

export default defineDemo({
  initial: { notch: 1 },
  text: {
    it: { slider: "Freno, dal più debole al più forte", x: "freno", y: "errori su 4070", learnt: "sui messaggi su cui impara", validation: "in validazione incrociata", largest: "peso più grande: {largest}", say: "Freno α = {alpha}: {learnt} errori sui messaggi su cui impara, {validation} in validazione incrociata." },
    en: { slider: "Brake, from the loosest to the tightest", x: "brake", y: "errors out of 4070", learnt: "on the messages learnt from", validation: "in cross-validation", largest: "largest weight: {largest}", say: "Brake α = {alpha}: {learnt} errors on the messages learnt from, {validation} in cross-validation." },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = document.createElement("canvas"), line = element("p", "figures");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 1, max: BRAKES.length, step: 1, label: t("x") }, y: { min: 0, max: 350, label: t("y") },
      height: () => Math.max(190, Math.min(320, context.room() - 240)),
      paint(plot) {
        const now = store.get().notch - 1, points = (key: "learnt" | "validation") => BRAKES.map((brake, i) => ({ x: i + 1, y: brake[key] }));
        plot.axes();
        plot.line(points("learnt"), { dashed: true });
        plot.line(points("validation"));
        plot.points([points("learnt")[now]], { shape: "ring", size: 10 });
        plot.points([points("validation")[now]], { shape: "square", size: 10 });
      },
    }, context);
    const slider = createSlider(context, "notch", { label: t("slider"), min: 1, max: BRAKES.length, show: (notch) => number(BRAKES[notch - 1].alpha, 3) });
    root.append(canvas, figures([`--- ${t("learnt")}`, `— ${t("validation")}`]), line, slider.element);
    return () => {
      plot.redraw();
      slider.update();
      figures([t("largest", { largest: number(BRAKES[store.get().notch - 1].largest, 1) })], line);
    };
  },
  say({ store, t, number }) {
    const { alpha, learnt, validation } = BRAKES[store.get().notch - 1];
    return t("say", { alpha: number(alpha, 3), learnt, validation });
  },
  goals: { best: ({ notch }) => BRAKES[notch - 1].validation === least },
});
