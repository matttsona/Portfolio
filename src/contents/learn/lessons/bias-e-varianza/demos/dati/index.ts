// More measures in each half hour: the variance falls, the bias stays, and the best notch moves to the right.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createKey } from "@/scripts/learn/kit/strip";
import { bestNotch, COUNT, KNOB, NOISE, REPEATS, withRepeats } from "../../days";
import { createPieces, tall, words } from "../../view";

/** From three intervals on: before, the bias is off the drawing. */
const FROM = 2;

export default defineDemo({
  initial: { more: 0 },
  text: {
    it: { ...words.it, slider: "Misure", say: "{n} misure, {each} ogni mezz’ora. L’errore più basso è {error}, con {m} intervalli: bias al quadrato {bias2}, varianza {variance}, rumore {noise}.", one: "una", many: "{n}" },
    en: { ...words.en, slider: "Measures", say: "{n} measures, {each} each half hour. The lowest error is {error}, with {m} intervals: bias squared {bias2}, variance {variance}, noise {noise}.", one: "one", many: "{n}" },
  },
  mount(root, context) {
    const { store, t, number } = context, all = () => KNOB.slice(FROM).map((m) => withRepeats(m, REPEATS[store.get().more]));
    const chart = createPieces(context, {
      noise: NOISE * NOISE, most: 10, from: FROM, now: () => KNOB.indexOf(bestNotch(REPEATS[store.get().more])) - FROM, height: () => tall(context, 260, 210, 340),
      curves: () => [
        { values: all().map((p) => p.bias2), shape: "ring", line: "dashed" },
        { values: all().map((p) => p.variance), shape: "disc", line: "dashed" },
        { values: all().map((p) => p.error), shape: "square", line: "full" },
      ],
    });
    const slider = createSlider(context, "more", { label: t("slider"), min: 0, max: REPEATS.length - 1, show: (i) => number(COUNT * REPEATS[i]) });
    root.append(createKey([{ mark: "ring", text: t("bias2"), strong: true }, { mark: "disc", text: t("variance"), strong: true }, { mark: "shade", text: t("noise"), strong: true }, { mark: "square", text: t("error"), strong: true }]), chart.canvas, slider.element);
    return () => {
      slider.update();
      chart.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const each = REPEATS[store.get().more], m = bestNotch(each), { bias2, variance, noise, error } = withRepeats(m, each);
    return t("say", { n: COUNT * each, each: each === 1 ? t("one") : t("many", { n: each }), m, bias2: number(bias2, 2), variance: number(variance, 2), noise: number(noise), error: number(error, 2) });
  },
  goals: { moved: ({ more }) => bestNotch(REPEATS[more]) > 12 && REPEATS[more] === REPEATS.find((each) => bestNotch(each) > 12) },
});
