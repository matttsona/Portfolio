// The code's own demo: numbers on a line, and the two bells that settle over them.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { em, type Bell } from "../../model";
import { heightOf, share } from "../../view";

export type Step = { round: number; bells: Bell[]; own: number[][] };

export default defineDemo({
  initial: { values: [2, 3, 4, 6, 9, 10, 11], rounds: 12 },
  text: {
    it: { share: "Giro {round}, dividi. Quanto ogni numero è della prima campana (linea intera): {list}.", refit: "Giro {round}, sposta. {bells}.", item: "{value}: {part}%", bell: "Peso {weight}, media {mean}, larghezza {spread}" },
    en: { share: "Round {round}, share. How much each number belongs to the first bell (solid line): {list}.", refit: "Round {round}, move. {bells}.", item: "{value}: {part}%", bell: "Weight {weight}, mean {mean}, width {spread}" },
  },
  steps: { run: ({ values, rounds }: Readonly<{ values: number[]; rounds: number }>): Generator<Step> => em(values, rounds), interval: 1100 },
  mount(root, context) {
    const { store, stepper } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const range = () => {
      const { values } = store.get(), min = Math.min(...values) - 3, max = Math.max(...values) + 3, size = max - min;
      return { min, max, step: size > 60 ? 20 : size > 30 ? 10 : size > 12 ? 5 : 1 };
    };
    const across = () => {
      const { min, max } = range();
      return Array.from({ length: 241 }, (_, i) => min + ((max - min) * i) / 240);
    };
    const plot = createPlot(canvas, {
      x: range, y: () => ({ min: -0.25, max: 1.08, step: 0 }), height: () => share(context, 330, 150, 240), padding: { top: 8, left: 14, right: 14 },
      paint(plot) {
        const { bells, own } = stepper.current, xs = across(), top = Math.max(...bells.flatMap((one) => xs.map((x) => heightOf(x, [one]))));
        plot.axes();
        bells.forEach((one, g) => plot.line(xs.map((x) => ({ x, y: heightOf(x, [one]) / top })), { dashed: g === 1 }));
        const { values } = store.get(), first = values.filter((_, i) => own[i][0] >= 0.5), second = values.filter((_, i) => own[i][0] < 0.5), at = (x: number) => ({ x, y: -0.12 });
        if (first.length) plot.points(first.map(at), { shape: "disc", size: 9 });
        if (second.length) plot.points(second.map(at), { shape: "ring", size: 9 });
      },
    }, context);
    root.append(canvas);
    return () => plot.redraw();
  },
  say({ store, stepper, t, number, locale }) {
    const { round, bells, own } = stepper.current, between = locale === "it" ? "; " : ", ";
    if (stepper.index % 2 === 0) return t("share", { round, list: store.get().values.map((value, i) => t("item", { value: number(value), part: Math.round(100 * own[i][0]) })).join(between) });
    return t("refit", { round, bells: bells.map(({ weight, mean, spread }) => t("bell", { weight: number(weight, 2), mean: number(mean, 2), spread: number(spread, 2) })).join(". ") });
  },
});
