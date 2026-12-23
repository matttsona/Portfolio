// The learning, an interval at a time: how many females and how many males are in it, and what it will answer.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { intervalOf, learn } from "../../model";
import { RANGE, SEED, split } from "../../penguins";
import { countWrong, createAnswers, createFigures, createKnob, errorCount, followSteps, percent, sexKey, sexName, words } from "../../view";

const { training } = split(SEED);

interface Step {
  b: number;
  females: number;
  males: number;
  /** Learned so far; null, not yet. */
  answers: (number | null)[];
  end?: boolean;
}

export default defineDemo({
  initial: { m: 8 },
  text: {
    it: {
      ...words.it,
      say: "Intervallo {b} di {m}, da {from} a {to} g: {females} femmine, {males} maschi. Risponde {answer}{why}.",
      tie: ", come la maggioranza di tutti: qui sono pari", empty: ", come la maggioranza di tutti: qui non c’è nessuno",
      end: "Finito. Sui 200 pinguini con cui ha imparato, il modello con {m} intervalli fa {errors}: il {share}%.",
      whole: "Finito. Con un solo intervallo il modello risponde sempre {answer}: {errors} su 200, il {share}%.",
    },
    en: {
      ...words.en,
      say: "Interval {b} of {m}, from {from} to {to} g: {females} females, {males} males. It answers {answer}{why}.",
      tie: ", like the majority of them all: here it is a draw", empty: ", like the majority of them all: here there is nobody",
      end: "Done. On the 200 penguins it learned from, the model with {m} intervals makes {errors}: {share}%.",
      whole: "Done. With a single interval the model always answers {answer}: {errors} out of 200, {share}%.",
    },
  },
  steps: {
    *run({ m }): Generator<Step> {
      const learned = learn(training, m);
      for (let b = 0; b < m; b++) {
        const inside = training.filter((p) => intervalOf(p.x, m) === b), males = inside.filter((p) => p.y).length;
        yield { b, females: inside.length - males, males, answers: learned.map((answer, i) => (i <= b ? answer : null)) };
      }
      yield { b: -1, females: 0, males: 0, answers: learned, end: true };
    },
    interval: 1100,
  },
  mount(root, context) {
    const { store, stepper, t } = context;
    const wide = () => (RANGE.max - RANGE.min) / store.get().m;
    const follow = followSteps(context);
    let progress = 1;
    const strip = createAnswers(context, {
      // (The mark of the interval slides to the next one; there, its answer appears.)
      items: () => training, now: () => (stepper.current.end ? -1 : stepper.current.b - 1 + progress), size: [4, 8], symbol: "x",
      answers: () => stepper.current.answers.map((answer, b) => (progress < 1 && b === stepper.current.b ? null : answer)),
      tallest: () => Math.max(190, context.room() - 250),
    });
    const count = createFigures(), knob = createKnob(context);
    root.append(sexKey(context), strip.canvas, count.element, knob.element);
    return () => {
      const { b, females, males, answers, end } = stepper.current, errors = end ? countWrong(training, answers as number[]) : 0;
      if (end) count.write({ strong: t("result", { n: errors, all: training.length, share: percent(context, errors / training.length) }) });
      else count.write({ strong: `${context.number(RANGE.min + b * wide())}–${context.number(RANGE.min + (b + 1) * wide())} g` }, `${t("females")}: ${females}`, `${t("males")}: ${males}`);
      knob.update();
      follow((now) => {
        progress = now;
        strip.plot.redraw();
      });
    };
  },
  say(context) {
    const { store, stepper, t } = context, { m } = store.get(), { b, females, males, answers, end } = stepper.current;
    if (end) {
      const n = countWrong(training, answers as number[]);
      return t(m === 1 ? "whole" : "end", { m, errors: errorCount(context, n), share: percent(context, n / training.length), answer: sexName(context, answers[0]!) });
    }
    const wide = (RANGE.max - RANGE.min) / m;
    return t("say", {
      b: b + 1, m, from: RANGE.min + b * wide, to: RANGE.min + (b + 1) * wide, females, males, answer: sexName(context, answers[b]!),
      why: females + males === 0 ? t("empty") : females === males ? t("tie") : "",
    });
  },
});
