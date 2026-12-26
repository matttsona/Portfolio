// Fifty models in parallel or in a row, one at a time, on a hundred invented days: which part of the error goes down.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { type Base, gather, type Pieces, type Way } from "../../samples";
import { drawing, tall } from "../../view";

const MOST = 50;
interface State {
  base: string;
  way: string;
}
const known = new Map<string, Pieces>();
/** The same model by itself, learnt from all the measures. */
function aloneOf(base: string): Pieces {
  let found = known.get(base);
  if (!found) known.set(base, (found = gather(base as Base, "alone", 1).next().value as Pieces));
  return found;
}
/** The top of the drawing: over the highest point of the whole run, and always the same for the same choice. */
const TOPS: Record<string, number> = { "line parallel": 14, "line row": 16, "stump parallel": 8, "stump row": 14, "whole parallel": 5, "whole row": 10 };

export default defineDemo({
  initial: { base: "stump", way: "row" },
  text: {
    it: {
      base: "Modello", line: "Retta", stump: "Ceppo", whole: "Albero intero", way: "Come si mettono insieme", parallel: "In parallelo", row: "In fila", x: "modelli", y: "gradi al quadrato", bias: "bias²", variance: "varianza",
      say: "{models}. Bias al quadrato {bias2}, varianza {variance}: insieme {all}. Uno da solo: {bias1} e {variance1}, insieme {all1}.", one: "1 modello", many: "{n} modelli",
    },
    en: {
      base: "Model", line: "Line", stump: "Stump", whole: "Whole tree", way: "How they are put together", parallel: "In parallel", row: "In a row", x: "models", y: "squared degrees", bias: "bias²", variance: "variance",
      say: "{models}. Squared bias {bias2}, variance {variance}: together {all}. One by itself: {bias1} and {variance1}, together {all1}.", one: "1 model", many: "{n} models",
    },
  },
  steps: { run: ({ base, way }: Readonly<State>) => gather(base as Base, way as Way, MOST), interval: 220 },
  mount(root, context) {
    const { store, stepper, t } = context, canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: 1, max: MOST, step: 0, label: t("x") }, y: () => ({ min: 0, max: TOPS[`${store.get().base} ${store.get().way}`], step: 2, label: t("y") }), padding: { top: 24, right: 14, bottom: 38, left: 26 }, height: () => tall(context, 380, 170, 320),
      paint(plot) {
        const { index } = stepper, { base, way } = store.get(), top = TOPS[`${base} ${way}`], steps = Array.from({ length: index + 1 }, (_, i) => stepper.at(i) as Pieces), alone = aloneOf(base);
        plot.axes();
        for (const n of [1, 10, 20, 30, 40, 50]) plot.text(String(n), { x: n, y: 0 }, { dy: 16 });
        for (const [key, shape] of [["bias2", "ring"], ["variance", "disc"]] as const) {
          plot.line([{ x: 1, y: alone[key] }, { x: MOST, y: alone[key] }], { dashed: true, thin: true });
          plot.line(steps.map((piece) => ({ x: piece.models, y: piece[key] })));
          plot.points([{ x: steps[index].models, y: steps[index][key] }], { shape, size: 11 });
        }
        // The names at the free end of the two dashed lines, away from each other.
        const higher = alone.bias2 > alone.variance, apart = Math.abs(alone.bias2 - alone.variance) > top / 5;
        plot.text(t("bias"), { x: MOST, y: alone.bias2 }, { align: "right", dy: higher || !apart ? -7 : 14 - 21 });
        plot.text(t("variance"), { x: MOST, y: alone.variance }, { align: "right", dy: -7 });
      },
    }, context);
    const bases = createChoice(context, "base", { label: t("base"), options: (["line", "stump", "whole"] as const).map((value) => ({ value, text: t(value) })) });
    const ways = createChoice(context, "way", { label: t("way"), options: (["parallel", "row"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(bases.element, ways.element, canvas);
    return () => {
      bases.update();
      ways.update();
      plot.redraw();
    };
  },
  say({ store, stepper, t }) {
    const { models, bias2, variance } = stepper.current as Pieces, alone = aloneOf(store.get().base);
    return t("say", { models: models === 1 ? t("one") : t("many", { n: models }), bias2, variance, all: bias2 + variance, bias1: alone.bias2, variance1: alone.variance, all1: alone.bias2 + alone.variance });
  },
});
