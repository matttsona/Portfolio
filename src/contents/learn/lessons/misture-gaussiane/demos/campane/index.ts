// Two bells to place by hand under the bars of the 342 flippers.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { score } from "../../model";
import { FLIPPERS } from "../../penguins";
import { beside, createBars, isWide, share } from "../../view";

type State = Readonly<{ one: number; two: number; spread: number }>;
export const bellsOf = ({ one, two, spread }: State) => [one, two].map((mean) => ({ weight: 0.5, mean, spread }));
export const scoreOf = (state: State) => score(FLIPPERS, bellsOf(state));

export default defineDemo({
  initial: { one: 180, two: 225, spread: 10 },
  text: {
    it: { axis: "pinna, mm", one: "Media della prima (linea intera)", two: "Media della seconda (tratteggiata)", spread: "Larghezza, mm", say: "Verosimiglianza media: {score}. Più è alta, meglio le due campane spiegano le misure." },
    en: { axis: "flipper, mm", one: "Mean of the first (solid line)", two: "Mean of the second (dashed)", spread: "Width, mm", say: "Mean likelihood: {score}. The higher it is, the better the two bells explain the measures." },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createBars(context, { bells: () => bellsOf(store.get()), label: t("axis"), height: () => share(context, isWide() ? 260 : 340, 180, 340) });
    const one = createSlider(context, "one", { label: t("one"), min: 172, max: 231 }), two = createSlider(context, "two", { label: t("two"), min: 172, max: 231 }), spread = createSlider(context, "spread", { label: t("spread"), min: 3, max: 20 });
    root.append(canvas, beside("knobs", one.element, two.element, spread.element));
    return () => {
      for (const slider of [one, two, spread]) slider.update();
      plot.redraw();
    };
  },
  say: ({ store, t, number }) => t("say", { score: number(scoreOf(store.get()), 2) }),
  goals: { good: (state) => scoreOf(state) > -4 },
});
