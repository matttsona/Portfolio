// The code's own demo: the reader's twelve people and two costs, and the threshold chosen from them.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { alarm, missed, x, y } from "../../model";
import { createSearch, saySearch, search, searchWords } from "../../search";
import { createKey, createMatrix, FEW } from "../../view";

export default defineDemo({
  initial: { x, y, missed, alarm },
  accepts: ({ x, y }) => x.length === y.length,
  text: searchWords,
  steps: { run: (state) => search(state, state), interval: 220 },
  mount(root, context) {
    const { store, stepper } = context;
    const view = createSearch(context, { axis: { ...FEW, max: 124 }, people: () => store.get(), size: [8, 12], rest: 190 }), matrix = createMatrix(context);
    root.append(...view.elements, matrix.element);
    context.more.append(createKey(context, { side: true }));
    return () => {
      view.update();
      matrix.update(stepper.current.cells);
    };
  },
  say: saySearch,
});
