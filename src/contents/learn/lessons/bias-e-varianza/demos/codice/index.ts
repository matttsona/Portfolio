// The code's own demo: the reader's answers and the truth, and how the error splits.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { answers, split, truth } from "../../model";
import { createTarget, tall, words } from "../../view";

export default defineDemo({
  initial: { answers, truth },
  text: {
    it: { ...words.it, say: "Media {center}, bias {bias}. Bias al quadrato {square}, varianza {variance}: insieme {error}, come la media dei quadrati degli errori." },
    en: { ...words.en, say: "Mean {center}, bias {bias}. Bias squared {square}, variance {variance}: together {error}, the same as the mean of the squared errors." },
  },
  mount(root, context) {
    const { store } = context;
    const target = createTarget(context, {
      answers: () => store.get().answers, truth: () => store.get().truth, rows: () => Math.max(4, store.get().answers.length),
      range() {
        const { answers, truth } = store.get(), all = [...answers, truth];
        return { min: Math.min(12, Math.min(...all) - 2), max: Math.max(26, Math.max(...all) + 2) };
      },
      height: () => tall(context, 160, 170, 220),
    });
    root.append(target.canvas);
    return () => target.plot.redraw();
  },
  say({ store, t, number }) {
    const { answers, truth } = store.get(), { center, bias, variance, error } = split(answers, truth);
    return t("say", { center: number(center, 2), bias: number(bias, 2), square: number(bias * bias, 2), variance: number(variance, 2), error: number(error, 2) });
  },
  goals: {
    /** Right on average, and never the same. */
    scattered({ answers, truth }) {
      const { bias, variance } = split(answers, truth);
      return Math.abs(bias) < 1e-9 && variance > 0;
    },
  },
});
