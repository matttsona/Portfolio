// Minimax on the end of a game, step by step: every position it reaches, and the value that goes back up.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { type Board, board, free, isOver, winner } from "../../model";
import { follow, type Place } from "../../samples";
import { drawn, element, markOf } from "../../view";

const WIDE = 300, SIDE = 36, HIGH = 72;
interface Step {
  at: number;
  known: boolean;
  /** How many of the places have been reached, and which values are known. */
  reached: number;
  settled: number[];
}
const sum = (marks: Board) => marks.reduce((a, b) => a + b, 0);

export default defineDemo({
  initial: { board },
  // Six marks, three each, nobody has won yet: the reader moves, and the tree fits the page.
  accepts: ({ board }) => sum(board) === 0 && free(board).length === 3 && winner(board) === 0,
  text: {
    it: {
      turns: "Riga per riga, dall’alto: tocca a te (✕), all’altro (○), a te.", tree: "Tutte le continuazioni della partita. La frase sotto dice il passo di adesso.",
      reach: "Tocca {who}. Le caselle libere sono {n}: si provano una alla volta.", reachOne: "Tocca {who}. È rimasta una casella sola: si prova quella.", you: "a te", its: "all’altro",
      won: "Partita finita, hai vinto: vale 1.", lost: "Partita finita, ha vinto l’altro: vale −1.", draw: "Partita finita in pari: vale 0.",
      most: "I valori delle tue mosse sono {list}. Prendi il più alto: questa posizione vale {n}.", least: "I valori delle sue mosse sono {list}. L’altro prende il più basso: questa posizione vale {n}.",
      one: "C’era una mossa sola: il suo valore, {n}, sale così com’è.", top: "Finito: giocando bene, da qui {what}.", win: "vinci", even: "pareggi", lose: "perdi",
    },
    en: {
      turns: "Row by row, from the top: your turn (✕), the other’s (○), yours.", tree: "Every way the game can go on. The sentence below tells the present step.",
      reach: "{who} to move. There are {n} free squares: they are tried one at a time.", reachOne: "{who} to move. One square is left: that is the one to try.", you: "You are", its: "The other is",
      won: "The game is over and you have won: worth 1.", lost: "The game is over and the other has won: worth −1.", draw: "The game is over and it is a draw: worth 0.",
      most: "The values of your moves are {list}. You take the highest: this position is worth {n}.", least: "The values of the other’s moves are {list}. The lowest is taken: this position is worth {n}.",
      one: "There was only one move: its value, {n}, goes up as it is.", top: "Finished: playing well, from here you {what}.", win: "win", even: "draw", lose: "lose",
    },
  },
  steps: {
    *run({ board }) {
      let reached = 0;
      const settled: number[] = [];
      for (const { at, known } of follow(board).told) {
        reached = Math.max(reached, at + 1);
        if (known) settled.push(at);
        yield { at, known, reached, settled } satisfies Step;
      }
    },
    inputs: ["board"],
    interval: 1600,
  },
  mount(root, context) {
    const { store, stepper, t } = context, picture = drawn("svg", { viewBox: `0 0 ${WIDE} ${3 * HIGH + SIDE + 18}`, class: "end-tree", role: "img", "aria-label": t("tree") });
    root.append(element("p", "end-turns", t("turns")), picture);
    let shown: Board | undefined, parts: { group: SVGElement; way?: SVGElement; value: SVGElement }[] = [];
    function build(): void {
      const { places, ends } = follow(shown!), slot = WIDE / ends;
      picture.replaceChildren();
      const middle = (place: Place) => (place.x + 0.5) * slot, ways = drawn("g", {}, picture);
      parts = places.map((place) => {
        const x = middle(place), y = place.depth * HIGH + 1, up = places[place.from];
        const way = up && drawn("path", { class: "way", d: `M${middle(up)} ${up.depth * HIGH + SIDE + 17}L${x} ${y - 1}` }, ways);
        const group = drawn("g", { class: "place" }, picture), inside = drawn("g", { transform: `translate(${x - SIDE / 2} ${y}) scale(${SIDE / 3})` }, group);
        drawn("rect", { width: 3, height: 3, class: "field" }, inside);
        drawn("path", { d: "M1 0V3M2 0V3M0 1H3M0 2H3", class: "grid" }, inside);
        place.board.forEach((mark, square) => {
          const at = [square % 3, Math.floor(square / 3)] as const;
          if (mark) drawn("path", { d: markOf(mark, ...at), class: `mark${up && !up.board[square] ? " new" : ""}` }, inside);
        });
        return { group, way, value: drawn("text", { x, y: y + SIDE + 14, "text-anchor": "middle", "data-symbol": "value" }, group) };
      });
    }
    return () => {
      if (store.get().board !== shown) {
        shown = store.get().board;
        build();
      }
      const { at, reached, settled } = stepper.current, { places } = follow(shown);
      parts.forEach(({ group, way, value }, i) => {
        group.toggleAttribute("data-off", i >= reached);
        way?.toggleAttribute("data-off", i >= reached);
        way?.toggleAttribute("data-chosen", settled.includes(places[i].from) && places[i].value === places[places[i].from].value);
        group.toggleAttribute("data-now", i === at);
        value.textContent = settled.includes(i) ? context.number(places[i].value) : i < reached ? "?" : "";
      });
    };
  },
  say({ store, stepper, t, number }) {
    const { at, known } = stepper.current, { places } = follow(store.get().board), { board, depth, value } = places[at], yours = depth % 2 === 0;
    if (isOver(board)) return t(winner(board) === 1 ? "won" : winner(board) === -1 ? "lost" : "draw");
    if (!known) return t(free(board).length === 1 ? "reachOne" : "reach", { who: t(yours ? "you" : "its"), n: free(board).length });
    const under = places.filter(({ from }) => from === at).map(({ value }) => number(value));
    const said = under.length === 1 ? t("one", { n: value }) : t(yours ? "most" : "least", { list: under.join(", "), n: value });
    return at ? said : `${said} ${t("top", { what: t(value === 1 ? "win" : value === 0 ? "even" : "lose") })}`;
  },
});
