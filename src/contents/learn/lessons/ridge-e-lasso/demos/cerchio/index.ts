// Two weights on a map: the lowest point within a budget, a circle for the squares and a square on its corner for the absolute values.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { above, FREE, pairError, type Price, ring, spent, touch } from "../../samples";
import { drawing, framed, tall } from "../../view";

const LEFT = -5, HEIGHTS = { min: -9.5, max: 5 }, PAD = { top: 24, right: 10, bottom: 38, left: 26 };
/** All around what the budget allows, in small steps. */
const edge = (price: Price, budget: number) => Array.from({ length: 401 }, (_, i) => {
  const turn = (2 * Math.PI * i) / 400, way = [Math.cos(turn), Math.sin(turn)], far = budget / spent(way, price);
  return way.map((value) => value * far);
});
/** Half as wide as it is at this height. */
const halfAt = (y: number, price: Price, budget: number) => (Math.abs(y) >= budget ? 0 : price === "squares" ? Math.sqrt(budget ** 2 - y ** 2) : budget - Math.abs(y));
const RINGS = [100, 400, 900];

export default defineDemo({
  initial: { price: "squares", budget: 4 },
  text: {
    it: { price: "Prezzo", squares: "Quadrati", absolutes: "Valori assoluti", budget: "Limite", x: "peso temperatura", y: "peso ore di pioggia", free: "senza freno", say: "Peso della temperatura: {a}. Delle ore di pioggia: {b}. Errore sui giorni visti: {error}.", zero: "Peso della temperatura: {a}. Delle ore di pioggia: 0, la colonna è fuori. Errore sui giorni visti: {error}." },
    en: { price: "Price", squares: "Squares", absolutes: "Absolute values", budget: "Limit", x: "weight of temperature", y: "weight of hours of rain", free: "no brake", say: "Weight of the temperature: {a}. Of the hours of rain: {b}. Error on the days seen: {error}.", zero: "Weight of the temperature: {a}. Of the hours of rain: 0, the column is out. Error on the days seen: {error}." },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = drawing();
    // The same unit both ways, or a circle would not be one: at least 19 across, and as many more as fit.
    const span = HEIGHTS.max - HEIGHTS.min, high = (width: number) => Math.min(tall(context, 300, 200, 360), ((width - PAD.left - PAD.right) / 19) * span + PAD.top + PAD.bottom);
    const across = () => ({ min: LEFT, max: LEFT + ((canvas.clientWidth - PAD.left - PAD.right) / (canvas.clientHeight - PAD.top - PAD.bottom)) * span, step: 0, label: t("x") });
    const plot = createPlot(canvas, {
      x: across, y: { ...HEIGHTS, step: 0, label: t("y") }, padding: PAD, height: high,
      paint(plot) {
        const { budget } = store.get(), price = store.get().price as Price, best = touch(price, budget), x = across();
        const trace = (points: number[][], mark = {}) => framed(points, x, HEIGHTS).forEach((piece) => plot.line(piece, mark));
        plot.axes();
        const rows = Math.round((canvas.clientHeight - PAD.top - PAD.bottom) / 4), row = span / rows;
        for (let y = HEIGHTS.min; y < HEIGHTS.max - row / 2; y += row) {
          const half = halfAt(y + row / 2, price, budget);
          if (half) plot.region({ x0: Math.max(LEFT, -half), x1: Math.min(x.max, half), y0: y, y1: y + row });
        }
        plot.line([{ x: LEFT, y: 0 }, { x: x.max, y: 0 }], { thin: true });
        plot.line([{ x: 0, y: HEIGHTS.min }, { x: 0, y: HEIGHTS.max }], { thin: true });
        for (const n of [-4, 0, 4, 8, 12]) plot.text(number(n), { x: n, y: HEIGHTS.min }, { dy: 16 });
        for (const n of [-8, -4, 0, 4]) plot.text(`${number(n)}\u00a0`, { x: LEFT, y: n }, { align: "right", dy: 4 });
        for (const height of RINGS) trace(ring(height), { thin: true });
        if (above(best) > 1) trace(ring(above(best)), { dashed: true });
        if (budget) trace(edge(price, budget));
        plot.points([{ x: FREE[0], y: FREE[1] }], { shape: "ring", size: 10 });
        plot.text(t("free"), { x: FREE[0], y: FREE[1] }, { dy: 20 });
        plot.points([{ x: best[0], y: best[1] }], { size: 12 });
      },
    }, context);
    const choice = createChoice(context, "price", { label: t("price"), options: (["squares", "absolutes"] as const).map((value) => ({ value, text: t(value) })) });
    const slider = createSlider(context, "budget", { label: t("budget"), min: 0, max: 13, step: 0.5 });
    root.append(choice.element, slider.element, canvas);
    return () => {
      choice.update();
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const [a, b] = touch(store.get().price as Price, store.get().budget);
    return t(b || !a ? "say" : "zero", { a, b, error: pairError([a, b]) });
  },
  goals: {
    out: ({ price, budget }) => {
      const [a, b] = touch(price as Price, budget);
      return a > 0 && b === 0;
    },
  },
});
