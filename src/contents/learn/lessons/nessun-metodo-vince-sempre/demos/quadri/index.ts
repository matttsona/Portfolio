// Four methods on the same 200 points, side by side: the shade is what each would answer. The winner changes with the drawing.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import type { Rule } from "../../methods";
import { contest, drawn, POINTS, REAL, REAL_NAMES, type RealName, type Sample, SEED, type Shape, SHAPES, winner } from "../../samples";
import { createField, element } from "../../view";

interface Set {
  sample: Sample;
  rules: Record<RealName, Rule>;
  scores: ReturnType<typeof contest>;
}
const known = new Map<Shape, Set>();
function setOf(shape: Shape): Set {
  if (!known.has(shape)) {
    const sample = drawn(shape, POINTS, SEED);
    known.set(shape, { sample, rules: Object.fromEntries(REAL_NAMES.map((name) => [name, REAL[name](sample.rows, sample.labels)])) as Record<RealName, Rule>, scores: contest(shape, SEED) });
  }
  return known.get(shape)!;
}

export default defineDemo({
  initial: { shape: "border" as string },
  text: {
    it: {
      data: "Il disegno", border: "Confine obliquo", cloud: "Due nuvole", spirals: "Due spirali", stripes: "Strisce", logistic: "Logistica", bayes: "Naive Bayes", near: "Vicini", tree: "Albero",
      "the-logistic": "la logistica", "the-bayes": "il Naive Bayes", "the-near": "i vicini", "the-tree": "l’albero",
      "wins-logistic": "vince la logistica", "wins-bayes": "vince il Naive Bayes", "wins-near": "vincono i vicini", "wins-tree": "vince l’albero",
      say: "Su 100 punti nuovi {wins}, con {right} giusti. La validazione incrociata, che vede solo i 200 punti, sceglie {picked}.",
    },
    en: {
      data: "The drawing", border: "Slanted border", cloud: "Two clouds", spirals: "Two spirals", stripes: "Stripes", logistic: "Logistic", bayes: "Naive Bayes", near: "Neighbours", tree: "Tree",
      "the-logistic": "logistic regression", "the-bayes": "Naive Bayes", "the-near": "the neighbours", "the-tree": "the tree",
      "wins-logistic": "logistic regression wins", "wins-bayes": "Naive Bayes wins", "wins-near": "the neighbours win", "wins-tree": "the tree wins",
      say: "Out of 100 new points {wins}, with {right} right. Cross-validation, which sees only the 200 points, chooses {picked}.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, panels = element("div", "panels");
    const choice = createChoice(context, "shape", { label: t("data"), options: SHAPES.map((value) => ({ value, text: t(value) })) });
    const fields = REAL_NAMES.map((name) => {
      const now = () => setOf(store.get().shape as Shape), { canvas, plot } = createField(context, { from: 0, side: 10, now: () => ({ sample: now().sample, rule: now().rules[name] }) });
      const panel = element("div"), line = element("p"), score = element("b");
      line.append(element("span", "", t(name)), score);
      panel.append(canvas, line);
      panels.append(panel);
      return { name, plot, line, score };
    });
    root.append(choice.element, panels);
    return () => {
      const { scores } = setOf(store.get().shape as Shape), first = winner(scores, "fresh");
      choice.update();
      for (const { name, plot, line, score } of fields) {
        score.textContent = `${number(100 * scores[name].fresh, 1)}%`;
        line.toggleAttribute("data-first", name === first);
        plot.redraw();
      }
    };
  },
  say({ store, t, number }) {
    const { scores } = setOf(store.get().shape as Shape), first = winner(scores, "fresh");
    return t("say", { wins: t(`wins-${first}`), right: number(100 * scores[first].fresh, 1), picked: t(`the-${winner(scores, "tried")}`) });
  },
  goals: { bells: ({ shape }) => winner(setOf(shape as Shape).scores, "fresh") === "bayes" },
});
