// The same penguins split another way, ten times: the validation curve of each draw over those before it.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { errorShare, learn, lowest } from "../../model";
import { KNOB, split } from "../../penguins";
import { createCurves, createFigures, followSteps, percent, words } from "../../view";

const DRAWS = 10, NOTCH = KNOB.indexOf(16), SIZE = 66;

interface Step {
  seed: number;
  errors: number[];
  best: number;
}

export default defineDemo({
  initial: {},
  text: {
    it: {
      ...words.it, seed: "Seme {seed}",
      say: "Seme {seed}: la curva è più bassa con {best} intervalli, {n} su 66. Con 16 intervalli gli errori sono {fixed} su 66, il {share}%.",
      sayFixed: "Seme {seed}: la curva è più bassa proprio con 16 intervalli: {fixed} su 66, il {share}%.",
      so: "Con 16 intervalli, finora: dal {low}% al {high}%",
    },
    en: {
      ...words.en, seed: "Seed {seed}",
      say: "Seed {seed}: the curve is lowest at {best} intervals, {n} out of 66. With 16 intervals the errors are {fixed} out of 66, or {share}%.",
      sayFixed: "Seed {seed}: the curve is lowest right at 16 intervals: {fixed} out of 66, or {share}%.",
      so: "With 16 intervals, so far: from {low}% to {high}%",
    },
  },
  steps: {
    *run(): Generator<Step> {
      for (let seed = 1; seed <= DRAWS; seed++) {
        const { training, validation } = split(seed), errors = KNOB.map((m) => errorShare(validation, learn(training, m)));
        yield { seed, errors, best: lowest(KNOB, errors) };
      }
    },
    interval: 1800,
  },
  mount(root, context) {
    const { stepper, t } = context, figures = createFigures();
    const follow = followSteps(context);
    let progress = 1;
    /** From the draw before to this one, the curve bends into its new shape. */
    const shape = () => stepper.current.errors.map((error, i) => {
      const before = progress < 1 && stepper.index ? stepper.at(stepper.index - 1)!.errors[i] : error;
      return before + (error - before) * progress;
    });
    const until = () => Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!);
    const curves = createCurves(context, {
      height: () => Math.min(260, Math.max(180, context.room() - 320)),
      series: () => [
        ...until().slice(0, -1).map(({ errors }) => ({ errors, shape: "square" as const, line: "thin" as const, marks: false })),
        { errors: shape(), shape: "square" as const },
      ],
      best: () => (progress < 1 ? null : { at: KNOB.indexOf(stepper.current.best), error: Math.min(...stepper.current.errors) }),
    });
    root.append(curves.canvas, figures.element);
    return () => {
      const fixed = until().map(({ errors }) => errors[NOTCH]);
      figures.write({ strong: t("seed", { seed: stepper.current.seed }) }, t("so", { low: percent(context, Math.min(...fixed)), high: percent(context, Math.max(...fixed)) }));
      follow((now) => {
        progress = now;
        curves.plot.redraw();
      });
    };
  },
  say(context) {
    const { stepper, t } = context, { seed, errors, best } = stepper.current;
    return t(best === 16 ? "sayFixed" : "say", { seed, best, n: Math.round(Math.min(...errors) * SIZE), fixed: Math.round(errors[NOTCH] * SIZE), share: percent(context, errors[NOTCH]) });
  },
});
