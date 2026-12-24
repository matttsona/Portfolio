// One question, twenty days: what does the model answer for this hour? How far the mean of the answers is from the
// truth is the bias, how scattered they are is the variance.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { DAYS, KNOB, truthAt, twenty } from "../../days";
import { split } from "../../model";
import { createTarget, followSteps, tall, words } from "../../view";

export default defineDemo({
  initial: { notch: 1, hour: "15" },
  text: {
    it: { ...words.it, which: "Ora", h15: "Le 15", h3: "Le 3 di notte", say: "Giornata {n}: risponde {answer}. Finora la media è {center}, la temperatura vera {truth}. Bias {bias}, varianza {variance}.", end: "Bias al quadrato più varianza: {square} + {variance} {=error}." },
    en: { ...words.en, which: "Hour", h15: "3 in the afternoon", h3: "3 at night", say: "Day {n}: it answers {answer}. So far the mean is {center}, the true temperature {truth}. Bias {bias}, variance {variance}.", end: "Bias squared plus variance: {square} + {variance} {=error}." },
  },
  steps: {
    *run({ notch, hour }) {
      const all = twenty(Number(hour), KNOB[notch]);
      for (let n = 1; n <= DAYS; n++) yield { answers: all.slice(0, n), ...split(all.slice(0, n), truthAt(Number(hour))) };
    },
    interval: 650,
  },
  mount(root, context) {
    const { store, stepper, t, number } = context, follow = followSteps(context);
    let progress = 1;
    const target = createTarget(context, {
      answers: () => stepper.current.answers, truth: () => truthAt(Number(store.get().hour)), now: () => stepper.index, rows: () => DAYS,
      range: () => (store.get().hour === "15" ? { min: 12, max: 26 } : { min: 2, max: 16 }), height: () => tall(context, 240, 220, 360), progress: () => progress,
    });
    const knob = createSlider(context, "notch", { label: t("knob"), min: 0, max: KNOB.length - 1, show: (i) => number(KNOB[i]) });
    const hour = createChoice(context, "hour", { label: t("which"), options: [{ value: "15", text: t("h15") }, { value: "3", text: t("h3") }] });
    root.append(target.canvas, knob.element, hour.element);
    return () => {
      knob.update();
      hour.update();
      follow((now) => {
        progress = now;
        target.plot.redraw();
      });
    };
  },
  say({ store, stepper, t, number }) {
    const { answers, center, bias, variance } = stepper.current, two = (value: number) => Number(value.toFixed(2));
    const step = t("say", { n: answers.length, answer: number(answers.at(-1)!, 1), center: number(center, 1), truth: number(truthAt(Number(store.get().hour)), 1), bias: number(bias, 2), variance: number(variance, 2) });
    return stepper.done ? `${step} ${t("end", { square: number(bias * bias, 2), variance: number(variance, 2), error: two(two(bias * bias) + two(variance)) })}` : step;
  },
  goals: {
    /** Bias² and variance together under 0.6. */
    least: ({ notch, hour }) => split(twenty(Number(hour), KNOB[notch]), truthAt(Number(hour))).error < 0.6,
  },
});
