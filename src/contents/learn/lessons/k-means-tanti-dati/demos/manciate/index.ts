// Mini-batch k-means on the city: a handful of deliveries, and the depots have moved already.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { byHandfuls, cityOf, LOOKS, TOWN } from "../../scenes";
import { DELIVERIES, QUARTERS } from "../../samples";
import { big, createMap, on, tall } from "../../view";

/** So many deliveries are enough to see the quarters. */
const SHOWN = 1500;

export default defineDemo({
  initial: { draw: 3 },
  text: {
    it: {
      draw: "Sorteggio", start: "Venti depositi, messi su venti consegne estratte a caso. Totale {total}. Nessuna distanza misurata.",
      say: "Manciata {n}: {read} consegne lette, {distances} distanze. Totale {total}.",
    },
    en: {
      draw: "Draw", start: "Twenty depots, put on twenty deliveries drawn at random. Total {total}. No distance measured.",
      say: "Handful {n}: {read} deliveries read, {distances} distances. Total {total}.",
    },
  },
  steps: { run: ({ draw }) => byHandfuls(draw), interval: 1100 },
  mount(root, context) {
    const { stepper, t } = context, { points } = cityOf(TOWN), few = points.slice(0, SHOWN).map(on);
    const { canvas, plot } = createMap(context, {
      low: -1, high: 11, height: () => tall(context, 170, 220, 420),
      paint(plot) {
        const { centres, handful } = stepper.current;
        plot.points(few, { size: 1.5, packed: true, quiet: true });
        plot.points(handful.map((i) => on(points[i])), { size: 6, packed: true });
        plot.points(centres.map(on), { shape: "frame", size: 15 });
      },
    });
    const draw = createSlider(context, "draw", { label: t("draw"), min: 1, max: 10 });
    root.append(canvas, draw.element);
    return () => {
      draw.update();
      plot.redraw();
    };
  },
  say({ stepper, t, locale }) {
    const { read, total } = stepper.current, said = { total: big(total, locale) };
    if (!stepper.index) return t("start", said);
    return t("say", { ...said, n: LOOKS[stepper.index - 1], read: big(Math.min(read, DELIVERIES), locale), distances: big(read * QUARTERS, locale) });
  },
});
