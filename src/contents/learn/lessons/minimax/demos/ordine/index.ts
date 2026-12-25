// The same tree with its branches in the reader's hands: the order decides how many endings are looked at.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { BADLY, endsSeen, FIRST_END, isYours, look, swap, valuesIn } from "../../samples";
import { createButton, createKey, createTree, element } from "../../view";

export default defineDemo({
  initial: { points: BADLY },
  text: {
    it: {
      tree: "L’albero. Ogni posizione è un pulsante che scambia i suoi due rami", yours: "scegli tu", other: "sceglie l’altro", again: "Com’era all’inizio",
      swap: "Posizione {who}, vale {n}: scambia i suoi due rami", you: "tua", its: "dell’altro", seen: "Finale da {n} punti, guardato", skipped: "Finale da {n} punti, saltato",
      say: "Finali guardati: {n} su 8. In cima il valore è sempre {top}.", all: "Non si salta niente.", least: "Meno di così non si può.",
    },
    en: {
      tree: "The tree. Every position is a button that swaps its two branches", yours: "you choose", other: "the other chooses", again: "As it was at first",
      swap: "Position where {who}, worth {n}: swap its two branches", you: "you choose", its: "the other chooses", seen: "Ending worth {n} points, looked at", skipped: "Ending worth {n} points, skipped",
      say: "Endings looked at: {n} out of 8. At the top the value is always {top}.", all: "Nothing is skipped.", least: "It cannot be fewer than this.",
    },
  },
  mount(root, context) {
    const { store, t } = context;
    let values: number[] = [], found: Record<number, number> = {};
    const tree = createTree(context, t("tree"), (node) => {
      const end = node >= FIRST_END, cut = found[node] === undefined;
      return { text: String(values[node]), cut, off: cut, still: end, label: end ? t(cut ? "skipped" : "seen", { n: values[node] }) : t("swap", { who: t(isYours(node) ? "you" : "its"), n: values[node] }) };
    }, (node) => store.set({ points: swap(store.get().points, node) }));
    const row = element("div", "game-row");
    row.append(createButton(context, t("again"), () => store.set({ points: BADLY })));
    root.append(createKey(t("yours"), t("other")), tree.element, row);
    return () => {
      const { points } = store.get();
      values = valuesIn(points);
      ({ found } = look(points).at(-1)!);
      tree.update();
    };
  },
  say({ store, t }) {
    const { points } = store.get(), n = endsSeen(points), said = t("say", { n, top: valuesIn(points)[1] });
    return n === 8 ? `${said} ${t("all")}` : n === 5 ? `${said} ${t("least")}` : said;
  },
  goals: { five: ({ points }) => endsSeen(points) === 5 },
});
