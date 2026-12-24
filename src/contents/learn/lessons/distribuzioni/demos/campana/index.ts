// How many values are within one, two, three standard deviations, against the share the bell curve would have.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { bellAt, bellShare } from "../../model";
import { bins, FACTS, FARES, FLIPPERS, within } from "../../samples";
import { createHistogram, tall, words } from "../../view";

const SETS = {
  flippers: { bins: bins(FLIPPERS, 170, 212, 3), all: FLIPPERS.length, wide: 3, from: 166, to: 214, most: 34, label: "mm", count: "penguins" },
  fares: { bins: bins(FARES, 0, 520, 10), all: FARES.length, wide: 10, from: -130, to: 520, most: 540, label: "pounds", count: "passengers" },
} as const;
type SetName = keyof typeof SETS;

export default defineDemo({
  initial: { set: "flippers", k: 1 },
  text: {
    it: { ...words.it, far: "Deviazioni dalla media", say: "Da {low} a {high}: {real}% dei valori veri. La campana ne prevede {bell}%." },
    en: { ...words.en, far: "Deviations from the mean", say: "From {low} to {high}: {real}% of the real values. The bell curve expects {bell}%." },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const state = () => {
      const { set, k } = store.get(), name = set as SetName;
      return { set: SETS[name], ...FACTS[name], k };
    };
    const { canvas, plot } = createHistogram(context, {
      now() {
        const { set } = state();
        return { bins: set.bins, from: set.from, to: set.to, most: set.most, label: t(set.label), count: t(set.count) };
      },
      lit() {
        const { center, spread, k } = state();
        return [center - k * spread, center + k * spread];
      },
      height: () => tall(context, 330, 200, 320),
      over(plot, top) {
        const { set, center, spread, k } = state();
        plot.line(Array.from({ length: 161 }, (_, i) => set.from + ((set.to - set.from) * i) / 160).map((x) => ({ x, y: bellAt(x, center, spread) * set.all * set.wide })), { dashed: true });
        for (const x of [center - k * spread, center + k * spread]) if (x > set.from && x < set.to) plot.line([{ x, y: 0 }, { x, y: top }], { thin: true });
        plot.text(t("mean"), { x: center, y: top }, { dy: -4 });
      },
    });
    const choice = createChoice(context, "set", { label: t("data"), options: (["flippers", "fares"] as const).map((value) => ({ value, text: t(value) })) });
    const slider = createSlider(context, "k", { label: t("far"), min: 0.5, max: 3, step: 0.5, show: (k) => `± ${number(k)}` });
    root.append(choice.element, slider.element, canvas);
    return () => {
      choice.update();
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { set, k } = store.get(), name = set as SetName, { center, spread } = FACTS[name];
    return t("say", { low: number(center - k * spread, 1), high: number(center + k * spread, 1), real: number(100 * within(name, k), 1), bell: number(100 * bellShare(k), 1) });
  },
  goals: { most: ({ set, k }) => set === "flippers" && k === 2 },
});
