// A passenger goes down every tree of the forest, one after another, and the votes are counted.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { majority, path } from "@/scripts/learn/kit/trees/tree";
import { forestOf, parts } from "../../forest";
import { createBallots, createWay, element, keyOf, signed, words } from "../../view";

const TREES = 100;
const forest = () => forestOf(parts.training, 2, 1);
interface State {
  sex: string;
  pclass: string;
  age: number;
  relatives: number;
}
const x = ({ sex, pclass, age, relatives }: Readonly<State>) => [sex === "woman" ? 1 : 0, Number(pclass), age, relatives];
const answer = (i: number, passenger: readonly number[]) => majority(path(forest().at(i).root, passenger).at(-1)!.people);

export default defineDemo({
  initial: { sex: "man", pclass: "1", age: 30, relatives: 0 } as State,
  text: {
    it: {
      ...words.it, yesVote: "vota sopravvissuto, +1", noVote: "vota morto, −1", sex: "Sesso", class: "Classe", ageLabel: "Età", family: "Familiari",
      say: "Albero {i}: {q} domande, e il voto è «{answer}», {one}. Finora {yes} voti contro {no}: S = {sum}.", sayOne: "Albero {i}: 1 domanda, e il voto è «{answer}», {one}. Finora {yes} voti contro {no}: S = {sum}.",
      end: "Hanno votato tutti: {yes} «sopravvissuto», {no} «morto». S = {sum}: la foresta risponde «{answer}».",
    },
    en: {
      ...words.en, yesVote: "votes survived, +1", noVote: "votes died, −1", sex: "Sex", class: "Class", ageLabel: "Age", family: "Relatives",
      say: "Tree {i}: {q} questions, and the vote is “{answer}”, {one}. So far {yes} votes to {no}: S = {sum}.", sayOne: "Tree {i}: 1 question, and the vote is “{answer}”, {one}. So far {yes} votes to {no}: S = {sum}.",
      end: "They have all voted: {yes} “survived”, {no} “died”. S = {sum}: the forest answers “{answer}”.",
    },
  },
  steps: {
    *run(state) {
      const passenger = x(state);
      for (let i = 0; i < TREES; i++) yield { vote: answer(i, passenger) };
    },
    interval: 380,
  },
  mount(root, context) {
    const { store, stepper, t } = context, way = createWay(150), ballots = createBallots(TREES);
    const sex = createChoice(context, "sex", { label: t("sex"), options: [{ value: "woman", text: t("aWoman") }, { value: "man", text: t("aMan") }] });
    const pclass = createChoice(context, "pclass", { label: t("class"), options: ["1", "2", "3"].map((value) => ({ value, text: value })) });
    const age = createSlider(context, "age", { label: t("ageLabel"), min: 1, max: 75 }), relatives = createSlider(context, "relatives", { label: t("family"), min: 0, max: 7 });
    for (const { element } of [sex, pclass]) element.classList.add("tight");
    for (const { element } of [age, relatives]) element.classList.add("inline");
    const [yes, no] = ["data-yes", "data-no"].map((name) => {
      const box = element("i");
      box.setAttribute(name, "");
      return element("span", "ballots one", box);
    });
    root.append(way.element, ballots.element, keyOf([yes, t("yesVote")], [no, t("noVote")]), element("div", "person-controls", sex.element, pclass.element), age.element, relatives.element);
    return () => {
      const { root } = forest().at(stepper.index);
      way.update(root, path(root, x(store.get())));
      ballots.update(Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!.vote));
      for (const control of [sex, pclass, age, relatives]) control.update();
    };
  },
  say({ store, stepper, t }) {
    const i = stepper.index + 1, yes = Array.from({ length: i }, (_, k) => stepper.at(k)!.vote).filter(Boolean).length, no = i - yes, sum = signed(yes - no);
    if (i === TREES) return t("end", { yes, no, sum, answer: t(yes > no ? "survived" : "died") });
    const { vote } = stepper.current, q = path(forest().at(i - 1).root, x(store.get())).length - 1;
    return t(q === 1 ? "sayOne" : "say", { i, q, answer: t(vote ? "survived" : "died"), one: vote ? "+1" : "−1", yes, no, sum });
  },
  goals: {
    // Nearly as many on one side as on the other.
    split(state) {
      const passenger = x(state);
      let yes = 0;
      for (let i = 0; i < TREES; i++) yes += answer(i, passenger);
      return yes >= 45 && yes <= 55;
    },
  },
});
