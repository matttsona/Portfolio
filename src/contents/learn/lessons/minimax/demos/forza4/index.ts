// Connect four against a machine that looks a few moves ahead and then gives a mark. It thinks a column at a time, with
// a breath between two: the page never stops.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { CENTRE, columnValues, COLUMNS, count, FOURS, type Grid, gridOf, landing, mark, pick, ROWS, type Weights } from "../../four";
import { createButton, createGrid, createPause, element, markText } from "../../view";

interface State extends Weights {
  /** The columns played, from 1 to 7; the reader's first. */
  moves: string;
  depth: number;
  /** The machine's last search: what it gave to each column, how many positions it looked at, and how deep. */
  marks: (number | null)[];
  looked: number;
  deep: number;
}
/** The four of whoever has won, if somebody has. */
const fourIn = (grid: Grid) => FOURS.find((four) => grid[four[0]] !== 0 && four.every((cell) => grid[cell] === grid[four[0]]));
const isOver = (grid: Grid) => fourIn(grid) !== undefined || !grid.includes(0);
/** 7 + 7 × 7 + …: the most positions there can be within `depth` moves. */
const mostOf = (depth: number) => Array.from({ length: depth }, (_, i) => COLUMNS ** (i + 1)).reduce((a, b) => a + b, 0);
/** The fours with `n` discs of one side and none of the other. */
const openFours = (grid: Grid, turn: number, n: number) => FOURS.filter((four) => four.every((cell) => grid[cell] !== -turn) && four.filter((cell) => grid[cell] === turn).length === n).length;

