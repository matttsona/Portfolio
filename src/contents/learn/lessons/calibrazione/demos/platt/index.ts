// Platt's correction by hand: a makes the curve flatter or steeper, b moves it; the loss says how well it fits.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { correct, VERSIONS } from "../../filter";
import { logLoss, probability } from "../../model";
import { createCurves, tall } from "../../view";

const start = logLoss(correct, { a: 1, b: 0 });

export default defineDemo({
  initial: { a: 1, b: 0 },
  text: {
    it: { x: "totale del filtro", y: "spam, %", a: "Pendenza a", b: "Spostamento b", say: "Con a = {a} e b = {b} la perdita è {loss}. Con la curva del filtro era {start}." },
    en: { x: "the filter’s total", y: "spam, %", a: "Slope a", b: "Shift b", say: "With a = {a} and b = {b} the loss is {loss}. With the filter’s curve it was {start}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const curves = createCurves(context, {
      labels: { x: t("x"), y: t("y") }, height: () => tall(context, 260),
      rules: () => [{ rule: (total) => probability(total, store.get().a, store.get().b), symbol: "p" }, { rule: VERSIONS.raw }],
    });
    const a = createSlider(context, "a", { label: t("a"), min: 0.1, max: 1.5, step: 0.05, symbol: "a" }), b = createSlider(context, "b", { label: t("b"), min: -2, max: 2, step: 0.1, symbol: "b" });
    root.append(curves.canvas, a.element, b.element);
    return () => {
      a.update();
      b.update();
      curves.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { a, b } = store.get();
    return t("say", { a, b, loss: number(logLoss(correct, { a, b }), 4), start: number(start, 4) });
  },
  goals: { fits: (curve) => logLoss(correct, curve) <= 0.075 },
});
