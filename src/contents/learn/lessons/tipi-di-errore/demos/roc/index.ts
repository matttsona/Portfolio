// The ROC curve on the people kept aside: each threshold is a point, and the reader moves along it.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { area, outcomes, roc } from "../../model";
import { aside } from "../../people";
import { element, percent } from "../../view";

const points = roc(aside.x, aside.y), curve = points.map(({ far, recall }) => ({ x: 100 * far, y: 100 * recall }));
const auc = area(points);

export default defineDemo({
  initial: { t: 53 },
  text: {
    it: { slider: "Soglia t", x: "donatori segnalati, %", y: "richiamo, %", auc: "Area sotto la curva: {auc}", say: "Soglia {t}: trova {tp} pazienti su {patients}, il {r}. Donatori segnalati per errore: {fp} su {donors}, il {far}." },
    en: { slider: "Threshold t", x: "donors flagged, %", y: "recall, %", auc: "Area under the curve: {auc}", say: "Threshold {t}: it finds {tp} patients out of {patients}, {r}. Donors flagged by mistake: {fp} out of {donors}, {far}." },
  },
  mount(root, context) {
    const { store, t: text } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0, max: 100, label: text("x") }, y: { min: 0, max: 100, label: text("y") },
      height: (width) => Math.min(380, width),
      paint(plot) {
        const { tp, fp, fn, tn } = outcomes(aside.x, aside.y, store.get().t), at = { x: (100 * fp) / (fp + tn), y: (100 * tp) / (tp + fn) };
        plot.axes();
        plot.line([{ x: 0, y: 0 }, { x: 100, y: 100 }], { dashed: true, thin: true });
        plot.line(curve);
        plot.points([at], { shape: "square", size: 8 });
        plot.highlight(at);
      },
    }, context);
    const slider = createSlider(context, "t", { label: text("slider"), min: 15, max: 120 });
    root.append(canvas, slider.element, element("p", "figures", text("auc", { auc })));
    return () => {
      plot.redraw();
      slider.update();
    };
  },
  say(context) {
    const { t } = context.store.get(), { tp, fp, fn, tn } = outcomes(aside.x, aside.y, t);
    return context.t("say", { t, tp, patients: tp + fn, r: percent(context, tp / (tp + fn)), fp, donors: fp + tn, far: percent(context, fp / (fp + tn)) });
  },
});
