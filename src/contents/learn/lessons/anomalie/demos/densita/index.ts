// A tight crowd, a loose one, and A just outside the first: how far the k-th neighbour is, or how much emptier it is around
// A than around its neighbours. Ringed: the five oddest.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { local } from "../../model";
import { A, CROWDS, kth, ranking } from "../../samples";
import { drawing, tall } from "../../view";

type State = { method: string; k: number };
const RINGED = 5, dots = CROWDS.map(([x, y]) => ({ x, y }));
const orderOf = ({ method, k }: Readonly<State>) => ranking(method === "kth" ? kth(CROWDS, k) : local(CROWDS, k));

export default defineDemo({
  initial: { method: "kth", k: 5 } as State,
  text: {
    it: { method: "Punteggio", kth: "distanza", local: "LOF", k: "Vicini", say: "Con {k} vicini A è al posto {place} su {all}, dal più strano.", one: "Con un vicino A è al posto {place} su {all}, dal più strano." },
    en: { method: "Score", kth: "distance", local: "LOF", k: "Neighbours", say: "With {k} neighbours A comes in place {place} out of {all}, from the oddest.", one: "With one neighbour A comes in place {place} out of {all}, from the oddest." },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: 1, max: 12, step: 0 }, y: { min: 1.4, max: 8.4, step: 0 }, padding: { top: 6, right: 6, bottom: 6, left: 6 }, height: () => tall(context, 250, 200, 340),
      paint(plot) {
        plot.points(dots.slice(0, A), { shape: "ring", size: 7 });
        plot.points([dots[A]], { shape: "square", size: 10 });
        plot.text("A", dots[A], { dy: 24 });
        orderOf(store.get()).slice(0, RINGED).forEach((i) => plot.highlight(dots[i], 9));
      },
    }, context);
    const choice = createChoice(context, "method", { label: t("method"), options: [{ value: "kth", text: t("kth") }, { value: "local", text: t("local") }] });
    const slider = createSlider(context, "k", { label: t("k"), min: 1, max: 30, show: (value) => number(value) });
    root.append(canvas, choice.element, slider.element);
    return () => {
      choice.update();
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const state = store.get();
    return t(state.k > 1 ? "say" : "one", { k: state.k, place: orderOf(state).indexOf(A) + 1, all: CROWDS.length });
  },
  goals: { first: (state) => orderOf(state)[0] === A },
});
