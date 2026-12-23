// The three measures, each on its own cells: those it looks at, and those of them that count as good.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { accuracy, outcomes, precision, recall, type Cell, type Cells } from "../../model";
import { aside } from "../../people";
import { ALL, createKey, createMatrix, createStrip, dragThreshold, element, percent, share, words } from "../../view";

const LIMITS: [number, number] = [15, 120];
const { x, y } = aside;
const MEASURES: Record<string, { part: Cell[]; whole: Cell[]; of(cells: Cells): number }> = {
  accuracy: { part: ["tp", "tn"], whole: ["tp", "tn", "fp", "fn"], of: accuracy },
  precision: { part: ["tp"], whole: ["tp", "fp"], of: precision },
  recall: { part: ["tp"], whole: ["tp", "fn"], of: recall },
};

export default defineDemo({
  initial: { t: 53, measure: "accuracy" },
  text: {
    it: {
      ...words.it, slider: "Soglia t", which: "Misura", accuracy: "Accuratezza", precision: "Precisione", recall: "Richiamo",
      sayAccuracy: "Su {all} risposte, {top} sono giuste: accuratezza {value}.", sayPrecision: "Il modello dice positivo {all} volte, e {top} volte ha ragione: precisione {value}.",
      sayRecall: "I pazienti sono {all}, e il modello ne trova {top}: richiamo {value}.",
    },
    en: {
      ...words.en, slider: "Threshold t", which: "Measure", accuracy: "Accuracy", precision: "Precision", recall: "Recall",
      sayAccuracy: "Out of {all} answers, {top} are right: accuracy {value}.", sayPrecision: "The model says positive {all} times, and is right {top} times: precision {value}.",
      sayRecall: "There are {all} patients, and the model finds {top} of them: recall {value}.",
    },
  },
  mount(root, context) {
    const { store, t: text } = context;
    const strip = createStrip(context, { axis: ALL, people: () => aside, threshold: () => store.get().t, size: [2.5, 5], budget: () => share(context, 400, 1, 140, 320) });
    const slider = createSlider(context, "t", { label: text("slider"), min: LIMITS[0], max: LIMITS[1] });
    const choice = createChoice(context, "measure", { label: text("which"), options: (["accuracy", "precision", "recall"] as const).map((value) => ({ value, text: text(value) })) });
    const matrix = createMatrix(context), fraction = element("p", "fraction");
    root.append(strip.canvas, choice.element, slider.element, matrix.element, fraction);
    context.more.append(createKey(context));
    dragThreshold(strip, () => store.get().t, (t) => store.set({ t }), LIMITS);
    return () => {
      const { t, measure } = store.get(), cells = outcomes(x, y, t), { part, whole, of } = MEASURES[measure];
      const sum = (names: Cell[]) => names.map((name) => cells[name]), add = (names: Cell[]) => sum(names).reduce((a, b) => a + b);
      const top = sum(part).join(" + ");
      strip.plot.redraw();
      slider.update();
      choice.update();
      matrix.update(cells, MEASURES[measure]);
      fraction.textContent = `${part.length > 1 ? `(${top})` : top} / (${sum(whole).join(" + ")}) = ${add(part)} / ${add(whole)} = ${percent(context, of(cells))}`;
    };
  },
  say(context) {
    const { store, t: text } = context, { t, measure } = store.get(), cells = outcomes(x, y, t), { part, whole, of } = MEASURES[measure];
    const add = (names: Cell[]) => names.reduce((sum, name) => sum + cells[name], 0);
    return text(({ accuracy: "sayAccuracy", precision: "sayPrecision", recall: "sayRecall" } as const)[measure as "recall"], { all: add(whole), top: add(part), value: percent(context, of(cells)) });
  },
  goals: { all: ({ t }) => recall(outcomes(x, y, t)) === 1 },
});
