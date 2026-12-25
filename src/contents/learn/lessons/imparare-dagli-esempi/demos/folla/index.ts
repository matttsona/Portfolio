// A crowd guesses ten tosses of a coin, and somebody seems to know. Then the best of them tries a hundred new ones.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createKey } from "@/scripts/learn/kit/strip";
import { AGAIN, type Crowd, crowd, lead, TOSSES } from "../../samples";
import { createMarks } from "../../view";

const drawn = new Map<string, Crowd>();
const crowdOf = ({ people, seed }: { people: string; seed: number }) => {
  const name = `${people}-${seed}`, known = drawn.get(name) ?? crowd(Number(people), seed);
  drawn.set(name, known);
  return known;
};

export default defineDemo({
  initial: { people: "1000", seed: 3 },
  text: {
    it: {
      people: "Persone", seed: "Folla numero", ahead: "in testa", behind: "ha sbagliato di più", best: "Il migliore, 100 lanci nuovi", heads: "testa", tails: "croce",
      start: "{people} persone hanno scritto dieci previsioni ciascuna. La moneta non è ancora partita.",
      one: "Lancio {i}: {side}. In testa resta una persona sola, con {most} lanci indovinati su {i}.", say: "Lancio {i}: {side}. In testa sono in {who}, con {most} indovinati su {i}.",
      again: "Il migliore ne aveva indovinati {most} su 10. Dei 100 lanci nuovi ne indovina {right}.",
    },
    en: {
      people: "People", seed: "Crowd number", ahead: "in the lead", behind: "has been wrong more often", best: "The best one, 100 new tosses", heads: "heads", tails: "tails",
      start: "{people} people have written down ten guesses each. The coin has not been tossed yet.",
      one: "Toss {i}: {side}. One person alone is in the lead, with {most} right out of {i}.", say: "Toss {i}: {side}. {who} people are in the lead, with {most} right out of {i}.",
      again: "The best one had guessed {most} out of 10. Of the 100 new tosses they guess {right}.",
    },
  },
  steps: {
    // The ten tosses, and then the new ones.
    *run() {
      for (let step = 0; step <= TOSSES + 1; step++) yield step;
    },
    inputs: [],
    interval: 1100,
  },
  mount(root, context) {
    const { store, stepper, t } = context, tosses = () => Math.min(TOSSES, stepper.current);
    let ahead = new Set<number>();
    const key = createKey([{ mark: "disc", text: t("ahead"), strong: true }, { mark: "ring", text: t("behind") }]);
    const people = createMarks(context, { key, high: 176, count: () => Number(store.get().people), full: (i) => ahead.has(i) });
    const again = createMarks(context, { high: 44, count: () => AGAIN, full: (i) => (stepper.current > TOSSES ? crowdOf(store.get()).again[i] : undefined) });
    const choice = createChoice(context, "people", { label: t("people"), options: ["10", "100", "1000"].map((value) => ({ value, text: value })) });
    const slider = createSlider(context, "seed", { label: t("seed"), min: 1, max: 20 });
    const title = document.createElement("p");
    title.className = "again-title";
    title.textContent = t("best");
    root.append(choice.element, slider.element, key, people.canvas, title, again.canvas);
    return () => {
      ahead = new Set(lead(crowdOf(store.get()).right, tosses()).who);
      choice.update();
      slider.update();
      people.plot.redraw();
      again.plot.redraw();
    };
  },
  say({ store, stepper, t }) {
    const { coin, right, again } = crowdOf(store.get()), i = stepper.current, { most, who } = lead(right, Math.min(TOSSES, i));
    if (i === 0) return t("start", { people: store.get().people });
    if (i > TOSSES) return t("again", { most, right: again.filter(Boolean).length });
    return t(who.length === 1 ? "one" : "say", { i, side: t(coin[i - 1] ? "heads" : "tails"), most, who: who.length });
  },
});
