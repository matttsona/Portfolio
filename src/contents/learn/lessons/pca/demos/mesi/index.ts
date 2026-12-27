// Two numbers make a year: the cities by their two scores, a square to move among them, and the twelve months it stands
// for, beside those of the nearest city.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { createPlot } from "@/scripts/learn/kit/plot";
import { back, CITIES, SCORES, YEAR } from "../../samples";
import { drawing, months, tall, yearOf } from "../../view";

const P = { min: -75, max: 48 }, Q = { min: -40, max: 32 }, LOW = -35, HIGH = 45;
const dots = SCORES.map(([x, y]) => ({ x, y }));
const nearest = (p: number, q: number) => dots.reduce((best, { x, y }, i) => (Math.hypot(x - p, y - q) < Math.hypot(dots[best].x - p, dots[best].y - q) ? i : best), 0);
const held = (value: number, { min, max }: { min: number; max: number }) => Math.max(min, Math.min(max, Math.round(value)));

export default defineDemo({
  initial: { p: 0, q: 0 },
  text: {
    it: { p: "Primo", q: "Secondo", first: "primo punteggio", second: "secondo punteggio", degrees: "°C, mese per mese", say: "Punteggi {p} e {q}: gennaio {january} °C, luglio {july} °C. La città più vicina è {city}." },
    en: { p: "First", q: "Second", first: "first score", second: "second score", degrees: "°C, month by month", say: "Scores {p} and {q}: January {january} °C, July {july} °C. The nearest city is {city}." },
  },
  mount(root, context) {
    const { store, t, number, locale, signal } = context, [map, year] = [drawing(), drawing()];
    const plots = [
      createPlot(map, {
        x: { ...P, step: 20, label: t("first") }, y: { ...Q, step: 20, label: t("second") }, padding: { top: 22, right: 10, bottom: 42, left: 30 }, height: () => (innerWidth < 768 ? 190 : tall(context, 420, 200, 280)),
        paint(plot) {
          const { p, q } = store.get(), i = nearest(p, q);
          plot.axes();
          plot.points(dots, { size: 5, packed: true });
          plot.highlight(dots[i], 8);
          plot.points([{ x: p, y: q }], { shape: "square", size: 11 });
        },
      }, context),
      createPlot(year, {
        x: { min: 0.7, max: 12.3, step: 0 }, y: { min: LOW, max: HIGH, step: 20, label: t("degrees") }, padding: { top: 20, right: 10, bottom: 22, left: 30 }, height: () => (innerWidth < 768 ? 150 : 180),
        paint(plot) {
          const { p, q } = store.get();
          plot.axes();
          months(plot, LOW, locale);
          plot.line(yearOf(YEAR[nearest(p, q)]), { dashed: true });
          plot.line(yearOf(back([p, q])));
        },
      }, context),
    ];
    const square = {}, move = ({ x, y }: { x: number; y: number }) => store.set({ p: held(x, P), q: held(y, Q) });
    dragPoint(map, plots[0], {
      grab: (at, touch) => (Math.hypot(at.x - store.get().p, at.y - store.get().q) < (touch ? 11 : 6) ? square : null),
      from: () => ({ x: store.get().p, y: store.get().q }),
      move: (_, to) => move(to),
      place: move,
    }, signal);
    const sliders = [createSlider(context, "p", { label: t("p"), ...P, show: (value) => number(value) }), createSlider(context, "q", { label: t("q"), ...Q, show: (value) => number(value) })];
    root.append(map, year, ...sliders.map(({ element }) => element));
    return () => {
      sliders.forEach(({ update }) => update());
      plots.forEach((plot) => plot.redraw());
    };
  },
  say({ store, t, number, locale }) {
    const { p, q } = store.get(), made = back([p, q]);
    return t("say", { p, q, january: number(made[0], 1), july: number(made[6], 1), city: CITIES[nearest(p, q)][locale] });
  },
  goals: { south: ({ p, q }) => back([p, q])[0] - back([p, q])[6] >= 10 },
});
