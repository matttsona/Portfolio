// Depth first and breadth first: the same list, with the new places put on top or at the bottom.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { mountSearch, sayStep, SCENE, walk, words } from "../../view";

export default defineDemo({
  initial: { ...SCENE, method: "depth" },
  text: words,
  steps: { run: walk, interval: 2200 },
  mount(root, context) {
    const method = createChoice(context, "method", { label: context.t("method"), options: (["depth", "breadth"] as const).map((value) => ({ value, text: context.t(value) })) });
    return mountSearch(root, context, [method]);
  },
  say: (context) => sayStep(context),
});
