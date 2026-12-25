// Five figures on a grid and three sentences: the reader moves the figures, the page says which one breaks a sentence.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { FIGURES, placed, type Sentence, SENTENCES, SIDE, START } from "../../samples";
import { button, element, figure } from "../../view";

const ALL = Object.keys(SENTENCES) as Sentence[];

export default defineDemo({
  initial: { cells: START, held: "" },
  text: {
    it: {
      grid: "La griglia", cell: "riga {row}, colonna {column}", empty: "vuota", square: "quadrato", circle: "cerchio", triangle: "triangolo",
      every: "Ogni quadrato ha un cerchio alla sua destra.", some: "C’è un triangolo a destra di tutti i cerchi.", none: "Nessun quadrato è nella stessa riga di un cerchio.",
      every_yes: "Vera: nessun quadrato la smentisce.", every_no: "Falsa: la smentisce {one}, che non ha cerchi alla sua destra.",
      some_yes: "Vera: è {one}.", some_no: "Falsa: {one} non è a destra di {other}.",
      none_yes: "Vera: nessuna coppia la smentisce.", none_no: "Falsa: {one} e {other} sono nella stessa riga.",
      free: "Tocca una figura per prenderla.", held: "Hai preso {name}: tocca una casella vuota.", true: "Frasi vere: {n} su {all}.", won: "Le tre frasi sono vere tutte insieme.",
    },
    en: {
      grid: "The grid", cell: "row {row}, column {column}", empty: "empty", square: "square", circle: "circle", triangle: "triangle",
      every: "Every square has a circle to its right.", some: "There is a triangle to the right of all the circles.", none: "No square is in the same row as a circle.",
      every_yes: "True: no square breaks it.", every_no: "False: {one} breaks it, with no circle to its right.",
      some_yes: "True: it is {one}.", some_no: "False: {one} is not to the right of {other}.",
      none_yes: "True: no pair breaks it.", none_no: "False: {one} and {other} are in the same row.",
      free: "Touch a figure to pick it up.", held: "You are holding {name}: touch an empty square.", true: "True sentences: {n} out of {all}.", won: "The three sentences are all true together.",
    },
  },
  mount(root, context) {
    const { store, t } = context;
    const desk = element("div", "desk"), grid = element("div", "grid"), list = element("ol", "sentences");
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", t("grid"));
    const press = (cell: number) => {
      const { cells, held } = store.get(), here = FIGURES.findIndex((_, i) => cells[i] === cell);
      if (here >= 0) return store.set({ held: FIGURES[here].name === held ? "" : FIGURES[here].name });
      if (held) store.set({ cells: cells.map((old, i) => (FIGURES[i].name === held ? cell : old)), held: "" });
    };
    const squares = Array.from({ length: SIDE * SIDE }, (_, cell) => button(context, "square", () => void press(cell)));
    grid.append(...squares);
    const lines = ALL.map((name) => {
      const line = element("li"), verdict = element("span", "verdict");
      line.append(element("b", "", t(name)), verdict);
      return { name, line, verdict };
    });
    list.append(...lines.map(({ line }) => line));
    desk.append(grid, list);
    root.append(desk);
    return () => {
      const { cells, held } = store.get(), figures = placed(cells);
      squares.forEach((el, cell) => {
        const here = figures[cells.indexOf(cell)], where = t("cell", { row: Math.floor(cell / SIDE) + 1, column: (cell % SIDE) + 1 });
        el.replaceChildren(...(here ? [figure(here.shape, here.name, false)] : []));
        el.setAttribute("aria-label", `${where}: ${here ? `${here.name}, ${t(here.shape)}` : t("empty")}`);
        el.setAttribute("aria-pressed", String(!!here && here.name === held));
        el.toggleAttribute("data-open", !here && !!held);
      });
      for (const { name, line, verdict } of lines) {
        const { holds, because: [one = "", other = ""] } = SENTENCES[name](figures);
        line.toggleAttribute("data-broken", !holds);
        verdict.textContent = t(`${name}_${holds ? "yes" : "no"}`, { one, other });
      }
    };
  },
  say({ store, t }) {
    const { cells, held } = store.get(), n = ALL.filter((name) => SENTENCES[name](placed(cells)).holds).length;
    return `${n === ALL.length ? t("won") : t("true", { n, all: ALL.length })} ${held ? t("held", { name: held }) : t("free")}`;
  },
  goals: { all: ({ cells }) => ALL.every((name) => SENTENCES[name](placed(cells)).holds) },
});
