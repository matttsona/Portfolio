// The rule and its formula with three places put in: what each piece says, and what follows.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { isTrue } from "../../model";
import { readProgram, readQuestion } from "../../parse";
import { FACTS, inLanguage } from "../../program";
import { createSelect, element } from "../../view";

const { clauses } = readProgram(FACTS);
const PLACES = [...new Set(clauses.flatMap(({ head }) => head.args.map(({ name }) => name)))];
const flows = (from: string, to: string) => isTrue(clauses, readQuestion(`sfocia(${from}, ${to})`)[0]) === true;
/** The rule as written, in pieces: each with the sign of the formula it stands for. */
const RULE: [text: string, symbol?: string][] = [["arriva(X, Z)", "then"], [" "], [":-", "arrow"], [" "], ["sfocia(X, Y)", "first"], [","  , "and"], [" "], ["sfocia(Y, Z)", "second"], ["."]];

export default defineDemo({
  initial: { x: "brembo", y: "adda", z: "po" },
  text: {
    it: { true: "vero", false: "falso", follows: "ne segue", silent: "la regola non dice niente", said: "Le due condizioni sono vere tutte e due: la regola conclude {then}.", unsaid: "Almeno una condizione è falsa: da questa riga non si conclude niente su {then}." },
    en: { true: "true", false: "false", follows: "follows", silent: "the rule says nothing", said: "Both conditions are true: the rule concludes {then}.", unsaid: "At least one condition is false: nothing about {then} can be concluded from this line." },
  },
  mount(root, context) {
    const { store, t, locale } = context;
    const rule = element("code", "rule-line");
    rule.append(...RULE.map(([text, symbol]) => {
      const piece = element("span", "", inLanguage(text, locale));
      if (symbol) piece.dataset.symbol = symbol;
      return piece;
    }));
    const picks = element("div", "picks"), selects = (["x", "y", "z"] as const).map((key) => createSelect(context, key, { label: key.toUpperCase(), options: PLACES.map((value) => ({ value, text: inLanguage(value, locale) })) }));
    picks.append(...selects.map((select) => select.element));
    const pieces = element("ul", "pieces"), rows = (["first", "second", "then"] as const).map((symbol) => {
      const row = element("li"), code = element("code"), verdict = element("b");
      code.dataset.symbol = symbol;
      row.append(code, verdict);
      return { code, verdict };
    });
    pieces.append(...rows.map(({ code }) => code.parentElement!));
    root.append(rule, picks, pieces);
    return () => {
      const { x, y, z } = store.get(), first = flows(x, y), second = flows(y, z);
      selects.forEach((select) => select.update());
      const all: [string, string][] = [[`sfocia(${x}, ${y})`, t(first ? "true" : "false")], [`sfocia(${y}, ${z})`, t(second ? "true" : "false")], [`arriva(${x}, ${z})`, t(first && second ? "follows" : "silent")]];
      rows.forEach(({ code, verdict }, i) => {
        code.textContent = inLanguage(all[i][0], locale);
        verdict.textContent = all[i][1];
      });
    };
  },
  say({ store, t, locale }) {
    const { x, y, z } = store.get();
    return t(flows(x, y) && flows(y, z) ? "said" : "unsaid", { then: inLanguage(`arriva(${x}, ${z})`, locale) });
  },
  goals: { sea: ({ x, y, z }) => z === "adriatico" && flows(x, y) && flows(y, z) },
});
