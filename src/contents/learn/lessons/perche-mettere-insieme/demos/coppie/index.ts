// Thirteen pairs of models over many draws of the days: how alike their errors are, and what their average gains.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { createKey } from "@/scripts/learn/kit/strip";
import { gainAt, MODELS, type Pair, PAIRS } from "../../samples";
import { drawing, NAMES, tall } from "../../view";

const curve = Array.from({ length: 101 }, (_, i) => ({ x: i / 100, y: 100 * gainAt(i / 100) }));
const Y = { min: -30, max: 30, step: 10 };
const spreadOf = (pair: Pair, than: string) => (than === "mean" ? pair.onMean : pair.onBest).map((part) => 100 * part);

export default defineDemo({
  initial: { than: "mean", pair: 1 },
  text: {
    it: { than: "Guadagno rispetto", mean: "All’errore medio", best: "Al migliore dei due", pair: "Coppia", x: "somiglianza degli errori", y: "errore tolto dalla media, %", other: "modelli diversi", copy: "due copie", same: "due copie: {name}", say: "{pair}. Somiglianza {alike}. L’errore scende del {gain}%; 8 volte su 10 il guadagno è fra {low}% e {high}%.", worse: "{pair}. Somiglianza {alike}. L’errore sale del {gain}%; 8 volte su 10 il guadagno è fra {low}% e {high}%." },
    en: { than: "Gain compared with", mean: "The mean error", best: "The better of the two", pair: "Pair", x: "likeness of the errors", y: "error taken away by the average, %", other: "different models", copy: "two copies", same: "two copies: {name}", say: "{pair}. Likeness {alike}. The error goes down by {gain}%; 8 times out of 10 the gain is between {low}% and {high}%.", worse: "{pair}. Likeness {alike}. The error goes up by {gain}%; 8 times out of 10 the gain is between {low}% and {high}%." },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: 0, max: 1, step: 0.25, label: t("x") }, y: { ...Y, label: t("y") }, padding: { top: 24, right: 14, bottom: 38, left: 36 }, height: () => tall(context, 300, 200, 330),
      paint(plot) {
        const { than, pair } = store.get(), at = (p: Pair) => ({ x: p.alike[1], y: spreadOf(p, than)[1] });
        plot.axes();
        plot.line([{ x: 0, y: 0 }, { x: 1, y: 0 }], { thin: true });
        plot.line(curve, { dashed: true });
        const now = PAIRS[pair - 1], [low, , high] = spreadOf(now, than);
        plot.line([{ x: now.alike[1], y: Math.max(Y.min, low) }, { x: now.alike[1], y: high }]);
        plot.points(PAIRS.filter(({ a, b }) => a !== b).map(at), { size: 8 });
        plot.points(PAIRS.filter(({ a, b }) => a === b).map(at), { size: 9, shape: "ring" });
        plot.highlight(at(now));
      },
    }, context);
    const choice = createChoice(context, "than", { label: t("than"), options: (["mean", "best"] as const).map((value) => ({ value, text: t(value) })) });
    const slider = createSlider(context, "pair", { label: t("pair"), min: 1, max: PAIRS.length, show: (value) => number(value) });
    root.append(choice.element, createKey([{ mark: "disc", text: t("other"), strong: true }, { mark: "ring", text: t("copy"), strong: true }]), canvas, slider.element);
    return () => {
      choice.update();
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number, locale }) {
    const { than, pair } = store.get(), now = PAIRS[pair - 1], names = [now.a, now.b].map((m) => NAMES[locale][MODELS[m]]), [low, gain, high] = spreadOf(now, than);
    const name = now.a === now.b ? t("same", { name: names[0] }) : names.join(" + ");
    return t(gain < 0 ? "worse" : "say", { pair: name[0].toUpperCase() + name.slice(1), alike: now.alike[1], gain: number(Math.abs(gain), 1), low: number(low, 1), high: number(high, 1) });
  },
  goals: { loses: ({ than, pair }) => than === "best" && spreadOf(PAIRS[pair - 1], than)[1] < -10 },
});
