// A hundred penguins, male or female by bill and mass: the curved border for each pair of knobs, and the mistakes on those
// kept aside. The mistakes of all the pairs take seconds: they come worked out (data/griglia.json, checked by the unit test).
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlane, pair } from "@/scripts/learn/kit/plane";
import { createPlot } from "@/scripts/learn/kit/plot";
import grid from "../../data/griglia.json" with { type: "json" };
import { bellOf, type Curve, GAMMAS, HUNDRED, learn, PRICES, rescale, scoreAt } from "../../samples";
import { drawing, groups, tall } from "../../view";

const { seen } = rescale(HUNDRED.seen, HUNDRED.rest), LAST = GAMMAS.length - 1, least = Math.min(...grid.aside.flat());
const known = new Map<string, Curve>();
type State = { notch: number; price: string };
/** Learnt when it is asked for, once. */
function curveOf({ notch, price }: Readonly<State>): Curve {
  const key = `${notch} ${price}`;
  if (!known.has(key)) known.set(key, learn(seen, bellOf(GAMMAS[notch]), Number(price)));
  return known.get(key)!;
}
const at = (table: number[][], { notch, price }: Readonly<State>) => table[notch][PRICES.indexOf(Number(price))];

export default defineDemo({
  initial: { notch: 0, price: "1" } as State,
  text: {
    it: { bill: "becco, scala comune", mass: "massa, scala comune", mistakes: "sbagli su 100", say: "γ = {gamma}, C = {price}: la reggono {hold} pinguini. Sbagli: {seen} sui visti, {aside} su quelli messi da parte." },
    en: { bill: "bill, common scale", mass: "mass, common scale", mistakes: "mistakes out of 100", say: "γ = {gamma}, C = {price}: held up by {hold} penguins. Mistakes: {seen} on those seen, {aside} on those kept aside." },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const plane = createPlane(context, {
      reach: 2.8, labels: { x: t("bill"), y: t("mass") }, height: () => tall(context, 440, 170, 320),
      paint({ plot, shade }) {
        const curve = curveOf(store.get());
        shade((x, y) => scoreAt(curve, [x, y]) > 0);
        groups(plot, seen.x.map(pair), seen.y, 7);
      },
    });
    const canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: 0, max: LAST, step: 0 }, y: { min: 0, max: 50, step: 25, label: t("mistakes") }, padding: { top: 22, right: 12, bottom: 20, left: 30 }, height: () => (innerWidth < 768 ? 92 : 124),
      paint(plot) {
        const { notch, price } = store.get(), line = (table: number[][]) => GAMMAS.map((_, x) => ({ x, y: at(table, { notch: x, price }) }));
        plot.axes();
        plot.line([{ x: notch, y: 0 }, { x: notch, y: 50 }], { thin: true });
        plot.line(line(grid.seen), { dashed: true });
        plot.line(line(grid.aside));
        plot.points([line(grid.seen)[notch]], { shape: "ring", size: 9 });
        plot.points([line(grid.aside)[notch]], { size: 9 });
        for (const x of [0, 2, 4, 6, 8]) plot.text(number(GAMMAS[x], 2), { x, y: 0 }, { dy: 15, align: x === LAST ? "right" : "center" });
      },
    }, context);
    const slider = createSlider(context, "notch", { label: "γ", min: 0, max: LAST, show: (notch) => number(GAMMAS[notch], 2) });
    const choice = createChoice(context, "price", { label: "C", options: PRICES.map((price) => ({ value: String(price), text: number(price, 1) })) });
    root.append(plane.canvas, choice.element, slider.element, canvas);
    return () => {
      slider.update();
      choice.update();
      plane.plot.redraw();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const state = store.get();
    return t("say", { gamma: number(GAMMAS[state.notch], 2), price: number(Number(state.price), 1), hold: curveOf(state).points.length, seen: at(grid.seen, state), aside: at(grid.aside, state) });
  },
  goals: { chosen: (state) => at(grid.aside, state) === least },
});
