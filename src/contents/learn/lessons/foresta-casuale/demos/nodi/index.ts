// The first levels of a tree of the forest: at each node, the features drawn for it and the best question of each.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { nodesOf } from "@/scripts/learn/kit/trees/tree";
import { parts } from "../../forest";
import { bestAmong, growOne, type Node } from "../../model";
import { capital, createTree, element, questionText, words } from "../../view";

/** The questions in a row on screen: the trees go on, further down. */
const LEVELS = 3;
const NAMES = ["sex", "class", "years4", "family"] as const;
let last: { tree: number; nodes: Node[] } | undefined;
const nodesFor = (tree: number) => (last?.tree === tree ? last : (last = { tree, nodes: nodesOf(growOne(parts.training, tree, 2, LEVELS, 1).root) as Node[] })).nodes;

export default defineDemo({
  initial: { tree: 1 },
  text: {
    it: {
      ...words.it, sex: "sesso", class: "classe", years4: "età", family: "familiari", shut: "non estratta", nothing: "nessun guadagno", slider: "Albero numero", bar: "Barra: quanti sopravvissero", counts: "Numeri: sopravvissuti + morti",
      say: "{who}: {n} persone. Estratte: {a} e {b}. Vince «{q}», guadagno {gain}. {note}", sayMore: "{who}: {n} persone. Le prime due caratteristiche estratte non davano guadagno, e se ne estrae un’altra. Vince «{q}», guadagno {gain}.",
      root: "Radice", node: "Un nodo di profondità {d}", same: "È la stessa domanda che avrebbe vinto fra tutte.", other: "Fra tutte avrebbe vinto «{q}», ma quella caratteristica qui non c’è.",
    },
    en: {
      ...words.en, sex: "sex", class: "class", years4: "age", family: "relatives", shut: "not drawn", nothing: "no gain", slider: "Tree number", bar: "Bar: how many survived", counts: "Numbers: survived + died",
      say: "{who}: {n} people. Drawn: {a} and {b}. “{q}” wins, gain {gain}. {note}", sayMore: "{who}: {n} people. The first two features drawn brought no gain, so another one is drawn. “{q}” wins, gain {gain}.",
      root: "Root", node: "A node at depth {d}", same: "It is the question that would have won among them all.", other: "Among them all “{q}” would have won, but that feature is not here.",
    },
  },
  steps: {
    *run({ tree }) {
      const nodes = nodesFor(tree);
      for (let at = 0; at < nodes.length; at++) if (nodes[at].question) yield { at };
    },
    interval: 2400,
  },
  mount(root, context) {
    const { store, stepper, t, number } = context, tree = createTree(context), offers = element("div", "offers");
    offers.setAttribute("aria-hidden", "true");
    const slider = createSlider(context, "tree", { label: t("slider"), min: 1, max: 100 });
    slider.element.classList.add("inline");
    root.append(element("p", "demo-key", element("span", "", t("bar")), element("span", "", t("counts"))), tree.element, offers, slider.element);
    return () => {
      const nodes = nodesFor(store.get().tree), { at } = stepper.current, node = nodes[at];
      tree.update(nodes, { done: at + 1, now: node, counts: true });
      offers.replaceChildren(...NAMES.map((name, k) => {
        const drawn = node.picked!.includes(k), best = drawn ? bestAmong(node.people, [k]) : undefined;
        const row = element("div", "", element("span", "", t(name)), element("span", "", !best ? t("shut") : best.gain ? questionText(context, best) : t("nothing")), element("span", "", best?.gain ? number(best.gain, 3) : ""));
        row.toggleAttribute("data-shut", !drawn);
        row.toggleAttribute("data-best", node.question!.k === k);
        return row;
      }));
      slider.update();
    };
  },
  say(context) {
    const { store, stepper, t, number } = context, node = nodesFor(store.get().tree)[stepper.current.at], { question, picked, people, depth } = node;
    const all = bestAmong(people, [0, 1, 2, 3]), q = questionText(context, question!);
    const values = { who: capital(depth ? t("node", { d: depth }) : t("root")), n: people.length, q, gain: number(question!.gain, 3) };
    if (picked!.length > 2) return t("sayMore", values);
    return t("say", { ...values, a: t(NAMES[picked![0]]), b: t(NAMES[picked![1]]), note: all.k === question!.k && all.t === question!.t ? t("same") : t("other", { q: questionText(context, all) }) });
  },
});
