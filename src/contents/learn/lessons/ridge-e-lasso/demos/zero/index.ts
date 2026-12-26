// The same weight with the two prices: under the squares the bottom comes near zero, under the absolute values it gets there.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { bottomOf, errorAt, type Price, priceAt, PULL, SIZE } from "../../samples";
import { drawing, inside, tall } from "../../view";

/** The brake goes up by 10.4: with the absolute values, one less on the weight each time. */
const STEP = 10.4, MOST = 600;
const across = Array.from({ length: 121 }, (_, i) => i / 10 - 2);

export default defineDemo({
  initial: { price: "squares", notch: 2 },
  text: {
    it: { price: "Prezzo", squares: "Quadrati", absolutes: "Valori assoluti", brake: "Freno", axis: "peso w", up: "residui più prezzo", saySquares: "Freno {strength}. Il fondo è a w = {pull} / ({size} + {strength}) {=w}.", sayAbsolutes: "Freno {strength}. Il fondo è a w = ({pull} − {half}) / {size} {=w}.", sayZero: "Freno {strength}, metà {half}. La spinta è {pull} e non supera {half}: il fondo è a w = 0." },
    en: { price: "Price", squares: "Squares", absolutes: "Absolute values", brake: "Brake", axis: "weight w", up: "residuals plus price", saySquares: "Brake {strength}. The bottom is at w = {pull} / ({size} + {strength}) {=w}.", sayAbsolutes: "Brake {strength}. The bottom is at w = ({pull} − {half}) / {size} {=w}.", sayZero: "Brake {strength}, half {half}. The pull is {pull}, not above {half}: the bottom is at w = 0." },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: -2, max: 10, step: 2, label: t("axis") }, y: { min: 0, max: MOST, step: 200, label: t("up") }, padding: { top: 24, right: 12, bottom: 36, left: 36 }, height: () => tall(context, 290),
      paint(plot) {
        const { notch } = store.get(), price = store.get().price as Price, strength = notch * STEP, total = (w: number) => errorAt(w) + priceAt(w, price, strength), w = bottomOf(price, strength);
        plot.axes();
        plot.line([{ x: 0, y: 0 }, { x: 0, y: MOST }], { thin: true });
        for (const piece of inside(across.map((x) => ({ x, y: errorAt(x) })), 0, MOST)) plot.line(piece, { dashed: true, thin: true });
        for (const piece of inside(across.map((x) => ({ x, y: total(x) })), 0, MOST)) plot.line(piece);
        plot.line([{ x: w, y: 0 }, { x: w, y: total(w) }], { dashed: true });
        plot.points([{ x: w, y: total(w) }], { size: 12 });
      },
    }, context);
    const choice = createChoice(context, "price", { label: t("price"), options: (["squares", "absolutes"] as const).map((value) => ({ value, text: t(value) })) });
    const slider = createSlider(context, "notch", { label: t("brake"), min: 0, max: 10, show: (notch) => number(notch * STEP) });
    root.append(choice.element, slider.element, canvas);
    return () => {
      choice.update();
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const { notch } = store.get(), price = store.get().price as Price, strength = notch * STEP, w = bottomOf(price, strength), values = { strength, half: strength / 2, pull: PULL, size: SIZE, w };
    return price === "squares" ? t("saySquares", values) : Math.abs(w) < 1e-9 ? t("sayZero", values) : t("sayAbsolutes", values);
  },
  goals: { zero: ({ price, notch }) => Math.abs(bottomOf(price as Price, notch * STEP)) < 1e-9 },
});
