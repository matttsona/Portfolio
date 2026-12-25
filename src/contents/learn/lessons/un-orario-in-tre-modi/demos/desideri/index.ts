// A wish, fewer gap hours: left out, made into a rule, or put in the mark beside the clashes.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { clashes } from "../../model";
import { faultsIn, gapsOf, idsOf, SCHOOLS, type Wish, wishing } from "../../samples";
import { big, createWeek, follow, inSlices, row, type SubjectId, WORDS } from "../../view";

const SCHOOL = SCHOOLS.medium, IDS = idsOf("medium") as SubjectId[], WAYS = ["none", "rule", "score"] as const;
/** The rule never needs so many attempts; the score never knows when to stop. */
const MOST = { none: 20_000, rule: 20_000, score: 5000 };
interface State {
  how: string;
  weight: number;
  seed: number;
  result: { key: string; genes: number[]; work: number } | null;
}
const INITIAL: State = { how: "none", weight: 1, seed: 1, result: null };
/** (The weight counts only in the mark.) */
const keyOf = ({ how, weight, seed }: State) => `${how} ${how === "score" ? weight : ""} ${seed}`;

export default defineDemo({
  initial: INITIAL,
  text: {
    it: {
      table: "L’orario delle tre classi", how: "Poche ore buche", none: "Non chiesto", rule: "Regola", score: "Nel costo", weight: "Peso scontri", seed: "Sorteggio", wait: "Sto cercando.",
      sayNone: "Vincoli, {work} tentativi. Scontri: {clashes}. Ore buche: {gaps}, quante ne capitano.", sayRule: "Vincoli, con la regola «nessuna ora buca», {work} tentativi. Scontri: {clashes}. Ore buche: {gaps}.",
      sayScore: "Genetico, {work} prove. Scontri: {clashes}. Ore buche: {gaps}. Costo: {weight} × {clashes} + {gaps} = {cost}.",
    },
    en: {
      table: "The timetable of the three classes", how: "Few gap hours", none: "Not asked", rule: "Rule", score: "In the cost", weight: "Clash weight", seed: "Draw", wait: "Searching.",
      sayNone: "Constraints, {work} attempts. Clashes: {clashes}. Gap hours: {gaps}, as it happens.", sayRule: "Constraints, with the rule “no gap hours”, {work} attempts. Clashes: {clashes}. Gap hours: {gaps}.",
      sayScore: "Genetic, {work} tries. Clashes: {clashes}. Gap hours: {gaps}. Cost: {weight} × {clashes} + {gaps} = {cost}.",
    },
  },
  mount(root, context) {
    const { store, t, locale } = context, words = WORDS[locale], week = createWeek(context, SCHOOL, t("table"));
    const how = createChoice(context, "how", { label: t("how"), options: WAYS.map((value) => ({ value, text: t(value) })) });
    const weight = createSlider(context, "weight", { label: t("weight"), min: 0, max: 10 }), seed = createSlider(context, "seed", { label: t("seed"), min: 1, max: 20 });
    root.append(row("week-desk", week.element, row("week-side", how.element, row("week-pair", seed.element, weight.element))));
    const search = follow(context, {
      key: () => keyOf(store.get()),
      known: () => store.get().result?.key,
      begin() {
        const now = store.get(), key = keyOf(now), way = now.how as Wish;
        return inSlices(wishing(way, now.weight, now.seed), { most: MOST[way], done: ({ work, last }) => store.set({ result: { key, genes: last.genes, work } }) });
      },
    });
    return () => {
      const { how: way, result } = store.get(), genes = result?.genes ?? [], bad = new Set(faultsIn(SCHOOL, genes).flatMap(({ at }) => at));
      how.update();
      weight.update();
      seed.update();
      weight.element.toggleAttribute("data-off", way !== "score");
      week.update((at) => ({ text: genes.length ? words.short[IDS[genes[at]]] : "", bad: bad.has(at) }));
      search();
    };
  },
  say({ store, t, locale }) {
    const state = store.get(), { result, weight } = state;
    if (result?.key !== keyOf(state)) return t("wait");
    const wrong = clashes(SCHOOL, result.genes), gaps = gapsOf(SCHOOL, result.genes);
    return t(state.how === "none" ? "sayNone" : state.how === "rule" ? "sayRule" : "sayScore", { work: big(result.work, locale), clashes: wrong, gaps, weight, cost: weight * wrong + gaps });
  },
  goals: { both: (state) => state.how === "score" && state.result?.key === keyOf(state) && !clashes(SCHOOL, state.result.genes) && !gapsOf(SCHOOL, state.result.genes) },
});
