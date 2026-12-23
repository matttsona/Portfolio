// Rules patched by hand, an exception at each step, and what it does to the penguins known and to the new ones.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { fresh, known, rounds, rulesWith } from "../../penguins";
import { createProgram, element } from "../../view";

export default defineDemo({
  initial: {},
  text: {
    it: {
      start: "Le due regole di partenza sbagliano {known} pinguini su {all}: sono tutti Adelia con la pinna di almeno 200 mm.",
      good: "Eccezione per i {x} mm: 1 pinguino corretto. Sui pinguini di prima gli errori sono {known}.",
      bad: "Eccezione per i {x} mm: 1 pinguino corretto e {broken} rovinati, papua lunghi come lui. Gli errori salgono a {known}.",
      known: "Pinguini di prima (2007 e 2008): {n} errori su {all}", one: "Pinguini di prima (2007 e 2008): 1 errore su {all}", fresh: "Pinguini nuovi (2009): {n} errori su {all}", lines: "Righe del programma: {n}",
    },
    en: {
      start: "The two rules we start from get {known} penguins out of {all} wrong: all Adélies with a flipper of 200 mm or more.",
      good: "An exception for {x} mm: 1 penguin put right. On the earlier penguins the errors are now {known}.",
      bad: "An exception for {x} mm: 1 penguin put right and {broken} spoiled, Gentoos of the same length. The errors go up to {known}.",
      known: "Earlier penguins (2007 and 2008): {n} errors out of {all}", one: "Earlier penguins (2007 and 2008): 1 error out of {all}", fresh: "New penguins (2009): {n} errors out of {all}", lines: "Lines in the program: {n}",
    },
  },
  steps: { run: rounds, interval: 3000 },
  mount(root, context) {
    const { stepper, t } = context, program = createProgram(context);
    const figures = element("p", "figures"), parts = [element("b"), element("b"), element("span")];
    figures.append(...parts);
    // (The program grows: what is under it stands still.)
    program.element.classList.add("growing");
    root.append(figures, program.element);
    return () => {
      const now = stepper.current, text = rulesWith(now.exceptions), lines = text.split("\n").length;
      program.update(text, { changed: !stepper.index ? [] : stepper.index === 1 ? [1, 2, 3] : [lines - 1] });
      parts[0].textContent = t(now.known === 1 ? "one" : "known", { n: now.known, all: known.length });
      parts[1].textContent = t("fresh", { n: now.fresh, all: fresh.length });
      parts[2].textContent = t("lines", { n: lines });
    };
  },
  say({ stepper, t }) {
    const { exceptions, known: wrong, broken } = stepper.current;
    if (!exceptions.length) return t("start", { known: wrong, all: known.length });
    return t(broken ? "bad" : "good", { x: exceptions.at(-1)!, known: wrong, broken });
  },
});
