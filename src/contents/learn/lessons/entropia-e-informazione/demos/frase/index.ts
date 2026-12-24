// Huffman's code for a sentence, one join at a time: the two rarest go together, until there is a single tree.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { LENGTH, type Node, PLAIN, SENTENCE, TREE } from "../../samples";
import { tall } from "../../view";

const { leaves, joins } = TREE, DEEP = Math.max(...leaves.map(({ depth }) => depth));

export default defineDemo({
  initial: {},
  text: {
    it: { start: "{symbols} simboli, ognuno con quante volte compare. Lo spazio è «_».", join: "I due più rari compaiono {a} e {b} volte: uniti fanno {both}.", end: "L’albero è finito. La frase occupa {length} bit; con {plain} bit per simbolo sarebbero {long}." },
    en: { start: "{symbols} symbols, each with how many times it appears. The space is “_”.", join: "The two rarest appear {a} and {b} times: joined they make {both}.", end: "The tree is finished. The sentence takes {length} bits; with {plain} bits a symbol it would be {long}." },
  },
  steps: {
    *run() {
      for (let step = 0; step <= joins.length; step++) yield step;
    },
    inputs: [],
    interval: 1300,
  },
  mount(root, context) {
    const { stepper } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: -0.6, max: leaves.length - 0.4, step: 0 }, y: { min: -DEEP - 1.3, max: 0.7, step: 0 },
      padding: { top: 6, right: 4, bottom: 6, left: 4 }, height: () => tall(context, 200, 220, 320),
      paint(plot) {
        const step = stepper.current as number, at = ({ x, depth }: Node) => ({ x, y: -depth });
        for (const node of joins.slice(0, step)) {
          for (const part of node.parts!) plot.line([at(node), { x: part.x, y: -node.depth }, at(part)], { thin: node.made !== step });
        }
        for (const node of joins.slice(0, step)) plot.points([at(node)], { size: node.made === step ? 9 : 5 });
        for (const leaf of leaves) {
          plot.text(leaf.symbol === " " ? "_" : leaf.symbol!, at(leaf), { dy: 14 });
          plot.text(String(leaf.count), at(leaf), { dy: 28 });
        }
      },
    }, context);
    root.append(canvas);
    return plot.redraw;
  },
  say({ stepper, t }) {
    const step = stepper.current as number;
    if (!step) return t("start", { symbols: leaves.length });
    const { count, parts } = joins[step - 1], said = t("join", { a: parts![0].count, b: parts![1].count, both: count });
    return step < joins.length ? said : `${said} ${t("end", { length: LENGTH, plain: PLAIN, long: PLAIN * SENTENCE.length })}`;
  },
});
