// The search of an answer with a rule of two steps: the program, and the tree growing beside it.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { solve } from "../../model";
import { readProgram, readQuestion } from "../../parse";
import { TWO_STEPS } from "../../program";
import { createSearch, createSelect, saySearch, searchWords, written } from "../../view";

const { clauses } = readProgram(TWO_STEPS);
const QUESTIONS = ["arriva(X, adriatico)", "arriva(brembo, X)", "arriva(X, po)", "arriva(adda, po)"];

export default defineDemo({
  initial: { question: QUESTIONS[0] },
  text: searchWords,
  steps: { run: ({ question }) => solve(clauses, readQuestion(question)), interval: 2200 },
  mount(root, context) {
    const select = createSelect(context, "question", { label: context.t("question"), options: QUESTIONS.map((value) => ({ value, text: `?- ${written(context, ...readQuestion(value))}.` })) });
    const search = createSearch(context, [select.element]);
    root.append(...search.elements);
    return () => {
      select.update();
      search.update(TWO_STEPS);
    };
  },
  say: (context) => saySearch(context),
});
