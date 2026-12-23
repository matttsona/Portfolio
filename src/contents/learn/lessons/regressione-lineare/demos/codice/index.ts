// The code's own demo: the reader's six days, in the panel or dragged here, and the line learned from them.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { count, countWords, createCount, sayCount } from "../../counting";
import { fitted, x, y } from "../../model";
import { between, daysOf, dragHandles } from "../../view";

/** Opened on the result; the reader can go back to the first step. Once for each visit, not at a change of language. */
const opened = new WeakSet<object>();

export default defineDemo({
  initial: { x, y },
  accepts: ({ x, y }) => x.length === y.length && new Set(x).size > 1,
  text: countWords,
  steps: { run: count, interval: 1200 },
  mount(root, context) {
    const { store, stepper, signal } = context;
    if (!opened.has(stepper)) {
      opened.add(stepper);
      stepper.seek(Infinity);
    }
    const { chart, update } = createCount(context, { rest: 200 });
    root.append(chart.canvas);
    dragHandles(chart, () => Object.fromEntries(daysOf(store.get()).map((day, i) => [`${i}`, day])), (key, to) => {
      const { x, y } = store.get(), put = (list: number[], value: number) => list.map((old, i) => (i === Number(key) ? value : old));
      store.set({ x: put(x, between(Math.round(to.x), -10, 27)), y: put(y, between(Math.round(to.y), 0, 40)) });
    }, signal);
    return update;
  },
  say: sayCount,
  goals: { down: ({ x, y }) => fitted(x, y).a < 0 },
});
