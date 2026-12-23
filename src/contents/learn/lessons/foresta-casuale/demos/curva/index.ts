// The forest, a tree more at each step: the errors of its vote on people kept aside, over those of each tree alone.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { draw } from "@/scripts/learn/kit/trees/passengers";
import { counting, forestOf } from "../../forest";
import { createCurve, keyOf, percent, sign, until } from "../../view";

const TREES = 100, FRESH = 261;

export default defineDemo({
  initial: { seed: 1 },
  text: {
    it: {
      slider: "Estrazione numero", vote: "il voto della foresta", alone: "ogni albero da solo", x: "alberi", y: "errori in validazione, %",
      say: "Albero {i}, da solo: {alone} errori su {n}. La foresta di {i} alberi: {errors}, il {share}%. In media un albero da solo ne fa {mean}.", first: "Un albero solo: {alone} errori su {n}, il {share}%.",
    },
    en: {
      slider: "Draw number", vote: "the vote of the forest", alone: "each tree alone", x: "trees", y: "validation errors, %",
      say: "Tree {i}, alone: {alone} errors out of {n}. The forest of {i} trees: {errors}, or {share}%. On average a tree alone makes {mean}.", first: "A single tree: {alone} errors out of {n}, {share}%.",
    },
  },
  steps: {
    run({ seed }) {
      const { training, validation } = draw(seed);
      return counting(training, validation, forestOf(training, 2, seed, `${seed}`), { trees: TREES, maxDepth: Infinity });
    },
    interval: 160,
  },
  mount(root, context) {
    const { stepper, t } = context;
    const { canvas, plot } = createCurve(context, { counts: () => until(stepper), trees: () => TREES, fresh: () => FRESH, alone: true, labels: { x: t("x"), y: t("y") }, height: () => 280 });
    const slider = createSlider(context, "seed", { label: t("slider"), min: 1, max: 20 });
    slider.element.classList.add("inline");
    root.append(keyOf([sign("disc"), t("vote")], [sign("ring"), t("alone")]), canvas, slider.element);
    return () => {
      plot.redraw();
      slider.update();
    };
  },
  say(context) {
    const { stepper, t, number } = context, { alone, errors } = stepper.current, i = stepper.index + 1, mean = until(stepper).reduce((sum, count) => sum + count.alone, 0) / i;
    return t(i === 1 ? "first" : "say", { i, alone, n: FRESH, errors, share: percent(context, errors / FRESH), mean: number(mean, 1) });
  },
});
