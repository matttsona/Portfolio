// The twelve months rebuilt from more and more directions: the year of a city beside the true one, the share of the
// variance held, and how many degrees are lost on the way.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { back, CITIES, gapOf, GAPS, SCORES, shareOf, YEAR } from "../../samples";
import { drawing, months, tall, yearOf } from "../../view";

const LOW = -25, HIGH = 35, ALL = 12, ENOUGH = GAPS.findIndex((gap) => gap < 0.5);
const SHOWN = ["Roma", "Canberra", "Singapore", "Ulan Bator"].map((name) => CITIES.findIndex(({ it }) => it === name));

export default defineDemo({
  initial: { count: 0, city: String(SHOWN[0]) },
  text: {
    it: { degrees: "°C, mese per mese", share: "% della varianza tenuta", count: "Direzioni", city: "Città", say: "{n}: {share}% della varianza. Errore medio: {city} {gap} °C, tutte le città {all} °C.", none: "Nessuna direzione", one: "Una direzione", many: "{n} direzioni" },
    en: { degrees: "°C, month by month", share: "% of the variance held", count: "Directions", city: "City", say: "{n}: {share}% of the variance. Mean error: {city} {gap} °C, all the cities {all} °C.", none: "No direction", one: "One direction", many: "{n} directions" },
  },
  mount(root, context) {
    const { store, t, number, locale } = context, [year, shares] = [drawing(), drawing()];
    const plots = [
      createPlot(year, {
        x: { min: 0.7, max: 12.3, step: 0 }, y: { min: LOW, max: HIGH, step: 20, label: t("degrees") }, padding: { top: 20, right: 10, bottom: 22, left: 30 }, height: () => (innerWidth < 768 ? 180 : tall(context, 420, 180, 260)),
        paint(plot) {
          const { count, city } = store.get();
          plot.axes();
          months(plot, LOW, locale);
          plot.line(yearOf(YEAR[Number(city)]), { dashed: true });
          plot.line(yearOf(back(SCORES[Number(city)], count)));
        },
      }, context),
      createPlot(shares, {
        x: { min: 0, max: ALL, step: 2 }, y: { min: 0, max: 100, step: 50, label: t("share") }, padding: { top: 22, right: 12, bottom: 22, left: 30 }, height: () => (innerWidth < 768 ? 96 : 130),
        paint(plot) {
          const { count } = store.get(), line = GAPS.map((_, x) => ({ x, y: 100 * shareOf(x) }));
          plot.axes();
          plot.line(line, { thin: true });
          plot.points(line, { shape: "ring", size: 7 });
          plot.points([line[count]], { size: 10 });
        },
      }, context),
    ];
    const slider = createSlider(context, "count", { label: t("count"), min: 0, max: ALL, show: (value) => number(value) });
    const choice = createChoice(context, "city", { label: t("city"), options: SHOWN.map((i) => ({ value: String(i), text: CITIES[i][locale] })) });
    root.append(year, choice.element, slider.element, shares);
    return () => {
      slider.update();
      choice.update();
      plots.forEach((plot) => plot.redraw());
    };
  },
  say({ store, t, number, locale }) {
    const { count, city } = store.get(), i = Number(city);
    return t("say", { n: count > 1 ? t("many", { n: count }) : t(count ? "one" : "none"), share: number(100 * shareOf(count), 1), city: CITIES[i][locale], gap: number(gapOf(i, count), 2), all: number(GAPS[count], 2) });
  },
  goals: { enough: ({ count }) => count === ENOUGH },
});
