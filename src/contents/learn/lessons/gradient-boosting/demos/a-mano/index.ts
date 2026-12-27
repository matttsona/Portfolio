// One question put by hand: where to cut the six days, so that the mean residual of each side leaves the least error.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { bestCut } from "@/scripts/learn/kit/trees/cut";
import { mean, squares, table, x, y } from "../../model";
import { createDays, DEGREES, element, isWide, pointsOf, room, words } from "../../view";

const days = table(x, y), points = pointsOf(days), start = mean(y), residuals = y.map((value) => value - start);
/** Halfway between two days. */
const CUTS = x.slice(1).map((value, i) => (x[i] + value) / 2);
function sides(cut: number) {
  const parts = [residuals.filter((_, i) => x[i] < cut), residuals.filter((_, i) => x[i] >= cut)], [no, yes] = parts.map(mean);
  return { parts, no, yes, left: squares(residuals.map((value, i) => value - (x[i] < cut ? no : yes))) };
}

export default defineDemo({
  initial: { cut: "18" },
  text: {
    it: {
      ...words.it, choice: "Taglio, in gradi", sum: "Somma dei quadrati: {before} → {after}",
      say: "Taglio a {cut} gradi. A sinistra i residui sono {no}: in media {a}. A destra {yes}: in media {b}. Corretta così, la previsione lascia una somma dei quadrati di {left}.",
    },
    en: {
      ...words.en, choice: "Cut, in degrees", sum: "Sum of squares: {before} → {after}",
      say: "Cut at {cut} degrees. On the left the residuals are {no}: mean {a}. On the right {yes}: mean {b}. Corrected this way, the prediction leaves a sum of squares of {left}.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const chart = createDays(context, {
      height: () => room(context, isWide() ? 250 : 325, 1, 170),
      paint(plot) {
        const cut = Number(store.get().cut), { no, yes } = sides(cut);
        plot.region({ x0: DEGREES.min, x1: cut, y0: start, y1: start + no }, { level: 0.1875 });
        plot.region({ x0: cut, x1: DEGREES.max, y0: start, y1: start + yes }, { level: 0.1875 });
        plot.line([{ x: cut, y: 0 }, { x: cut, y: 40 }], { thin: true });
        plot.line([{ x: DEGREES.min, y: start }, { x: DEGREES.max, y: start }], { dashed: true });
        for (const point of points) plot.line([point, { x: point.x, y: start }], { thin: true });
        plot.line([{ x: DEGREES.min, y: start + no }, { x: cut, y: start + no }]);
        plot.line([{ x: cut, y: start + yes }, { x: DEGREES.max, y: start + yes }]);
        plot.points(points, { size: 10 });
        points.forEach((point, i) => plot.text(number(residuals[i]), point, { dy: residuals[i] < 0 ? 20 : -10 }));
      },
    });
    const choice = createChoice(context, "cut", { label: t("choice"), options: CUTS.map((cut) => ({ value: String(cut), text: number(cut) })) }), sum = element("span");
    root.append(chart.canvas, choice.element, element("p", "figures", sum));
    return () => {
      choice.update();
      sum.textContent = t("sum", { before: squares(residuals), after: number(sides(Number(store.get().cut)).left, 1) });
      chart.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const cut = Number(store.get().cut), { parts, no, yes, left } = sides(cut), list = (values: number[]) => values.map((value) => number(value)).join("; ");
    return t("say", { cut, no: list(parts[0]), a: number(no), yes: list(parts[1]), b: number(yes), left: number(left, 1) });
  },
  goals: { first: ({ cut }) => Number(cut) === bestCut(days, residuals)!.t },
});
