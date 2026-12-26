// Two weights on a map: the lowest point within a budget, a circle for the squares and a square on its corner for the absolute values.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlane, pair } from "@/scripts/learn/kit/plane";
import { above, FREE, pairError, type Price, ring, spent, touch } from "../../samples";
import { tall } from "../../view";

const around = Array.from({ length: 121 }, (_, i) => (2 * Math.PI * i) / 120);
/** The edge of what the budget allows. */
const edge = (price: Price, budget: number) => (price === "squares" ? around.map((turn) => [budget * Math.cos(turn), budget * Math.sin(turn)]) : [[budget, 0], [0, budget], [-budget, 0], [0, -budget], [budget, 0]]);
const RINGS = [100, 400, 900, 1600, 2500];

export default defineDemo({
  initial: { price: "squares", budget: 4 },
  text: {
    it: { price: "Prezzo", squares: "Quadrati", absolutes: "Valori assoluti", budget: "Quanto si può spendere", x: "peso temperatura", y: "peso ore di pioggia", free: "senza freno", say: "Peso della temperatura: {a}. Peso delle ore di pioggia: {b}. Errore sui giorni visti: {error}.", zero: "Peso della temperatura: {a}. Peso delle ore di pioggia: 0, la colonna è fuori. Errore sui giorni visti: {error}." },
    en: { price: "Price", squares: "Squares", absolutes: "Absolute values", budget: "How much can be spent", x: "weight of temperature", y: "weight of hours of rain", free: "no brake", say: "Weight of the temperature: {a}. Weight of the hours of rain: {b}. Error on the days seen: {error}.", zero: "Weight of the temperature: {a}. Weight of the hours of rain: 0, the column is out. Error on the days seen: {error}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const plane = createPlane(context, {
      reach: 9, height: () => tall(context, 300, 200, 360), labels: { x: t("x"), y: t("y") },
      paint({ plot, shade, trace }) {
        const { budget } = store.get(), price = store.get().price as Price, best = touch(price, budget);
        shade((x, y) => spent([x, y], price) <= budget);
        for (const height of RINGS) trace(ring(height), { thin: true });
        if (above(best) > 1) trace(ring(above(best)), { dashed: true });
        trace(edge(price, budget));
        plot.points([pair(FREE)], { shape: "ring", size: 10 });
        plot.text(t("free"), pair(FREE), { dy: 20, align: "right" });
        plot.points([pair(best)], { size: 12 });
      },
    });
    const choice = createChoice(context, "price", { label: t("price"), options: (["squares", "absolutes"] as const).map((value) => ({ value, text: t(value) })) });
    const slider = createSlider(context, "budget", { label: t("budget"), min: 0, max: 13, step: 0.5 });
    root.append(choice.element, slider.element, plane.canvas);
    return () => {
      choice.update();
      slider.update();
      plane.plot.redraw();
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
