// Plants by the water they get: no single cut separates those that grew. With the square as a second column a straight
// line does it, and among the plants on their line, drawn below the curve, it cuts twice.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { cuts, GREW, MOST_WATER, WATER, wrongPlants } from "../../samples";
import { drawing, groups, tall } from "../../view";

const TOP = 52, DOWN = -9, across = Array.from({ length: 76 }, (_, i) => i / 10);

export default defineDemo({
  initial: { slope: 0, height: 15 },
  text: {
    it: {
      water: "acqua, litri a settimana", square: "acqua al quadrato", slope: "Pendenza", height: "Altezza",
      none: "La riga non taglia mai la curva.", one: "Un taglio solo, a {a} litri.", two: "Due tagli, a {a} e {b} litri.", clean: "Nessuno sbaglio sulle 12 piante.", single: "Uno sbaglio sulle 12 piante.", wrong: "{n} sbagli sulle 12 piante.",
    },
    en: {
      water: "water, litres a week", square: "water squared", slope: "Slope", height: "Height",
      none: "The line never cuts the curve.", one: "A single cut, at {a} litres.", two: "Two cuts, at {a} and {b} litres.", clean: "No mistakes on the 12 plants.", single: "One mistake on the 12 plants.", wrong: "{n} mistakes on the 12 plants.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: 0, max: MOST_WATER, step: 1, label: t("water") }, y: { min: 2 * DOWN, max: TOP, step: 20, label: t("square") }, padding: { top: 24, right: 12, bottom: 46, left: 28 }, height: () => tall(context, 260),
      paint(plot) {
        const { slope, height } = store.get(), at = (x: number) => ({ x, y: slope * x + height }), found = cuts(slope, height);
        plot.axes();
        // Among the plants on their line, the stretches where the answer is "it grows".
        const ends = [0, ...found, MOST_WATER];
        for (let i = 0; i + 1 < ends.length; i++) {
          const middle = (ends[i] + ends[i + 1]) / 2;
          if (middle ** 2 < at(middle).y) plot.region({ x0: ends[i], x1: ends[i + 1], y0: DOWN - 4, y1: DOWN + 4 }, { level: 0.3 });
        }
        for (const x of found) plot.line([{ x, y: DOWN - 4 }, at(x)], { dashed: true, thin: true });
        plot.line(across.map((x) => ({ x, y: x ** 2 })).filter(({ y }) => y <= TOP), { thin: true });
        // (The line, only where it is inside the drawing.)
        const inside = [0, MOST_WATER, ...(slope ? [-height / slope, (TOP - height) / slope] : [])].filter((x) => x >= 0 && x <= MOST_WATER && at(x).y > -1e-9 && at(x).y < TOP + 1e-9).sort((a, b) => a - b);
        if (inside.length > 1) plot.line([at(inside[0]), at(inside.at(-1)!)]);
        groups(plot, WATER.map((x) => ({ x, y: DOWN })), GREW, 9);
        groups(plot, WATER.map((x) => ({ x, y: x ** 2 })), GREW, 10);
      },
    }, context);
    const sliders = [
      createSlider(context, "slope", { label: t("slope"), min: 0, max: 10, step: 0.5, show: (value) => number(value, 1) }),
      createSlider(context, "height", { label: t("height"), min: -20, max: 40, step: 1, show: (value) => number(value, 0) }),
    ];
    root.append(canvas, ...sliders.map(({ element }) => element));
    return () => {
      sliders.forEach(({ update }) => update());
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { slope, height } = store.get(), [a, b] = cuts(slope, height), wrong = wrongPlants(slope, height);
    const cut = a === undefined ? t("none") : b === undefined ? t("one", { a: number(a, 2) }) : t("two", { a: number(a, 2), b: number(b, 2) });
    return `${cut} ${wrong > 1 ? t("wrong", { n: wrong }) : t(wrong ? "single" : "clean")}`;
  },
  goals: { apart: ({ slope, height }) => wrongPlants(slope, height) === 0 },
});
