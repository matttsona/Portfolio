// The reader's own program and question. What cannot be read is told with its line, and the last good one stays.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { answersOf, solve } from "../../model";
import { readProgram, ReadError, readQuestion, type Mistake } from "../../parse";
import { anyDistance, fromLanguage, inLanguage } from "../../program";
import { answersSoFar, answerText, createTree, element, saySearch, searchWords } from "../../view";

export const LIMIT = 200;
const yes = (program: string, question: string) => {
  try {
    return answersOf(readProgram(program).clauses, readQuestion(question), LIMIT).answers.length > 0;
  } catch {
    return false;
  }
};
const opened = new WeakSet<object>();

const mistakes = {
  it: {
    stop: "Riga {line}: manca il punto alla fine.",
    capital: "Riga {line}: «{piece}» comincia con la maiuscola, e quindi è una variabile. Il nome di un fatto va in minuscolo.",
    bracket: "Riga {line}: qui non mi aspettavo «{piece}». Controlla le parentesi: ognuna che si apre va chiusa.",
    comma: "Riga {line}: prima di «{piece}» manca una virgola.",
    sign: "Riga {line}: il segno «{piece}» qui non si usa. Bastano lettere, cifre, parentesi, virgole, il punto, :- e i segni di confronto.",
    space: "Riga {line}: fra «{piece}» e la parentesi non ci vuole lo spazio.",
    term: "Riga {line}: qui manca un nome, un numero o una variabile. C’è «{piece}».",
    goal: "Riga {line}: «{piece}» da solo non è un fatto né un obiettivo. Scrivi un nome minuscolo con le parentesi, per esempio sfocia(adda, po).",
    nested: "Riga {line}: «{piece}» ha argomenti propri. Questo piccolo motore accetta solo nomi, numeri e variabili dentro le parentesi.",
    empty: "Scrivi almeno una riga.",
    asking: "Riga {line}: ?- introduce una domanda. Nel programma non ci va: scrivila nel riquadro della domanda.",
  },
  en: {
    stop: "Line {line}: the full stop at the end is missing.",
    capital: "Line {line}: “{piece}” starts with a capital, which makes it a variable. The name of a fact is in lower case.",
    bracket: "Line {line}: “{piece}” was not expected here. Check the brackets: each one that opens has to close.",
    comma: "Line {line}: a comma is missing before “{piece}”.",
    sign: "Line {line}: the sign “{piece}” is not used here. Letters, digits, brackets, commas, the full stop, :- and the comparison signs are all you need.",
    space: "Line {line}: there must be no space between “{piece}” and the bracket.",
    term: "Line {line}: a name, a number or a variable is missing here. There is “{piece}”.",
    goal: "Line {line}: “{piece}” on its own is neither a fact nor a goal. Write a name in lower case with its brackets, such as flows(adda, po).",
    nested: "Line {line}: “{piece}” has arguments of its own. This small engine takes only names, numbers and variables inside the brackets.",
    empty: "Write at least one line.",
    asking: "Line {line}: ?- introduces a question. It does not belong in the program: write it in the question’s box.",
  },
} satisfies Record<"it" | "en", Record<Mistake, string>>;

export default defineDemo({
  initial: { program: anyDistance(), question: "arriva(X, adriatico)" },
  text: {
    it: { ...searchWords.it, ...mistakes.it, answers: "Risposte", none: "false", soFar: "finora nessuna", inQuestion: "Nella domanda. ", nothing: "la fine del testo" },
    en: { ...searchWords.en, ...mistakes.en, answers: "Answers", none: "false", soFar: "none so far", inQuestion: "In the question. ", nothing: "the end of the text" },
  },
  steps: { run: ({ program, question }) => solve(readProgram(program).clauses, readQuestion(question), LIMIT), interval: 1400 },
  mount(root, context) {
    const { store, stepper, t, locale, signal } = context;
    // Opened on the answers; the steps can be seen from the first.
    if (!opened.has(stepper)) {
      opened.add(stepper);
      stepper.seek(Infinity);
    }
    const problem = element("p", "rule-problem"), result = element("p", "result"), tree = createTree(context, () => 14 * 26, lineOf);
    problem.setAttribute("role", "status");
    const field = (key: "program" | "question", input: HTMLTextAreaElement | HTMLInputElement, label: string) => {
      const box = element("label", "rule-field");
      Object.assign(input, { autocomplete: "off", spellcheck: false, maxLength: key === "program" ? 1200 : 120 });
      input.setAttribute("autocapitalize", "off");
      box.append(element("span", "", label), input);
      input.addEventListener("input", () => {
        const text = fromLanguage(input.value, locale);
        try {
          if (key === "program") readProgram(text);
          else readQuestion(text);
          input.setAttribute("aria-invalid", "false");
          problem.textContent = "";
          store.set({ [key]: text });
        } catch (error) {
          if (!(error instanceof ReadError)) throw error;
          input.setAttribute("aria-invalid", "true");
          problem.textContent = `${key === "question" ? t("inQuestion") : ""}${t(error.code, { line: String(error.line), piece: error.piece || t("nothing") })}`;
        }
      }, { signal });
      return { key, input, box };
    };
    const area = Object.assign(element("textarea"), { rows: 9 });
    const fields = [field("program", area, t("program")), field("question", Object.assign(element("input"), { type: "text" }), t("question"))];
    const desk = element("div", "desk even"), left = element("div"), right = element("div");
    left.append(...fields.map(({ box }) => box), problem);
    right.append(result, element("p", "desk-title", t("tree")), tree.element);
    desk.append(left, right);
    root.append(desk);
    return () => {
      for (const { key, input } of fields) {
        const text = inLanguage(store.get()[key], locale);
        // (Not under the reader's fingers.)
        if (document.activeElement !== input && input.getAttribute("aria-invalid") !== "true") input.value = text;
      }
      const answers = answersSoFar(context), over = stepper.current.kind === "over";
      result.textContent = `${t("answers")}: ${answers.length ? answers.map((answer) => answerText(context, answer)).join("; ") : t(over ? "none" : "soFar")}`;
      tree.update();
    };

    /** The line of the text, which may have empty lines and comments. */
    function lineOf(i: number): number {
      return readProgram(store.get().program).lines[i];
    }
  },
  say: (context) => saySearch(context, (i) => readProgram(context.store.get().program).lines[i]),
  goals: {
    oglio: ({ program }) => yes(program, "sfocia(oglio, po)") && yes(program, "arriva(oglio, adriatico)") && !yes(program, "sfocia(oglio, adriatico)"),
    meets: ({ program }) => ["brembo, serio", "serio, brembo", "adda, ticino"].every((pair) => yes(program, `incontra(${pair})`)) && ["brembo, ticino", "po, tevere", "brembo, adda"].every((pair) => !yes(program, `incontra(${pair})`)),
  },
});
