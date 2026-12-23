// The knob turned from the first notch to the last: at each one the model learns again, and is judged twice, on the
// penguins it learned from and on others.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createKey } from "@/scripts/learn/kit/strip";
import { learn } from "../../model";
import { KNOB, SEED, split } from "../../penguins";
import { countWrong, createAnswers, createCurves, followSteps, PLOT, percent, sexKey, words } from "../../view";

const { training, validation } = split(SEED);

interface Step {
  m: number;
  answers: number[];
  training: number;
  validation: number;
}

export default defineDemo({
  initial: { show: "validation" },
  text: {
    it: {
      ...words.it, show: "Pinguini nel disegno", training: "I 200 già visti", validation: "I 66 nuovi", trainingLine: "errore di addestramento", validationLine: "errore di validazione",
      say: "{m}. Addestramento: {a} su 200, {trained}%. Validazione: {b} su 66, {validated}%.", oneWide: "1 intervallo", many: "{n} intervalli",
    },
    en: {
      ...words.en, show: "Penguins in the drawing", training: "The 200 seen", validation: "The 66 new", trainingLine: "training error", validationLine: "validation error",
      say: "{m}. Training: {a} wrong out of 200, {trained}%. Validation: {b} out of 66, {validated}%.", oneWide: "1 interval", many: "{n} intervals",
    },
  },
  steps: {
    *run(): Generator<Step> {
      for (const m of KNOB) {
        const answers = learn(training, m);
        yield { m, answers, training: countWrong(training, answers), validation: countWrong(validation, answers) };
      }
    },
    inputs: [],
    interval: 1800,
  },
  mount(root, context) {
    const { store, stepper, t } = context;
    const strip = createAnswers(context, {
      items: () => (store.get().show === "training" ? training : validation), answers: () => stepper.current.answers, size: [3, 7],
      tallest: () => Math.max(110, context.room() - PLOT - 310),
    });
    const until = (key: "training" | "validation", size: number) => Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)![key] / size);
    const follow = followSteps(context);
    let progress = 1;
    const curves = createCurves(context, {
      height: () => Math.min(PLOT, Math.max(140, context.room() - 420)),
      progress: () => progress,
      now: () => stepper.index,
      series: () => [
        { errors: until("training", training.length), shape: "ring", line: "dashed" },
        { errors: until("validation", validation.length), shape: "square" },
      ],
    });
    const show = createChoice(context, "show", { label: t("show"), options: (["validation", "training"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(sexKey(context), strip.canvas, createKey([{ mark: "ring", text: t("trainingLine"), strong: true }, { mark: "square", text: t("validationLine"), strong: true }]), curves.canvas, show.element);
    return () => {
      strip.plot.redraw();
      show.update();
      follow((now) => {
        progress = now;
        curves.plot.redraw();
      });
    };
  },
  say(context) {
    const { stepper, t } = context, { m, training: a, validation: b } = stepper.current;
    return t("say", { m: m === 1 ? t("oneWide") : t("many", { n: m }), a, b, trained: percent(context, a / training.length), validated: percent(context, b / validation.length) });
  },
});
