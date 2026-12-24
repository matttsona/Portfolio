// The prices of the tickets, and a line to move: how many passengers are on each side, and how far they pull.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { bins, FARES, sides } from "../../samples";
import { createHistogram, tall, words } from "../../view";

const COLUMNS = bins(FARES, 0, 520, 10);

export default defineDemo({
  initial: { at: 50 },
  text: {
    it: { ...words.it, line: "Linea", say: "Sotto {at} sterline ci sono {below} passeggeri, sopra {above}. Le distanze dalla linea, sommate: {pullBelow} sotto, {pullAbove} sopra." },
    en: { ...words.en, line: "Line", say: "Below {at} pounds there are {below} passengers, above {above}. The distances from the line, added up: {pullBelow} below, {pullAbove} above." },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const { canvas, plot } = createHistogram(context, {
      now: () => ({ bins: COLUMNS, from: 0, to: 520, label: t("pounds"), count: t("passengers") }),
      height: () => tall(context, 230, 200, 320),
      over(plot, top) {
        const { at } = store.get();
        plot.line([{ x: at, y: 0 }, { x: at, y: top }]);
        plot.text(` ${number(at)}`, { x: at, y: top }, { align: "left", dy: 12 });
      },
    });
    const slider = createSlider(context, "at", { label: t("line"), min: 5, max: 100, show: (n) => `£ ${n}` });
    root.append(slider.element, canvas);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { at } = store.get(), { below, above, pullBelow, pullAbove } = sides(at);
    return t("say", { at, below, above, pullBelow: number(pullBelow, 0), pullAbove: number(pullAbove, 0) });
  },
  goals: {
    /** As many below as above, or as near to it as whole pounds go. */
    half: ({ at }) => Math.abs(sides(at).below - sides(at).above) < 40,
    balance: ({ at }) => Math.abs(sides(at).pullBelow - sides(at).pullAbove) < 1000,
  },
});
