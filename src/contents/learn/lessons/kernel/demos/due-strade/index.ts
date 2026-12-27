// The dot product up there, one column at a time, beside the same number worked out down here in one go.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { above, below, columns, x, z } from "../../model";
import { element } from "../../view";

const NAMES = ["1", "√2 · x₁", "√2 · x₂", "x₁²", "x₂²", "√2 · x₁x₂"];

export default defineDemo({
  initial: { x, z },
  accepts: ({ x, z }) => x.length === 2 && z.length === 2,
  text: {
    it: { column: "colonna", x: "x", z: "z", product: "prodotto", say: "Lassù, dopo {n} colonne: {sum}. Quaggiù: ({dot} + 1)² = {below}.", one: "Lassù, dopo una colonna: {sum}. Quaggiù: ({dot} + 1)² = {below}.", done: "{say} Lo stesso numero." },
    en: { column: "column", x: "x", z: "z", product: "product", say: "Up there, after {n} columns: {sum}. Down here: ({dot} + 1)² = {below}.", one: "Up there, after one column: {sum}. Down here: ({dot} + 1)² = {below}.", done: "{say} The same number." },
  },
  steps: { run: ({ x, z }) => above(x, z), interval: 900 },
  mount(root, { store, stepper, t, number }) {
    const table = element("table", "two-ways"), head = element("thead"), body = element("tbody"), names = element("tr");
    const heading = (text: string, scope: string) => {
      const cell = element("th", "", text);
      cell.scope = scope;
      return cell;
    };
    names.append(...(["column", "x", "z", "product"] as const).map((key) => heading(t(key), "col")));
    head.append(names);
    const rows = NAMES.map((name) => {
      const line = element("tr"), cells = [element("td"), element("td"), element("td")];
      line.append(heading(name, "row"), ...cells);
      body.append(line);
      return { line, cells };
    });
    table.append(head, body);
    root.append(table);
    return () => {
      const { x, z } = store.get(), a = columns(x), b = columns(z), { column } = stepper.current;
      rows.forEach(({ line, cells }, j) => {
        line.className = j === column ? "now" : j > column ? "later" : "";
        [a[j], b[j], a[j] * b[j]].forEach((value, k) => (cells[k].textContent = k === 2 && j > column ? "" : number(value, 2)));
      });
    };
  },
  say({ store, stepper, t, number }) {
    const { x, z } = store.get(), { column, sum } = stepper.current, said = t(column ? "say" : "one", { n: column + 1, sum: number(sum, 2), dot: number(x[0] * z[0] + x[1] * z[1], 2), below: number(below(x, z), 2) });
    return column === NAMES.length - 1 ? t("done", { say: said }) : said;
  },
  // (Up there a right angle: the dot product down here is -1.)
  goals: { zero: ({ x, z }) => below(x, z) < 1e-9 },
});
