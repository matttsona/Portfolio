// The error of one threshold: one penguin at a time, with its comparison.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { walk, x, y } from "../../model";
import { createKey, createStrip, createTally, dragThreshold, errorCount, FEW, speciesName, words } from "../../view";

const LIMITS: [number, number] = [182, 224];

export default defineDemo({
  initial: { t: 200 },
  text: {
    it: {
      ...words.it, slider: "Soglia t", right: "Giusto", mistake: "Sbagliato, aggiungo 1",
      say: "{x} ≥ {t}? {yes}: il modello risponde {answer}. L’etichetta dice {label}. {verdict}: errori finora {errors}.",
      end: "Finito: con la soglia a {t} mm, {errors} su {all}.",
    },
    en: {
      ...words.en, slider: "Threshold t", right: "Right", mistake: "Wrong, add 1",
      say: "{x} ≥ {t}? {yes}: the model answers {answer}. The label says {label}. {verdict}: errors so far {errors}.",
      end: "Done: with the threshold at {t} mm, {errors} out of {all}.",
    },
  },
  steps: { run: ({ t }) => walk(x, y, t), interval: 1400 },
  mount(root, context) {
    const { store, stepper } = context;
    const strip = createStrip(context, {
      axis: FEW, penguins: () => ({ x, y }), threshold: () => store.get().t, size: [10, 13], rows: 3,
      waiting: (i) => i > stepper.current.i, ring: () => stepper.current.i,
    });
    const slider = createSlider(context, "t", { label: context.t("slider"), min: LIMITS[0], max: LIMITS[1] });
    const tally = createTally(context);
    root.append(createKey(context), strip.canvas, slider.element);
    context.more.append(tally.element);
    dragThreshold(strip, () => store.get().t, (t) => store.set({ t }), LIMITS);
    return () => {
      slider.update();
      strip.plot.redraw();
      tally.update({ x, y }, store.get().t, stepper.current.i + 1);
    };
  },
  say(context) {
    const { store, stepper, t: text } = context, { t } = store.get(), { i, answer, wrong, errors } = stepper.current;
    const step = text("say", {
      x: x[i], t, yes: text(answer ? "yes" : "no"), answer: speciesName(context, answer), label: speciesName(context, y[i]),
      verdict: text(wrong ? "mistake" : "right"), errors,
    });
    return stepper.done ? `${step} ${text("end", { t, errors: errorCount(context, errors), all: x.length })}` : step;
  },
});
