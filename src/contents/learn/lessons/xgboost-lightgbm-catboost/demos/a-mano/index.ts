// Twelve flats in intervals: fewer cuts to try, and what the best of them loses.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { grouped, GROUPS, MEAN, TWELVE } from "../../samples";
import { createCanvas, createTable, tall } from "../../view";

const points = TWELVE.m2.map((x, i) => ({ x, y: TWELVE.rent[i] })), most = GROUPS.length - 1, top = grouped(12).best.gain;

export default defineDemo({
  initial: { at: 0 },
  text: {
    it: {
      m2: "metri quadrati", rent: "affitto (centinaia di $)", groups: "Intervalli", table: "Le somme di ogni intervallo", interval: "Intervallo", flats: "Case", sum: "Somma dei residui", mean: "media",
      one: "2 intervalli: 1 taglio da provare, a {cut} m². Guadagno {gain}.",
      say: "{groups} intervalli: {cuts} tagli da provare. Il migliore è a {cut} m², con guadagno {gain}.",
      all: "12 intervalli, uno per casa: {cuts} tagli, cioè tutti. Il migliore è a {cut} m², con guadagno {gain}.",
    },
    en: {
      m2: "square metres", rent: "rent (hundreds of $)", groups: "Intervals", table: "The sums of each interval", interval: "Interval", flats: "Flats", sum: "Sum of residuals", mean: "mean",
      one: "2 intervals: 1 cut to try, at {cut} m². Gain {gain}.",
      say: "{groups} intervals: {cuts} cuts to try. The best is at {cut} m², with a gain of {gain}.",
      all: "12 intervals, one for each flat: {cuts} cuts, which is all of them. The best is at {cut} m², with a gain of {gain}.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = createCanvas();
    const plot = createPlot(canvas, {
      x: { min: 36, max: 122, step: 20, label: t("m2") }, y: { min: 4, max: 22, step: 4, label: t("rent") }, height: () => tall(context, 260, 200, 300),
      paint(plot) {
        const { cuts, cut } = grouped(GROUPS[store.get().at]);
        plot.axes();
        plot.line([{ x: 36, y: MEAN }, { x: 122, y: MEAN }], { dashed: true, thin: true });
        for (const x of cuts) plot.line([{ x, y: 4 }, { x, y: 22 }], { thin: x !== cut, dashed: x !== cut });
        plot.points(points, { size: 10 });
      },
    }, context);
    const slider = createSlider(context, "at", { label: t("groups"), min: 0, max: most, show: (at) => String(GROUPS[at]) });
    const table = createTable(t("table"), [t("interval"), t("flats"), t("sum")]);
    root.append(slider.element, canvas);
    context.more.append(table.element);
    return () => {
      const groups = GROUPS[store.get().at], { sum, count } = grouped(groups), each = 12 / groups;
      slider.update();
      plot.redraw();
      table.update(Array.from({ length: groups }, (_, i) => [
        each === 1 ? `${TWELVE.m2[i]} m²` : `${TWELVE.m2[i * each]}–${TWELVE.m2[(i + 1) * each - 1]} m²`, number(count[i]), number(sum[i]),
      ]));
    };
  },
  say({ store, t, number }) {
    const groups = GROUPS[store.get().at], { cuts, cut, best } = grouped(groups);
    return t(groups === 2 ? "one" : groups === 12 ? "all" : "say", { groups, cuts: cuts.length, cut, gain: number(best.gain, 1) });
  },
  goals: { fewest: ({ at }) => at === GROUPS.findIndex((groups) => grouped(groups).best.gain > top - 1e-9) },
});
