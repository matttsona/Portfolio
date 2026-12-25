// The small tree solved by hand: at each position the reader says which of the two numbers goes up.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { FIRST_END, isYours, POINTS, valuesIn } from "../../samples";
import { createButton, createKey, createTree, element } from "../../view";

const VALUES = valuesIn(POINTS);
interface State {
  /** The branch gone up at each position, by its number; 0 where it is still to be said. */
  up: number[];
  /** The last branch touched; 0 for none. */
  touched: number;
}
const START: State = { up: Array<number>(FIRST_END).fill(0), touched: 0 };
const isWrong = ({ up, touched }: State) => touched > 0 && up[touched >> 1] !== touched;
const isKnown = ({ up }: State, node: number) => node >= FIRST_END || up[node] > 0;

export default defineDemo({
  initial: START,
  text: {
    it: {
      tree: "L’albero delle mosse, dalla prima posizione in alto agli otto finali in basso", yours: "scegli tu", other: "sceglie l’altro", again: "Da capo",
      end: "Finale {i} di 8: {n} punti", asked: "Posizione {who}, ancora da decidere", settled: "Posizione {who}: vale {n}", you: "tua", its: "dell’altro",
      start: "Comincia dal basso: di ogni coppia di finali tocca il numero che sale.", go: "Giusto: qui sale il {n}. Posizioni ancora da decidere: {left}.",
      notYours: "Qui scegli tu, e {n} non è il più alto dei due.", notOther: "Qui sceglie l’altro: non ti lascia {n}, se può darti meno.", wait: "Prima serve anche il numero dell’altro ramo.",
      done: "In cima arriva {n}: è quello che ti assicuri giocando bene, qualunque cosa faccia l’altro.",
    },
    en: {
      tree: "The tree of moves, from the first position at the top to the eight endings at the bottom", yours: "you choose", other: "the other chooses", again: "Start again",
      end: "Ending {i} of 8: {n} points", asked: "Position where {who}, still to be settled", settled: "Position where {who}: worth {n}", you: "you choose", its: "the other chooses",
      start: "Start from the bottom: in each pair of endings touch the number that goes up.", go: "Right: here {n} goes up. Positions still to be settled: {left}.",
      notYours: "Here you choose, and {n} is not the higher of the two.", notOther: "Here the other chooses: you will not be left {n} if you can be given less.", wait: "First the number of the other branch is needed too.",
      done: "{n} reaches the top: it is what you make sure of by playing well, whatever the other does.",
    },
  },
  mount(root, context) {
    const { store, t } = context;
    const tree = createTree(context, t("tree"), (node) => {
      const state = store.get(), known = isKnown(state, node), up = state.up[node >> 1], who = t(isYours(node) ? "you" : "its");
      return {
        text: known ? String(VALUES[node]) : "?", chosen: up === node, now: isWrong(state) && state.touched === node, still: node === 1 || !known || up > 0,
        label: node >= FIRST_END ? t("end", { i: node - FIRST_END + 1, n: VALUES[node] }) : known ? t("settled", { who, n: VALUES[node] }) : t("asked", { who }),
      };
    }, (node) => {
      const { up } = store.get(), over = node >> 1;
      const right = isKnown(store.get(), node ^ 1) && VALUES[node] === VALUES[over];
      store.set(right ? { up: up.with(over, node), touched: node } : { touched: node });
    });
    root.append(createKey(t("yours"), t("other")), tree.element, element("div", "game-row"));
    root.lastElementChild!.append(createButton(context, t("again"), () => store.set(START)));
    return tree.update;
  },
  say({ store, t }) {
    const state = store.get(), { up, touched } = state, n = VALUES[touched];
    if (!touched) return t("start");
    if (isWrong(state)) return t(!isKnown(state, touched ^ 1) ? "wait" : isYours(touched >> 1) ? "notYours" : "notOther", { n });
    return up[1] ? t("done", { n }) : t("go", { n, left: up.slice(1).filter((branch) => !branch).length });
  },
  goals: { top: ({ up }) => up[1] > 0 },
});
