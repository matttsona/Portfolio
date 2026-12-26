// How much each way multiplies, and how much it keeps, for any number of rows and columns: bars on powers of ten.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { BATCH, sumsKept, workOfFormula, workOfStep, workOfSums } from "../../samples";
import { big, bytesOf, createCanvas, box, many } from "../../view";

const ROWS = [100, 1000, 10_000, 100_000, 1_000_000, 10_000_000, 100_000_000, 1_000_000_000], COLUMNS = [2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10_000, 20_000, 50_000, 100_000];
const LAPTOP = 16e9, HUNDRED = 100;
const now = ({ rows, columns }: { rows: number; columns: number }): [number, number] => [ROWS[rows], COLUMNS[columns]];
/** How many full steps of the descent cost as much as the formula. */
const worth = (rows: number, columns: number) => workOfFormula(rows, columns) / workOfStep(rows, columns);
const least = (rows: number) => COLUMNS.find((columns) => worth(rows, columns) >= HUNDRED);

export default defineDemo({
  initial: { rows: 4, columns: 5, what: "work" },
  text: {
    it: {
      rows: "Righe", columns: "Colonne", what: "Conta", work: "Lavoro", memory: "Memoria", formula: "Formula", step: "Discesa, un passo", batch: "Un passo su {batch} righe", table: "La tabella intera", sums: "Formula: le somme",
      down: "Discesa: pesi e pendenze", few: "{batch} righe, pesi, pendenze", laptop: "16 GB",
      sayWork: "Righe: {rows}. Colonne: {columns}. La formula costa come {steps} passi della discesa su tutte le righe.{solving}", oneStep: "Righe: {rows}. Colonne: {columns}. La formula costa meno di due passi della discesa su tutte le righe.",
      solving: " Più di metà del suo lavoro sono le equazioni, non le somme.",
      sayMemory: "Righe: {rows}. Colonne: {columns}. La tabella occupa {table}, le somme della formula {sums}. {fits}",
      both: "In 16 GB stanno tutte e due.", onlySums: "In 16 GB la tabella non sta, le somme sì: le righe si possono leggere un po’ alla volta.", onlyTable: "In 16 GB sta la tabella, ma non le somme.", neither: "In 16 GB non sta nessuna delle due. Restano i passi su poche righe.",
    },
    en: {
      rows: "Rows", columns: "Columns", what: "Count", work: "Work", memory: "Memory", formula: "Formula", step: "Descent, one step", batch: "One step on {batch} rows", table: "The whole table", sums: "Formula: the sums",
      down: "Descent: weights and slopes", few: "{batch} rows, weights, slopes", laptop: "16 GB",
      sayWork: "Rows: {rows}. Columns: {columns}. The formula costs as much as {steps} steps of the descent on all the rows.{solving}", oneStep: "Rows: {rows}. Columns: {columns}. The formula costs less than two steps of the descent on all the rows.",
      solving: " More than half of its work is the equations, not the sums.",
      sayMemory: "Rows: {rows}. Columns: {columns}. The table takes {table}, the sums of the formula {sums}. {fits}",
      both: "Both fit in 16 GB.", onlySums: "In 16 GB the table does not fit, the sums do: the rows can be read a few at a time.", onlyTable: "In 16 GB the table fits, but the sums do not.", neither: "Neither fits in 16 GB. Steps on a few rows are what is left.",
    },
  },
  mount(root, context) {
    const { store, t, locale } = context, canvas = createCanvas();
    const bars = (): { name: string; value: number; written: string }[] => {
      const [n, d] = now(store.get()), isWork = store.get().what === "work", bar = (name: string, value: number) => ({ name, value, written: isWork ? many(value, locale) : bytesOf(value, locale) });
      if (isWork) return [bar(t("formula"), workOfFormula(n, d)), bar(t("step"), workOfStep(n, d)), bar(t("batch", { batch: BATCH }), workOfStep(BATCH, d))];
      return [bar(t("table"), 8 * n * d), bar(t("sums"), 8 * sumsKept(d)), bar(t("down"), 8 * 2 * d), bar(t("few", { batch: BATCH }), 8 * (BATCH + 2) * d)];
    };
    const reach = () => (store.get().what === "work" ? 20 : 15);
    const plot = createPlot(canvas, {
      x: () => ({ min: 0, max: reach(), step: 0 }), y: () => ({ min: 0, max: bars().length, step: 0 }), padding: { left: 4, right: 4, top: 6, bottom: 24 }, height: () => 200,
      paint(plot) {
        const all = bars();
        plot.axes();
        for (let power = 0; power <= reach(); power += 3) {
          // (There the line of the laptop has its own words.)
          if (store.get().what === "memory" && (power === 9 || power === 12)) continue;
          plot.line([{ x: power, y: 0 }, { x: power, y: all.length }], { thin: true, dashed: true });
          plot.text(["1", "10³", "10⁶", "10⁹", "10¹²", "10¹⁵", "10¹⁸"][power / 3], { x: power, y: 0 }, { dy: 16, align: power === 0 ? "left" : power === reach() ? "right" : "center" });
        }
        if (store.get().what === "memory") {
          plot.line([{ x: Math.log10(LAPTOP), y: 0 }, { x: Math.log10(LAPTOP), y: all.length }]);
          plot.text(t("laptop"), { x: Math.log10(LAPTOP), y: 0 }, { dy: 16 });
        }
        all.forEach(({ name, value, written }, i) => {
          const y = all.length - i - 0.9, wide = Math.log10(value);
          plot.region({ x0: 0, x1: wide, y0: y, y1: y + 0.34 }, { level: i ? 0.25 : 0.6 });
          plot.line([{ x: wide, y }, { x: wide, y: y + 0.34 }]);
          plot.text(name, { x: 0.1, y: y + 0.34 }, { align: "left", dy: -7 });
          plot.text(written, { x: reach() - 0.1, y: y + 0.34 }, { align: "right", dy: -7 });
        });
      },
    }, context);
    const rows = createSlider(context, "rows", { label: t("rows"), min: 0, max: ROWS.length - 1, show: (i) => many(ROWS[i], locale) });
    const columns = createSlider(context, "columns", { label: t("columns"), min: 0, max: COLUMNS.length - 1, show: (i) => many(COLUMNS[i], locale) });
    const what = createChoice(context, "what", { label: t("what"), options: (["work", "memory"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(box("knobs", rows.element, columns.element, what.element), canvas);
    return () => {
      for (const control of [rows, columns, what]) control.update();
      plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const [n, d] = now(store.get()), size = { rows: many(n, locale), columns: many(d, locale) };
    if (store.get().what === "work") {
      const steps = worth(n, d), sums = workOfSums(n, d);
      return steps < 1.95 ? t("oneStep", size) : t("sayWork", { ...size, steps: steps < 9.95 ? steps.toFixed(1).replace(".", locale === "it" ? "," : ".") : big(steps, locale), solving: sums < workOfFormula(n, d) / 2 ? t("solving") : "" });
    }
    const table = 8 * n * d, sums = 8 * sumsKept(d), fits = t(table <= LAPTOP ? (sums <= LAPTOP ? "both" : "onlyTable") : sums <= LAPTOP ? "onlySums" : "neither");
    return t("sayMemory", { ...size, table: bytesOf(table, locale), sums: bytesOf(sums, locale), fits });
  },
  goals: {
    hundred: ({ rows, columns, what }) => what === "work" && ROWS[rows] === 1_000_000 && COLUMNS[columns] === least(1_000_000),
    stream: ({ rows, columns, what }) => what === "memory" && 8 * ROWS[rows] * COLUMNS[columns] > LAPTOP && 8 * sumsKept(COLUMNS[columns]) <= 1e6,
  },
});
