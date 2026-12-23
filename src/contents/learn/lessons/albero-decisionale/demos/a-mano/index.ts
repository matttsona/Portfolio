// The first question chosen by hand: the two groups it makes, and the mistakes if each answers like most of its people.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { questions, split, twelve, type Question } from "@/scripts/learn/kit/trees/tree";
import { AGE, CLASS, WOMAN } from "@/scripts/learn/kit/trees/passengers";
import { capital, countText, createGroups, createKey, element, questionText, survivors, words } from "../../view";

interface State {
  which: string;
  t: number;
}
const asked = ({ which, t }: Readonly<State>): Question => (which === "woman" ? { k: WOMAN, t: 0.5 } : which === "second" ? { k: CLASS, t: 1.5 } : which === "third" ? { k: CLASS, t: 2.5 } : { k: AGE, t });
const wrongIn = (group: typeof twelve) => Math.min(survivors(group), group.length - survivors(group));
function wrong({ k, t }: Question): [number, number] {
  const { no, yes } = split(twelve, k, t);
  return [wrongIn(no), wrongIn(yes)];
}
const total = (question: Question) => wrong(question)[0] + wrong(question)[1];
const least = Math.min(...questions(twelve).map(total));

export default defineDemo({
  initial: { which: "third", t: 30 } as State,
  text: {
    it: { ...words.it, choice: "Domanda", ageChoice: "età?", limit: "Età, almeno", say: "{q} No: {no}. Sì: {yes}. Errori se ogni gruppo risponde come la maggioranza: {a} + {b} = {all} su 12." },
    en: { ...words.en, choice: "Question", ageChoice: "age?", limit: "Age, at least", say: "{q} No: {no}. Yes: {yes}. Errors if each group answers like the majority of its people: {a} + {b} = {all} out of 12." },
  },
  mount(root, context) {
    const { store, t: text } = context, groups = createGroups(context);
    const choice = createChoice(context, "which", {
      label: text("choice"),
      options: [{ value: "woman", text: text("woman") }, { value: "second", text: text("second") }, { value: "third", text: text("third") }, { value: "age", text: text("ageChoice") }],
    });
    choice.element.classList.add("wrap", "tight");
    const slider = createSlider(context, "t", { label: text("limit"), min: 7, max: 58 });
    // (Moving the age asks about the age.)
    slider.element.addEventListener("input", () => store.set({ which: "age" }), { signal: context.signal });
    root.append(createKey(context), groups.element, choice.element, element("div", "inline", slider.element));
    return () => {
      groups.update(twelve, asked(store.get()), (group) => countText(context, group));
      choice.update();
      slider.update();
    };
  },
  say(context) {
    const question = asked(context.store.get()), { no, yes } = split(twelve, question.k, question.t), [a, b] = wrong(question);
    return context.t("say", { q: capital(questionText(context, question)), no: countText(context, no), yes: countText(context, yes), a, b, all: a + b });
  },
  goals: { best: (state) => total(asked(state)) === least },
});
