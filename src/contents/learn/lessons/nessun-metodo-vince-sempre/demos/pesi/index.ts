// The worlds are no longer all as probable: a knob says how much those where similar mushrooms agree are worth.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { ANSWERS, expected, NAMES, weigh, WORLDS } from "../../samples";
import { createLabelKey, createLabels, element, share, words } from "../../view";

const scoresOf = (notch: number) => NAMES.map((name) => expected(ANSWERS[name], weigh(2 ** notch)));

export default defineDemo({
  initial: { notch: 0 },
  text: {
    it: {
      ...words.it, title: "Quanto è probabile ogni mondo, %", slider: "Quanto vale una coppia d’accordo", axis: "giuste in media, su 3", equal: "uguale", more: "× {n}", less: "× 1/{n}",
      same: "Tutti i mondi hanno la stessa probabilità, e ogni metodo ne indovina in media 1,5.", up: "Ogni coppia di funghi simili con la stessa risposta rende un mondo {n} volte più probabile. In testa: il più simile, {best} su 3.", down: "Ogni coppia di funghi simili con la stessa risposta rende un mondo {n} volte meno probabile. In testa: il contrario, {best} su 3.",
    },
    en: {
      ...words.en, title: "How probable each world is, %", slider: "A pair that agrees is worth", axis: "right on average, out of 3", equal: "the same", more: "× {n}", less: "× 1/{n}",
      same: "All the worlds have the same probability, and every method gets 1.5 right on average.", up: "Each pair of similar mushrooms with the same answer makes a world {n} times more probable. In the lead: most alike, {best} out of 3.", down: "Each pair of similar mushrooms with the same answer makes a world {n} times less probable. In the lead: the opposite, {best} out of 3.",
    },
  },
  mount(root, context) {
    const { store, t, number, locale } = context, bars = document.createElement("canvas"), rows = document.createElement("canvas"), under = element("div", "worlds");
    for (const canvas of [bars, rows]) canvas.setAttribute("aria-hidden", "true");
    under.append(...WORLDS.map((world) => createLabels(world)));
    const high = createPlot(bars, {
      x: { min: 0, max: WORLDS.length, step: 0 }, y: { min: 0, max: 100, step: 0 }, padding: { top: 20, right: 0, bottom: 1, left: 0 }, height: () => share(context, 500, 104, 170),
      paint(plot) {
        plot.line([{ x: 0, y: 0 }, { x: WORLDS.length, y: 0 }]);
        weigh(2 ** store.get().notch).forEach((part, i) => {
          plot.region({ x0: i + 0.15, x1: i + 0.85, y0: 0, y1: 100 * part }, { level: 0.35 });
          plot.text(number(100 * part, 1), { x: i + 0.5, y: 100 * part }, { dy: -6 });
        });
      },
    }, context);
    const rowOf = (m: number) => NAMES.length - m;
    const score = createPlot(rows, {
      x: { min: 0, max: 3, step: 1, label: t("axis") }, y: { min: 0.6, max: NAMES.length + 0.7, step: 0 }, padding: { top: 4, right: 14, left: 12, bottom: 40 }, height: () => 184,
      paint(plot) {
        plot.axes();
        plot.line([{ x: 1.5, y: 0.6 }, { x: 1.5, y: NAMES.length + 0.7 }], { dashed: true });
        scoresOf(store.get().notch).forEach((value, m) => {
          plot.line([{ x: 0, y: rowOf(m) }, { x: value, y: rowOf(m) }]);
          plot.points([{ x: value, y: rowOf(m) }], { size: 9 });
          plot.text(t(NAMES[m]), { x: 0, y: rowOf(m) + 0.42 }, { align: "left", dy: 4 });
          plot.text(number(value, 2), { x: 3, y: rowOf(m) + 0.42 }, { align: "right", dy: 4 });
        });
      },
    }, context);
    const slider = createSlider(context, "notch", { label: t("slider"), min: -3, max: 3, show: (notch) => (notch ? t(notch > 0 ? "more" : "less", { n: 2 ** Math.abs(notch) }) : t("equal")) });
    root.append(createLabelKey(locale), element("p", "title", t("title")), bars, under, rows, slider.element);
    return () => {
      slider.update();
      high.redraw();
      score.redraw();
    };
  },
  say({ store, t, number }) {
    const { notch } = store.get();
    return notch ? t(notch > 0 ? "up" : "down", { n: 2 ** Math.abs(notch), best: number(Math.max(...scoresOf(notch)), 2) }) : t("same");
  },
  goals: { reverse: ({ notch }) => notch < 0 },
});
