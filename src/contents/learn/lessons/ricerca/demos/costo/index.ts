// Dijkstra's method: the list ordered by the kilometres already walked.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { mountSearch, sayStep, SCENE, walk, words } from "../../view";

export default defineDemo({
  initial: { ...SCENE, method: "cost" },
  text: words,
  steps: { run: walk, interval: 2600 },
  mount: (root, context) => mountSearch(root, context),
  say: (context) => sayStep(context),
});
