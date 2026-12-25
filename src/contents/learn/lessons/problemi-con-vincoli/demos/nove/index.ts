// A real sudoku, typed in or one of ours, solved in the page in one of four ways: attempts and time are kept for each.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { search, sudoku } from "../../model";
import { clashing, EASY, HARD, isUnique, STRATEGIES } from "../../samples";
import { big, columnOf, createButton, edge, element, rowOf } from "../../view";

const SIDE = 9, EMPTY: number[] = Array(SIDE * SIDE).fill(0);
/** After so many attempts it gives up; it works for so many ms at a time, so that the page stays alive. */
const MOST = 1_000_000, SLICE = 24;
type Status = "idle" | "running" | "solved" | "none" | "stopped" | "capped";
interface State {
  boxes: number[];
  chain: string;
  fewest: string;
  status: Status;
  attempts: number;
  ms: number;
  solution: number[] | null;
  only: boolean | null;
  /** What each strategy did on this grid: its attempts, whether it got there, its ms. */
  table: (Pick<State, "status" | "attempts" | "ms"> | null)[];
}
const FRESH = { status: "idle", attempts: 0, ms: 0, solution: null, only: null } as const;
const NONE = STRATEGIES.map(() => null);
const strategyOf = ({ chain, fewest }: State) => STRATEGIES.findIndex((how) => how.chain === (chain === "yes") && how.fewest === (fewest === "yes"));

