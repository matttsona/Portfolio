// The means of samples of passengers, piling up: whatever the shape of the prices, theirs becomes a bell.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { bellAt } from "../../model";
import { bins, FACTS, means, SIZES } from "../../samples";
import { createHistogram, tall, words } from "../../view";

const TO = 120, WIDE = 3, { center, spread } = FACTS.fares;
const drawn = new Map<number, number[]>();
const meansOf = (notch: number) => {
  const known = drawn.get(notch) ?? means(SIZES[notch]);
  drawn.set(notch, known);
  return known;
};

export default defineDemo({
  initial: { notch: 2 },
  text: {
    it: { ...words.it, size: "Passeggeri per gruppo", x: "media del gruppo, sterline", y: "gruppi", first: "Un gruppo di {size}: prezzo medio {mean} sterline.", say: "{shown} gruppi di {size}. Le loro medie hanno deviazione standard {spread}; la regola dice {rule}.", out: "Oltre 120 sterline ce ne sono {out}, fuori dal disegno." },
    en: { ...words.en, size: "Passengers per group", x: "mean of the group, pounds", y: "groups", first: "A group of {size}: mean price {mean} pounds.", say: "{shown} groups of {size}. Their means have a standard deviation of {spread}; the rule says {rule}.", out: "Above 120 pounds there are {out}, outside the drawing." },
  },
  steps: {
    *run() {
      for (const shown of [1, 2, 3, 10, 30, 100, 300, 1000, 2000]) yield shown;
    },
    inputs: [],
    interval: 1000,
  },
  mount(root, context) {
    const { store, stepper, t } = context;
    const shown = () => meansOf(store.get().notch).slice(0, stepper.current);
    const { canvas, plot } = createHistogram(context, {
      now: () => ({ bins: bins(shown(), 0, TO, WIDE), from: 0, to: TO, label: t("x"), count: t("y") }),
      height: () => tall(context, 260, 190, 300),
      over(plot) {
        const narrow = spread / Math.sqrt(SIZES[store.get().notch]), all = shown();
        if (all.length >= 100) plot.line(Array.from({ length: 241 }, (_, i) => (TO * i) / 240).map((x) => ({ x, y: bellAt(x, center, narrow) * all.length * WIDE })), { dashed: true });
        else plot.points([{ x: Math.min(TO, all.at(-1)!), y: 0 }], { shape: "square", size: 9 });
      },
    });
    const slider = createSlider(context, "notch", { label: t("size"), min: 0, max: SIZES.length - 1, show: (notch) => String(SIZES[notch]) });
    root.append(slider.element, canvas);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, stepper, t, number }) {
    const { notch } = store.get(), size = SIZES[notch], all = meansOf(notch).slice(0, stepper.current);
    if (all.length === 1) return t("first", { size, mean: number(all[0], 1) });
    const middle = all.reduce((a, b) => a + b, 0) / all.length, off = Math.sqrt(all.reduce((sum, x) => sum + (x - middle) ** 2, 0) / all.length);
    const said = t("say", { shown: all.length, size, spread: number(off, 1), rule: number(spread / Math.sqrt(size), 1) }), out = all.filter((x) => x >= TO).length;
    return out ? `${said} ${t("out", { out })}` : said;
  },
  goals: { narrow: ({ notch }) => spread / Math.sqrt(SIZES[notch]) < 4 },
});
