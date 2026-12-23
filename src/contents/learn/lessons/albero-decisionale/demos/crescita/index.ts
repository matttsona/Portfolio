// The tree of the twelve passengers, a node at a time; below, every question tried in that node.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { grown, nodesOf, twelve } from "@/scripts/learn/kit/trees/tree";
import { growth, growthWords, sayGrowth } from "../../growing";
import { createKey, createTree, createTrials } from "../../view";

const trees = [1, 2, 3].map((most) => nodesOf(grown(twelve, most)));

export default defineDemo({
  initial: { most: 3 },
  text: {
    it: { ...growthWords.it, limit: "Domande in fila, al massimo" },
    en: { ...growthWords.en, limit: "Questions in a row, at most" },
  },
  steps: { run: ({ most }) => growth(twelve, most), interval: 2600 },
  mount(root, context) {
    const { store, stepper } = context, tree = createTree(context), trials = createTrials(context);
    const slider = createSlider(context, "most", { label: context.t("limit"), min: 1, max: 3 });
    root.append(createKey(context, { answers: true }), tree.element, slider.element);
    context.more.append(trials.element);
    return () => {
      const nodes = trees[store.get().most - 1], { at } = stepper.current, node = nodes[at];
      tree.update(nodes, { done: at + 1, now: node });
      trials.element.hidden = !node.question;
      if (node.question) trials.update(node.people);
      slider.update();
    };
  },
  say: (context) => sayGrowth(context, trees[context.store.get().most - 1], context.stepper.current.at, context.store.get().most),
});