export default defineDemo({
  initial: { boxes: EASY, chain: "no", fewest: "no", ...FRESH, table: NONE } as State,
  text: {
    it: {
      grid: "Il sudoku, nove righe di nove caselle", box: "Riga {row}, colonna {column}", found: "Riga {row}, colonna {column}, la macchina ha trovato {n}",
      easy: "Facile", hard: "Difficile", empty: "Vuota", solve: "Risolvi", stop: "Ferma", chain: "A catena", fewest: "Meno valori", yes: "Sì", no: "No",
      ready: "Indizi: {n}. Tocca Risolvi, oppure cambia i numeri.", clash: "Numero ripetuto nella stessa riga, colonna o quadrato: riga {row}, colonna {column}. Così non si può riempire.",
      running: "Ci sto lavorando: {n} tentativi finora.", solved: "Risolto: {n} tentativi, {ms} millisecondi.", only: " È l’unica soluzione.", more: " Ma non è l’unica soluzione: mancano indizi.", unknown: " Non so se è l’unica soluzione.",
      none: "Nessuna soluzione: tutte le strade sono chiuse, dopo {n} tentativi.", stopped: "Fermata dopo {n} tentativi.", capped: "Mi fermo a {n} tentativi. Una soluzione può esserci: non lo so.",
      table: "Tentativi su questa griglia", way: "Modo", attempts: "Tentativi", ms: "Tempo (ms)", way0: "In ordine", way1: "A catena", way2: "Meno valori", way3: "Tutte e due", over: "più di {n}",
    },
    en: {
      grid: "The sudoku, nine rows of nine boxes", box: "Row {row}, column {column}", found: "Row {row}, column {column}, the machine has found {n}",
      easy: "Easy", hard: "Hard", empty: "Empty", solve: "Solve", stop: "Stop", chain: "Chain", fewest: "Fewest first", yes: "Yes", no: "No",
      ready: "Clues: {n}. Press Solve, or change the numbers.", clash: "A number repeated in the same row, column or square: row {row}, column {column}. It cannot be filled like this.",
      running: "Working on it: {n} attempts so far.", solved: "Solved: {n} attempts, {ms} milliseconds.", only: " It is the only solution.", more: " But it is not the only solution: clues are missing.", unknown: " I do not know whether it is the only solution.",
      none: "No solution: every road is a dead end, after {n} attempts.", stopped: "Stopped after {n} attempts.", capped: "I stop at {n} attempts. There may be a solution: I do not know.",
      table: "Attempts on this grid", way: "Way", attempts: "Attempts", ms: "Time (ms)", way0: "In order", way1: "Chain", way2: "Fewest first", way3: "Both", over: "over {n}",
    },
  },
  mount(root, context) {
    const { store, t, number, locale, signal, more } = context;
    const load = (boxes: number[]) => store.set({ boxes, ...FRESH, table: NONE });
    const grid = element("div", "box-grid side-9");
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", t("grid"));
    const cells = EMPTY.map((_, box) => {
      const el = Object.assign(element("input", "box-cell"), { type: "text", inputMode: "numeric", autocomplete: "off", spellcheck: false });
      edge(el, box, SIDE, 3);
      // (The last digit typed wins: there is no need to delete the old one first.)
      el.addEventListener("input", () => load(store.get().boxes.with(box, Number(el.value.replace(/[^1-9]/g, "").at(-1) ?? 0))), { signal });
      el.addEventListener("focus", () => el.select(), { signal });
      el.addEventListener("keydown", (event) => {
        const to = box + ({ ArrowUp: -SIDE, ArrowDown: SIDE, ArrowLeft: box % SIDE ? -1 : 0, ArrowRight: (box + 1) % SIDE ? 1 : 0 }[event.key] ?? 0);
        if (to === box || !cells[to]) return;
        event.preventDefault();
        cells[to].focus();
      }, { signal });
      grid.append(el);
      return el;
    });
    const choice = (key: "chain" | "fewest") => {
      const made = createChoice(context, key, { label: t(key), options: [{ value: "yes", text: t("yes") }, { value: "no", text: t("no") }] });
      made.element.classList.add("in-line");
      return made;
    };
    const chain = choice("chain"), fewest = choice("fewest"), row = element("div", "box-row"), side = element("div", "box-side nine-side"), desk = element("div", "box-desk");
    const solve = createButton(context, t("solve"), () => store.set(store.get().status === "running" ? { status: "stopped" } : { ...FRESH, status: "running" }));
    row.append(solve, createButton(context, t("easy"), () => load(EASY)), createButton(context, t("hard"), () => load(HARD)), createButton(context, t("empty"), () => load(EMPTY)));
    side.append(chain.element, fewest.element, row);
    desk.append(grid, side);
    root.append(desk);

    const sheet = element("table", "box-sheet"), head = sheet.createTHead().insertRow(), body = sheet.createTBody();
    sheet.createCaption().textContent = t("table");
    for (const key of ["way", "attempts", "ms"] as const) head.append(Object.assign(element("th", "", t(key)), { scope: "col" }));
    const lines = (["way0", "way1", "way2", "way3"] as const).map((key) => {
      const line = body.insertRow();
      line.append(Object.assign(element("th", "", t(key)), { scope: "row" }));
      return { line, attempts: line.insertCell(), ms: line.insertCell() };
    });
    more.append(sheet);

    /** The search under way: which grid and way it is for, and what stops it. */
    let job: { boxes: number[]; way: number; timer: number } | null = null, way = strategyOf(store.get());
    function start(): void {
      const { boxes } = store.get(), mine = (job = { boxes, way, timer: 0 }), steps = search(sudoku(boxes), STRATEGIES[way]);
      let attempts = 0, ms = 0;
      const end = (status: Status, solution: number[] | null = null) => {
        job = null;
        const done = { status, attempts, ms };
        store.set({ ...done, solution, only: solution && isUnique(boxes, 5_000), table: store.get().table.with(mine.way, done) });
      };
      const work = () => {
        const from = performance.now();
        let now = from;
        while (now - from < SLICE) {
          const { value, done } = steps.next();
          now = performance.now();
          if (done || value.solved || ++attempts >= MOST) {
            ms += now - from;
            return done ? end("none") : value.solved ? end("solved", value.left!.map(([only]) => only)) : end("capped");
          }
        }
        ms += now - from;
        store.set({ attempts, ms });
        if (job === mine) mine.timer = window.setTimeout(work);
      };
      mine.timer = window.setTimeout(work);
    }
    const halt = () => {
      if (job) clearTimeout(job.timer);
      job = null;
    };
    signal.addEventListener("abort", halt, { once: true });
    return () => {
      const state = store.get(), { boxes, status, solution, table } = state, bad = clashing(boxes);
      // (Another way: what is on the grid was found by the old one.)
      if (strategyOf(state) !== way) {
        way = strategyOf(state);
        halt();
        return void store.set({ ...FRESH });
      }
      if (status !== "running" || job?.boxes !== boxes) halt();
      if (status === "running" && !job) start();
      chain.update();
      fewest.update();
      cells.forEach((el, box) => {
        const text = boxes[box] ? String(boxes[box]) : "", found = !boxes[box] && solution ? solution[box] : 0;
        if (el.value !== text) el.value = text;
        el.placeholder = found ? String(found) : "";
        el.toggleAttribute("data-given", boxes[box] > 0);
        el.toggleAttribute("data-bad", bad.includes(box));
        el.setAttribute("aria-label", t(found ? "found" : "box", { row: rowOf(box, SIDE), column: columnOf(box, SIDE), n: found }));
      });
      solve.textContent = t(status === "running" ? "stop" : "solve");
      solve.setAttribute("aria-disabled", String(bad.length > 0));
      lines.forEach(({ line, attempts, ms }, i) => {
        const done = table[i], many = done && big(done.attempts, locale);
        line.toggleAttribute("data-now", i === way);
        attempts.textContent = !done ? "–" : done.status === "capped" ? t("over", { n: many! }) : many!;
        ms.textContent = done ? (done.ms < 10 ? number(done.ms, 1) : big(done.ms, locale)) : "–";
      });
    };
  },
  say({ store, t, number, locale }) {
    const { boxes, status, attempts, ms, only } = store.get(), bad = clashing(boxes), n = big(attempts, locale);
    if (bad.length) return t("clash", { row: rowOf(bad[0], SIDE), column: columnOf(bad[0], SIDE) });
    if (status === "idle") return t("ready", { n: boxes.filter(Boolean).length });
    if (status === "solved") return t("solved", { n, ms: ms < 10 ? number(ms, 1) : big(ms, locale) }) + t(only ? "only" : only === null ? "unknown" : "more");
    return t(status, { n });
  },
  goals: { fast: ({ boxes, status, attempts }) => status === "solved" && attempts < 200 && boxes.join() === HARD.join() },
});
