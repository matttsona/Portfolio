// The rule that uses itself, with its lines and its goals in either order: same logic, different searches.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { solve } from "../../model";
import { readProgram, readQuestion } from "../../parse";
import { anyDistance } from "../../program";
import { createSearch, saySearch, searchWords } from "../../view";

const QUESTION = "arriva(brembo, adriatico)";
/** Enough for the searches that end, and to see that the others do not. */
export const LIMIT = 24;

export default defineDemo({
  initial: { first: "base", goals: "near" },
  text: {
    it: { ...searchWords.it, first: "Riga 7", base: "Diretta", again: "Ricorsiva", goals: "Primo obiettivo", near: "sfocia", far: "arriva" },
    en: { ...searchWords.en, first: "Line 7", base: "Direct", again: "Recursive", goals: "First goal", near: "flows", far: "reaches" },
  },
  steps: { run: ({ first, goals }) => solve(readProgram(anyDistance(first as "base", goals as "near")).clauses, readQuestion(QUESTION), LIMIT), interval: 1800 },
  mount(root, context) {
    const { store, t } = context;
    const first = createChoice(context, "first", { label: t("first"), options: [{ value: "base", text: t("base") }, { value: "again", text: t("again") }] });
    const goals = createChoice(context, "goals", { label: t("goals"), options: [{ value: "near", text: t("near") }, { value: "far", text: t("far") }] });
    const controls = document.createElement("div");
    controls.className = "picks tight";
    controls.append(first.element, goals.element);
    const search = createSearch(context, [controls]);
    root.append(...search.elements);
    return () => {
      first.update();
      goals.update();
      const state = store.get();
      search.update(anyDistance(state.first as "base", state.goals as "near"));
    };
  },
  say: (context) => saySearch(context),
  goals: { silent: ({ first, goals }) => first === "again" && goals === "far" },
});
