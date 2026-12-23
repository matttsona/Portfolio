// The five rounds at every notch of the knob: five errors and their mean, and the lowest mean so far.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createKey } from "@/scripts/learn/kit/strip";
import { crossValidate, mean } from "../../model";
import { KNOB, rest, SEED } from "../../penguins";
import { createCurves, followSteps, percent, words } from "../../view";

interface Step {
  m: number;
  errors: number[];
  mean: number;
  /** The notch with the lowest mean so far. */
  best: number;
}

export default defineDemo({
  initial: {},
  text: {
    it: {
      ...words.it, rounds: "un giro", means: "media dei 5 giri", oneWide: "1 intervallo", many: "{n} intervalli",
      say: "{m}. I cinque giri: {list}. Media {mean}%. {verdict}", first: "È la prima.", better: "È la più bassa finora.", worse: "La più bassa resta quella di {best} intervalli.",
    },
    en: {
      ...words.en, rounds: "one round", means: "mean of the 5 rounds", oneWide: "1 interval", many: "{n} intervals",
      say: "{m}. The five rounds: {list}. Mean {mean}%. {verdict}", first: "It is the first.", better: "The lowest so far.", worse: "The lowest is still that of {best} intervals.",
    },
  },
  steps: {
    *run(): Generator<Step> {
      let best = { notch: -1, mean: Infinity };
      for (const [notch, m] of KNOB.entries()) {
        const errors = [...crossValidate(rest, m, 5, SEED)].map(({ error }) => error), now = mean(errors);
        if (now < best.mean) best = { notch, mean: now };
        yield { m, errors, mean: now, best: best.notch };
      }
    },
    interval: 2200,
  },
  mount(root, context) {
    const { stepper, t } = context;
    const until = () => Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!);
    const follow = followSteps(context);
    let progress = 1;
    const curves = createCurves(context, {
      progress: () => progress,
      height: () => 280,
      now: () => stepper.index,
      series: () => [
        ...[0, 1, 2, 3, 4].map((j) => ({ errors: until().map(({ errors }) => errors[j]), shape: "cross" as const, line: "none" as const, symbol: "e" })),
        { errors: until().map(({ mean }) => mean), shape: "square" as const, symbol: "cv" },
      ],
      best: () => (progress < 1 ? null : { at: stepper.current.best, error: stepper.at(stepper.current.best)!.mean }),
    });
    root.append(createKey([{ mark: "cross", text: t("rounds"), symbol: "e" }, { mark: "square", text: t("means"), strong: true, symbol: "cv" }]), curves.canvas);
    return () => follow((now) => {
      progress = now;
      curves.plot.redraw();
    });
  },
  say(context) {
    const { stepper, t } = context, { m, errors, mean, best } = stepper.current;
    return t("say", {
      m: m === 1 ? t("oneWide") : t("many", { n: m }), list: errors.map((error) => `${percent(context, error)}%`).join(context.locale === "it" ? "; " : ", "), mean: percent(context, mean),
      verdict: stepper.index === 0 ? t("first") : best === stepper.index ? t("better") : t("worse", { best: KNOB[best] }),
    });
  },
});
