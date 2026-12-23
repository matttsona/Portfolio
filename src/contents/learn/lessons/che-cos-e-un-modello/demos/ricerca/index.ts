// The search on the twelve penguins: a threshold at each step, with its twelve comparisons.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { x, y } from "../../model";
import { createSearch, saySearch, search, searchWords } from "../../search";
import { createTally, FEW } from "../../view";

const twelve = { x, y };

export default defineDemo({
  initial: {},
  text: searchWords,
  steps: { run: () => search(twelve), interval: 1800 },
  mount(root, context) {
    const view = createSearch(context, { axis: FEW, penguins: () => twelve, size: [10, 13], rows: 3 });
    const tally = createTally(context);
    root.append(...view.elements);
    context.more.append(tally.element);
    return () => {
      view.update();
      tally.update(twelve, context.stepper.current.t);
    };
  },
  say: (context) => saySearch(context, twelve),
});
