// The same tree grown in three ways: level by level, from the leaf that gains most, one question for a whole level.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import type { Growth, Node } from "../../grow";
import { FLATS, type Grown, grown } from "../../samples";
import { big, box, createCanvas, createTable, tall } from "../../view";

const trees = new Map<Growth, Grown>();
const treeOf = (growth: string) => {
  if (!trees.has(growth as Growth)) trees.set(growth as Growth, grown(growth as Growth));
  return trees.get(growth as Growth)!;
};
/** Where each node of the whole tree stands: a column for each leaf, a parent halfway. */
function placed({ root }: Grown) {
  const places = new Map<Node, { x: number; y: number }>();
  let leaves = 0;
  const place = (node: Node): number => {
    const x = node.left ? (place(node.left) + place(node.right!)) / 2 : leaves++;
    places.set(node, { x, y: -node.depth });
    return x;
  };
  place(root);
  return places;
}
interface Step {
  now: number;
}

export default defineDemo({
  initial: { growth: "level" },
  text: {
    it: {
      growth: "Crescita", level: "Per livelli", leaf: "Per foglia", same: "Tutti uguale", m2: "m²", bedrooms: "camere", bathrooms: "bagni", state: "stato", city: "città",
      start: "Una foglia sola, con {n} case. Se risponde la media, l’errore è {error} $.", is: "{column} ≥ {from}",
      say: "Domanda {now}: «{question}?», alla foglia con {n} case. Le foglie sono {leaves}, l’errore scende da {before} a {error} $.",
      together: "Domanda {now}: «{question}?», a tutto il livello. Le foglie sono {leaves}, l’errore scende da {before} a {error} $.",
      table: "Le domande, in ordine", number: "Domanda", what: "Che cosa chiede", error: "Errore, $",
    },
    en: {
      growth: "Growth", level: "By levels", leaf: "By leaf", same: "All the same", m2: "m²", bedrooms: "bedrooms", bathrooms: "bathrooms", state: "state", city: "city",
      start: "A single leaf, with {n} flats. If it answers the mean, the error is ${error}.", is: "{column} ≥ {from}",
      say: "Question {now}: “{question}?”, to the leaf with {n} flats. The leaves are {leaves}, the error goes from {before} down to ${error}.",
      together: "Question {now}: “{question}?”, to the whole level. The leaves are {leaves}, the error goes from {before} down to ${error}.",
      table: "The questions, in order", number: "Question", what: "What it asks", error: "Error, $",
    },
  },
  steps: {
    *run({ growth }): Generator<Step> {
      for (let now = 0; now < treeOf(growth).steps; now++) yield { now };
    },
    interval: 2200,
  },
  mount(root, context) {
    const { store, stepper, t, locale } = context, canvas = createCanvas();
    const plot = createPlot(canvas, {
      x: { min: -0.5, max: 7.5, step: 0 }, y: () => ({ min: -Math.max(3, ...[...treeOf(store.get().growth).born.keys()].map(({ depth }) => depth)) - 0.35, max: 0.3, step: 0 }), height: () => tall(context, 285, 200, 280), padding: { left: 4, right: 4, top: 8, bottom: 8 },
      paint(plot) {
        const tree = treeOf(store.get().growth), places = placed(tree), { now } = stepper.current;
        const here = [...tree.born].filter(([, born]) => born <= now).map(([node]) => node), asked = (node: Node) => !!node.left && tree.born.get(node.left)! <= now;
        for (const node of here) if (asked(node)) for (const child of [node.left!, node.right!]) plot.line([places.get(node)!, places.get(child)!], { thin: tree.born.get(child) !== now });
        for (const node of here) {
          const at = places.get(node)!;
          // The number of its question, or how many flats the leaf has.
          if (asked(node)) {
            plot.points([at], { shape: "frame", size: 20 });
            plot.text(String(tree.born.get(node.left!)), at, { dy: 4 });
          } else {
            plot.points([at], { size: 9 });
            plot.text(big(node.rows.length, locale), at, { dy: 20 });
          }
        }
      },
    }, context);
    const choice = createChoice(context, "growth", { label: t("growth"), options: (["level", "leaf", "same"] as const).map((value) => ({ value, text: t(value) })) });
    const table = createTable(t("table"), [t("number"), t("what"), t("error")]);
    root.append(box("count-choices", choice.element), canvas);
    context.more.append(table.element);
    return () => {
      const { growth } = store.get(), { now } = stepper.current, tree = treeOf(growth);
      choice.update();
      plot.redraw();
      table.update(Array.from({ length: now }, (_, i) => {
        const [parent] = parentsAt(tree, i + 1), { column, from } = tree.question(parent);
        return [String(i + 1), t("is", { column: t(column), from: big(from, locale) }), big(tree.errors[i + 1], locale)];
      }));
    };
  },
  say({ store, stepper, t, locale }) {
    const { growth } = store.get(), { now } = stepper.current, tree = treeOf(growth), error = big(tree.errors[now], locale);
    if (!now) return t("start", { n: big(FLATS, locale), error });
    const parents = parentsAt(tree, now), { column, from } = tree.question(parents[0]), leaves = [...tree.born].filter(([node, born]) => born <= now && !(node.left && tree.born.get(node.left)! <= now)).length;
    return t(growth === "same" ? "together" : "say", { now, question: t("is", { column: t(column), from: big(from, locale) }), n: big(parents[0].rows.length, locale), leaves, before: big(tree.errors[now - 1], locale), error });
  },
});
/** The nodes asked at a step. */
function parentsAt(tree: Grown, step: number): Node[] {
  return [...tree.born.keys()].filter((node) => node.left && tree.born.get(node.left) === step);
}
