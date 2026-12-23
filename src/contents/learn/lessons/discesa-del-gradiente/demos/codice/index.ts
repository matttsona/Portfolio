// The code's own demo: the numbers in the panel, the line they lead to and the error after each step.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { descend, errorOf, inDegrees, x, y, type Line } from "../../model";
import { beside, createDays, createHistory, half, openAtEnd, writer } from "../../view";

interface State {
  a: number;
  b: number;
  rate: number;
  steps: number;
}
const run = ({ a, b, rate, steps }: Readonly<State>) => descend(x, y, a, b, rate, steps) as Generator<Line>;
const opened = new WeakSet<object>();

export default defineDemo({
  initial: { a: 0, b: 0, rate: 0.02, steps: 12 },
  text: {
    it: { error: "errore", step: "passo", say: "Passo {i}: a = {a}, b = {b}. Errore {error}; il più basso possibile è 33,2." },
    en: { error: "error", step: "step", say: "Step {i}: a = {a}, b = {b}. Error {error}; the lowest there can be is 33.2." },
  },
  steps: { run, interval: 700 },
  mount(root, context) {
    const { store, stepper, t: text } = context, height = () => half(context, 150);
    openAtEnd(opened, stepper);
    const errors = () => Array.from({ length: stepper.index + 1 }, (_, i) => ({ x: i, y: errorOf(x, y, stepper.at(i)!) }));
    const line = createDays(context, height, () => inDegrees(stepper.current));
    const history = createHistory(context, {
      height, points: errors, label: text("error"), floor: 33.2,
      x: () => ({ min: 0, max: Math.max(1, store.get().steps), label: text("step") }),
      // (Running away it would be all there is to see.)
      max: () => Math.min(10000, Math.max(100, ...errors().map(({ y }) => y)) * 1.05),
    });
    root.append(beside("drawings", history.canvas, line.canvas));
    return () => {
      history.plot.redraw();
      line.plot.redraw();
    };
  },
  say({ stepper, t: text, locale }) {
    const write = writer(locale), { a, b } = stepper.current;
    return text("say", { i: stepper.index, a: write.plain(a, 3), b: write.plain(b, 3), error: write.plain(errorOf(x, y, { a, b }), 3) });
  },
  goals: { bottom: (state) => errorOf(x, y, [...run(state)].at(-1)!) < 33.21 },
});
