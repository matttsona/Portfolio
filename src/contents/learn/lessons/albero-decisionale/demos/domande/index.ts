// The search for the first question: each one makes two groups, and its gain is written out.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { gainOf, gini, questions, TINY, twelve } from "@/scripts/learn/kit/trees/tree";
import { capital, createGroups, createKey, createTrials, gainValues, questionText, words } from "../../view";

const tried = questions(twelve), gains = tried.map(({ k, t }) => gainOf(twelve, k, t, gini));
/** The place of the best so far: the first, of equals. */
const bestAt = (upTo: number) => gains.slice(0, upTo + 1).reduce((best, gain, i) => (gain > gains[best] + TINY ? i : best), 0);

export default defineDemo({
  initial: {},
  text: {
    it: {
      ...words.it,
      say: "{question} No: {no}, G {gno}. Sì: {yes}, G {gyes}. Dopo la domanda: ({nno} × {gno} + {nyes} × {gyes}) / {n} ≈ {after}. Guadagno: {before} − {after} ≈ {gain}. {verdict}",
      first: "È la prima: la tengo.", better: "È la migliore finora.", same: "Come la migliore: tengo quella trovata prima.", worse: "Resta la migliore «{best}».",
      end: "Finito: la domanda scelta è «{best}», con il guadagno più alto, {gain}.",
    },
    en: {
      ...words.en,
      say: "{question} No: {no}, G {gno}. Yes: {yes}, G {gyes}. After the question: ({nno} × {gno} + {nyes} × {gyes}) / {n} ≈ {after}. Gain: {before} − {after} ≈ {gain}. {verdict}",
      first: "It is the first one: keep it.", better: "The best so far.", same: "The same as the best: keep the one found first.", worse: "The best is still “{best}”.",
      end: "Done: the question chosen is “{best}”, with the highest gain, {gain}.",
    },
  },
  steps: {
    *run() {
      for (let i = 0; i < tried.length; i++) yield { i, end: false };
      yield { i: tried.length, end: true };
    },
    interval: 2200,
  },
  mount(root, context) {
    const groups = createGroups(context), trials = createTrials(context);
    root.append(createKey(context), groups.element, trials.element);
    return () => {
      const { i, end } = context.stepper.current;
      groups.update(twelve, tried[end ? bestAt(i) : i], (group) => `G ${context.number(gini(group), 3)}`);
      trials.update(twelve, i);
    };
  },
  say(context) {
    const { t: text, stepper } = context, { i, end } = stepper.current, best = bestAt(i), name = questionText(context, tried[best]);
    if (end) return text("end", { best: name, gain: context.number(gains[best], 3) });
    const verdict = i === 0 ? text("first") : best === i ? text("better") : gains[i] > gains[best] - TINY ? text("same") : text("worse", { best: name });
    return capital(text("say", { ...gainValues(context, twelve, tried[i]), verdict }));
  },
});
