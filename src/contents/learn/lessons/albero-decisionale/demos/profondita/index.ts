// All the passengers of a draw: the tree one level deeper at each step, and its errors on those it learned from and on
// those it did not.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { SEED } from "@/scripts/learn/kit/trees/passengers";
import { byDepth, fullTree } from "../../trees";
import { createOutline, element, errorText, words } from "../../view";

export default defineDemo({
  initial: { seed: SEED },
  text: {
    it: {
      ...words.it, seed: "Estrazione numero", x: "domande in fila, al massimo", y: "errori, %", training: "addestramento", validation: "validazione",
      say: "Profondità {depth}, {leaves}. Addestramento: {a} su {n}, {as}%. Validazione: {b} su {m}, {bs}%.", oneLeaf: "1 foglia", manyLeaves: "{n} foglie",
      none: "Nessuna domanda: tutti nello stesso gruppo, e la risposta è sempre «morto».",
    },
    en: {
      ...words.en, seed: "Draw number", x: "questions in a row, at most", y: "errors, %", training: "training", validation: "validation",
      say: "Depth {depth}, {leaves}. Training: {a} out of {n}, {as}%. Validation: {b} out of {m}, {bs}%.", oneLeaf: "1 leaf", manyLeaves: "{n} leaves",
      none: "No question: everyone in the same group, and the answer is always “died”.",
    },
  },
  steps: { run: ({ seed }) => byDepth(seed), interval: 900 },
  mount(root, context) {
    const { store, stepper, t: text } = context, outline = createOutline();
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const tried = () => Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!);
    const plot = createPlot(canvas, {
      x: () => ({ min: 0, max: fullTree(store.get().seed).depth, step: 2, label: text("x") }),
      y: { min: 0, max: 50, step: 10, label: text("y") },
      padding: { left: 30, right: 12, top: 26, bottom: 40 },
      height: () => 210,
      paint(plot) {
        const { training, validation } = fullTree(store.get().seed), steps = tried(), now = steps.at(-1)!;
        const seen = steps.map((step) => ({ x: step.depth, y: (100 * step.training) / training.length }));
        const fresh = steps.map((step) => ({ x: step.depth, y: (100 * step.validation) / validation.length }));
        plot.axes();
        plot.line([{ x: now.depth, y: 0 }, { x: now.depth, y: 50 }], { thin: true });
        plot.line(seen);
        plot.line(fresh, { dashed: true });
        plot.points(seen, { shape: "disc", size: 8 });
        plot.points(fresh, { shape: "frame", size: 9 });
      },
    }, context);
    const slider = createSlider(context, "seed", { label: text("seed"), min: 1, max: 20 });
    const key = element("p", "demo-key people-key", element("span", "", element("i", "person survived"), text("training")), element("span", "", element("i", "square"), text("validation")));
    root.append(outline.element, key, canvas, slider.element);
    return () => {
      const { nodes } = fullTree(store.get().seed), { depth } = stepper.current;
      outline.update(nodes, (node) => node.depth < depth, 150);
      plot.redraw();
      slider.update();
    };
  },
  say(context) {
    const { t: text, number } = context, { training: seen, validation: fresh } = fullTree(context.store.get().seed), { depth, leaves, training, validation } = context.stepper.current;
    const said = text("say", {
      depth, leaves: leaves === 1 ? text("oneLeaf") : text("manyLeaves", { n: leaves }), a: errorText(context, training), n: seen.length, as: number((100 * training) / seen.length, 1),
      b: errorText(context, validation), m: fresh.length, bs: number((100 * validation) / fresh.length, 1),
    });
    return depth ? said : `${text("none")} ${said}`;
  },
});