export default defineDemo({
  initial: { moves: "", depth: 3, two: 1, three: 5, centre: 1, marks: [], looked: 0, deep: 0 } as State,
  text: {
    it: {
      board: "Il campo: sette colonne di sei caselle", depth: "Profondità", again: "Nuova partita", win: "perde", lose: "vince",
      column: "Colonna {i}: {discs}", empty: "vuota", full: "piena", yours: "tuo", its: "della macchina", fromBottom: "dal basso {list}", given: "; voto della macchina {mark}",
      start: "Tocca a te: scegli una colonna. I tuoi gettoni sono quelli pieni.", wait: "La macchina sta guardando avanti.",
      played: "La macchina ha giocato la colonna {i}, quella con il voto più basso. Posizioni guardate: {n}, contro un massimo di {most} senza tagli.",
      won: "Hai vinto tu.", lost: "Ha vinto la macchina.", draw: "Pari: il campo è pieno.",
      sheet: "Il voto della posizione di adesso", line: "Che cosa si conta", you: "Tu", machine: "Macchina", part: "Punti", two: "Quaterne con 2 gettoni, da {n}", three: "Quaterne con 3 gettoni, da {n}", centre: "Gettoni al centro, da {n}", total: "Voto",
      closed: "A partita finita il voto non serve più: conta chi ha vinto.",
    },
    en: {
      board: "The board: seven columns of six cells", depth: "Depth", again: "New game", win: "loses", lose: "wins",
      column: "Column {i}: {discs}", empty: "empty", full: "full", yours: "yours", its: "the machine’s", fromBottom: "from the bottom {list}", given: "; the machine’s mark {mark}",
      start: "Your turn: choose a column. Your discs are the solid ones.", wait: "The machine is looking ahead.",
      played: "The machine has played column {i}, the one with the lowest mark. Positions looked at: {n}, against at most {most} without cuts.",
      won: "You have won.", lost: "The machine has won.", draw: "A draw: the board is full.",
      sheet: "The mark of the present position", line: "What is counted", you: "You", machine: "Machine", part: "Points", two: "Fours with 2 discs, worth {n}", three: "Fours with 3 discs, worth {n}", centre: "Discs in the middle, worth {n}", total: "Mark",
      closed: "With the game over the mark is of no use: what counts is who has won.",
    },
  },
  mount(root, context) {
    const { store, t, number, signal, more } = context;
    const isTheirs = () => store.get().moves.length % 2 === 1 && !isOver(gridOf(store.get().moves));
    const board = createGrid(context, t("board"), (column) => store.set({ moves: store.get().moves + (column + 1) }));
    const depth = createSlider(context, "depth", { label: t("depth"), min: 1, max: 5 });
    const row = element("div", "game-row");
    row.append(depth.element, createButton(context, t("again"), () => store.set({ moves: "", marks: [], looked: 0, deep: 0 })));
    root.append(board.element, row);
    /** The search under way: a change in the page makes it old. */
    let thinking = 0;
    function think(): void {
      const mine = ++thinking, state = store.get(), marks: State["marks"] = Array(COLUMNS).fill(null), search = columnValues(gridOf(state.moves), -1, state.depth, state);
      let looked = 0;
      const step = () => {
        if (mine !== thinking || signal.aborted) return;
        count.looked = 0;
        const { value, done } = search.next();
        looked += count.looked;
        if (done) return void store.set({ moves: state.moves + (pick(marks, -1) + 1), marks, looked, deep: state.depth });
        marks[value.column] = value.value;
        setTimeout(step);
      };
      step();
    }
    const pause = createPause(context, isTheirs, think);
    const sheet = createMarkSheet(context);
    more.append(sheet.element);
    return () => {
      const state = store.get(), { moves } = state, grid = gridOf(moves), over = isOver(grid), last = +(moves.at(-1) ?? 0) - 1;
      thinking++;
      const marks = Array.from({ length: COLUMNS }, (_, column) => (state.marks.length ? markText(context, state.marks[column], { win: t("win"), lose: t("lose") }) : ""));
      const four = fourIn(grid), top = last < 0 ? -1 : (landing(grid, last) < 0 ? last * ROWS + ROWS : landing(grid, last)) - 1;
      board.update({
        grid, marks, off: over || isTheirs(), lit: four ?? (top < 0 ? [] : [top]), chosen: state.marks.length && moves.length % 2 === 0 ? last : undefined,
        labels: marks.map((mark, column) => {
          const discs = grid.slice(column * ROWS, column * ROWS + ROWS).filter((cell) => cell !== 0).map((cell) => t(cell === 1 ? "yours" : "its"));
          return t("column", { i: column + 1, discs: discs.length ? t("fromBottom", { list: discs.join(", ") }) : t("empty") }) + (mark ? t("given", { mark }) : "");
        }),
      });
      depth.update();
      sheet.update(state, grid, over);
      pause();
    };

    function createMarkSheet({ t }: Pick<typeof context, "t">) {
      const table = element("table", "mark-sheet"), closed = element("p", "", t("closed")), box = element("div"), body = element("tbody"), head = element("tr");
      table.append(element("caption", "", t("sheet")));
      for (const key of ["line", "you", "machine", "part"] as const) head.append(Object.assign(element("th", "", t(key)), { scope: "col" }));
      table.append(element("thead"), body);
      table.tHead!.append(head);
      box.append(table, closed);
      return {
        element: box,
        update(state: State, grid: Grid, over: boolean) {
          table.hidden = over;
          closed.hidden = !over;
          if (over) return;
          const discs = (turn: number) => CENTRE.filter((cell) => grid[cell] === turn).length;
          const rows = ([["two", 2], ["three", 3]] as const).map(([key, n]) => ({ key: key as "two" | "three" | "centre", you: openFours(grid, 1, n), machine: openFours(grid, -1, n) }));
          rows.push({ key: "centre", you: discs(1), machine: discs(-1) });
          body.replaceChildren(...rows.map(({ key, you, machine }) => {
            const line = element("tr");
            line.append(Object.assign(element("th", "", t(key, { n: state[key] })), { scope: "row" }), ...[you, machine, (you - machine) * state[key]].map((value) => element("td", "", number(value))));
            return line;
          }));
          const total = element("tr");
          total.append(Object.assign(element("th", "", t("total")), { scope: "row", colSpan: 3 }), element("td", "", number(mark(grid, state.two, state.three, state.centre))));
          body.append(total);
        },
      };
    }
  },
  say({ store, t }) {
    const { moves, deep, looked, marks } = store.get(), grid = gridOf(moves), four = fourIn(grid);
    if (four) return t(grid[four[0]] === 1 ? "won" : "lost");
    if (!grid.includes(0)) return t("draw");
    if (moves.length % 2) return t("wait");
    return marks.length ? t("played", { i: moves.at(-1)!, n: looked, most: mostOf(deep) }) : t("start");
  },
  goals: { win: ({ moves }) => { const grid = gridOf(moves), four = fourIn(grid); return four !== undefined && grid[four[0]] === 1; } },
});
