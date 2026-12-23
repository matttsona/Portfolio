// With an estimate of what is left: alone (greedy), or added to the kilometres already walked (A*).
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { mountSearch, sayStep, SCENE, walk, words } from "../../view";

export default defineDemo({
  initial: { ...SCENE, method: "greedy" },
  text: words,
  steps: { run: walk, interval: 2600 },
  mount(root, context) {
    const method = createChoice(context, "method", { label: context.t("method"), options: (["greedy", "astar"] as const).map((value) => ({ value, text: context.t(value) })) });
    return mountSearch(root, context, [method], true);
  },
  say: (context) => sayStep(context),
});
