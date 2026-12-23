// The threshold learned on two years, tried on the penguins of the third, one at a time.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { learned, walk } from "../../model";
import { allBut, ASIDE, penguinsOf, YEARS, type Year } from "../../penguins";
import { ALL, createKey, createStrip, errorCount, speciesName, words } from "../../view";

const cases = Object.fromEntries(YEARS.map((year) => {
  const seen = allBut(year);
  return [year, { fresh: penguinsOf([year]), size: seen.x.length, best: learned(seen.x, seen.y) }];
})) as Record<Year, { fresh: ReturnType<typeof penguinsOf>; size: number; best: { t: number; errors: number } }>;

export default defineDemo({
  initial: { year: ASIDE as string },
  text: {
    it: {
      ...words.it, year: "Anno tenuto da parte", right: "Giusto", mistake: "Sbagliato",
      say: "{x} ≥ {t}? {yes}: il modello risponde {answer}. L’etichetta dice {label}. {verdict}: errori finora {errors}.",
      seen: "Usati per imparare: {errors} su {all}, {share}%", fresh: "Mai visti: {errors} su {all}, {share}%", freshNow: "Mai visti, finora: {errors} su {all}",
    },
    en: {
      ...words.en, year: "Year kept aside", right: "Right", mistake: "Wrong",
      say: "{x} ≥ {t}? {yes}: the model answers {answer}. The label says {label}. {verdict}: errors so far {errors}.",
      seen: "Used for learning: {errors} out of {all}, {share}%", fresh: "Never seen: {errors} out of {all}, {share}%", freshNow: "Never seen, so far: {errors} out of {all}",
    },
  },
  steps: {
    run({ year }) {
      const { fresh, best } = cases[year as Year];
      return walk(fresh.x, fresh.y, best.t);
    },
    interval: 250,
  },
  mount(root, context) {
    const { store, stepper, t: text } = context;
    const now = () => cases[store.get().year as Year];
    const strip = createStrip(context, {
      axis: ALL, penguins: () => now().fresh, threshold: () => now().best.t, size: [6, 10],
      hidden: (i) => i > stepper.current.i, ring: () => stepper.current.i,
    });
    const choice = createChoice(context, "year", { label: text("year"), options: YEARS.map((year) => ({ value: year, text: year })) });
    const figures = document.createElement("p"), seen = document.createElement("span"), fresh = document.createElement("b");
    figures.className = "figures";
    figures.append(seen, fresh);
    root.append(createKey(context), strip.canvas, figures, choice.element);
    return () => {
      const { best, size } = now(), { errors, i } = stepper.current;
      const share = (n: number, all: number) => context.number((100 * n) / all, 1);
      seen.textContent = text("seen", { errors: errorCount(context, best.errors), all: size, share: share(best.errors, size) });
      fresh.textContent = text(stepper.done ? "fresh" : "freshNow", { errors: errorCount(context, errors), all: i + 1, share: share(errors, i + 1) });
      strip.plot.redraw();
      choice.update();
    };
  },
  say(context) {
    const { store, stepper, t: text } = context, { fresh, best } = cases[store.get().year as Year], { i, answer, wrong, errors } = stepper.current;
    return text("say", {
      x: fresh.x[i], t: best.t, yes: text(answer ? "yes" : "no"), answer: speciesName(context, answer),
      label: speciesName(context, fresh.y[i]), verdict: text(wrong ? "mistake" : "right"), errors,
    });
  },
});
