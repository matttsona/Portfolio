// Three answers given by hand, then the eight worlds one at a time: each lands on the pile of how many it makes right.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { mean } from "../../model";
import { hits, KNOWN, UNSEEN, WORLDS } from "../../samples";
import { createLabels, createMushroom, element, words } from "../../view";

const KEYS = ["none", "two", "three"] as const;
type State = Record<(typeof KEYS)[number], string>;
const answersOf = (state: State) => KEYS.map((key) => Number(state[key]));
const countsOf = (state: State, worlds: number) => WORLDS.slice(0, worlds).map((world) => hits(answersOf(state), world));

export default defineDemo({
  initial: { none: "0", two: "0", three: "0" } as State,
  text: {
    it: {
      ...words.it, known: "Cinque specie già note", unseen: "Tre mai viste: scegli tu", none: "0 segni", two: "2 segni", three: "3 segni", pile: "{n} giuste", pileOne: "1 giusta",
      start: "Scegli le tre risposte, poi guarda gli otto mondi possibili, uno alla volta.", world: "In questo mondo sono {a}, {b} e {c}: ne indovini {n}. Finora la media è {mean}.", end: "I mondi sono finiti: 0 giuste in uno, 1 in tre, 2 in tre, 3 in uno. In media {mean}.",
    },
    en: {
      ...words.en, known: "Five kinds already known", unseen: "Three never seen: you choose", none: "0 signs", two: "2 signs", three: "3 signs", pile: "{n} right", pileOne: "1 right",
      start: "Choose the three answers, then look at the eight possible worlds, one at a time.", world: "In this world they are {a}, {b} and {c}: you get {n} right. The mean so far is {mean}.", end: "The worlds are finished: 0 right in one, 1 in three, 2 in three, 3 in one. The mean is {mean}.",
    },
  },
  steps: {
    *run() {
      for (let worlds = 0; worlds <= WORLDS.length; worlds++) yield worlds;
    },
    inputs: [],
    interval: 1400,
  },
  mount(root, context) {
    const { store, stepper, t, glide } = context, known = element("div", "known"), unseen = element("div", "unseen"), piles = element("div", "piles");
    for (const { kind, poison } of KNOWN) {
      const one = element("p");
      one.append(createMushroom(kind), element("span", "", t(poison ? "poison" : "good")));
      known.append(one);
    }
    const choices = KEYS.map((key, i) => {
      const choice = createChoice(context, key, { label: t(key), options: [{ value: "0", text: t("good") }, { value: "1", text: t("poison") }] }), one = element("div");
      one.append(createMushroom(UNSEEN[i]), choice.element);
      unseen.append(one);
      return choice;
    });
    const stacks = [0, 1, 2, 3].map((n) => {
      const pile = element("div"), stack = element("div", "stack");
      pile.append(stack, element("span", "", n === 1 ? t("pileOne") : t("pile", { n })));
      piles.append(pile);
      return stack;
    });
    root.append(element("p", "title", t("known")), known, element("p", "title", t("unseen")), unseen, piles);
    return () => {
      const shown = stepper.current as number, answers = answersOf(store.get());
      for (const choice of choices) choice.update();
      for (const stack of stacks) stack.replaceChildren();
      const cards = WORLDS.slice(0, shown).map((world) => {
        const card = createLabels(world, world.map((label, i) => label === answers[i]));
        stacks[hits(answers, world)].append(card);
        return card;
      });
      const last = cards.at(-1);
      if (last) glide((progress) => (last.style.transform = progress < 1 ? `translateY(${-16 * (1 - progress)}px)` : ""));
    };
  },
  say({ store, stepper, t, number }) {
    const shown = stepper.current as number, counts = countsOf(store.get(), shown);
    if (!shown) return t("start");
    const average = number(mean(counts), 2), [a, b, c] = WORLDS[shown - 1].map((label) => t(label ? "poison" : "good"));
    return shown === WORLDS.length ? t("end", { mean: average }) : t("world", { a, b, c, n: counts.at(-1)!, mean: average });
  },
});
