// Eleven public tables whose anomalies are known: how many each method finds among the first cases it points at. The counts
// are the makers' libraries' (tests/unit/counts-anomalie.py).
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { checkedAt, METHODS, TABLES } from "../../samples";
import { element } from "../../view";

export default defineDemo({
  initial: { table: 9, depth: 10 },
  text: {
    it: {
      table: "Tabella", depth: "Controllati", column: "colonna", centre: "centro", kth: "distanza", local: "LOF", forest: "foresta",
      glass: "vetri", wine: "vini", letters: "lettere", molecules: "molecole", waves: "onde", trees: "alberi malati", scans: "cifre scansionate", blocks: "blocchi di pagina", satellite: "satellite", pen: "cifre con la penna", shuttle: "navetta",
      say: "{name}: {rows} casi, {odd} anomalie. {checked} casi presi a caso ne conterrebbero in media {chance}.",
    },
    en: {
      table: "Table", depth: "Checked", column: "column", centre: "centre", kth: "distance", local: "LOF", forest: "forest",
      glass: "glass", wine: "wine", letters: "letters", molecules: "molecules", waves: "waves", trees: "sick trees", scans: "scanned digits", blocks: "page blocks", satellite: "satellite", pen: "digits by pen", shuttle: "shuttle",
      say: "{name}: {rows} cases, {odd} anomalies. {checked} cases picked at random would hold {chance} on average.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, race = element("div", "race");
    const rows = METHODS.map((method) => {
      const bar = element("i"), box = element("div"), count = element("span");
      box.setAttribute("aria-hidden", "true");
      box.append(bar);
      race.append(element("span", "", t(method)), box, count);
      return { method, bar, count };
    });
    const sliders = [
      createSlider(context, "table", { label: t("table"), min: 1, max: TABLES.length, show: (value) => t(TABLES[value - 1].id) }),
      createSlider(context, "depth", { label: t("depth"), min: 1, max: 30, show: (value) => number(checkedAt(TABLES[store.get().table - 1], value)) }),
    ];
    root.append(race, ...sliders.map(({ element }) => element));
    return () => {
      const { table, depth } = store.get(), { found, odd } = TABLES[table - 1];
      rows.forEach(({ method, bar, count }) => {
        const caught = found[method][depth - 1];
        bar.style.width = `${(100 * caught) / odd}%`;
        count.textContent = number(caught);
      });
      sliders.forEach(({ update }) => update());
    };
  },
  say({ store, t, number }) {
    const { table, depth } = store.get(), one = TABLES[table - 1], checked = checkedAt(one, depth), name = t(one.id);
    return t("say", { name: name[0].toUpperCase() + name.slice(1), rows: number(one.rows), odd: number(one.odd), checked: number(checked), chance: number((checked * one.odd) / one.rows, 1) });
  },
  goals: { local: ({ table, depth }) => METHODS.every((method) => method === "local" || TABLES[table - 1].found[method][depth - 1] < TABLES[table - 1].found.local[depth - 1]) },
});
