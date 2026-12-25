// Two clues about the same thing, each with its certainty factor: the second takes its share of what the first has left.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot, type Plot } from "@/scripts/learn/kit/plot";
import { a, b, combine } from "../../model";

const LIMIT = 0.95;

export default defineDemo({
  initial: { a, b },
  text: {
    it: {
      x: "fattore di certezza", a: "a, primo indizio", b: "b, secondo indizio", rowA: "a", rowB: "b", both: "insieme",
      agree: "{a} + {b} × (1 − {a}) = {all}. Il secondo indizio prende il {b100}% di quello che mancava a 1.",
      against: "Tutti e due contro: −({pa} + {pb} × (1 − {pa})) = {all}.",
      mixed: "Uno a favore e uno contro: ({a} + {b}) : (1 − {least}) = {all}.", none: "Un indizio con fattore 0 non dice niente: resta {all}.",
    },
    en: {
      x: "certainty factor", a: "a, first clue", b: "b, second clue", rowA: "a", rowB: "b", both: "together",
      agree: "{a} + {b} × (1 − {a}) = {all}. The second clue takes {b100}% of what was missing from 1.",
      against: "Both against: −({pa} + {pb} × (1 − {pa})) = {all}.",
      mixed: "One for and one against: ({a} + {b}) ÷ (1 − {least}) = {all}.", none: "A clue with a factor of 0 says nothing: {all} is left.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const first = createSlider(context, "a", { label: t("a"), min: -LIMIT, max: LIMIT, step: 0.05, symbol: "a" });
    const second = createSlider(context, "b", { label: t("b"), min: -LIMIT, max: LIMIT, step: 0.05, symbol: "b" });
    /** A bar from one value to another on its line, and the line's name over it. */
    const bar = (plot: Plot, line: number, from: number, to: number, level: number, symbol: string) => {
      plot.region({ x0: Math.min(from, to), x1: Math.max(from, to), y0: line, y1: line + 0.55 }, { level, symbol });
      plot.line([{ x: from, y: line }, { x: from, y: line + 0.55 }, { x: to, y: line + 0.55 }, { x: to, y: line }, { x: from, y: line }], { symbol });
    };
    const plot = createPlot(canvas, {
      x: { min: -1, max: 1, step: 0.5, label: t("x") }, y: { min: 0, max: 3, step: 0 }, padding: { top: 8, left: 14, right: 14, bottom: 40 }, height: () => 210,
      paint(plot) {
        const { a, b } = store.get(), all = combine(a, b);
        plot.axes();
        plot.line([{ x: 0, y: 0 }, { x: 0, y: 3 }], { thin: true });
        bar(plot, 2.1, 0, a, 0.5, "a");
        bar(plot, 1.1, 0, b, 0.125, "b");
        if (a * b > 0) {
          bar(plot, 0.1, 0, a, 0.5, "a");
          bar(plot, 0.1, a, all, 0.125, "b");
        } else bar(plot, 0.1, 0, all, 0.25, "CF");
        ([["rowA", a], ["rowB", b], ["both", all]] as const).forEach(([name, value], i) => plot.text(`${t(name)} = ${number(value)}`, { x: value < 0 ? 0.05 : -0.05, y: 2.1 - i }, { align: value < 0 ? "left" : "right", dy: -12 }));
      },
    }, context);
    root.append(canvas, first.element, second.element);
    return () => {
      first.update();
      second.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { a, b } = store.get(), all = number(combine(a, b), 3);
    if (!a || !b) return t("none", { all });
    if (a > 0 && b > 0) return t("agree", { a, b, all, b100: 100 * b });
    if (a < 0 && b < 0) return t("against", { pa: -a, pb: -b, all });
    return t("mixed", { a, b: b < 0 ? `(${number(b)})` : b, least: Math.min(Math.abs(a), Math.abs(b)), all });
  },
  goals: {
    sure: ({ a, b }) => a > 0 && a <= 0.5 && b > 0 && b <= 0.5 && Math.abs(combine(a, b) - 0.75) < 1e-9,
    undo: ({ a, b }) => a !== 0 && Math.abs(combine(a, b)) < 1e-9,
  },
});
