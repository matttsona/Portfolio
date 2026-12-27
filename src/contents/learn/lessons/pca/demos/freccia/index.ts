// An arrow multiplied by the table again and again: at first it turns, then it only stretches. That is the direction with
// the widest shadows. Started at a right angle to it, it finds the other one.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlane, pair } from "@/scripts/learn/kit/plane";
import { a, b, covariance, mean, start, turn } from "../../model";
import { directions } from "../../samples";
import { element, tall } from "../../view";

type State = { a: number[]; b: number[]; start: number[] };
const tableFrom = ({ a, b }: Readonly<State>) => [[covariance(a, a), covariance(a, b)], [covariance(b, a), covariance(b, b)]];
/** The arrow is 1 long: drawn so many times longer, to be seen among the points. */
const LONGER = 6, REACH = 7.8;

export default defineDemo({
  initial: { a, b, start } as State,
  // (An arrow that the table brings to nothing has no direction left.)
  accepts(state) {
    const long = Math.hypot(...state.start), table = tableFrom(state);
    return state.a.length === 4 && state.b.length === 4 && state.start.length === 2 && long > 0 && Math.hypot(...table.map((row) => row[0] * state.start[0] + row[1] * state.start[1])) > 1e-6 * long;
  },
  text: {
    it: { x: "prima colonna, dalla media", y: "seconda colonna, dalla media", say: "La freccia si allunga {stretch} volte e gira di {turn}°.", done: "La freccia si allunga {stretch} volte e non gira più." },
    en: { x: "first column, from the mean", y: "second column, from the mean", say: "The arrow stretches {stretch} times and turns by {turn}°.", done: "The arrow stretches {stretch} times and no longer turns." },
  },
  steps: { run: (state) => turn(tableFrom(state), state.start), interval: 1100 },
  mount(root, context) {
    const { store, stepper, t, number } = context;
    const plane = createPlane(context, {
      reach: REACH, labels: { x: t("x"), y: t("y") }, height: () => tall(context, 260, 200, 340),
      paint({ plot, arrow }) {
        const { a, b } = store.get(), { arrow: now, moved, stretch } = stepper.current, drawn = (way: readonly number[]) => way.map((value) => value * LONGER);
        plot.points(a.map((value, i) => ({ x: value - mean(a), y: b[i] - mean(b) })), { shape: "ring", size: 10 });
        arrow(drawn(now), { dashed: true, thin: true });
        arrow(drawn(moved.map((value) => value / stretch)));
      },
    });
    const row = element("div", "times"), boxes = [element("div", "table"), element("div"), element("div")];
    boxes.forEach((box, i) => row.append(...(i ? [element("span", "", i === 1 ? "×" : "=")] : []), box));
    root.append(plane.canvas, row);
    return () => {
      const { arrow, moved } = stepper.current;
      [tableFrom(store.get()).flat(), arrow, moved].forEach((values, i) => boxes[i].replaceChildren(...values.map((value) => element("span", "", number(value, 2)))));
      plane.plot.redraw();
    };
  },
  say({ stepper, t, number }) {
    const { stretch, change } = stepper.current;
    return t(change > 0.001 ? "say" : "done", { stretch: number(stretch, 2), turn: number((2 * Math.asin(change / 2) * 180) / Math.PI, 1) });
  },
  goals: {
    // Where the arrow ends up is the direction that holds least.
    second(state) {
      const table = tableFrom(state), [most, least] = directions(table);
      let end = 0;
      for (const { stretch } of turn(table, state.start)) end = stretch;
      return most.held - least.held > 1e-3 && Math.abs(end - least.held) < 1e-3;
    },
  },
});
