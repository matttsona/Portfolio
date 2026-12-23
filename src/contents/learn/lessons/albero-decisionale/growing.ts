// The growth on screen, the same for the twelve passengers and for the reader's own numbers: a node at each step.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { gini, grow, majority, path, questions, type Passenger, type TreeNode } from "@/scripts/learn/kit/trees/tree";
import { capital, chosen, countText, questionText, words } from "./view";

/** The place of the node in nodesOf: the algorithm takes them in that order. */
export interface Growth {
  at: number;
}
export function* growth(people: Passenger[], maxDepth: number): Generator<Growth> {
  let at = 0;
  for (const _ of grow(people, maxDepth)) yield { at: at++ };
}

export const growthWords = {
  it: {
    ...words.it,
    everyone: "Tutti", step: "{q} {a}", survivedAnswer: "sopravvissuto", diedAnswer: "morto",
    split: "{who}: {count}, G {g}. {tried} La migliore è «{q}», guadagno {gain}.", triedMany: "Domande provate: {n}.", triedOne: "C’è una sola domanda da provare.",
    pure: "{who}: {count}, G 0. Hanno tutti la stessa etichetta: è una foglia, e risponde «{answer}».",
    alike: "{who}: {count}, G {g}. Le caratteristiche sono identiche e nessuna domanda li separa: è una foglia, e risponde «{answer}».",
    idle: "{who}: {count}, G {g}. Nessuna domanda dà un guadagno: è una foglia, e risponde «{answer}».",
    deep: "{who}: {count}, G {g}. Le domande in fila sono già {max}, il massimo: è una foglia, e risponde «{answer}».",
  },
  en: {
    ...words.en,
    everyone: "Everyone", step: "{q} {a}", survivedAnswer: "survived", diedAnswer: "died",
    split: "{who}: {count}, G {g}. {tried} The best is “{q}”, gain {gain}.", triedMany: "Questions tried: {n}.", triedOne: "There is only one question to try.",
    pure: "{who}: {count}, G 0. They all have the same label: this is a leaf, and it answers “{answer}”.",
    alike: "{who}: {count}, G {g}. Their features are identical and no question separates them: this is a leaf, and it answers “{answer}”.",
    idle: "{who}: {count}, G {g}. No question brings a gain: this is a leaf, and it answers “{answer}”.",
    deep: "{who}: {count}, G {g}. There are already {max} questions in a row, the limit: this is a leaf, and it answers “{answer}”.",
  },
};
export type GrowthWord = keyof (typeof growthWords)["it"];
type Context = Pick<DemoContext<object, unknown, GrowthWord>, "t" | "number">;

/** "Donna? Sì → 3ª classe? No": the answers that lead to a node. */
export function trail(context: Context, root: TreeNode, node: TreeNode): string {
  const way = path(root, node.people[0].x, node.depth);
  if (way.length < 2) return context.t("everyone");
  return way.slice(1).map((next, i) => context.t("step", { q: capital(questionText(context, way[i].question!)), a: capital(context.t(next === way[i].yes ? "yes" : "no")) })).join(" → ");
}
export const answerText = ({ t }: Context, people: readonly Passenger[]) => t(majority(people) ? "survivedAnswer" : "diedAnswer");

export function sayGrowth(context: Context, nodes: readonly TreeNode[], at: number, max: number): string {
  const { t, number } = context, node = nodes[at], { people, question, depth } = node, g = gini(people);
  const values = { who: trail(context, nodes[0], node), count: countText(context, people), g: number(g, 3), answer: answerText(context, people), max };
  if (question) {
    const n = questions(people).length;
    return t("split", { ...values, tried: n === 1 ? t("triedOne") : t("triedMany", { n }), q: questionText(context, question), gain: number(question.gain, 3) });
  }
  if (g === 0) return t("pure", values);
  if (!questions(people).length) return t("alike", values);
  return t(depth >= max && chosen(people).gain > 0 ? "deep" : "idle", values);
}
