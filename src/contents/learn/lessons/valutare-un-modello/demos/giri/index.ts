// The cross-validation, a round at a time: who learns, who is judged, and the error of each round.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { SEED } from "../../penguins";
import { createRounds, roundWords, sayRound, turns } from "../../rounds";
import { createKnob } from "../../view";

const K = 5;

export default defineDemo({
  initial: { m: 16 },
  text: roundWords,
  steps: { run: ({ m }) => turns({ m, k: K, seed: SEED }), interval: 2200 },
  mount(root, context) {
    const view = createRounds(context, () => K), knob = createKnob(context);
    root.append(...view.elements, knob.element);
    return () => {
      view.update();
      knob.update();
    };
  },
  say: (context) => sayRound(context, K),
});
