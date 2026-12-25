// Trying in order on the 4 × 4 sudoku, step by step: the grid of now, and all the roads tried as a tree.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { type Attempt, attemptsOf, SMALL } from "../../samples";
import { columnOf, createGrid, drawn, element, rowOf } from "../../view";

const SIDE = 4, WIDE = 23, HIGH = 25, attempts = attemptsOf(SMALL), roads = attempts.at(-1)!.road + 1, deepest = SMALL.filter((value) => !value).length;
/** The attempts of the road that ends in one of them. */
function lineOf(at: number): number[] {
  const line: number[] = [];
  for (let i = at; i >= 0; i = attempts[i].from) line.unshift(i);
  return line;
}
const isClosed = ({ next, fits }: Attempt) => next >= 0 && !fits.length;

export default defineDemo({
  initial: {},
  text: {
    it: {
      grid: "Il sudoku adesso", tree: "L’albero dei tentativi: ogni riga è una strada, ogni quadratino un numero scritto", box: "Riga {row}, colonna {column}: {what}", clue: "{n}, indizio", yours: "{n}", empty: "vuota",
      start: "La macchina comincia dalla prima casella vuota, in alto a sinistra. Prova i numeri dal più piccolo.",
      go: "Tentativo {i}. Riga {row}, colonna {column}: scrivo {n}.", back: "Tentativo {i}. Torno a riga {row}, colonna {column}, e provo {n}.",
      open: " Nella casella vuota seguente può andare {list}.", dead: " Nella casella vuota seguente non va più niente: strada chiusa.", end: " Il sudoku è pieno: {i} tentativi, {roads} strade.", or: " o ",
    },
    en: {
      grid: "The sudoku now", tree: "The tree of attempts: each line is a road, each square a number written", box: "Row {row}, column {column}: {what}", clue: "{n}, a clue", yours: "{n}", empty: "empty",
      start: "The machine starts from the first empty box, top left. It tries the numbers from the smallest.",
      go: "Attempt {i}. Row {row}, column {column}: I write {n}.", back: "Attempt {i}. I go back to row {row}, column {column}, and try {n}.",
      open: " The next empty box can take {list}.", dead: " Nothing fits in the next empty box any more: dead end.", end: " The sudoku is full: {i} attempts, {roads} roads.", or: " or ",
    },
  },
  steps: {
    // (The attempt just made; -1 before the first.)
    *run() {
      for (let i = -1; i < attempts.length; i++) yield { i };
    },
    inputs: [],
    interval: 1500,
  },
  mount(root, context) {
    const { stepper, t } = context, grid = createGrid(context, SIDE, t("grid")), desk = element("div", "box-desk"), side = element("div", "box-side");
    const tree = drawn("svg", { viewBox: `0 0 ${(deepest + 1) * WIDE} ${roads * HIGH}`, class: "box-tree", role: "img", "aria-label": t("tree") });
    const x = (depth: number) => (depth - 0.5) * WIDE, y = (road: number) => (road + 0.5) * HIGH;
    const ways = attempts.map(({ depth, road, from }) => from >= 0 && drawn("path", { d: `M${x(depth - 1)} ${y(attempts[from].road)}V${y(road)}H${x(depth)}` }, tree));
    const knots = attempts.map((attempt) => {
      const { value, depth, road } = attempt, knot = drawn("g", {}, tree);
      drawn("rect", { x: x(depth) - 9, y: y(road) - 10, width: 18, height: 20 }, knot);
      drawn("text", { x: x(depth), y: y(road) + 5.5 }, knot).textContent = String(value);
      if (isClosed(attempt) || attempt.next < 0) drawn("text", { x: x(depth + 1), y: y(road) + 5.5, class: "end" }, knot).textContent = isClosed(attempt) ? "✗" : "✓";
      return knot;
    });
    side.append(tree);
    desk.append(grid.element, side);
    root.append(desk);
    return () => {
      const { i } = stepper.current, boxes = i < 0 ? SMALL : attempts[i].boxes, line = lineOf(i);
      grid.update((box) => ({
        text: boxes[box] ? String(boxes[box]) : "", given: SMALL[box] > 0, now: i >= 0 && box === attempts[i].box, bad: i >= 0 && isClosed(attempts[i]) && box === attempts[i].next,
        label: t("box", { row: rowOf(box, SIDE), column: columnOf(box, SIDE), what: boxes[box] ? t(SMALL[box] ? "clue" : "yours", { n: boxes[box] }) : t("empty") }),
      }));
      knots.forEach((knot, at) => {
        knot.toggleAttribute("data-off", at > i);
        knot.toggleAttribute("data-now", line.includes(at));
        const way = ways[at];
        if (!way) return;
        way.toggleAttribute("data-off", at > i);
        way.toggleAttribute("data-now", line.includes(at));
      });
    };
  },
  say({ stepper, t }) {
    const { i } = stepper.current;
    if (i < 0) return t("start");
    const attempt = attempts[i], isBack = i > 0 && attempt.road > attempts[i - 1].road;
    const said = t(isBack ? "back" : "go", { i: i + 1, row: rowOf(attempt.box, SIDE), column: columnOf(attempt.box, SIDE), n: attempt.value });
    if (attempt.next < 0) return said + t("end", { i: i + 1, roads });
    return said + (isClosed(attempt) ? t("dead") : t("open", { list: attempt.fits.join(t("or")) }));
  },
});
