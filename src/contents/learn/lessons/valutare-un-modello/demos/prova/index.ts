// The test, opened once: the model with the chosen knob, learned from all the other penguins, against the one that
// always answers with the more common sex.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { intervalOf, learn, majority } from "../../model";
import { rest, test } from "../../penguins";
import { countWrong, createAnswers, createFigures, percent, sexKey, sexName, words } from "../../view";

const answers = learn(rest, 16), always = majority(rest, 0);

export default defineDemo({
  initial: {},
  text: {
    it: {
      ...words.it,
      say: "{x} g: intervallo {b} di 16, il modello risponde {answer}. L’etichetta dice {label}. {verdict}.",
      model: "Modello: {n} su {all}, {share}%", base: "Sempre femmina: {n} su {all}, {share}%",
    },
    en: {
      ...words.en,
      say: "{x} g: interval {b} of 16, the model answers {answer}. The label says {label}. {verdict}.",
      model: "Model: {n} out of {all}, {share}%", base: "Always female: {n} out of {all}, {share}%",
    },
  },
  steps: {
    *run(): Generator<{ i: number; errors: number; base: number }> {
      for (let i = 0; i < test.length; i++) {
        const met = test.slice(0, i + 1);
        yield { i, errors: countWrong(met, answers), base: met.filter((p) => p.y !== always).length };
      }
    },
    interval: 350,
  },
  mount(root, context) {
    const { stepper, t } = context, figures = createFigures();
    const strip = createAnswers(context, { items: () => test, answers: () => answers, size: [6, 10], hidden: (i) => i > stepper.current.i, ring: () => stepper.current.i });
    root.append(sexKey(context), strip.canvas, figures.element);
    return () => {
      const { i, errors, base } = stepper.current, all = i + 1;
      figures.write({ strong: t("model", { n: errors, all, share: percent(context, errors / all) }) }, t("base", { n: base, all, share: percent(context, base / all) }));
      strip.plot.redraw();
    };
  },
  say(context) {
    const { stepper, t } = context, { x, y } = test[stepper.current.i], b = intervalOf(x, 16);
    return t("say", { x, b: b + 1, answer: sexName(context, answers[b]), label: sexName(context, y), verdict: t(answers[b] === y ? "right" : "mistake") });
  },
});
