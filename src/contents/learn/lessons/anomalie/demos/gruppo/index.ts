// Frauds all alike keep each other company: how many are found among the first cases, as the group grows, for a number of
// neighbours. Ringed: the cases the method points at.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { GANG_MOST, gangOrder, WEEK, withGang } from "../../samples";
import { cafe, pointOf, tall } from "../../view";

type State = { method: string; size: number; k: number };
const MOST = 90;
const caughtIn = ({ method, size, k }: Readonly<State>) => gangOrder(method, size, k).slice(0, size).filter((i) => i >= WEEK.length).length;

export default defineDemo({
  initial: { method: "kth", size: 5, k: 5 } as State,
  text: {
    it: { x: "ora", y: "euro", method: "Metodo", kth: "distanza", local: "LOF", forest: "foresta", size: "Frodi", k: "Vicini", say: "{size} frodi uguali: fra i primi {size} posti ne trova {caught}.", one: "Una frode: al primo posto ne trova {caught}." },
    en: { x: "hour", y: "euros", method: "Method", kth: "distance", local: "LOF", forest: "forest", size: "Frauds", k: "Neighbours", say: "{size} frauds alike: in the first {size} places it finds {caught}.", one: "One fraud: in the first place it finds {caught}." },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const { canvas, plot } = cafe(context, {
      labels: { x: t("x"), y: t("y") }, most: MOST, height: () => (innerWidth < 768 ? 230 : tall(context, 330, 190, 340)),
      paint(plot) {
        const { method, size, k } = store.get(), dots = withGang(size).map(pointOf);
        plot.axes();
        plot.points(dots.slice(0, WEEK.length), { size: 3, packed: true });
        plot.points(dots.slice(WEEK.length), { shape: "square", size: 6, packed: true });
        gangOrder(method, size, k).slice(0, size).forEach((i) => plot.highlight(dots[i], 7));
      },
    });
    const choice = createChoice(context, "method", { label: t("method"), options: ["kth", "local", "forest"].map((value) => ({ value, text: t(value as "kth") })) });
    const sliders = [createSlider(context, "size", { label: t("size"), min: 1, max: GANG_MOST, show: (value) => number(value) }), createSlider(context, "k", { label: t("k"), min: 1, max: 30, show: (value) => number(value) })];
    root.append(canvas, choice.element, ...sliders.map(({ element }) => element));
    return () => {
      choice.update();
      sliders.forEach(({ update }) => update());
      plot.redraw();
    };
  },
  say({ store, t }) {
    const state = store.get();
    return t(state.size > 1 ? "say" : "one", { size: state.size, caught: caughtIn(state) });
  },
  goals: { twelve: (state) => state.method === "kth" && state.size === 12 && caughtIn(state) === 12 },
});
