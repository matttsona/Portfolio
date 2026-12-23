// The code's own demo: the reader's settings, in the panel or here, and the errors of the forest that grows with them.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { counting, forestOf, parts, type Count } from "../../forest";
import { maxDepth, seed, tried, trees } from "../../model";
import { createCurve, element, keyOf, percent, sign, until } from "../../view";

interface State {
  trees: number;
  tried: number;
  maxDepth: number;
  seed: number;
}
const run = (state: Readonly<State>) => counting(parts.training, parts.validation, forestOf(parts.training, state.tried, state.seed), state);
/** Opened on the result; the reader can go back to the first tree. */
const opened = new WeakSet<object>();

export default defineDemo({
  initial: { trees, tried, maxDepth, seed } as State,
  text: {
    it: {
      vote: "validazione", out: "out-of-bag", x: "alberi", y: "errori, %", tried: "Caratteristiche", depth: "Domande in fila",
      say: "{i} alberi. Errori in validazione: {errors} su {n}, il {share}%. Errori out-of-bag: {o} su {judged}, il {outShare}%.",
    },
    en: {
      vote: "validation", out: "out-of-bag", x: "trees", y: "errors, %", tried: "Features", depth: "Questions in a row",
      say: "Trees: {i}. Validation errors: {errors} out of {n}, {share}%. Out-of-bag errors: {o} out of {judged}, {outShare}%.",
    },
  },
  steps: { run, interval: 160 },
  mount(root, context) {
    const { store, stepper, t } = context;
    if (!opened.has(stepper)) {
      opened.add(stepper);
      stepper.seek(Infinity);
    }
    const { canvas, plot } = createCurve(context, { counts: () => until(stepper), trees: () => store.get().trees, fresh: () => parts.validation.length, out: true, labels: { x: t("x"), y: t("y") } });
    const sliders = [createSlider(context, "tried", { label: t("tried"), min: 1, max: 4 }), createSlider(context, "maxDepth", { label: t("depth"), min: 1, max: 30 })];
    for (const { element } of sliders) element.classList.add("inline");
    root.append(keyOf([sign("disc"), t("vote")], [sign("frame"), t("out")]), canvas, element("div", "", ...sliders.map(({ element }) => element)));
    return () => {
      plot.redraw();
      for (const slider of sliders) slider.update();
    };
  },
  say(context) {
    const { stepper, t } = context, { errors, out, judged } = stepper.current, n = parts.validation.length;
    return t("say", { i: stepper.index + 1, errors, n, share: percent(context, errors / n), o: out, judged, outShare: percent(context, out / judged) });
  },
  goals: {
    limit(state) {
      let last: Count | undefined;
      for (last of run(state));
      return last!.judged === parts.training.length && last!.out < 120;
    },
  },
});
