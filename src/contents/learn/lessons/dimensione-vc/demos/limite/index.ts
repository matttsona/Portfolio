// The price of flexibility for any number of examples, from ten to a million: how far the error on new cases can be from
// the one seen, for a kind of model of a given dimension.
import { createSlider } from "@/scripts/learn/kit/controls";
import { type DemoContext, defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { dimension, examples, mostColourings, price, risk } from "../../model";
import { tall } from "../../view";

/** The slider's notches: 10, 20, 50, 100… up to a million. */
const NOTCHES = [1, 2, 3, 4, 5].flatMap((zeros) => [1, 2, 5].map((n) => n * 10 ** zeros)).concat(1e6);
/** 1351, and 1,33 × 10⁹ when it is a long one. */
function written(value: number, number: (value: number, digits?: number) => string): string {
  const zeros = Math.floor(Math.log10(value));
  return zeros < 7 ? number(value, 0) : `${number(value / 10 ** zeros)} × 10${[...String(zeros)].map((digit) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(digit)]).join("")}`;
}
/** Points of percentage worth looking at: beyond 100 an error cannot go. */
const TOP = 100;

export default defineDemo({
  initial: { examples, dimension, risk },
  text: {
    it: {
      examples: "Quanti esempi", dimension: "Dimensione", across: "esempi", up: "prezzo, in punti percentuali",
      say: "Con {examples} esempi e dimensione {dimension}, le colorazioni di {twice} punti sono al massimo {most}. Il prezzo è {price} punti percentuali.", over: "Un errore non può passare il 100%: questa promessa non dice niente.",
    },
    en: {
      examples: "How many examples", dimension: "Dimension", across: "examples", up: "price, in percentage points",
      say: "With {examples} examples and dimension {dimension}, the colourings of {twice} points are at most {most}. The price is {price} percentage points.", over: "An error cannot go over 100%: this promise says nothing.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 1, max: 6, step: 0, label: t("across") }, y: { min: 0, max: TOP, step: 25, label: t("up") }, padding: { top: 26, right: 24, bottom: 42, left: 34 },
      height: () => tall(context, 300, 200, 320),
      paint(plot) {
        const { examples, dimension, risk } = store.get(), at = (zeros: number) => 100 * price(10 ** zeros, dimension, risk);
        plot.axes();
        // (Small phones: a number every other tick.)
        const apart = canvas.clientWidth < 260 ? 2 : 1;
        for (let zeros = 1; zeros <= 6; zeros++) {
          plot.line([{ x: zeros, y: 0 }, { x: zeros, y: -2 }], { thin: true });
          if (zeros % apart === 1 % apart) plot.text(number(10 ** zeros), { x: zeros, y: 0 }, { dy: 18 });
        }
        plot.line(Array.from({ length: 251 }, (_, i) => ({ x: 1 + i / 50, y: at(1 + i / 50) })).filter(({ y }) => y <= TOP), { symbol: "price" });
        const now = { x: Math.log10(examples), y: 100 * price(examples, dimension, risk) };
        if (now.y > TOP) return plot.line([{ x: now.x, y: 0 }, { x: now.x, y: TOP }], { dashed: true });
        plot.line([{ x: now.x, y: 0 }, now, { x: 1, y: now.y }], { dashed: true });
        plot.points([now], { size: 12, symbol: "price" });
        plot.text(number(now.y, 1), now, { align: "left", dy: -10, symbol: "price" });
      },
    }, context);
    // (The number itself is in the store, for the code: the slider stands at the notch nearest to it from below.)
    const notch = {
      get: () => ({ notch: Math.max(0, NOTCHES.findLastIndex((n) => n <= store.get().examples)) }),
      set: ({ notch = 0 }) => store.set({ examples: NOTCHES[notch] }),
    };
    const many = createSlider({ ...context, store: notch } as unknown as DemoContext<{ notch: number }, unknown>, "notch", { label: t("examples"), min: 0, max: NOTCHES.length - 1, symbol: "n", show: () => number(store.get().examples) });
    const free = createSlider(context, "dimension", { label: t("dimension"), min: 1, max: 40, symbol: "d" });
    root.append(canvas, many.element, free.element);
    return () => {
      many.update();
      free.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { examples, dimension, risk } = store.get(), points = 100 * price(examples, dimension, risk);
    const said = t("say", { examples, dimension, twice: 2 * examples, most: written(mostColourings(2 * examples, dimension), number), price: number(points, 1) });
    return points > 100 ? `${said} ${t("over")}` : said;
  },
  goals: { ten: ({ examples, dimension, risk: asked }) => dimension >= 3 && asked <= risk && price(examples, dimension, asked) <= 0.1 },
});
