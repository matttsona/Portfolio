// The code's own demo: the reader's twelve passengers, in the panel or here, and the tree that grows from them.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { age, gini, grown, leavesOf, maxDepth, nodesOf, pclass, survived, table, woman } from "@/scripts/learn/kit/trees/tree";
import { growth, growthWords, sayGrowth } from "../../growing";
import { createKey, createTree, element, personText } from "../../view";

interface State {
  woman: number[];
  pclass: number[];
  age: number[];
  survived: number[];
  maxDepth: number;
}
const people = ({ woman, pclass, age, survived }: Readonly<State>) => table(woman, pclass, age, survived);
let last: { state: Readonly<State>; nodes: ReturnType<typeof nodesOf> } | undefined;
const nodesFor = (state: Readonly<State>) => (last?.state === state ? last : (last = { state, nodes: nodesOf(grown(people(state), state.maxDepth)) })).nodes;
/** Opened on the result; the reader can go back to the first step. */
const opened = new WeakSet<object>();

export default defineDemo({
  initial: { woman, pclass, age, survived, maxDepth } as State,
  text: {
    it: { ...growthWords.it, which: "Passeggero da cambiare", ageLabel: "Età", item: "{n}. {who}, {what}" },
    en: { ...growthWords.en, which: "Passenger to change", ageLabel: "Age", item: "{n}. {who}, {what}" },
  },
  steps: { run: (state) => growth(people(state), state.maxDepth), interval: 1600 },
  mount(root, context) {
    const { store, stepper, signal, t: text } = context, tree = createTree(context);
    if (!opened.has(stepper)) {
      opened.add(stepper);
      stepper.seek(Infinity);
    }
    const select = document.createElement("select"), range = document.createElement("input"), value = document.createElement("output");
    select.append(...age.map((_, i) => Object.assign(document.createElement("option"), { value: String(i) })));
    select.value = "8";
    Object.assign(range, { type: "range", min: "1", max: "75", step: "1" });
    const show = () => {
      const state = store.get(), all = people(state), i = Number(select.value);
      [...select.options].forEach((option, k) => (option.textContent = text("item", { n: k + 1, who: text(state.woman[k] ? "aWoman" : "aMan"), what: personText(context, all[k]) })));
      range.value = String(state.age[i]);
      value.textContent = context.number(state.age[i]);
    };
    select.addEventListener("change", show, { signal });
    range.addEventListener("input", () => store.set({ age: store.get().age.map((years, k) => (k === Number(select.value) ? range.valueAsNumber : years)) }), { signal });
    root.append(createKey(context, { answers: true }), tree.element, element("label", "pick", text("which"), " ", select), element("label", "demo-slider inline", element("span", "", text("ageLabel")), range, value));
    return () => {
      const nodes = nodesFor(store.get()), { at } = stepper.current;
      tree.update(nodes, { done: at + 1, now: nodes[at] });
      show();
    };
  },
  say: (context) => sayGrowth(context, nodesFor(context.store.get()), context.stepper.current.at, context.store.get().maxDepth),
  goals: { pure: (state) => leavesOf(grown(people(state), state.maxDepth)).every((leaf) => gini(leaf.people) === 0) },
});
