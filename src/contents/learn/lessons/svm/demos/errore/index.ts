// What one case pays, by how far it is on its own side: the straight cost of the SVM beside the curve of the logistic regression.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { hinge, softly } from "../../samples";
import { drawing, tall } from "../../view";

const REACH = 4, across = Array.from({ length: 161 }, (_, i) => -REACH + i / 20);

export default defineDemo({
  initial: { score: -2 },
  text: {
    it: { score: "punteggio, visto dal suo gruppo", slider: "Punteggio", cost: "quanto paga", wrong: "lato sbagliato", right: "lato giusto", say: "Punteggio {score}: nella SVM paga {hinge}, nella logistica {soft}." },
    en: { score: "score, as its own group sees it", slider: "Score", cost: "what it pays", wrong: "wrong side", right: "right side", say: "Score {score}: in the SVM it pays {hinge}, in the logistic {soft}." },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: -REACH, max: REACH, step: 1, label: t("score") }, y: { min: 0, max: 5.8, step: 1, label: t("cost") }, padding: { top: 24, right: 14, bottom: 46, left: 26 }, height: () => tall(context, 230, 200, 300),
      paint(plot) {
        const { score } = store.get();
        plot.axes();
        plot.region({ x0: 0, x1: 1, y1: 5 });
        plot.line([{ x: 0, y: 0 }, { x: 0, y: 5.8 }], { thin: true });
        plot.line(across.map((x) => ({ x, y: softly(x) })), { dashed: true });
        plot.line(across.map((x) => ({ x, y: hinge(x) })));
        plot.points([{ x: score, y: softly(score) }], { shape: "ring", size: 10 });
        plot.points([{ x: score, y: hinge(score) }], { size: 10 });
        plot.text(`${t("wrong")} `, { x: 0, y: 5.8 }, { align: "right", dy: 10 });
        plot.text(` ${t("right")}`, { x: 0, y: 5.8 }, { align: "left", dy: 10 });
      },
    }, context);
    const slider = createSlider(context, "score", { label: t("slider"), min: -REACH, max: REACH, step: 0.5, show: (value) => number(value, 1) });
    root.append(canvas, slider.element);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say: ({ store, t, number }) => t("say", { score: number(store.get().score, 1), hinge: number(hinge(store.get().score), 2), soft: number(softly(store.get().score), 2) }),
});
