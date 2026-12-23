// The same search on every penguin of 2007 and 2008.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { allBut, ASIDE } from "../../penguins";
import { createSearch, saySearch, search, searchWords } from "../../search";
import { ALL } from "../../view";

const seen = allBut(ASIDE);

export default defineDemo({
  initial: {},
  text: searchWords,
  steps: { run: () => search(seen), interval: 500 },
  mount(root, context) {
    const view = createSearch(context, { axis: ALL, penguins: () => seen, size: [6, 10], tight: 4.5 });
    root.append(...view.elements);
    return view.update;
  },
  say: (context) => saySearch(context, seen),
});
