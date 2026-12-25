// One connect four position looked at from one move ahead to seven: a loss put off is taken for a loss avoided.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { COLUMNS, gridOf, pick, ROWS, valuesOf, WIN } from "../../four";
import { TRAP } from "../../samples";
import { createGrid, markText } from "../../view";

const DEEPEST = 7, grid = gridOf(TRAP), weights = { two: 1, three: 5, centre: 1 };
const known: ReturnType<typeof valuesOf>[] = [];
/** The seven values at a depth: worked out when it is asked for, once. */
const marksAt = (depth: number) => (known[depth] ??= valuesOf(grid, 1, depth, weights));

export default defineDemo({
  initial: { depth: 4 },
  text: {
    it: {
      board: "Una partita a metà: tocca a te, con i gettoni pieni", depth: "Profondità", win: "vinci", lose: "perdi", column: "Colonna {i}: {discs}; voto {mark}", yours: "tuo", its: "dell’altro",
      say: "Guardando {depth} mosse avanti, la macchina ti consiglia la colonna {i}. {lost}", sayOne: "Guardando 1 mossa avanti, la macchina ti consiglia la colonna {i}. {lost}", none: "Non vede nessuna sconfitta.", seen: "Vede perse le colonne {list}.",
    },
    en: {
      board: "A game half way: it is your turn, with the solid discs", depth: "Depth", win: "you win", lose: "lost", column: "Column {i}: {discs}; mark {mark}", yours: "yours", its: "the other’s",
      say: "Looking {depth} moves ahead, the machine advises you column {i}. {lost}", sayOne: "Looking 1 move ahead, the machine advises you column {i}. {lost}", none: "It sees no defeat.", seen: "It sees these columns as lost: {list}.",
    },
  },
  mount(root, context) {
    const { store, t } = context, board = createGrid(context, t("board")), depth = createSlider(context, "depth", { label: t("depth"), min: 1, max: DEEPEST });
    root.append(board.element, depth.element);
    return () => {
      const values = marksAt(store.get().depth), written = values.map((value) => markText(context, value, { win: t("win"), lose: t("lose") }));
      depth.update();
      board.update({
        grid, marks: written, chosen: pick(values, 1),
        labels: written.map((mark, column) => t("column", { i: column + 1, mark, discs: grid.slice(column * ROWS, column * ROWS + ROWS).filter((cell) => cell !== 0).map((cell) => t(cell === 1 ? "yours" : "its")).join(", ") })),
      });
    };
  },
  say({ store, t }) {
    const { depth } = store.get(), values = marksAt(depth);
    const lost = Array.from({ length: COLUMNS }, (_, column) => column + 1).filter((i) => values[i - 1] !== null && values[i - 1]! <= -WIN);
    return t(depth === 1 ? "sayOne" : "say", { depth, i: pick(values, 1) + 1, lost: lost.length ? t("seen", { list: lost.join(", ") }) : t("none") });
  },
  goals: { sees: ({ depth }) => depth === 6 },
});
