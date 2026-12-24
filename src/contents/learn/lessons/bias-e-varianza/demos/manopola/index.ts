// The pieces of the error at every notch of the knob, averaged over the whole day: the bias goes down, the variance up.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createKey } from "@/scripts/learn/kit/strip";
import { KNOB, NOISE, TRUTH } from "../../days";
import { pieces } from "../../model";
import { createPieces, followSteps, tall, words, type Curve } from "../../view";

export default defineDemo({
  initial: { show: "pieces" },
  text: {
    it: { ...words.it, show: "Curve", onlyPieces: "I pezzi", training: "Anche l’addestramento", trainingLine: "errore di addestramento", say: "{m}. Bias al quadrato {bias2}, varianza {variance}, rumore {noise}: in tutto {error}.", trained: "Sulle misure già viste: {training}.", single: "1 intervallo", many: "{n} intervalli" },
    en: { ...words.en, show: "Curves", onlyPieces: "The pieces", training: "Training error too", trainingLine: "training error", say: "{m}. Bias squared {bias2}, variance {variance}, noise {noise}: {error} in total.", trained: "On the measures already seen: {training}.", single: "1 interval", many: "{n} intervals" },
  },
  steps: {
    *run() {
      for (const m of KNOB) yield { m, ...pieces(TRUTH, m, NOISE) };
    },
    inputs: [],
    interval: 1600,
  },
  mount(root, context) {
    const { store, stepper, t } = context, follow = followSteps(context);
    let progress = 1;
    const until = (key: "bias2" | "variance" | "error" | "training") => Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)![key]);
    const chart = createPieces(context, {
      noise: NOISE * NOISE, most: 24, now: () => stepper.index, height: () => tall(context, 290, 210, 360), progress: () => progress,
      curves: (): Curve[] => [
        ...(store.get().show === "training" ? [{ values: until("training"), shape: "cross", line: "thin" } as const] : []),
        { values: until("bias2"), shape: "ring", line: "dashed", symbol: "bias" },
        { values: until("variance"), shape: "disc", line: "dashed", symbol: "variance" },
        { values: until("error"), shape: "square", line: "full", symbol: "error" },
      ],
    });
    const key = createKey([
      { mark: "ring", text: t("bias2"), strong: true, symbol: "bias" }, { mark: "disc", text: t("variance"), strong: true, symbol: "variance" },
      { mark: "shade", text: t("noise"), strong: true, symbol: "noise" }, { mark: "square", text: t("error"), strong: true, symbol: "error" }, { mark: "cross", text: t("trainingLine"), strong: true },
    ]);
    const show = createChoice(context, "show", { label: t("show"), options: [{ value: "pieces", text: t("onlyPieces") }, { value: "training", text: t("training") }] });
    root.append(key, chart.canvas, show.element);
    return () => {
      show.update();
      (key.lastElementChild as HTMLElement).hidden = store.get().show !== "training";
      follow((now) => {
        progress = now;
        chart.plot.redraw();
      });
    };
  },
  say({ store, stepper, t, number }) {
    const { m, bias2, variance, noise, error, training } = stepper.current;
    const step = t("say", { m: m === 1 ? t("single") : t("many", { n: m }), bias2: number(bias2, 2), variance: number(variance, 2), noise: number(noise), error: number(error, 2) });
    return store.get().show === "training" ? `${step} ${t("trained", { training: number(training, 2) })}` : step;
  },
});
