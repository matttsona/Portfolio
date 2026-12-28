// One digit and those nearest to it in the sixty-four columns: how much of its listening each one gets, as the perplexity
// makes the bell wider.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { listen, squared, widthFor } from "../../model";
import { DIGIT, DIGITS } from "../../samples";
import { element, picture } from "../../view";

/** The digits one can choose from the three hundred, and how many of their nearest are drawn. */
const CHOSEN = [0, 3, 8].map((digit) => DIGIT.indexOf(digit)), SHOWN = 8, BARS = 60;
export function around(who: number, perplexity: number) {
  const others = DIGITS.map((_, j) => j).filter((j) => j !== who), far = others.map((j) => squared(DIGITS[who], DIGITS[j])), width = widthFor(far, perplexity), shares = listen(far, width);
  return { width, list: others.map((j, k) => ({ j, share: shares[k], far: Math.sqrt(far[k]) })).sort((p, q) => p.far - q.far) };
}

export default defineDemo({
  initial: { who: String(CHOSEN[0]), perplexity: 5 },
  text: {
    it: { who: "Chi ascolta", perplexity: "Perplessità", share: "% di ascolto, dal più vicino in poi", say: "Campana larga {width}. Il più vicino riceve il {first}% dell’ascolto, i {n} più vicini insieme il {near}%." },
    en: { who: "Who listens", perplexity: "Perplexity", share: "% of listening, from the nearest on", say: "The bell is {width} wide. The nearest gets {first}% of the listening, the {n} nearest together {near}%." },
  },
  mount(root, context) {
    const { store, t, number } = context, row = element("ol", "nearest"), canvas = element("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const items = Array.from({ length: SHOWN }, () => {
      const item = element("li"), share = element("span");
      row.append(item);
      return { item, share };
    });
    const now = () => around(Number(store.get().who), store.get().perplexity);
    let shown = "";
    const plot = createPlot(canvas, {
      x: { min: 0.4, max: BARS + 0.6, step: 20 }, y: () => ({ min: 0, max: Math.max(10, Math.ceil((100 * now().list[0].share) / 10) * 10), step: 0, label: t("share") }), padding: { top: 24, right: 8, bottom: 24, left: 8 }, height: () => (innerWidth < 768 ? 130 : 170),
      paint(plot) {
        plot.axes();
        now().list.slice(0, BARS).forEach(({ share }, k) => plot.region({ x0: k + 0.55, x1: k + 1.45, y0: 0, y1: 100 * share }, { level: 1 }));
      },
    }, context);
    const choice = createChoice(context, "who", { label: t("who"), options: CHOSEN.map((i) => ({ value: String(i), text: String(DIGIT[i]) })) });
    const slider = createSlider(context, "perplexity", { label: t("perplexity"), min: 2, max: 100 });
    root.append(row, canvas, choice.element, slider.element);
    return () => {
      const { who } = store.get(), { list } = now();
      items.forEach(({ item, share }, k) => {
        if (shown !== who) item.replaceChildren(picture(DIGITS[list[k].j]), share);
        share.textContent = `${number(100 * list[k].share, 1)}%`;
      });
      shown = who;
      choice.update();
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { who, perplexity } = store.get(), { width, list } = around(Number(who), perplexity);
    return t("say", { width: number(width, 1), first: number(100 * list[0].share, 1), n: perplexity, near: number(100 * list.slice(0, perplexity).reduce((sum, { share }) => sum + share, 0), 0) });
  },
  goals: { shared: ({ who, perplexity }) => around(Number(who), perplexity).list[0].share < 0.1 },
});
