// A city written as a number, flat after flat: from all the rents, or only from those already seen.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { codesOf, COMING } from "../../samples";
import { box, createTable } from "../../view";

const { city, rent, names, mean } = COMING, rows = city.length;
/** The rents a city's number is made from: those of its rows up to `row`, or of all. */
const used = (how: string, row: number) => rent.filter((_, i) => city[i] === city[row] && (how === "all" || i < row));

export default defineDemo({
  initial: { how: "all" },
  text: {
    it: {
      how: "Righe usate", all: "Tutte", before: "Solo prima", table: "Le sei case, in ordine", number: "Riga", city: "Città", rent: "Affitto", code: "Numero",
      say: "Riga {row}, {city}: ({rents} + {mean}) / {count} {=code}.", none: "Riga {row}, {city}: prima non c’è nessuna casa di questa città. Resta la media, {mean}.",
    },
    en: {
      how: "Rows used", all: "All", before: "Only before", table: "The six flats, in order", number: "Row", city: "City", rent: "Rent", code: "Number",
      say: "Row {row}, {city}: ({rents} + {mean}) / {count} {=code}.", none: "Row {row}, {city}: no flat of this city came before. The mean is left, {mean}.",
    },
  },
  steps: {
    *run(): Generator<{ row: number }> {
      for (let row = 0; row < rows; row++) yield { row };
    },
    interval: 2200,
  },
  mount(root, context) {
    const { store, stepper, t, number } = context;
    const choice = createChoice(context, "how", { label: t("how"), options: (["all", "before"] as const).map((value) => ({ value, text: t(value) })) });
    const table = createTable(t("table"), [t("number"), t("city"), t("rent"), t("code")], true);
    root.append(box("count-choices", choice.element), table.element);
    return () => {
      const { how } = store.get(), { row: now } = stepper.current, codes = codesOf(how as "all" | "before");
      choice.update();
      table.update(city.map((c, i) => [String(i + 1), names[c], number(rent[i]), i <= now ? number(codes[i]) : "·"]), (row, cell) => (cell === 3 && row === now) || (cell === 2 && city[row] === city[now] && (how === "all" || row < now)));
    };
  },
  say({ store, stepper, t }) {
    const { how } = store.get(), { row } = stepper.current, rents = used(how, row);
    return t(rents.length ? "say" : "none", { row: row + 1, city: names[city[row]], rents: rents.join(" + "), mean, count: rents.length + 1, code: codesOf(how as "all" | "before")[row] });
  },
});
