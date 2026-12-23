// The signs of the formulas, each on the thing it stands for: the threshold and one penguin are the reader's.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { countErrors, learned, midpoints, predict, x, y } from "../../model";
import { createCurve, createKey, createStrip, dragThreshold, FEW, words } from "../../view";

const LIMITS: [number, number] = [182, 224];
const curvePoints = midpoints(x).map((t) => ({ x: t, y: countErrors(x, y, t) }));
const best = learned(x, y);

export default defineDemo({
  initial: { t: 200, i: 5 },
  text: {
    it: {
      ...words.it, slider: "Soglia t", which: "Pinguino i",
      say: "Pinguino {i}: x = {x}, y = {y}, ŷ = {answer}. {same} Con t = {t} gli errori in tutto sono E(t) = {errors}.",
      equal: "ŷ e y sono uguali: nessun errore.", different: "ŷ e y sono diversi: 1 errore.",
    },
    en: {
      ...words.en, slider: "Threshold t", which: "Penguin i",
      say: "Penguin {i}: x = {x}, y = {y}, ŷ = {answer}. {same} With t = {t} the errors in all are E(t) = {errors}.",
      equal: "ŷ and y are equal: no error.", different: "ŷ and y are different: 1 error.",
    },
  },
  mount(root, context) {
    const { store } = context;
    const strip = createStrip(context, {
      axis: FEW, penguins: () => ({ x, y }), threshold: () => store.get().t, size: [10, 13], rows: 3,
      ring: () => store.get().i - 1, symbols: { x: "x", t: "t", side: "yhat" },
    });
    const curve = createCurve(context, {
      axis: FEW, tried: () => curvePoints, most: () => 6, threshold: () => store.get().t,
      best: () => ({ x: best.t, y: best.errors }), symbols: { errors: "E", t: "t", best: "best" },
    });
    const threshold = createSlider(context, "t", { label: context.t("slider"), min: LIMITS[0], max: LIMITS[1], symbol: "t" });
    const which = createSlider(context, "i", { label: context.t("which"), min: 1, max: x.length, symbol: "i" });
    root.append(createKey(context, { symbols: { adelie: "y", side: "yhat" } }), strip.canvas, threshold.element, which.element, curve.canvas);
    dragThreshold(strip, () => store.get().t, (t) => store.set({ t }), LIMITS);
    return () => {
      threshold.update();
      which.update();
      strip.plot.redraw();
      curve.plot.redraw();
    };
  },
  say({ store, t: text }) {
    const { t, i } = store.get(), answer = predict(x[i - 1], t);
    return text("say", { i, x: x[i - 1], y: y[i - 1], answer, same: text(answer === y[i - 1] ? "equal" : "different"), t, errors: countErrors(x, y, t) });
  },
});
