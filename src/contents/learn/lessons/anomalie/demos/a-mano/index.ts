// Ten payments on a line, some of them odd, and two rulers: standard deviations from the mean, typical distances from the
// median. The band is what a ruler lets through.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { pile } from "@/scripts/learn/kit/swarm";
import { mean, median, spread, steps, usual } from "../../model";
import { mixed, RULES } from "../../samples";
import { drawing } from "../../view";

type State = { usual: number[]; odd: number; many: number; ruler: string };
const MOST = 104, ROWS = 6;
const judge = ({ usual, odd, many, ruler }: Readonly<State>) => {
  const values = mixed(usual, odd, many), byMean = ruler === "mean";
  const middle = byMean ? mean(values) : median(values);
  const wide = byMean ? spread(values) : median(values.map((value) => Math.abs(value - middle)));
  const far = byMean ? Math.abs(odd - middle) / wide : steps(odd, values);
  return { values, middle, wide, far, alarm: far > RULES[byMean ? "mean" : "median"] };
};

export default defineDemo({
  initial: { usual, odd: 60, many: 1, ruler: "mean" } as State,
  accepts: (state) => state.usual.length === 9 && [1, 2, 3, 4, 5].every((many) => ["mean", "median"].every((ruler) => judge({ ...state, many, ruler }).wide > 0)),
  text: {
    it: {
      euros: "euro", odd: "Strano", many: "Quanti", ruler: "Metro", mean: "media", median: "mediana",
      byMean: "Media {middle} €, deviazione standard {wide} €. {odd} € sta a {far} deviazioni: {alarm}.", byMedian: "Mediana {middle} €, distanza tipica {wide} €. {odd} € sta a {far} distanze tipiche: {alarm}.", yes: "allarme", no: "nessun allarme",
    },
    en: {
      euros: "euros", odd: "Odd one", many: "How many", ruler: "Ruler", mean: "mean", median: "median",
      byMean: "Mean €{middle}, standard deviation €{wide}. €{odd} is {far} deviations away: {alarm}.", byMedian: "Median €{middle}, typical distance €{wide}. €{odd} is {far} typical distances away: {alarm}.", yes: "alarm", no: "no alarm",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: 0, max: MOST, step: 20, label: t("euros") }, y: { min: 0, max: ROWS, step: 0 }, padding: { top: 10, right: 12, bottom: 42, left: 12 }, height: () => 170,
      paint(plot) {
        const state = store.get(), { values, middle, wide } = judge(state), reach = wide * RULES[state.ruler as keyof typeof RULES];
        plot.region({ x0: Math.max(0, middle - reach), x1: Math.min(MOST, middle + reach) }, { level: 0.2 });
        plot.axes();
        plot.line([{ x: middle, y: 0 }, { x: middle, y: ROWS }], { dashed: true });
        const rows = pile(values, 2.6), points = values.map((x, i) => ({ x, y: rows[i] + 0.6 }));
        plot.points(points.slice(0, -state.many), { shape: "ring", size: 9 });
        plot.points(points.slice(-state.many), { shape: "square", size: 10 });
      },
    }, context);
    const choice = createChoice(context, "ruler", { label: t("ruler"), options: ["mean", "median"].map((value) => ({ value, text: t(value as "mean") })) });
    const sliders = [createSlider(context, "odd", { label: t("odd"), min: 15, max: 100, show: (value) => `${number(value)} €` }), createSlider(context, "many", { label: t("many"), min: 1, max: 5, show: (value) => number(value) })];
    root.append(canvas, choice.element, ...sliders.map(({ element }) => element));
    return () => {
      choice.update();
      sliders.forEach(({ update }) => update());
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const state = store.get(), { middle, wide, far, alarm } = judge(state);
    return t(state.ruler === "mean" ? "byMean" : "byMedian", { middle: number(middle, 1), wide: number(wide, 1), odd: state.odd, far: number(far, 2), alarm: t(alarm ? "yes" : "no") });
  },
  goals: { broken: (state) => state.ruler === "median" && state.odd >= 60 && !judge(state).alarm },
});
