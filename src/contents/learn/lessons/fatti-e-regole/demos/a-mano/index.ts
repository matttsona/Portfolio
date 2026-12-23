// A question answered by hand: the reader picks the sentences that answer it, and the map shows them.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { answersOf } from "../../model";
import { readProgram, readQuestion } from "../../parse";
import { FACTS } from "../../program";
import { createMap, element } from "../../view";

/** The lines whose river flows into the Po, found by the engine. */
const { clauses } = readProgram(FACTS);
const into = answersOf(clauses, readQuestion("sfocia(X, po)")).answers.map(([[, { name }]]) => clauses.findIndex(({ head }) => head.args[0].name === name));
/** Down the water, one line after the other. */
function journey(from: string, to: string): number[] {
  const path: number[] = [];
  for (let at = from; at !== to; ) {
    const line = clauses.findIndex(({ head }) => head.args[0].name === at);
    path.push(line);
    at = clauses[line].head.args[1].name;
  }
  return path;
}
const RIGHT = { into, sea: journey("brembo", "adriatico") };
/** The sentences picked, as "2,3". */
const picked = (lines: string) => (lines ? lines.split(",").map(Number) : []);
const same = (lines: string, right: number[]) => picked(lines).join() === [...right].sort((a, b) => a - b).join();

export default defineDemo({
  initial: { question: "into", lines: "" },
  text: {
    it: {
      question: "Domanda", into: "Chi sfocia nel Po?", sea: "L’acqua del Brembo arriva all’Adriatico?", map: "La mappa dei fiumi: ogni freccia va dal fiume a dove sfocia",
      f0: "Il Brembo sfocia nell’Adda.", f1: "Il Serio sfocia nell’Adda.", f2: "L’Adda sfocia nel Po.", f3: "Il Ticino sfocia nel Po.", f4: "Il Po sfocia nell’Adriatico.", f5: "Il Tevere sfocia nel Tirreno.",
      none: "Tocca le frasi che servono per rispondere.", one: "Hai scelto 1 frase: la {list}.", many: "Hai scelto {n} frasi: {list}.",
    },
    en: {
      question: "Question", into: "What flows into the Po?", sea: "Does the Brembo’s water reach the Adriatic?", map: "The map of the rivers: each arrow goes from a river to where it flows",
      f0: "The Brembo flows into the Adda.", f1: "The Serio flows into the Adda.", f2: "The Adda flows into the Po.", f3: "The Ticino flows into the Po.", f4: "The Po flows into the Adriatic.", f5: "The Tiber flows into the Tyrrhenian Sea.",
      none: "Touch the sentences you need for the answer.", one: "You have chosen 1 sentence: number {list}.", many: "You have chosen {n} sentences: {list}.",
    },
  },
  mount(root, context) {
    const { store, t, signal } = context;
    const choice = createChoice(context, "question", { label: t("question"), options: [{ value: "into", text: t("into") }, { value: "sea", text: t("sea") }] });
    choice.element.classList.add("wide");
    const desk = element("div", "desk map"), sentences = element("div", "sentences"), map = createMap(context, t("map"));
    const buttons = clauses.map((_, i) => {
      const button = element("button");
      button.type = "button";
      button.append(element("i", "", String(i + 1)), t(`f${i}` as "f0"));
      button.addEventListener("click", () => {
        const now = picked(store.get().lines);
        store.set({ lines: (now.includes(i) ? now.filter((line) => line !== i) : [...now, i].sort((a, b) => a - b)).join() });
      }, { signal });
      return button;
    });
    sentences.append(...buttons);
    desk.append(sentences, map.element);
    root.append(choice.element, desk);
    return () => {
      const now = picked(store.get().lines);
      buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(now.includes(i))));
      map.update(now);
      choice.update();
    };
  },
  say({ store, t }) {
    const list = picked(store.get().lines).map((i) => i + 1);
    return list.length ? t(list.length > 1 ? "many" : "one", { n: list.length, list: list.join(", ") }) : t("none");
  },
  goals: {
    into: ({ question, lines }) => question === "into" && same(lines, RIGHT.into),
    sea: ({ question, lines }) => question === "sea" && same(lines, RIGHT.sea),
  },
});
