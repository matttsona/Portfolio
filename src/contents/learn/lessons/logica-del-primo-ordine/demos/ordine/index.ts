// Who sees whom: the same two signs, "for all" and "there is", in the two orders.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { PEOPLE, seen, seers, seesAt } from "../../samples";
import { button, element, listOf } from "../../view";

const START = PEOPLE.flatMap((_, who) => PEOPLE.map((_, whom) => (who === 0 && whom === 1) || (who === 1 && whom === 1) || (who === 3 && whom === 2)));

export default defineDemo({
  initial: { sees: START },
  text: {
    it: {
      grid: "Chi vede chi", pair: "{who} vede {whom}", corner: "chi vede ↓ · chi è visto →",
      every: "∀x ∃y Vede(x, y)", every_words: "Ognuno vede qualcuno", some: "∃y ∀x Vede(x, y)", some_words: "C’è qualcuno che tutti vedono", yes: "vera", no: "falsa",
      row_no: "Nella riga di {who} non c’è niente: {who} non vede nessuno.", row_many: "Nelle righe di {who} non c’è niente: non vedono nessuno.", row_yes: "In ogni riga c’è almeno una casella piena.",
      column_no: "Nessuna colonna è tutta piena.", column_yes: "Tutta piena: la colonna di {whom}.", columns_yes: "Tutte piene: le colonne di {whom}.", and: "e",
    },
    en: {
      grid: "Who sees whom", pair: "{who} sees {whom}", corner: "who sees ↓ · who is seen →",
      every: "∀x ∃y Sees(x, y)", every_words: "Everyone sees someone", some: "∃y ∀x Sees(x, y)", some_words: "There is someone whom everyone sees", yes: "true", no: "false",
      row_no: "There is nothing in the row of {who}: {who} sees nobody.", row_many: "There is nothing in the rows of {who}: they see nobody.", row_yes: "In every row there is at least one full square.",
      column_no: "No column is full from top to bottom.", column_yes: "Full from top to bottom: the column of {whom}.", columns_yes: "Full from top to bottom: the columns of {whom}.", and: "and",
    },
  },
  mount(root, context) {
    const { store, t } = context;
    const desk = element("div", "desk"), grid = element("div", "sees"), list = element("ul", "sentences");
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", t("grid"));
    const heads = PEOPLE.map((name) => element("span", "name", name)), tails = PEOPLE.map(() => element("span", "mark")), ends = PEOPLE.map(() => element("span", "mark"));
    const cells = PEOPLE.map((who, i) => PEOPLE.map((whom, k) => {
      const at = i * PEOPLE.length + k, el = button(context, "square", () => store.set({ sees: store.get().sees.map((value, n) => (n === at ? !value : value)) }));
      el.setAttribute("aria-label", t("pair", { who, whom }));
      return el;
    }));
    grid.append(element("span"), ...heads, element("span"));
    PEOPLE.forEach((name, i) => grid.append(element("span", "name", name), ...cells[i], ends[i]));
    grid.append(element("span"), ...tails, element("span"));
    const lines = (["every", "some"] as const).map((name) => {
      const line = element("li"), verdict = element("span", "verdict");
      const words = element("span");
      words.append(element("b", "", `${t(`${name}_words`)}: `), verdict);
      line.append(element("code", "", t(name)), words);
      return { name, line, verdict };
    });
    list.append(...lines.map(({ line }) => line));
    const side = element("div");
    side.append(element("p", "corner", t("corner")), grid);
    desk.append(side, list);
    root.append(desk);
    return () => {
      const { sees } = store.get(), rows = seers(sees), columns = seen(sees);
      cells.forEach((row, i) => row.forEach((el, k) => el.setAttribute("aria-pressed", String(seesAt(sees, i, k)))));
      ends.forEach((el, i) => (el.textContent = rows[i] ? "✓" : "✗"));
      tails.forEach((el, i) => (el.textContent = columns[i] ? "✓" : "✗"));
      for (const { name, line, verdict } of lines) {
        const holds = name === "every" ? rows.every(Boolean) : columns.some(Boolean);
        verdict.textContent = t(holds ? "yes" : "no");
        line.toggleAttribute("data-broken", !holds);
      }
    };
  },
  say({ store, t }) {
    const { sees } = store.get(), blind = PEOPLE.filter((_, i) => !seers(sees)[i]), known = PEOPLE.filter((_, i) => seen(sees)[i]);
    const row = blind.length ? t(blind.length > 1 ? "row_many" : "row_no", { who: listOf(blind, t("and")) }) : t("row_yes");
    return `${row} ${known.length ? t(known.length > 1 ? "columns_yes" : "column_yes", { whom: listOf(known, t("and")) }) : t("column_no")}`;
  },
  goals: { apart: ({ sees }) => seers(sees).every(Boolean) && !seen(sees).some(Boolean) },
});
