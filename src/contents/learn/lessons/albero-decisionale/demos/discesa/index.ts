// A passenger who was not among the twelve goes down their tree, a question at a time.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { grown, nodesOf, path, twelve } from "@/scripts/learn/kit/trees/tree";
import { answerText, growthWords } from "../../growing";
import { capital, countText, createKey, createTree, element, questionText } from "../../view";

const root12 = grown(twelve), nodes = nodesOf(root12);
interface State {
  sex: string;
  pclass: string;
  age: number;
}
const x = ({ sex, pclass, age }: Readonly<State>) => [sex === "woman" ? 1 : 0, Number(pclass), age];

export default defineDemo({
  initial: { sex: "woman", pclass: "3", age: 26 } as State,
  text: {
    it: {
      ...growthWords.it, sex: "Sesso", class: "Classe", ageLabel: "Età", say: "{q} {a}. {next}", next: "Prossima domanda: «{q}»",
      start: "Si parte dall’alto. Prima domanda: «{q}»", end: "È una foglia: qui sono finiti {count}. Il modello risponde «{answer}».",
    },
    en: {
      ...growthWords.en, sex: "Sex", class: "Class", ageLabel: "Age", say: "{q} {a}. {next}", next: "Next question: “{q}”",
      start: "It starts at the top. First question: “{q}”", end: "This is a leaf: {count} ended up here. The model answers “{answer}”.",
    },
  },
  steps: {
    *run(state) {
      for (let i = 0; i < path(root12, x(state)).length; i++) yield { i };
    },
    interval: 1600,
  },
  mount(root, context) {
    const { store, stepper, t: text } = context, tree = createTree(context);
    const sex = createChoice(context, "sex", { label: text("sex"), options: [{ value: "woman", text: text("aWoman") }, { value: "man", text: text("aMan") }] });
    const pclass = createChoice(context, "pclass", { label: text("class"), options: ["1", "2", "3"].map((value) => ({ value, text: `${value}` })) });
    const age = createSlider(context, "age", { label: text("ageLabel"), min: 1, max: 75 });
    for (const { element } of [sex, pclass]) element.classList.add("tight");
    root.append(createKey(context, { answers: true }), tree.element, element("div", "person-controls", sex.element, pclass.element), element("div", "inline", age.element));
    return () => {
      const way = path(root12, x(store.get())).slice(0, stepper.current.i + 1);
      tree.update(nodes, { path: way, now: way.at(-1) });
      for (const control of [sex, pclass, age]) control.update();
    };
  },
  say(context) {
    const { t: text } = context, { i } = context.stepper.current, way = path(root12, x(context.store.get())), node = way[i];
    const next = node.question ? text("next", { q: questionText(context, node.question) }) : text("end", { count: countText(context, node.people), answer: answerText(context, node.people) });
    if (i === 0) return text("start", { q: questionText(context, node.question!) });
    return text("say", { q: capital(questionText(context, way[i - 1].question!)), a: capital(text(node === way[i - 1].yes ? "yes" : "no")), next });
  },
});
