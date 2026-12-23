// A question put to the facts, one line at a time: what matches is an answer.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { match, variablesOf, type Answer, type Pair } from "../../model";
import { readProgram, readQuestion } from "../../parse";
import { FACTS } from "../../program";
import { createSelect, element, settled, written } from "../../view";

const { clauses } = readProgram(FACTS);
const QUESTIONS = ["sfocia(X, po)", "sfocia(adda, X)", "sfocia(adda, po)", "sfocia(X, Y)", "sfocia(po, adda)"];

interface Look {
  line: number;
  /** The variables of the question, if the line matches; or the pair that does not. */
  answer: Answer | null;
  last: Pair;
  found: number;
}
function* look(text: string): Generator<Look> {
  const [goal] = readQuestion(text);
  let found = 0;
  for (const [line, { head }] of clauses.entries()) {
    const pairs = match(goal, head, {});
    let last: Pair;
    for (;;) {
      const { done, value } = pairs.next();
      if (!done) last = value;
      else {
        if (value) found++;
        yield { line, answer: value && variablesOf([goal]).map((name) => [name, value[name]]), last: last!, found };
        break;
      }
    }
  }
}

export default defineDemo({
  initial: { question: QUESTIONS[0] },
  text: {
    it: {
      question: "Domanda", match: "Riga {n}: combacia, con {fixed}.", plain: "Riga {n}: combacia.", no: "Riga {n}: non combacia, perché {a} non è {b}.", next: " Si passa alla prossima.",
      end: " Righe finite.", none: " La risposta è false.", one: " Risposte: 1.", many: " Risposte: {found}.", yes: "true", differ: "{a} non è {b}",
    },
    en: {
      question: "Question", match: "Line {n}: it matches, with {fixed}.", plain: "Line {n}: it matches.", no: "Line {n}: it does not match, because {a} is not {b}.", next: " On to the next one.",
      end: " No more lines.", none: " The answer is false.", one: " Answers: 1.", many: " Answers: {found}.", yes: "true", differ: "{a} is not {b}",
    },
  },
  steps: { run: ({ question }) => look(question), interval: 1400 },
  mount(root, context) {
    const { stepper, t } = context;
    const select = createSelect(context, "question", { label: t("question"), options: QUESTIONS.map((value) => ({ value, text: `?- ${written(context, ...readQuestion(value))}.` })) });
    const list = element("ul", "compare"), rows = clauses.map(({ head }, i) => {
      const row = element("li"), result = element("span");
      row.append(element("code", "", `${i + 1} ${written(context, head)}.`), result);
      return { row, result };
    });
    list.append(...rows.map(({ row }) => row));
    root.append(select.element, list);
    return () => {
      select.update();
      rows.forEach(({ row, result }, i) => {
        const step = i <= stepper.index ? stepper.at(i) : undefined;
        row.toggleAttribute("data-now", i === stepper.index);
        row.toggleAttribute("data-waiting", !step);
        result.textContent = !step ? "…" : step.answer ? `✓ ${settled(context, step.answer) || t("yes")}` : `✗ ${t("differ", { a: written(context, step.last.left), b: written(context, step.last.right) })}`;
        result.style.fontWeight = step?.answer ? "700" : "";
      });
    };
  },
  say(context) {
    const { stepper, t } = context, { line, answer, last, found } = stepper.current, n = line + 1;
    const what = !answer ? t("no", { n, a: written(context, last.left), b: written(context, last.right) }) : answer.length ? t("match", { n, fixed: settled(context, answer) }) : t("plain", { n });
    return what + (stepper.done ? t("end") + t(found > 1 ? "many" : found ? "one" : "none", { found }) : t("next"));
  },
});
