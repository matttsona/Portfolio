// The code's own demo: the distances one at a time, then the k nearest, then the vote.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { bill, flipper, k, nearest, squared, vote } from "../../model";
import { TWELVE } from "../../penguins";
import { createField, createSpeciesKey, drawNew, drawPenguins, FEW, pair, share, words } from "../../view";

export type Step = { at: "measure"; i: number; far: number } | { at: "nearest" | "vote"; near: number[] };
export function* walk(p: { x: number; y: number }, k: number): Generator<Step> {
  for (let i = 0; i < TWELVE.length; i++) yield { at: "measure", i, far: squared(p, TWELVE[i]) };
  const near = nearest(TWELVE, p, k).map(({ i }) => i);
  yield { at: "nearest", near };
  yield { at: "vote", near };
}

export default defineDemo({
  initial: { flipper, bill, k },
  text: {
    it: { ...words.it, measure: "Pinguino {n}, {name} {at}: il quadrato della distanza da {p} è {far}.", nearest: "In ordine, i primi {k}: {list}.", vote: "Voti: {labels}. Risposta: {answer}." },
    en: { ...words.en, measure: "Penguin {n}, {name} {at}: the squared distance from {p} is {far}.", nearest: "In order, the first {k}: {list}.", vote: "Votes: {labels}. Answer: {answer}." },
  },
  steps: { run: ({ flipper, bill, k }) => walk({ x: flipper, y: bill }, k), interval: 700 },
  mount(root, context) {
    const { store, stepper } = context;
    const { canvas, plot } = createField(context, {
      box: FEW, height: () => share(context, 210, 190, 340),
      paint(plot) {
        const { flipper, bill } = store.get(), step = stepper.current;
        drawNew(plot, { x: flipper, y: bill }, step.at === "measure" ? [TWELVE[step.i]] : step.near.map((i) => TWELVE[i]));
        drawPenguins(plot, TWELVE, 10);
      },
    });
    root.append(canvas, createSpeciesKey(context));
    return () => plot.redraw();
  },
  say(context) {
    const { store, stepper, t, number, locale } = context, { flipper, bill, k } = store.get(), step = stepper.current, p = { x: flipper, y: bill };
    if (step.at === "measure") return t("measure", { n: step.i + 1, name: words[locale][TWELVE[step.i].species], at: pair(context, TWELVE[step.i]), p: pair(context, p), far: number(step.far) });
    const labels = step.near.map((i) => words[locale][TWELVE[i].species]);
    if (step.at === "nearest") return t("nearest", { k, list: step.near.map((i, at) => `${labels[at]} ${number(squared(p, TWELVE[i]))}`).join(", ") });
    return t("vote", { labels: labels.join(", "), answer: words[locale][vote(step.near.map((i) => TWELVE[i].species)) as "A"] });
  },
});
