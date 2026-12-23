// The same penguins written in three ways: with the bill in centimetres the nearest are others.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { nearest, vote } from "../../model";
import { KNOWN, KS, UNITS, validate, type Unit } from "../../penguins";
import { createField, createSpeciesKey, drawNew, drawPenguins, MANY, share, votes, words } from "../../view";

/** A chinstrap of those set aside. */
export const NEW = { x: 185, y: 47 };
const K = 5;
const known = new Map<string, { neighbours: typeof KNOWN; errors: number }>();
function judge(unit: string) {
  let found = known.get(unit);
  if (!found) {
    const to = UNITS[unit as Unit];
    known.set(unit, (found = { neighbours: nearest(KNOWN.map(to), to(NEW), K).map(({ i }) => KNOWN[i]), errors: validate(unit as Unit)[KS.indexOf(K)] }));
  }
  return found;
}

export default defineDemo({
  initial: { unit: "mm" },
  text: {
    it: { ...words.it, unit: "Il becco è scritto", mm: "In mm", cm: "In cm", scale: "Scala comune", say: "I 5 più vicini: {votes}. Risposta: {answer}. In validazione incrociata, {errors} errori su 274." },
    en: { ...words.en, unit: "The bill is written", mm: "In mm", cm: "In cm", scale: "Common scale", say: "The 5 nearest: {votes}. Answer: {answer}. In cross-validation, {errors} errors out of 274." },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createField(context, {
      box: MANY, height: () => share(context, 270),
      paint(plot) {
        drawPenguins(plot, KNOWN, 6);
        drawNew(plot, NEW, judge(store.get().unit).neighbours);
      },
    });
    const unit = createChoice(context, "unit", { label: t("unit"), options: (["mm", "cm", "scale"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(canvas, createSpeciesKey(context), unit.element);
    return () => {
      unit.update();
      plot.redraw();
    };
  },
  say(context) {
    const { neighbours, errors } = judge(context.store.get().unit), labels = neighbours.map(({ species }) => species);
    return context.t("say", { votes: votes(context, labels), answer: words[context.locale][vote(labels) as "A"], errors });
  },
});
