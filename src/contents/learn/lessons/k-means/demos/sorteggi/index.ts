// Nine islands and nine centres, started by a draw: plain, or with k-means++.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createRun, runWords, sayRound } from "../../running";
import { ISLANDS } from "../../shapes";
import { draws, METHODS } from "../../starts";
import { beside, isWide, openAtEnd, share, SQUARE } from "../../view";
import { rounds } from "../../walk";

const { points } = ISLANDS;
const opened = new WeakSet<object>();

export default defineDemo({
  initial: { method: "random", seed: 6 },
  text: {
    it: { ...runWords.it, method: "Partenza", random: "A caso", plus: "k-means++", seed: "Sorteggio" },
    en: { ...runWords.en, method: "Start", random: "At random", plus: "k-means++", seed: "Draw" },
  },
  steps: { run: ({ method, seed }) => rounds(points, METHODS[method as keyof typeof METHODS](points, 9, draws(seed))), interval: 900 },
  mount(root, context) {
    const { stepper, t: text } = context;
    openAtEnd(opened, stepper);
    // (Nine marks would be a puzzle: the borders tell the groups apart.)
    const { field, update } = createRun(context, {
      box: SQUARE, equal: true, labels: () => undefined, bare: true, points: () => points, height: () => share(context, isWide() ? 300 : 370, 220, 420),
      marks: ({ plot }) => (plot.points(points, { size: 6, packed: true, quiet: true }), true),
    });
    const method = createChoice(context, "method", { label: text("method"), options: [{ value: "random", text: text("random") }, { value: "plus", text: text("plus") }] });
    const seed = createSlider(context, "seed", { label: text("seed"), min: 1, max: 30 });
    root.append(field.canvas, beside("knobs", method.element, seed.element));
    return () => {
      method.update();
      seed.update();
      update();
    };
  },
  say: sayRound,
});
