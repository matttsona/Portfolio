// Noughts and crosses against the machine, which knows what every square is worth.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { free, isOver, lineOf, play, winner } from "../../model";
import { boardOf, reply, worth } from "../../samples";
import { createButton, createPause, drawn, element, markOf } from "../../view";

interface State {
  /** The squares taken, one digit each. */
  moves: string;
  first: string;
  marks: string;
}
const opener = ({ first }: State) => (first === "you" ? 1 : -1);
const now = (state: State) => {
  const board = boardOf(state.moves, opener(state));
  return { board, turn: state.moves.length % 2 ? -opener(state) : opener(state) };
};

export default defineDemo({
  initial: { moves: "", first: "you", marks: "hidden" } as State,
  text: {
    it: {
      board: "Il campo, tre righe di tre caselle", first: "Comincia", you: "Tu", machine: "La macchina", marks: "Quanto vale", hidden: "Nascosto", shown: "In vista", again: "Nuova partita",
      square: "Riga {row}, colonna {column}: {what}", free: "libera", worth: "libera, vale {value}", mine: "✕, tua", its: "○, della macchina",
      yours: "Tocca a te. Caselle libere: {n}.", best: "Tocca a te. La casella migliore vale {value}: {meaning}.", wait: "Tocca alla macchina.",
      won: "Hai vinto tu.", lost: "Ha vinto la macchina.", draw: "Pari: nessuno ha tre segni in fila.",
      win: "da lì vinci, se non sbagli più", even: "da lì finisce pari, se nessuno dei due sbaglia", lose: "comunque giochi, la macchina può vincere",
    },
    en: {
      board: "The board, three rows of three squares", first: "First to move", you: "You", machine: "The machine", marks: "What it is worth", hidden: "Hidden", shown: "In sight", again: "New game",
      square: "Row {row}, column {column}: {what}", free: "free", worth: "free, worth {value}", mine: "✕, yours", its: "○, the machine’s",
      yours: "Your turn. Free squares: {n}.", best: "Your turn. The best square is worth {value}: {meaning}.", wait: "The machine’s turn.",
      won: "You have won.", lost: "The machine has won.", draw: "A draw: nobody has three in a row.",
      win: "from there you win, if you make no mistake", even: "from there it is a draw, if neither of you makes a mistake", lose: "whatever you play, the machine can win",
    },
  },
  mount(root, context) {
    const { store, t, number, signal } = context;
    const first = createChoice(context, "first", { label: t("first"), options: [{ value: "you", text: t("you") }, { value: "machine", text: t("machine") }] });
    const marks = createChoice(context, "marks", { label: t("marks"), options: [{ value: "hidden", text: t("hidden") }, { value: "shown", text: t("shown") }] });
    const field = element("div", "tris-board"), row = element("div", "game-row"), side = element("div", "tris-side"), desk = element("div", "tris-desk");
    field.setAttribute("role", "group");
    field.setAttribute("aria-label", t("board"));
    const squares = Array.from({ length: 9 }, (_, square) => {
      const el = Object.assign(element("button"), { type: "button" }), picture = drawn("svg", { viewBox: "0 0 1 1", "aria-hidden": "true" }, el), mark = drawn("path", {}, picture), value = element("b");
      el.append(value);
      el.addEventListener("click", () => el.getAttribute("aria-disabled") !== "true" && store.set({ moves: store.get().moves + square }), { signal });
      field.append(el);
      return { el, mark, value };
    });
    row.append(first.element, marks.element);
    side.append(row, createButton(context, t("again"), () => store.set({ moves: "" })));
    desk.append(field, side);
    root.append(desk);
    // (Another first move, another game.)
    let opening = store.get().first;
    const pause = createPause(context, () => {
      const { board, turn } = now(store.get());
      return turn === -1 && !isOver(board);
    }, () => store.set({ moves: store.get().moves + reply(now(store.get()).board) }));
    return () => {
      const state = store.get();
      if (state.first !== opening) {
        opening = state.first;
        if (state.moves) return void store.set({ moves: "" });
      }
      const { board, turn } = now(state), over = isOver(board), line = lineOf(board), last = +(state.moves.at(-1) ?? -1);
      first.update();
      marks.update();
      squares.forEach(({ el, mark, value }, square) => {
        const open = board[square] === 0, shown = open && !over && turn === 1 && state.marks === "shown", much = shown ? number(worth(play(board, square, 1), -1)) : "";
        mark.setAttribute("d", open ? "" : markOf(board[square]));
        value.textContent = much;
        el.setAttribute("aria-disabled", String(!open || over || turn === -1));
        el.toggleAttribute("data-lit", line?.includes(square) ?? false);
        el.toggleAttribute("data-last", square === last && !over);
        el.setAttribute("aria-label", t("square", { row: Math.floor(square / 3) + 1, column: (square % 3) + 1, what: open ? (shown ? t("worth", { value: much }) : t("free")) : t(board[square] === 1 ? "mine" : "its") }));
      });
      pause();
    };
  },
  say({ store, t }) {
    const state = store.get(), { board, turn } = now(state);
    if (isOver(board)) return t(winner(board) === 1 ? "won" : winner(board) === -1 ? "lost" : "draw");
    if (turn === -1) return t("wait");
    if (state.marks === "hidden") return t("yours", { n: free(board).length });
    const value = worth(board, 1);
    return t("best", { value, meaning: t(value === 1 ? "win" : value === 0 ? "even" : "lose") });
  },
  goals: { hold: (state) => isOver(now(state).board) && winner(now(state).board) !== -1 },
});
