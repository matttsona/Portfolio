// Clauses drawn by chance: the more there are for each letter, the fewer formulas have a solution; the hardest lie between.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import random from "../../data/random.json";
import { draw, DRAWN, outcome, RATIOS, SIZES } from "../../samples";
import { button, element, raised } from "../../view";

type Size = keyof typeof random.curves;
const share = (size: string, i: number) => (100 * random.curves[size as Size].satisfied[i]) / DRAWN;
const at = (notch: number) => RATIOS[notch];

export default defineDemo({
  initial: { size: "20", notch: 5, which: 0 },
  text: {
    it: {
      size: "Lettere", ratio: "Clausole per lettera", another: "Un’altra formula", x: "clausole per lettera", share: "formule con una soluzione, %", roads: "strade provate, mediana",
      say: "Con {letters} lettere e {clauses} clausole ha una soluzione il {share}% delle formule. {this} La tavola avrebbe {rows} righe.",
      first: "Quella estratta ce l’ha, trovata alla prima strada.", found: "Quella estratta ce l’ha, trovata alla strada numero {n}.", single: "Quella estratta non ce l’ha: c’era una strada sola, ed è chiusa.", none: "Quella estratta non ce l’ha: {n} strade, tutte chiuse.",
    },
    en: {
      size: "Letters", ratio: "Clauses per letter", another: "Another formula", x: "clauses per letter", share: "formulas with a solution, %", roads: "roads tried, median",
      say: "With {letters} letters and {clauses} clauses, {share}% of the formulas have a solution. {this} The table would have {rows} rows.",
      first: "The one drawn has one, found on the first road.", found: "The one drawn has one, found on road number {n}.", single: "The one drawn has none: there was a single road, and it is closed.", none: "The one drawn has none: {n} roads, all of them closed.",
    },
  },
  mount(root, context) {
    const { store, t, room, locale } = context;
    const size = createChoice(context, "size", { label: t("size"), options: SIZES.map((n) => ({ value: String(n), text: String(n) })) });
    const notch = createSlider(context, "notch", { label: t("ratio"), min: 0, max: RATIOS.length - 1, show: (i) => context.number(at(i), 1) });
    const another = button(context, "another", () => store.set({ which: (store.get().which + 1) % DRAWN }));
    another.textContent = t("another");
    const height = () => Math.max(118, Math.min(156, Math.floor((room() - 330) / 2)));
    const canvases = (["share", "roads"] as const).map((key) => {
      const canvas = element("canvas");
      canvas.setAttribute("aria-hidden", "true");
      const most = () => (key === "share" ? 100 : Math.max(8, 1.15 * Math.max(...random.curves[store.get().size as Size].roads)));
      const plot = createPlot(canvas, {
        x: { min: 1, max: 8, step: 1, label: key === "roads" ? t("x") : undefined }, y: () => ({ min: 0, max: most(), label: t(key), ...(key === "share" ? { step: 50 } : {}) }),
        padding: { top: 24, right: 14, bottom: key === "roads" ? 38 : 22, left: 38 }, height: () => height() + (key === "roads" ? 16 : 0),
        paint(plot) {
          const { size, notch } = store.get(), y = (i: number) => (key === "share" ? share(size, i) : random.curves[size as Size].roads[i]);
          plot.axes();
          plot.line([{ x: at(notch), y: 0 }, { x: at(notch), y: most() }], { dashed: true });
          plot.line(RATIOS.map((x, i) => ({ x, y: y(i) })));
          plot.points([{ x: at(notch), y: y(notch) }]);
        },
      }, { ...context, locale });
      return { canvas, plot };
    });
    const top = element("div", "row");
    top.append(size.element, another);
    root.append(top, notch.element, ...canvases.map(({ canvas }) => canvas));
    return () => {
      size.update();
      notch.update();
      for (const { plot } of canvases) plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { size, notch, which } = store.get(), letters = +size, clauses = Math.round(letters * at(notch)), { found, roads } = outcome(draw(letters, clauses, which));
    const drawn = t(found ? (roads > 1 ? "found" : "first") : roads > 1 ? "none" : "single", { n: roads });
    return t("say", { letters, clauses, share: number(share(size, notch), 1), this: drawn, rows: raised(letters) });
  },
  goals: { hard: ({ size, notch }) => size === "40" && random.curves["40"].roads[notch] === Math.max(...random.curves["40"].roads) },
});
