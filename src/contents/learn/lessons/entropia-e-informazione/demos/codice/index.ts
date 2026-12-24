// The reader's own counts: a column for each, as wide as its probability and as tall as its surprise.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { counts, entropy, surprise } from "../../model";
import { createColumns, tall } from "../../view";

const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);

export default defineDemo({
  initial: { counts },
  accepts: ({ counts }) => sum(counts) > 0,
  text: {
    it: { x: "probabilità, %", y: "sorpresa, bit", say: "Entropia: {bits} bit. Con {all} casi tutti alla pari sarebbe {most}." },
    en: { x: "probability, %", y: "surprise, bits", say: "Entropy, in bits: {bits}. With {all} cases all equal it would be {most}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const columns = () => {
      const { counts } = store.get(), all = sum(counts);
      return counts.filter((count) => count > 0).map((count) => ({ wide: count / all, high: surprise(count / all) }));
    };
    const { canvas, plot } = createColumns(context, {
      now: columns, x: t("x"), y: () => ({ min: 0, max: Math.max(4, ...columns().map(({ high }) => 1.1 * high)), label: t("y") }), height: () => tall(context, 200, 190, 280),
    });
    root.append(canvas);
    return plot.redraw;
  },
  say({ store, t, number }) {
    const { counts } = store.get();
    return t("say", { bits: number(entropy(counts), 2), all: counts.length, most: number(Math.log2(counts.length), 2) });
  },
  goals: { most: ({ counts }) => counts.length === 4 && entropy(counts) > 2 - 1e-9 },
});
