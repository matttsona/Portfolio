// The reader writes a formula with the buttons, and its truth table is filled a row at a time, with the working.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { column, fitting, type Formula, lettersOf, read, rows, value, working, written } from "../../formula";
import { button, createTable, element, listOf, VALUES } from "../../view";

interface RowStep {
  /** −1: the formula is not finished. */
  row: number;
  /** The row worked out: from the letters' values to the result. */
  work: Formula[];
}
const KEYS = ["P", "Q", "R", "¬", "(", ")", "∧", "∨", "→", "↔"];
const same = (a: boolean[], b: boolean[]) => a.length === b.length && a.every((value, i) => value === b[i]);

export default defineDemo({
  initial: { formula: "¬(P∧Q)" },
  text: {
    it: {
      formula: "La formula", value: "Valore", keys: "I segni", table: "La tavola di verità", back: "Cancella l’ultimo segno", clear: "Cancella tutto",
      "¬": "non", "(": "parentesi aperta", ")": "parentesi chiusa", "∧": "e", "∨": "o", "→": "se… allora", "↔": "se e solo se",
      empty: "Scrivi una formula con i pulsanti. Si accendono solo i segni che possono venire dopo.", open: "La formula non è finita: manca ancora qualche segno.",
      row: "Riga {n} di {all}: {values}. La formula è {result}.", true: "vera", false: "falsa", and: "e",
      always: " È vera in tutti i casi.", never: " Non è vera in nessun caso.", some: " È vera in {n} casi su {all}.", once: " È vera in 1 caso su {all}.",
    },
    en: {
      formula: "The formula", value: "Value", keys: "The signs", table: "The truth table", back: "Delete the last sign", clear: "Delete everything",
      "¬": "not", "(": "open bracket", ")": "closed bracket", "∧": "and", "∨": "or", "→": "if… then", "↔": "if and only if",
      empty: "Write a formula with the buttons. Only the signs that may come next are lit.", open: "The formula is not finished: some sign is still missing.",
      row: "Row {n} of {all}: {values}. The formula is {result}.", true: "true", false: "false", and: "and",
      always: " It is true in every case.", never: " It is true in no case.", some: " It is true in {n} cases out of {all}.", once: " It is true in 1 case out of {all}.",
    },
  },
  steps: {
    *run({ formula }): Generator<RowStep> {
      const whole = read(formula);
      if (whole === null) return yield { row: -1, work: [] };
      for (const [row, values] of rows(lettersOf(whole)).entries()) yield { row, work: working(whole, values) };
    },
    inputs: ["formula"],
    interval: 1400,
  },
  mount(root, context) {
    const { store, stepper, t, locale } = context;
    const line = element("p", "written"), keys = element("div", "keys"), desk = element("div", "desk"), work = element("ol", "work"), table = createTable(locale, t("table"));
    line.setAttribute("aria-label", t("formula"));
    line.setAttribute("role", "group");
    keys.setAttribute("role", "group");
    keys.setAttribute("aria-label", t("keys"));
    const write = (formula: string) => store.set({ formula });
    const signs = KEYS.map((sign) => {
      const el = button(context, "", () => fitting(store.get().formula).includes(sign) && write(store.get().formula + sign));
      el.textContent = sign;
      if (sign > "Z" || sign < "A") el.setAttribute("aria-label", t(sign as "¬"));
      return { sign, el };
    });
    const back = button(context, "", () => write(store.get().formula.slice(0, -1))), clear = button(context, "", () => write(""));
    back.textContent = "⌫";
    clear.textContent = "✕";
    back.setAttribute("aria-label", t("back"));
    clear.setAttribute("aria-label", t("clear"));
    keys.append(...signs.map(({ el }) => el), back, clear);
    desk.append(table.element, work);
    root.append(line, keys, desk);
    return () => {
      const { formula } = store.get(), whole = read(formula), next = fitting(formula), { row, work: steps } = stepper.current;
      line.textContent = formula.replace(/([∧∨→↔])/g, " $1 ") || " ";
      for (const { sign, el } of signs) el.setAttribute("aria-disabled", String(!next.includes(sign)));
      for (const el of [back, clear]) el.setAttribute("aria-disabled", String(!formula));
      desk.toggleAttribute("data-waiting", whole === null);
      if (whole === null || row < 0) {
        work.replaceChildren();
        return table.update(["P", "…"], 1, []);
      }
      const letters = lettersOf(whole);
      table.update([...letters, t("value")], letters.length, rows(letters).map((values, i) => ({ cells: [...letters.map((letter) => values[letter]), i <= row ? value(whole, values) : null], now: i === row })));
      work.replaceChildren(...[whole, ...steps].map((part) => element("li", "", written(part, VALUES[locale]))));
    };
  },
  say({ store, stepper, t, locale }) {
    const { formula } = store.get(), whole = read(formula), { row } = stepper.current;
    if (whole === null || row < 0) return t(formula ? "open" : "empty");
    const letters = lettersOf(whole), all = rows(letters), values = all[row], n = column(whole).filter(Boolean).length;
    const said = t("row", { n: row + 1, all: all.length, values: listOf(letters.map((letter) => `${letter} = ${VALUES[locale][values[letter] ? 0 : 1]}`), t("and")), result: t(value(whole, values) ? "true" : "false") });
    return row < all.length - 1 ? said : said + t(n === all.length ? "always" : !n ? "never" : n === 1 ? "once" : "some", { n, all: all.length });
  },
  goals: {
    /** The table of "if P then Q", without the arrows. */
    arrow({ formula }) {
      const whole = read(formula);
      return whole !== null && !/[→↔]/.test(formula) && lettersOf(whole).join() === "P,Q" && same(column(whole), column(read("P→Q")!));
    },
    always({ formula }) {
      const whole = read(formula);
      return whole !== null && column(whole).every(Boolean);
    },
  },
});
