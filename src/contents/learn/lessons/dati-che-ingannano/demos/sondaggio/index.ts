// Forty polls of the same town, from the whole list or from the telephone owners only: each a point at its share of yes.
// How spread they are is the noise, how far their middle is from the truth is the bias.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { pile } from "@/scripts/learn/kit/swarm";
import { biasOf, LISTS, type ListName, noiseOf, polls, SIZES, TRUTH, typical } from "../../samples";
import { createDrawing, percent, tall } from "../../view";

/** The sides of a mark, px: the largest at which the highest pile stays inside. */
const MARKS = [6, 5, 4, 3, 2], X = { min: 0, max: 100 }, PAD = { top: 26, right: 12, bottom: 38, left: 12 };

export default defineDemo({
  initial: { list: "everybody", size: 0 },
  text: {
    it: {
      list: "Elenco", everybody: "Tutti", phone: "Chi ha il telefono", size: "Persone chieste", x: "risposte sì, %", truth: "vero", bias: "bias",
      say: "Bias {bias} punti, rumore {noise}. L’errore tipico di un sondaggio così è di {typical} punti.",
    },
    en: {
      list: "List", everybody: "Everybody", phone: "Phone owners", size: "People asked", x: "yes answers, %", truth: "true", bias: "bias",
      say: "Bias {bias} points, noise {noise}. The typical error of a poll like this is {typical} points.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context;
    let high = 1;
    const { canvas, plot } = createDrawing(context, {
      x: { ...X, step: 25, label: t("x") }, y: () => ({ min: 0, max: high, step: 0 }), padding: PAD, height: () => tall(context, 220, 210, 280),
      paint(plot) {
        const list = store.get().list as ListName, shares = polls(list, SIZES[store.get().size]).map(percent), truth = percent(TRUTH), middle = percent(LISTS[list]);
        plot.axes();
        if (list === "phone") plot.region({ x0: middle, x1: truth }, { level: 0.125, symbol: "b" });
        plot.line([{ x: truth, y: 0 }, { x: truth, y: high }], { dashed: true });
        // (A mark and its margin: the piles never touch, and never reach the words above.)
        const piles = MARKS.map((mark) => ({ mark, rows: pile(shares, (mark + 1) / plot.distanceX(0, 1)) }));
        const { mark, rows } = piles.find((one) => (Math.max(...one.rows) + 2) * (one.mark + 1) <= high) ?? piles[piles.length - 1];
        plot.points(shares.map((x, i) => ({ x, y: (rows[i] + 0.7) * (mark + 1) })), { size: mark, packed: true });
        plot.text(t("truth"), { x: truth, y: high }, { align: "left", dy: -8 });
        if (list === "phone") plot.text(t("bias"), { x: middle, y: high }, { align: "right", dy: -8, symbol: "b" });
      },
    });
    const list = createChoice(context, "list", { label: t("list"), options: (["everybody", "phone"] as const).map((value) => ({ value, text: t(value) })) });
    const size = createSlider(context, "size", { label: t("size"), min: 0, max: SIZES.length - 1, symbol: "n", show: (i) => number(SIZES[i]) });
    root.append(list.element, size.element, canvas);
    return () => {
      list.update();
      size.update();
      high = Math.max(1, tall(context, 220, 210, 280) - PAD.top - PAD.bottom);
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { list, size } = store.get(), name = list as ListName, asked = SIZES[size];
    return t("say", { bias: number(percent(biasOf(name)), 1), noise: number(percent(noiseOf(name, asked)), 1), typical: number(percent(typical(name, asked)), 1) });
  },
  goals: { least: ({ list, size }) => list === "everybody" && percent(noiseOf("everybody", SIZES[size])) < 3 && percent(noiseOf("everybody", SIZES[size - 1] ?? 1)) >= 3 },
});
