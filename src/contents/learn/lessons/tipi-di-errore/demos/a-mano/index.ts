// The model that always answers "no", and a line moved by hand: how many answers are wrong, and on whom. (Not yet
// "positive", nor the names of the errors: the text gives them after this.)
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { outcomes } from "../../model";
import { aside } from "../../people";
import { ALL, createKey, createStrip, dragThreshold, share, words } from "../../view";

const LIMITS: [number, number] = [20, 120];
const { x, y } = aside, patients = y.filter((v) => v).length;
const errors = (t: number) => {
  const { fp, fn } = outcomes(x, y, t);
  return fp + fn;
};
/** The errors of the line at 100, which the exercise asks to match. */
const SAME = errors(100);

export default defineDemo({
  initial: { model: "no", t: 100 },
  text: {
    it: {
      ...words.it, which: "Modello", never: "Sempre no", line: "Con la linea", slider: "Linea, U/L",
      sayNever: "Risponde no a tutti: {right} risposte giuste su {all} e {errors} sbagliate. Gli sfuggono {fn} pazienti su {patients}.",
      say: "Linea a {t}: {errors} errori su {all}. Donatori a cui risponde sì: {fp}. Pazienti a cui risponde no: {fn} su {patients}.",
    },
    en: {
      ...words.en, which: "Model", never: "Always no", line: "With the line", slider: "Line, U/L",
      sayNever: "It answers no to everyone: {right} right answers out of {all}, and {errors} wrong ones. It misses {fn} patients out of {patients}.",
      say: "Line at {t}: {errors} errors out of {all}. Donors it answers yes to: {fp}. Patients it answers no to: {fn} out of {patients}.",
    },
  },
  mount(root, context) {
    const { store, signal } = context, key = createKey(context);
    const line = () => (store.get().model === "no" ? null : store.get().t);
    const strip = createStrip(context, { axis: ALL, people: () => aside, threshold: line, size: [3, 6], budget: () => share(context, 330, 1, 190, 420), mark: (t) => t });
    const choice = createChoice(context, "model", { label: context.t("which"), options: [{ value: "no", text: context.t("never") }, { value: "line", text: context.t("line") }] });
    const slider = createSlider(context, "t", { label: context.t("slider"), min: LIMITS[0], max: LIMITS[1] });
    // (Whoever moves the line wants the model that has one.)
    slider.element.addEventListener("input", () => store.set({ model: "line" }), { signal });
    root.append(key, strip.canvas, slider.element, choice.element);
    dragThreshold(strip, () => line() ?? Infinity, (t) => store.set({ t }), LIMITS);
    return () => {
      slider.update();
      choice.update();
      strip.plot.redraw();
    };
  },
  say({ store, t: text }) {
    const { model, t } = store.get(), { fp, fn } = outcomes(x, y, model === "no" ? Infinity : t);
    return text(model === "no" ? "sayNever" : "say", { t, right: x.length - fp - fn, errors: fp + fn, all: x.length, fp, fn, patients });
  },
  goals: { same: ({ model, t }) => model === "line" && t < 60 && errors(t) === SAME },
});
