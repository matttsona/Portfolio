// Error seen and price of flexibility on real penguins, one on top of the other, for each number of intervals.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { createKey } from "@/scripts/learn/kit/strip";
import { best, COSTS, KNOB, SIZES } from "../../samples";
import { tall } from "../../view";

const TOP = 100;

export default defineDemo({
  initial: { penguins: "25", notch: 1 },
  text: {
    it: {
      penguins: "Pinguini da cui impara", m: "Intervalli di peso", up: "errori su 100", across: "intervalli", seen: "errore visto", price: "prezzo",
      say: "{m} intervalli, {n} pinguini. Errore visto {seen}%, prezzo {price} punti: in tutto {sum}.", one: "Un intervallo, {n} pinguini. Errore visto {seen}%, prezzo {price} punti: in tutto {sum}.",
      over: "Oltre 100 non promette niente.",
    },
    en: {
      penguins: "Penguins it learns from", m: "Intervals of weight", up: "errors out of 100", across: "intervals", seen: "error seen", price: "price",
      say: "{m} intervals, {n} penguins. Error seen {seen}%, price {price} points: {sum} in all.", one: "One interval, {n} penguins. Error seen {seen}%, price {price} points: {sum} in all.",
      over: "Beyond 100 it promises nothing.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0, max: KNOB.length, step: 0, label: t("across") }, y: { min: 0, max: TOP, step: 25, label: t("up") }, padding: { top: 26, right: 6, bottom: 40, left: 34 },
      height: () => tall(context, 330, 200, 320),
      paint(plot) {
        const { penguins, notch } = store.get();
        plot.axes();
        COSTS.get(Number(penguins))!.forEach(({ m, seen, sum }, i) => {
          const now = i === notch - 1, x0 = i + 0.14, x1 = i + 0.86, low = 100 * seen, high = Math.min(TOP, 100 * sum);
          plot.region({ x0, x1, y0: 0, y1: low }, { level: 0.5 });
          plot.region({ x0, x1, y0: low, y1: high }, { level: 0.125 });
          plot.line([{ x: x0, y: low }, { x: x1, y: low }], { thin: !now });
          plot.line(now ? [{ x: x0, y: 0 }, { x: x0, y: high }, { x: x1, y: high }, { x: x1, y: 0 }] : [{ x: x0, y: high }, { x: x1, y: high }], { thin: !now });
          plot.text(String(m), { x: i + 0.5, y: 0 }, { dy: 16 });
          if (100 * sum > TOP) plot.text("↑", { x: i + 0.5, y: TOP }, { dy: -5 });
          else if (now) plot.text(number(100 * sum, 1), { x: i + 0.5, y: high }, { dy: -7 });
        });
      },
    }, context);
    const penguins = createChoice(context, "penguins", { label: t("penguins"), options: SIZES.map((n) => ({ value: String(n), text: String(n) })) });
    const knob = createSlider(context, "notch", { label: t("m"), min: 1, max: KNOB.length, show: (notch) => String(KNOB[notch - 1]) });
    root.append(createKey([{ mark: "square", text: t("seen"), strong: true }, { mark: "shade", text: t("price") }]), canvas, penguins.element, knob.element);
    return () => {
      penguins.update();
      knob.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { penguins, notch } = store.get(), { m, seen, price, sum } = COSTS.get(Number(penguins))![notch - 1];
    const said = t(m === 1 ? "one" : "say", { m, n: Number(penguins), seen: number(100 * seen, 1), price: number(100 * price, 1), sum: number(100 * sum, 1) });
    return sum > 1 ? `${said} ${t("over")}` : said;
  },
  goals: { lowest: ({ penguins, notch }) => penguins === "333" && notch - 1 === best(COSTS.get(333)!) },
});
