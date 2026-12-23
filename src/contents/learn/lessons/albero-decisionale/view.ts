// What only this lesson draws: the two groups of a question, and the lists of questions. The people and the trees are
// in the kit, for every lesson on trees.
import { bestQuestion, gainOf, gini, questions, split, TINY, type Measure, type Passenger, type Question } from "@/scripts/learn/kit/trees/tree";
import { WOMAN } from "@/scripts/learn/kit/trees/passengers";
import { capital, countText, element, inOrder, mark, personParts, questionText, type Context } from "@/scripts/learn/kit/trees/view";
import "./view.css";

export * from "@/scripts/learn/kit/trees/view";

/** The people who answer no and those who answer yes, side by side, each with what is known of them. */
export function createGroups(context: Context): { element: HTMLElement; update(people: readonly Passenger[], question: Question, note: (group: Passenger[]) => string): void } {
  const root = element("div", "groups");
  root.setAttribute("aria-hidden", "true");
  return {
    element: root,
    update(people, { k, t }, note) {
      const { no, yes } = split([...people], k, t);
      root.replaceChildren(...([["no", no], ["yes", yes]] as const).map(([name, group]) => {
        const list = element("div", "list", ...inOrder(group).map((person) => element("span", "", mark(person.y), element("span", "", `${context.t(person.x[WOMAN] ? "aWoman" : "aMan")}, `, ...personParts(context, person).map((part, i) => (i % 2 ? element("span", "unit", part) : part))))));
        return element("div", "group", element("p", "group-title", element("b", "", capital(context.t(name))), " ", note(group)), list);
      }));
    },
  };
}

/** Every question tried in a group, with its gain: a row and a bar for each. */
export function createTrials(context: Context): { element: HTMLElement; update(people: readonly Passenger[], shown?: number, measure?: Measure): void } {
  const root = element("div", "trials");
  root.setAttribute("aria-hidden", "true");
  return {
    element: root,
    update(people, shown = Infinity, measure = gini) {
      const group = [...people], tried = questions(group).map((question) => ({ ...question, gain: gainOf(group, question.k, question.t, measure) }));
      const most = Math.max(TINY, ...tried.map(({ gain }) => gain));
      let best = -1;
      tried.forEach(({ gain }, i) => {
        if (i <= shown && gain > (tried[best]?.gain ?? 0) + TINY) best = i;
      });
      root.replaceChildren(...tried.map((trial, i) => {
        const bar = element("i", "bar"), seen = i <= shown;
        bar.style.width = seen ? `${(100 * trial.gain) / most}%` : "0";
        const row = element("div", "trial", element("span", "", questionText(context, trial)), element("span", "track", bar), element("b", "", seen ? context.number(trial.gain, 3) : ""));
        row.toggleAttribute("data-now", i === shown);
        row.toggleAttribute("data-best", i === best);
        return row;
      }));
    },
  };
}

/** What a question does to a group, with the calculation written out: the values of the texts below. */
export function gainValues(context: Context, people: readonly Passenger[], { k, t }: Question) {
  const group = [...people], { no, yes } = split(group, k, t), number = (value: number) => context.number(value, 3);
  const before = gini(group), gain = gainOf(group, k, t, gini);
  return {
    question: capital(questionText(context, { k, t })), no: countText(context, no), yes: countText(context, yes), n: people.length,
    gno: number(gini(no)), gyes: number(gini(yes)), nno: no.length, nyes: yes.length, before: number(before), after: number(before - gain), gain: number(gain),
  };
}
export const chosen = (people: readonly Passenger[]) => bestQuestion([...people], gini);
