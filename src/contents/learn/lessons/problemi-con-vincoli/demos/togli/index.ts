// The removals on the 4 × 4 sudoku, box by box: from the clues alone, which can be changed in the code, or with a wrong number
// in the first box.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { clashing, clues, type Removal, removalsOf } from "../../samples";
import { columnOf, createGrid, element, rowOf } from "../../view";

const SIDE = 4;
const total = ({ left }: Removal) => left.reduce((sum, values) => sum + values.length, 0);

export default defineDemo({
  initial: { first: "0", clues },
  // (The first box is where a number is tried, and two clues alike in a row are no sudoku.)
  accepts: ({ clues }) => clues.length === SIDE * SIDE && clues[0] === 0 && !clashing(clues).length,
  text: {
    it: {
      grid: "I valori rimasti in ogni casella", first: "Provo", empty: "Niente", box: "Riga {row}, colonna {column}: {values}", lost: "{values}; appena tolto {lost}", nothing: "nessun valore",
      start: "Valori in tutto: {n}. Una casella con un numero solo lo toglierà alle sue vicine.", tried: "Proviamo {value} nella prima casella. Valori in tutto: {n}.",
      hit: "Riga {row}, colonna {column}: c’è solo {value}. Lo tolgo da {hits} caselle vicine.", hitOne: "Riga {row}, colonna {column}: c’è solo {value}. Lo tolgo da una casella vicina.", left: " Valori rimasti: {n}.",
      dead: " A riga {row}, colonna {column} non resta niente: strada chiusa, senza scrivere altro.", end: " Un valore per casella: il sudoku è risolto, senza nessun tentativo.", endTried: " Un valore per casella: il sudoku è risolto.", stuck: " Qui le caselle con un numero solo sono finite: ora bisogna provare.",
    },
    en: {
      grid: "The values left in each box", first: "I try", empty: "Nothing", box: "Row {row}, column {column}: {values}", lost: "{values}; just removed {lost}", nothing: "no value",
      start: "Values in all: {n}. A box with a single number will take it away from its neighbours.", tried: "Let us try {value} in the first box. Values in all: {n}.",
      hit: "Row {row}, column {column}: there is only {value}. I remove it from {hits} neighbours.", hitOne: "Row {row}, column {column}: there is only {value}. I remove it from one neighbour.", left: " Values left: {n}.",
      dead: " At row {row}, column {column} nothing is left: dead end, with nothing more written.", end: " One value in each box: the sudoku is solved, without a single attempt.", endTried: " One value in each box: the sudoku is solved.", stuck: " The boxes with a single number are used up: now one has to try.",
    },
  },
  steps: {
    *run({ first, clues }) {
      yield* removalsOf(clues, first === "0" ? undefined : { box: 0, value: +first });
    },
    inputs: ["first", "clues"],
    interval: 2000,
  },
  mount(root, context) {
    const { store, stepper, t } = context, grid = createGrid(context, SIDE, t("grid"));
    const first = createChoice(context, "first", { label: t("first"), options: [{ value: "0", text: t("empty") }, { value: "1", text: "1" }, { value: "3", text: "3" }] });
    grid.element.classList.add("marked");
    first.element.classList.add("in-line");
    root.append(grid.element, first.element);
    return () => {
      const { box: at, left, empty } = stepper.current as Removal, before = stepper.index ? (stepper.at(stepper.index - 1) as Removal).left : left;
      first.update();
      grid.update((box) => {
        const lost = before[box].filter((value) => !left[box].includes(value)), values = left[box].join(", ") || t("nothing");
        return {
          marks: left[box], lost, given: store.get().clues[box] > 0, now: box === at, bad: box === empty,
          label: t("box", { row: rowOf(box, SIDE), column: columnOf(box, SIDE), values: lost.length ? t("lost", { values, lost: lost.join(", ") }) : values }),
        };
      });
    };
  },
  say({ store, stepper, t }) {
    const step = stepper.current as Removal, { box, left, hit, empty } = step, { first } = store.get(), n = total(step);
    if (box < 0) return first === "0" ? t("start", { n }) : t("tried", { value: first, n });
    const said = t(hit.length === 1 ? "hitOne" : "hit", { row: rowOf(box, SIDE), column: columnOf(box, SIDE), value: left[box][0], hits: hit.length });
    if (empty >= 0) return said + t("dead", { row: rowOf(empty, SIDE), column: columnOf(empty, SIDE) });
    if (n === left.length) return said + t(first === "0" ? "end" : "endTried");
    return said + t("left", { n }) + (stepper.done ? t("stuck") : "");
  },
});
