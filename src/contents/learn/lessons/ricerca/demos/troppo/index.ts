// The estimate multiplied: once it exceeds the true distance, A* may stop at a longer road.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { mountSearch, resultOn, sayStep, SCENE, walk, words } from "../../view";

const BEST = resultOn(SCENE).length;

export default defineDemo({
  initial: { ...SCENE },
  text: { it: { ...words.it, weight: "Stima ×" }, en: { ...words.en, weight: "Estimate ×" } },
  steps: { run: walk, interval: 2600 },
  mount: (root, context) => mountSearch(root, context, [createSlider(context, "weight", { label: context.t("weight"), min: 0, max: 4 })], true),
  say: (context) => sayStep(context),
  goals: { worse: (scene) => resultOn(scene).length > BEST },
});
