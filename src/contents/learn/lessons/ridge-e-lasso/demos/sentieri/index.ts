// The fourteen weights as the brake gets stronger, with either price, and the errors that help to choose where to stop.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { COLUMN, type Fit, judge, learn, lowest, MONTH, type Price, STRENGTHS, validate } from "../../samples";
import { drawing, element, inside, NAMES, tall } from "../../view";

interface Path {
  fits: Fit[];
  seen: number[];
  aside: number[];
}
const paths = new Map<Price, Path>();
/** All the strengths for a price: worked out the first time it is asked for. */
function pathOf(price: Price): Path {
  let path = paths.get(price);
  if (!path) {
    const fits = STRENGTHS.map((strength) => learn(MONTH.seen, price, strength));
    paths.set(price, (path = { fits, seen: fits.map((fit) => judge(fit, MONTH.seen)), aside: validate(MONTH.seen, price) }));
  }
  return path;
}
const LAST = STRENGTHS.length - 1, HIGH = 20, MOST = 10;

export default defineDemo({
  initial: { price: "squares", notch: 0 },
  text: {
    it: { price: "Prezzo", squares: "Ridge", absolutes: "Lasso", brake: "Freno", weights: "i 14 pesi", errors: "errore", seen: "visti", aside: "messi da parte", column: "Colonna", weight: "Peso", say: "Freno {strength}. Colonne con un peso diverso da zero: {n} su 14. Errore sui giorni visti: {seen}; su quelli messi da parte: {aside}." },
    en: { price: "Price", squares: "Ridge", absolutes: "Lasso", brake: "Brake", weights: "the 14 weights", errors: "error", seen: "seen", aside: "set aside", column: "Column", weight: "Weight", say: "Brake {strength}. Columns with a weight that is not zero: {n} of 14. Error on the days seen: {seen}; on those set aside: {aside}." },
  },
  mount(root, context) {
    const { store, t, number, locale, more } = context, path = () => pathOf(store.get().price as Price), x = { min: 0, max: LAST, step: 0 };
    const top = drawing(), bottom = drawing(), at = (max: number, min = 0) => [{ x: store.get().notch, y: min }, { x: store.get().notch, y: max }];
    const weights = createPlot(top, {
      x, y: { min: -HIGH, max: HIGH, step: 10, label: t("weights") }, padding: { top: 24, right: 12, bottom: 6, left: 30 }, height: () => tall(context, 440, 160, innerWidth < 768 ? 215 : 280),
      paint(plot) {
        const { fits } = path(), { notch } = store.get();
        plot.axes();
        plot.line([{ x: 0, y: 0 }, { x: LAST, y: 0 }], { thin: true });
        plot.line(at(HIGH, -HIGH), { thin: true });
        NAMES[locale].forEach((_, j) => plot.line(fits.map(({ w }, x) => ({ x, y: w[j] })), j === COLUMN.highest || j === COLUMN.hours ? {} : { thin: true }));
        plot.points(fits[notch].w.filter(Boolean).map((y) => ({ x: notch, y })), { size: 6, packed: true });
        plot.text(NAMES[locale][COLUMN.highest], { x: 0.3, y: fits[0].w[COLUMN.highest] }, { align: "left", dy: -6 });
        plot.text(NAMES[locale][COLUMN.dew], { x: 0.3, y: fits[0].w[COLUMN.dew] }, { align: "left", dy: 13 });
        plot.text(NAMES[locale][COLUMN.hours], { x: 5, y: fits[5].w[COLUMN.hours] }, { align: "left", dy: 16 });
      },
    }, context);
    const errors = createPlot(bottom, {
      x, y: { min: 0, max: MOST, step: 5, label: t("errors") }, padding: { top: 24, right: 12, bottom: 22, left: 30 }, height: () => (innerWidth < 768 ? 112 : 128),
      paint(plot) {
        const { seen, aside } = path(), { notch } = store.get(), line = (values: number[]) => values.map((y, x) => ({ x, y }));
        plot.axes();
        plot.line(at(MOST), { thin: true });
        plot.line(line(seen), { dashed: true });
        for (const piece of inside(line(aside), 0, MOST)) plot.line(piece);
        plot.points([{ x: notch, y: seen[notch] }], { shape: "ring", size: 9 });
        plot.points([{ x: notch, y: aside[notch] }], { size: 10 });
        plot.text(t("seen"), { x: 2, y: seen[2] }, { dy: 16 });
        plot.text(t("aside"), { x: 0.6, y: aside[2] }, { align: "left", dy: -9 });
        for (const x of [0, 4, 7, 10, LAST]) plot.text(number(STRENGTHS[x]), { x, y: 0 }, { dy: 16, align: x === LAST ? "right" : "center" });
      },
    }, context);
    const choice = createChoice(context, "price", { label: t("price"), options: (["squares", "absolutes"] as const).map((value) => ({ value, text: t(value) })) });
    const slider = createSlider(context, "notch", { label: t("brake"), min: 0, max: LAST, show: (notch) => number(STRENGTHS[notch]) });
    root.append(choice.element, slider.element, top, bottom);
    const table = element("table"), head = table.createTHead().insertRow(), body = table.createTBody();
    for (const key of ["column", "weight"] as const) head.append(Object.assign(element("th", "", t(key)), { scope: "col" }));
    const cells = NAMES[locale].map((name) => {
      const row = body.insertRow();
      row.append(Object.assign(element("th", "", name), { scope: "row" }));
      return { row, cell: row.insertCell() };
    });
    more.append(table);
    return () => {
      choice.update();
      slider.update();
      weights.redraw();
      errors.redraw();
      path().fits[store.get().notch].w.forEach((w, j) => {
        cells[j].row.toggleAttribute("data-zero", !w);
        cells[j].cell.textContent = number(w);
      });
    };
  },
  say({ store, t }) {
    const { price, notch } = store.get(), { fits, seen, aside } = pathOf(price as Price);
    return t("say", { strength: STRENGTHS[notch], n: fits[notch].w.filter(Boolean).length, seen: seen[notch], aside: aside[notch] });
  },
  goals: { lasso: ({ price, notch }) => price === "absolutes" && notch === lowest(pathOf("absolutes").aside) },
});
