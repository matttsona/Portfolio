// The squared error of an average, for how many models there are and how alike they are: it goes down to a floor and no further.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { leftOf } from "../../samples";
import { drawing, tall } from "../../view";

const ONE = 4, MOST = 50;

export default defineDemo({
  initial: { alike: 0.5, models: 5 },
  text: {
    it: { alike: "Somiglianza", models: "Modelli", y: "errore² della media", floor: "pavimento", say: "Parte comune: {alike} × 4 = {floor}. Il resto: {rest} × 4 / {models} {=own}. Errore al quadrato della media: {all}." },
    en: { alike: "Likeness", models: "Models", y: "error² of the average", floor: "floor", say: "Shared part: {alike} × 4 = {floor}. The rest: {rest} × 4 / {models} {=own}. Squared error of the average: {all}." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: 1, max: MOST, step: 0, label: t("models").toLowerCase() }, y: { min: 0, max: ONE, step: 1, label: t("y") }, padding: { top: 24, right: 14, bottom: 38, left: 24 }, height: () => tall(context, 290),
      paint(plot) {
        const { alike, models } = store.get(), floor = alike * ONE;
        plot.axes();
        for (const n of [1, 10, 20, 30, 40, 50]) plot.text(String(n), { x: n, y: 0 }, { dy: 16 });
        if (floor) {
          plot.region({ y0: 0, y1: floor }, { level: 0.1, symbol: "floor" });
          plot.line([{ x: 1, y: floor }, { x: MOST, y: floor }], { dashed: true, symbol: "floor" });
          if (floor >= 0.6) plot.text(t("floor"), { x: MOST, y: floor }, { align: "right", dy: 16, symbol: "floor" });
        }
        plot.line(Array.from({ length: MOST }, (_, i) => ({ x: i + 1, y: leftOf(ONE, alike, i + 1) })), { symbol: "error" });
        plot.points([{ x: models, y: leftOf(ONE, alike, models) }], { size: 12, symbol: "error" });
      },
    }, context);
    const sliders = [createSlider(context, "alike", { label: t("alike"), min: 0, max: 1, step: 0.05, symbol: "alike" }), createSlider(context, "models", { label: t("models"), min: 1, max: MOST, symbol: "models" })];
    root.append(canvas, ...sliders.map(({ element }) => element));
    return () => {
      for (const slider of sliders) slider.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const { alike, models } = store.get();
    return t("say", { alike, rest: Number((1 - alike).toFixed(2)), models, floor: alike * ONE, own: ((1 - alike) * ONE) / models, all: leftOf(ONE, alike, models) });
  },
  goals: { low: ({ alike, models }) => models <= 10 && leftOf(ONE, alike, models) < 1 },
});
