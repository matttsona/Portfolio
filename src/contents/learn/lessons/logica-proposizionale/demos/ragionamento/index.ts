// An argument checked in all its cases: the rows where a premise is false drop out, then the conclusion is looked at.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { type Argument, ARGUMENTS, holds, linesOf } from "../../samples";
import { createTable, element, VALUES } from "../../view";

const FORMS = Object.keys(ARGUMENTS) as Argument[], TOPICS = ["rain", "train", "nonsense"] as const;
type Topic = (typeof TOPICS)[number];

export default defineDemo({
  initial: { form: "ponens", topic: "rain" },
  text: {
    it: {
      form: "Ragionamento", topic: "Di che cosa parla", rain: "Pioggia", train: "Treno", nonsense: "Inventato", table: "I quattro casi", so: "quindi", then: "Quindi",
      "rain_P→Q": "Se piove, la strada è bagnata.", rain_P: "Piove.", rain_Q: "La strada è bagnata.", "rain_¬P": "Non piove.", "rain_¬Q": "La strada non è bagnata.",
      "train_P→Q": "Se è domenica, il treno non passa.", train_P: "È domenica.", train_Q: "Il treno non passa.", "train_¬P": "Non è domenica.", "train_¬Q": "Il treno passa.",
      "nonsense_P→Q": "Se il blip è zurro, il gnac fischia.", nonsense_P: "Il blip è zurro.", nonsense_Q: "Il gnac fischia.", "nonsense_¬P": "Il blip non è zurro.", "nonsense_¬Q": "Il gnac non fischia.",
      start: "Due premesse e una conclusione. I casi possibili sono quattro.", rule: "Prima premessa, P → Q. Esce la riga in cui è falsa: ne restano {n}.", premise: "Seconda premessa, {premise}. Escono le righe in cui è falsa: {left}.", one: "ne resta 1", many: "ne restano {n}",
      good: "Nelle righe rimaste la conclusione è vera. Il ragionamento regge.", bad: "C’è una riga con le premesse vere e la conclusione falsa: P = {p}, Q = {q}. Il ragionamento non regge.", marks: "Esito",
    },
    en: {
      form: "Argument", topic: "What it is about", rain: "Rain", train: "Train", nonsense: "Made up", table: "The four cases", so: "so", then: "So",
      "rain_P→Q": "If it rains, the road is wet.", rain_P: "It is raining.", rain_Q: "The road is wet.", "rain_¬P": "It is not raining.", "rain_¬Q": "The road is not wet.",
      "train_P→Q": "If it is Sunday, the train does not run.", train_P: "It is Sunday.", train_Q: "The train does not run.", "train_¬P": "It is not Sunday.", "train_¬Q": "The train runs.",
      "nonsense_P→Q": "If the blip is zurry, the gnack whistles.", nonsense_P: "The blip is zurry.", nonsense_Q: "The gnack whistles.", "nonsense_¬P": "The blip is not zurry.", "nonsense_¬Q": "The gnack does not whistle.",
      start: "Two premises and a conclusion. There are four possible cases.", rule: "First premise, P → Q. The row where it is false drops out: {n} are left.", premise: "Second premise, {premise}. The rows where it is false drop out: {left}.", one: "1 is left", many: "{n} are left",
      good: "In the rows left the conclusion is true. The argument holds.", bad: "There is a row with true premises and a false conclusion: P = {p}, Q = {q}. The argument does not hold.", marks: "Outcome",
    },
  },
  steps: {
    *run() {
      for (let step = 0; step < 4; step++) yield step;
    },
    inputs: ["form"],
    interval: 1800,
  },
  mount(root, context) {
    const { store, stepper, t, locale } = context;
    const form = createChoice(context, "form", { label: t("form"), options: FORMS.map((value) => ({ value, text: `${ARGUMENTS[value][0]} ${t("so")} ${ARGUMENTS[value][1]}` })) });
    const topic = createChoice(context, "topic", { label: t("topic"), options: TOPICS.map((value) => ({ value, text: t(value) })) });
    form.element.classList.add("forms");
    const words = element("ol", "premises"), lines = [0, 1, 2].map(() => element("li")), table = createTable(locale, t("table")), desk = element("div", "desk");
    words.append(...lines);
    desk.append(words, table.element);
    root.append(form.element, topic.element, desk);
    return () => {
      const { form: which, topic: about } = store.get(), argument = which as Argument, [premise, conclusion] = ARGUMENTS[argument], step = stepper.current;
      form.update();
      topic.update();
      const say = (part: string) => t(`${about as Topic}_${part as "P"}`);
      lines[0].textContent = say("P→Q");
      lines[1].textContent = say(premise);
      lines[2].textContent = `${t("then")} ${say(conclusion)[0].toLowerCase()}${say(conclusion).slice(1)}`;
      lines.forEach((line, i) => line.toggleAttribute("data-now", i === step - 1));
      table.update(["P", "Q", "P → Q", premise, conclusion], 2, linesOf(argument).map((line) => {
        const out = (step > 0 && !line.rule) || (step > 1 && !line.premise);
        return { cells: [line.row.P, line.row.Q, line.rule, step > 0 ? line.premise : null, step > 1 ? line.conclusion : null], out, mark: step === 3 && !out ? (line.conclusion ? "✓" : "✗") : "" };
      }), t("marks"));
    };
  },
  say({ store, stepper, t, locale }) {
    const argument = store.get().form as Argument, lines = linesOf(argument), step = stepper.current;
    if (!step) return t("start");
    if (step === 1) return t("rule", { n: lines.filter(({ rule }) => rule).length });
    const left = lines.filter(({ rule, premise }) => rule && premise);
    if (step === 2) return t("premise", { premise: ARGUMENTS[argument][0], left: t(left.length > 1 ? "many" : "one", { n: left.length }) });
    const broken = left.find(({ conclusion }) => !conclusion), write = (value: boolean) => VALUES[locale][value ? 0 : 1];
    return broken ? t("bad", { p: write(broken.row.P), q: write(broken.row.Q) }) : t("good");
  },
  goals: { friend: ({ form }) => !holds(form as Argument) },
});
