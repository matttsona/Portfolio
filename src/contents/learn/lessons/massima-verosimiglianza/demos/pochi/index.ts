// Three tosses, all up: what the tosses alone say, and what they say with a few imaginary ones beside.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { logOf } from "../../model";
import { FEW, type FewName, withExtra } from "../../samples";
import { curve, tall } from "../../view";

/** A curve with its top at 1. */
const scaled = (up: number, all: number, best: number) => (p: number) => Math.exp(logOf(up, all, p) - logOf(up, all, best));

export default defineDemo({
  initial: { tosses: "three", extra: 0 },
  text: {
    it: { tosses: "Lanci veri", three: "3", thirty: "30", hundreds: "300", extra: "Lanci immaginari per parte", x: "probabilità di «su», %", y: "in confronto alla cima", say: "{up} volte su, in {all} lanci veri: da soli dicono {alone}%. Con {extra} su e {extra} giù immaginari: {best}%." },
    en: { tosses: "Real tosses", three: "3", thirty: "30", hundreds: "300", extra: "Imaginary tosses a side", x: "probability of “up”, %", y: "compared with the top", say: "{up} times up, in {all} real tosses: alone they say {alone}%. With {extra} up and {extra} down, imaginary: {best}%." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0, max: 100, step: 25, label: t("x") }, y: { min: 0, max: 1.1, step: 0.5, label: t("y") },
      padding: { top: 26, right: 14, bottom: 38, left: 38 }, height: () => tall(context, 330),
      paint(plot) {
        const { tosses, extra } = store.get(), name = tosses as FewName, [up, all] = FEW[name], best = withExtra(name, extra);
        plot.axes();
        plot.line(curve(scaled(up, all, withExtra(name, 0))), { dashed: true });
        plot.line(curve(scaled(up + extra, all + 2 * extra, best)));
        plot.line([{ x: 100 * best, y: 0 }, { x: 100 * best, y: 1 }], { thin: true });
        plot.points([{ x: 100 * best, y: 1 }], { size: 10 });
      },
    }, context);
    const choice = createChoice(context, "tosses", { label: t("tosses"), options: (["three", "thirty", "hundreds"] as const).map((value) => ({ value, text: t(value) })) });
    const slider = createSlider(context, "extra", { label: t("extra"), min: 0, max: 10, show: String });
    root.append(choice.element, slider.element, canvas);
    return () => {
      choice.update();
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { tosses, extra } = store.get(), name = tosses as FewName, [up, all] = FEW[name];
    return t("say", { up, all, extra, alone: number(100 * withExtra(name, 0), 0), best: number(100 * withExtra(name, extra), 1) });
  },
  goals: { less: ({ tosses, extra }) => tosses === "three" && withExtra("three", extra) < 0.7 },
});
