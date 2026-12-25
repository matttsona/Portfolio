// A 4 × 4 sudoku by hand: a box shows the numbers it can still take, and the page counts the steps back.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { fitting, SMALL } from "../../samples";
import { columnOf, createButton, createGrid, element, rowOf } from "../../view";

const SIDE = 4;
interface State {
  boxes: number[];
  /** The box chosen. */
  at: number;
  back: number;
}

export default defineDemo({
  initial: { boxes: SMALL, at: 0, back: 0 } as State,
  text: {
    it: {
      grid: "Il sudoku, quattro righe di quattro caselle", numbers: "Numeri", erase: "Cancella", clear: "Ricomincia",
      box: "Riga {row}, colonna {column}: {what}", clue: "{n}, è un indizio", yours: "{n}, tuo", empty: "vuota",
      clueSay: "Il {n} è un indizio: resta dov’è.", filled: "Riga {row}, colonna {column}: hai scritto {n}.",
      open: "Riga {row}, colonna {column}: può prendere {list}.", none: "Riga {row}, colonna {column}: non va più nessun numero. Un numero scritto prima è sbagliato: torna indietro.",
      left: "Caselle vuote: {n}. Passi indietro: {back}.", solved: "Risolto. Passi indietro: {back}.", or: " o ",
    },
    en: {
      grid: "The sudoku, four rows of four boxes", numbers: "Numbers", erase: "Erase", clear: "Start again",
      box: "Row {row}, column {column}: {what}", clue: "{n}, a clue", yours: "{n}, yours", empty: "empty",
      clueSay: "The {n} is a clue: it stays where it is.", filled: "Row {row}, column {column}: you have written {n}.",
      open: "Row {row}, column {column}: it can take {list}.", none: "Row {row}, column {column}: no number fits any more. One written earlier is wrong: go back.",
      left: "Empty boxes: {n}. Steps back: {back}.", solved: "Solved. Steps back: {back}.", or: " or ",
    },
  },
  mount(root, context) {
    const { store, t } = context;
    const grid = createGrid(context, SIDE, t("grid"), (at) => store.set({ at }));
    const write = (value: number) => {
      const { boxes, at, back } = store.get();
      store.set({ boxes: boxes.with(at, value), back: back + (boxes[at] ? 1 : 0) });
    };
    const desk = element("div", "box-desk"), side = element("div", "box-side"), keys = element("div", "box-keys"), row = element("div", "box-row");
    keys.setAttribute("role", "group");
    keys.setAttribute("aria-label", t("numbers"));
    const numbers = Array.from({ length: SIDE }, (_, i) => createButton(context, String(i + 1), () => write(i + 1)));
    const erase = createButton(context, t("erase"), () => write(0)), clear = createButton(context, t("clear"), () => store.reset());
    keys.append(...numbers);
    row.append(erase, clear);
    side.append(keys, row);
    desk.append(grid.element, side);
    root.append(desk);
    return () => {
      const { boxes, at } = store.get(), isClue = SMALL[at] > 0, fits = fitting(boxes, at);
      grid.update((box) => ({
        text: boxes[box] ? String(boxes[box]) : "", given: SMALL[box] > 0, now: box === at, bad: !boxes[box] && !fitting(boxes, box).length,
        label: t("box", { row: rowOf(box, SIDE), column: columnOf(box, SIDE), what: boxes[box] ? t(SMALL[box] ? "clue" : "yours", { n: boxes[box] }) : t("empty") }),
      }));
      numbers.forEach((button, i) => button.setAttribute("aria-disabled", String(isClue || boxes[at] > 0 || !fits.includes(i + 1))));
      erase.setAttribute("aria-disabled", String(isClue || !boxes[at]));
    };
  },
  say({ store, t }) {
    const { boxes, at, back } = store.get(), empty = boxes.filter((value) => !value).length;
    if (!empty) return t("solved", { back });
    const place = { row: rowOf(at, SIDE), column: columnOf(at, SIDE) }, fits = fitting(boxes, at);
    const here = SMALL[at] ? t("clueSay", { n: SMALL[at] }) : boxes[at] ? t("filled", { ...place, n: boxes[at] }) : fits.length ? t("open", { ...place, list: fits.join(t("or")) }) : t("none", place);
    return `${here} ${t("left", { n: empty, back })}`;
  },
  goals: { solved: ({ boxes }) => !boxes.includes(0) },
});
