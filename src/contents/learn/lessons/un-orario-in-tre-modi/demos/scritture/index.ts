// One rule of the small school, written in the three ways: a goal for Prolog, pairs of boxes, a mark on a string.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { draws } from "@/scripts/learn/kit/genetic";
import { goalsOf, people } from "../../model";
import { faultsIn, idsOf, ruleIn, SCHOOLS, SMALL_REQUESTS } from "../../samples";
import { element, type SubjectId, WORDS } from "../../view";
import { NAMES } from "../../words";

const SCHOOL = SCHOOLS.small, IDS = idsOf("small") as SubjectId[], RULES = ["teacher", "room", "day", "home", "hours"] as const;
type Rule = (typeof RULES)[number];
/** The string the marks are shown on: the first one of a draw. */
const STRING = people(SCHOOL, () => 0, draws(5)).create();

export default defineDemo({
  initial: { rule: "teacher" },
  text: {
    it: {
      rule: "La regola", teacher: "Insegnante", room: "Laboratorio", day: "Giorno", home: "A casa", hours: "Ore",
      prolog: "Prolog", constraints: "Vincoli", genetic: "Genetico",
      prologMany: "e altri {n} obiettivi come questo", prologHours: "un obiettivo `ora` per ogni lezione: {n}",
      teacherBoxes: "Due caselle alla stessa ora, in classi diverse, hanno materie diverse. Coppie: {n}.", roomBoxes: "Le stesse coppie, {n}: non possono avere scienze e tecnologia insieme.", dayBoxes: "Due caselle della stessa classe nello stesso giorno hanno materie diverse. Coppie: {n}.",
      homeBoxes: "Le caselle di quel giorno perdono quella materia prima di cominciare. Valori tolti: {n}.", hoursBoxes: "Per ogni materia di ogni classe, una casella con i gruppi di giorni possibili. Caselle: {n}.",
      string: "Una stringa a sorte, 1A e poi 1B", marks: "Scontri di questo tipo: {n}. Ognuno vale un punto.", hoursMarks: "Nessun punto: la stringa nasce con le ore giuste, e poi si scambiano soltanto.",
      say: "La regola: {rule}", teacherSay: "un insegnante non è in due classi alla stessa ora.", roomSay: "in laboratorio c’è una classe per volta.", daySay: "in una classe una materia non c’è due volte nello stesso giorno.", homeSay: "chi ha chiesto un giorno a casa non fa lezione quel giorno.", hoursSay: "ogni classe fa tutte le ore di ogni materia.",
    },
    en: {
      rule: "The rule", teacher: "Teacher", room: "Laboratory", day: "Day", home: "At home", hours: "Hours",
      prolog: "Prolog", constraints: "Constraints", genetic: "Genetic",
      prologMany: "and {n} more goals like this", prologHours: "an `hour` goal for each lesson: {n}",
      teacherBoxes: "Two boxes at the same time, in different classes, have different subjects. Pairs: {n}.", roomBoxes: "The same pairs, {n}: they cannot have science and technology together.", dayBoxes: "Two boxes of the same class on the same day have different subjects. Pairs: {n}.",
      homeBoxes: "The boxes of that day lose that subject before starting. Values removed: {n}.", hoursBoxes: "For each subject of each class, a box with the possible groups of days. Boxes: {n}.",
      string: "A string at random, 1A and then 1B", marks: "Clashes of this kind: {n}. Each one is a point.", hoursMarks: "No points: the string is born with the right hours, and after that they are only swapped.",
      say: "The rule: {rule}", teacherSay: "a teacher is not in two classes at the same time.", roomSay: "there is one class at a time in the laboratory.", daySay: "in a class, a subject is not there twice on the same day.", homeSay: "whoever has asked for a day at home does not teach on that day.", hoursSay: "every class has all the hours of every subject.",
    },
  },
  mount(root, context) {
    const { store, t, locale } = context, words = WORDS[locale], goals = goalsOf(SCHOOL, SMALL_REQUESTS, NAMES[locale]);
    const rule = createChoice(context, "rule", { label: t("rule"), options: RULES.map((value) => ({ value, text: t(value) })) });
    rule.element.classList.add("rule-choice");
    const block = (name: "prolog" | "constraints" | "genetic", ...parts: HTMLElement[]) => {
      const box = element("section", "way-block");
      box.append(element("h4", "", t(name)), ...parts);
      return box;
    };
    const goal = element("code"), many = element("p"), boxes = element("p"), string = element("p", "gene-line"), marks = element("p");
    string.setAttribute("role", "img");
    const letters = STRING.map((subject) => element("i", "", words.short[IDS[subject]]));
    string.append(...letters);
    root.append(rule.element, block("prolog", goal, many), block("constraints", boxes), block("genetic", element("small", "", t("string")), string, marks));
    return () => {
      const name = store.get().rule as Rule, { example, goals: all, boxes: count } = ruleIn(SCHOOL, SMALL_REQUESTS, name, goals), faults = faultsIn(SCHOOL, STRING, SMALL_REQUESTS).filter(({ kind }) => kind === name), bad = new Set(faults.flatMap(({ at }) => at));
      rule.update();
      goal.textContent = example;
      many.textContent = name === "hours" ? t("prologHours", { n: all }).replaceAll("`", "") : t("prologMany", { n: all - 1 });
      boxes.textContent = t(`${name}Boxes`, { n: count });
      letters.forEach((letter, i) => letter.toggleAttribute("data-bad", bad.has(i)));
      string.setAttribute("aria-label", letters.map((letter) => letter.textContent).join(" "));
      marks.textContent = name === "hours" ? t("hoursMarks") : t("marks", { n: faults.length });
    };
  },
  say: ({ store, t }) => t("say", { rule: t(`${store.get().rule as Rule}Say`) }),
});
