// The 263 passengers without an age, given one in four ways: the spike it makes, and what happens to the spread.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { AGES, bins, facts, type Fill, filled, FILLS } from "../../samples";
import { createHistogram, tall } from "../../view";

const STATES = Object.fromEntries(FILLS.map((fill) => {
  const ages = filled(fill), columns = bins(ages, 2), tallest = columns.reduce((a, b) => (b.count > a.count ? b : a));
  return [fill, { count: ages.length, ...facts(ages), columns, tallest }];
})) as Record<Fill, ReturnType<typeof facts> & { count: number; columns: ReturnType<typeof bins>; tallest: ReturnType<typeof bins>[number] }>;
const KNOWN = bins(AGES, 2);

export default defineDemo({
  initial: { fill: "drop" },
  text: {
    it: { fill: "Chi non ha l’età", drop: "Si toglie", mean: "Media", median: "Mediana", group: "Mediana del gruppo", x: "età, anni", y: "passeggeri", say: "{count} passeggeri. Età media {mean}, deviazione standard {spread}. La colonna più alta, da {from} a {to} anni, ne ha {tallest}." },
    en: { fill: "Whoever has no age", drop: "Dropped", mean: "Mean", median: "Median", group: "Group’s median", x: "age, years", y: "passengers", say: "{count} passengers. Mean age {mean}, standard deviation {spread}. The tallest column, from {from} to {to} years, has {tallest}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createHistogram(context, {
      now: () => ({ all: KNOWN, bins: STATES[store.get().fill as Fill].columns, most: 380, label: t("x"), count: t("y") }),
      height: () => tall(context, 260),
      over(plot) {
        // How far a standard deviation goes, on both sides of the mean.
        const { mean, spread } = STATES[store.get().fill as Fill], y = 350;
        plot.line([{ x: mean - spread, y }, { x: mean + spread, y }]);
        plot.points([{ x: mean, y }], { size: 8 });
        for (const x of [mean - spread, mean + spread]) plot.line([{ x, y: y - 10 }, { x, y: y + 10 }]);
      },
    });
    const fill = createChoice(context, "fill", { label: t("fill"), options: FILLS.map((value) => ({ value, text: t(value) })) });
    fill.element.classList.add("four");
    root.append(fill.element, canvas);
    return () => {
      fill.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { count, mean, spread, tallest } = STATES[store.get().fill as Fill];
    return t("say", { count, mean: number(mean, 1), spread: number(spread, 1), from: tallest.from, to: tallest.to, tallest: tallest.count });
  },
  goals: { kept: ({ fill }) => fill === "group" },
});
