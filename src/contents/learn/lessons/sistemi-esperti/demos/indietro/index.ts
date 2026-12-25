// Backwards: the program starts from its conclusions and asks the reader only what the open rules need. It can say why it
// asks, and how it got to its answer.
import { defineDemo } from "@/scripts/learn/kit/demo";
import type { Rule } from "../../model";
import { askable, BASES, consult, numberOf } from "../../samples";
import { button, createRules, element } from "../../view";
import { adviceOf, nameOf, questionOf } from "../../words";

const BASE = BASES.bike, RULES: Rule[] = BASE.rules, ALL = askable(BASE).length;
/** The answers so far, as "flat=1;pumped=0", in the order they were given. */
const read = (answers: string): Record<string, boolean> => Object.fromEntries(answers.split(";").filter(Boolean).map((pair) => [pair.split("=")[0], pair.endsWith("1")]));

export default defineDemo({
  initial: { answers: "", telling: "" },
  text: {
    it: {
      yes: "Sì", no: "No", why: "Perché me lo chiedi?", how: "Come ci sei arrivato?", again: "Ricomincia", said: "Le tue risposte", none: "ancora nessuna", rules: "Le regole",
      because: "Voglio sapere se la risposta è «{goal}». La dà la regola {n}.", chain: " Le serve «{fact}», che si ricava con la regola {n}.",
      because2: " Una delle sue condizioni è «{fact}».", path: "Ho usato {rules}: {text}.", rule: "la regola {n}", then: "poi la regola {n}",
      nothing: "Nessuna regola porta a una conclusione. Non ho niente da dirti.", nothingWhy: "Ho provato tutte e sei le conclusioni che conosco. A ognuna mancava almeno una condizione.",
      count: "Domande fatte: {n}. In avanti, con tutti i fatti chiesti prima di cominciare, ne servivano {all}.",
      now: "Domanda {n}. Rispondi sì o no, oppure chiedi il perché.",
    },
    en: {
      yes: "Yes", no: "No", why: "Why do you ask?", how: "How did you get there?", again: "Start again", said: "Your answers", none: "none yet", rules: "The rules",
      because: "I want to know whether the answer is “{goal}”. Rule {n} gives it.", chain: " It needs “{fact}”, which rule {n} draws.",
      because2: " One of its conditions is “{fact}”.", path: "I used {rules}: {text}.", rule: "rule {n}", then: "then rule {n}",
      nothing: "No rule leads to a conclusion. I have nothing to tell you.", nothingWhy: "I have tried all six conclusions I know. Each of them lacked at least one condition.",
      count: "Questions asked: {n}. Forwards, with all the facts asked for before starting, it would have taken {all}.",
      now: "Question {n}. Answer yes or no, or ask the reason.",
    },
  },
  mount(root, context) {
    const { store, t, locale, signal, more } = context;
    const answer = (value: boolean) => {
      const { answers } = store.get(), { question } = consult(BASE, read(answers));
      if (question) store.set({ answers: [...answers.split(";").filter(Boolean), `${question}=${Number(value)}`].join(";"), telling: "" });
    };
    const asking = element("p", "asking"), acts = element("div", "acts"), told = element("p", "told"), said = element("ul", "said"), rules = createRules(context);
    const yes = button(t("yes"), () => answer(true), signal), no = button(t("no"), () => answer(false), signal);
    const tell = button("", () => store.set({ telling: store.get().telling ? "" : "1" }), signal, "plain"), again = button(t("again"), () => store.set({ answers: "", telling: "" }), signal, "plain");
    acts.append(yes, no, tell, again);
    const desk = element("div", "desk talk"), left = element("div"), right = element("div");
    left.append(asking, acts, told);
    right.append(element("p", "over", t("said")), said);
    desk.append(left, right);
    root.append(desk);
    more.append(element("p", "over", t("rules")), rules.element);
    return () => {
      const { answers, telling } = store.get(), given = read(answers), now = consult(BASE, given), { question, why, advice, how } = now;
      asking.textContent = question ? questionOf(question, locale) : advice ? `${adviceOf(advice, locale)}.` : t("nothing");
      yes.hidden = no.hidden = !question;
      tell.textContent = t(question ? "why" : "how");
      tell.setAttribute("aria-pressed", String(Boolean(telling)));
      told.textContent = !telling ? "" : question ? reason(why) : advice ? path(how) : t("nothingWhy");
      said.replaceChildren(...(Object.keys(given).length ? Object.entries(given).map(([fact, value]) => {
        const item = element("li", "", `${questionOf(fact, locale)} `);
        item.append(element("b", "", t(value ? "yes" : "no")));
        return item;
      }) : [element("li", "", t("none"))]));
      rules.update(RULES, question ? { ready: why } : { done: how });
    };
    function reason(why: Rule[]): string {
      const lines = why.map((rule) => numberOf(RULES, rule)), [first, ...rest] = why;
      return t("because", { goal: nameOf(first.then, locale), n: lines[0] }) + rest.map((rule, i) => t("chain", { fact: nameOf(rule.then, locale), n: lines[i + 1] })).join("") + t("because2", { fact: nameOf(consult(BASE, read(store.get().answers)).question!, locale) });
    }
    function path(how: Rule[]): string {
      const lines = how.map((rule) => numberOf(RULES, rule));
      return t("path", { rules: lines.map((n, i) => t(i ? "then" : "rule", { n })).join(", "), text: how.map((rule) => rule.when.map((fact) => nameOf(fact, locale)).join(" + ")).concat(nameOf(how.at(-1)!.then, locale)).join(" → ") });
    }
  },
  say({ store, t }) {
    const { answers } = store.get(), { question, asked } = consult(BASE, read(answers));
    return question ? t("now", { n: asked.length + 1 }) : t("count", { n: asked.length, all: ALL });
  },
  goals: {
    gears: ({ answers }) => consult(BASE, read(answers)).advice === "gears",
    silent: ({ answers }) => { const { question, advice } = consult(BASE, read(answers)); return !question && !advice; },
  },
});
