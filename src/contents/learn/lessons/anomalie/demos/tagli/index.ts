// Random cuts, one at a time, until a payment is alone in its box: the odd one needs few of them, an ordinary one many.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { meanCuts, ODD, ORDINARY, walk, WITH_ODD } from "../../samples";
import { cafe, clock, FROM, pointOf, tall, TO } from "../../view";

type State = { who: string; tree: number };
const MOST = 90, EDGES = [[FROM, TO], [0, MOST]], dots = WITH_ODD.map(pointOf);
const caseOf = (who: string) => (who === "odd" ? ODD : ORDINARY);

export default defineDemo({
  initial: { who: "odd", tree: 4 } as State,
  text: {
    it: {
      x: "ora", y: "euro", who: "Pagamento", odd: "strano", ordinary: "comune", tree: "Albero", start: "Nessun taglio: nel riquadro ci sono {left} pagamenti.",
      hours: "Taglio {n}, alle {cut}: ", euros: "Taglio {n}, a {cut} €: ", left: "ne restano {left}.", alone: "è solo. In media, su 100 alberi, servono {mean} tagli.",
    },
    en: {
      x: "hour", y: "euros", who: "Payment", odd: "odd", ordinary: "ordinary", tree: "Tree", start: "No cut yet: there are {left} payments in the box.",
      hours: "Cut {n}, at {cut}: ", euros: "Cut {n}, at €{cut}: ", left: "{left} are left.", alone: "it is alone. On average, over 100 trees, it takes {mean} cuts.",
    },
  },
  steps: { run: ({ who, tree }) => walk(caseOf(who), tree), interval: 900 },
  mount(root, context) {
    const { store, stepper, t, number } = context;
    const { canvas, plot } = cafe(context, {
      labels: { x: t("x"), y: t("y") }, most: MOST, height: () => tall(context, 300, 200, 340),
      paint(plot) {
        const { sides, lines } = stepper.current, [x, y] = sides.map((side, j) => side.map((edge, i) => (Number.isFinite(edge) ? edge : EDGES[j][i])));
        plot.region({ x0: x[0], x1: x[1], y0: y[0], y1: y[1] }, { level: 0.1 });
        plot.axes();
        for (const { column, cut, across } of lines) {
          const [from, to] = across.map((edge, i) => (Number.isFinite(edge) ? edge : EDGES[1 - column][i]));
          plot.line(column ? [{ x: from, y: cut }, { x: to, y: cut }] : [{ x: cut, y: from }, { x: cut, y: to }]);
        }
        plot.points(dots, { shape: "ring", size: 7 });
        plot.points([pointOf(caseOf(store.get().who))], { shape: "square", size: 11 });
      },
    });
    const choice = createChoice(context, "who", { label: t("who"), options: [{ value: "odd", text: t("odd") }, { value: "ordinary", text: t("ordinary") }] });
    const slider = createSlider(context, "tree", { label: t("tree"), min: 1, max: 100, show: (value) => number(value) });
    root.append(canvas, choice.element, slider.element);
    return () => {
      choice.update();
      slider.update();
      plot.redraw();
    };
  },
  say({ store, stepper, t, number }) {
    const { lines, left } = stepper.current, last = lines.at(-1);
    if (!last) return t("start", { left });
    return t(last.column ? "euros" : "hours", { n: lines.length, cut: last.column ? number(last.cut, 1) : clock(last.cut) }) + (left > 1 ? t("left", { left }) : t("alone", { mean: number(meanCuts(caseOf(store.get().who)), 1) }));
  },
  goals: { unlucky: ({ who, tree }) => who === "odd" && [...walk(ODD, tree)].length > 8 },
});
