// The code's own demo: the reader's knob, number of rounds and seed, and what the rounds give with them.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { crossError } from "../../model";
import { rest } from "../../penguins";
import { createRounds, roundWords, sayRound, turns } from "../../rounds";

/** Opened on the result; the reader can go back to the first round. Once for each visit, not at a change of language. */
const opened = new WeakSet<object>();

export default defineDemo({
  initial: { m: 16, k: 5, seed: 1 },
  text: roundWords,
  steps: { run: turns, interval: 1500 },
  mount(root, context) {
    const { store, stepper } = context;
    if (!opened.has(stepper)) {
      opened.add(stepper);
      stepper.seek(Infinity);
    }
    const view = createRounds(context, () => store.get().k);
    root.append(...view.elements);
    return view.update;
  },
  say: (context) => sayRound(context, context.store.get().k),
  goals: { luck: ({ m, k, seed }) => m === 16 && k === 5 && crossError(rest, m, k, seed) >= 0.22 },
});
