// One weight: the sum of the squared residuals, the price and their sum. The reader looks for the bottom of the sum.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot, type Point } from "@/scripts/learn/kit/plot";
import { bottomOf, errorAt, priceAt } from "../../samples";
import { drawing, inside, tall } from "../../view";

const MOST = 400;
const across = Array.from({ length: 101 }, (_, i) => i / 10);

export default defineDemo({
  initial: { strength: "5.2", w: 8 },
  text: {
    it: { strength: "Freno", w: "Peso w", axis: "peso w", up: "residui e prezzo", error: "residui", price: "prezzo", total: "totale", say: "Peso {w}. Residui {error} più prezzo {strength} × {w}² = {price}. Totale: {total}." },
    en: { strength: "Brake", w: "Weight w", axis: "weight w", up: "residuals and price", error: "residuals", price: "price", total: "total", say: "Weight {w}. Residuals {error} plus price {strength} × {w}² = {price}. Total: {total}." },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = drawing();
    const strength = () => Number(store.get().strength);
    const total = (w: number) => errorAt(w) + priceAt(w, "squares", strength());
    const plot = createPlot(canvas, {
      x: { min: 0, max: 10, step: 2, label: t("axis") }, y: { min: 0, max: MOST, step: 100, label: t("up") }, padding: { top: 24, right: 12, bottom: 36, left: 36 }, height: () => tall(context, 290),
      paint(plot) {
        const curve = (f: (w: number) => number): Point[] => across.map((x) => ({ x, y: f(x) })), now = store.get().w;
        const draw = (f: (w: number) => number, mark = {}) => inside(curve(f), 0, MOST).forEach((piece) => plot.line(piece, mark));
        plot.axes();
        draw(errorAt, { dashed: true });
        if (strength()) {
          draw((w) => priceAt(w, "squares", strength()), { thin: true });
          draw(total);
          // (The price low down, on the right of its line; the total high up, inside its bowl.)
          plot.text(`\u00a0${t("price")}`, { x: Math.sqrt(30 / strength()), y: 30 }, { align: "left", dy: 4 });
          const high = across.findLast((x) => total(x) <= 340)!;
          plot.text(`${t("total")}\u00a0\u00a0`, { x: high, y: total(high) }, { align: "right", dy: 4 });
        }
        plot.text(t("error"), { x: 8, y: errorAt(8) }, { dy: strength() ? 15 : -9 });
        // (Above the drawing: an arrow with the number, right of the curves, not a dot off its own.)
        if (total(now) <= MOST) plot.points([{ x: now, y: total(now) }], { size: 12 });
        else plot.text(`↑\u00a0${number(Math.round(total(now)))}`, { x: 10, y: 350 }, { align: "right", dy: 4 });
      },
    }, context);
    const choice = createChoice(context, "strength", { label: t("strength"), options: ["0", "2.6", "5.2", "10.4"].map((value) => ({ value, text: number(Number(value)) })) });
    const slider = createSlider(context, "w", { label: t("w"), min: 0, max: 10, step: 0.1 });
    root.append(choice.element, canvas, slider.element);
    return () => {
      choice.update();
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const { w } = store.get(), strength = Number(store.get().strength), error = errorAt(w), price = priceAt(w, "squares", strength);
    return t("say", { w, error, strength, price, total: error + price });
  },
  goals: { bottom: ({ strength, w }) => strength === "5.2" && Math.abs(w - bottomOf("squares", 5.2)) < 0.05 },
});
