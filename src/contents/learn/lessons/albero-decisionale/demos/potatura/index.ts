// The pruning of the full tree, from the last questions up: a branch, or a leaf in its place?
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import type { TreeNode } from "@/scripts/learn/kit/trees/tree";
import { SEED } from "@/scripts/learn/kit/trees/passengers";
import { fullTree, pruning, type Cut } from "../../trees";
import { createOutline, element, errorText, questionText, words } from "../../view";

/** The nodes that are still in the tree after a step. */
function left({ nodes }: ReturnType<typeof fullTree>, steps: readonly Cut[]): Set<TreeNode> {
  const gone = new Set(steps.filter(({ cut }) => cut).map(({ at }) => nodes[at])), there = new Set<TreeNode>();
  const visit = (node: TreeNode): void => {
    if (!node.question || gone.has(node)) return;
    there.add(node);
    visit(node.no!);
    visit(node.yes!);
  };
  visit(nodes[0]);
  return there;
}

export default defineDemo({
  initial: { seed: SEED },
  text: {
    it: {
      ...words.it, seed: "Estrazione numero", figures: "Foglie: {leaves}", errors: "Errori in validazione: {errors} su {m}",
      say: "Domanda «{q}», profondità {depth}. Dalla validazione ci arrivano {n}. Con il ramo {a}, con una foglia al suo posto {b}. {verdict}",
      cut: "La foglia non fa peggio: taglio.", keep: "La foglia farebbe peggio: il ramo resta.", nobody: "Non cambia niente: taglio.", people: "{n} persone", person: "1 persona", noone: "0 persone",
    },
    en: {
      ...words.en, seed: "Draw number", figures: "Leaves: {leaves}", errors: "Validation errors: {errors} out of {m}",
      say: "Question “{q}”, depth {depth}. From the validation set, {n} get here. With the branch {a}, with a leaf in its place {b}. {verdict}",
      cut: "The leaf does no worse: cut.", keep: "The leaf would do worse: the branch stays.", nobody: "Nothing changes: cut.", people: "{n} people", person: "1 person", noone: "0 people",
    },
  },
  steps: { run: ({ seed }) => pruning(seed), interval: 240 },
  mount(root, context) {
    const { store, stepper, t: text } = context, outline = createOutline();
    const leaves = element("span"), errors = element("b"), slider = createSlider(context, "seed", { label: text("seed"), min: 1, max: 20 });
    root.append(outline.element, element("p", "figures", leaves, errors), slider.element);
    return () => {
      const full = fullTree(store.get().seed), steps = Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!), there = left(full, steps), now = stepper.current;
      outline.update(full.nodes, (node) => there.has(node), 260, full.nodes[now.at]);
      leaves.textContent = text("figures", { leaves: now.leaves });
      errors.textContent = text("errors", { errors: now.errors, m: full.validation.length });
      slider.update();
    };
  },
  say(context) {
    const { t: text } = context, { at, arrived, branch, leaf, cut } = context.stepper.current, node = fullTree(context.store.get().seed).nodes[at];
    return text("say", {
      q: questionText(context, node.question!), depth: node.depth + 1, n: arrived === 1 ? text("person") : arrived ? text("people", { n: arrived }) : text("noone"),
      a: errorText(context, branch), b: errorText(context, leaf), verdict: text(!cut ? "keep" : arrived ? "cut" : "nobody"),
    });
  },
});
