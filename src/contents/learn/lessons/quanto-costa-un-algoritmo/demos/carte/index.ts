// A number under one of a hundred covered cards, in order: the reader turns them, and the page counts them and shows
// where the number may still be. At the end, how many the search by halves takes.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { search } from "../../model";
import { CARDS, comparisons, deal, looks, stillIn } from "../../samples";
import { element } from "../../view";

/** The cards turned, as "49,24". */
const read = (turned: string) => (turned ? turned.split(",").map(Number) : []);
const isFound = ({ game, turned }: { game: number; turned: string }) => {
  const { cards, wanted } = deal(game);
  return read(turned).some((i) => cards[i] === wanted);
};
const ACROSS = 10;
const MOVES: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -ACROSS, ArrowDown: ACROSS };

export default defineDemo({
  initial: { game: 6, turned: "" },
  text: {
    it: {
      cards: "Cento carte in ordine, dalla più bassa alla più alta", covered: "Carta {n}, coperta", out: "Carta {n}, coperta: il numero non è qui", turned: "Carta {n}: {value}", again: "Un altro numero",
      start: "Cerca il numero {wanted}. È sotto una di queste {all} carte.", going: "Cerca il numero {wanted}. Carte girate: {count}. Posti in cui può ancora essere: {left}.",
      end: "Trovato il numero {wanted}. Carte girate: {count}. Andando ogni volta a metà ne servono {halves}, e mai più di {most}.",
    },
    en: {
      cards: "A hundred cards in order, from the lowest to the highest", covered: "Card {n}, covered", out: "Card {n}, covered: the number is not here", turned: "Card {n}: {value}", again: "Another number",
      start: "Look for the number {wanted}. It is under one of these {all} cards.", going: "Look for the number {wanted}. Cards turned: {count}. Places where it may still be: {left}.",
      end: "Found the number {wanted}. Cards turned: {count}. Going to the middle each time it takes {halves}, and never more than {most}.",
    },
  },
  mount(root, context) {
    const { store, t, signal } = context, table = element("div", "cards"), again = element("button", "again", t("again"));
    table.setAttribute("role", "group");
    table.setAttribute("aria-label", t("cards"));
    again.type = "button";
    again.addEventListener("click", () => store.set({ game: store.get().game + 1, turned: "" }), { signal });
    /** The one card that Tab reaches: from there one goes on with the arrows. */
    let at = 0;
    const buttons = Array.from({ length: CARDS }, (_, i) => {
      const button = element("button");
      button.type = "button";
      button.addEventListener("click", () => {
        const { turned } = store.get();
        reach(i);
        if (!isFound(store.get()) && !read(turned).includes(i)) store.set({ turned: [...read(turned), i].join() });
      }, { signal });
      return button;
    });
    const reach = (i: number) => {
      buttons[at].tabIndex = -1;
      buttons[(at = i)].tabIndex = 0;
    };
    for (const button of buttons) button.tabIndex = -1;
    reach(0);
    table.addEventListener("keydown", (event) => {
      const to = at + (MOVES[event.key] ?? 0);
      if (to === at || !(to in buttons)) return;
      event.preventDefault();
      reach(to);
      buttons[to].focus();
    }, { signal });
    table.append(...buttons);
    root.append(table, again);
    return () => {
      const { game, turned } = store.get(), { cards, wanted } = deal(game), seen = read(turned), { first, last } = stillIn(cards, wanted, seen);
      buttons.forEach((button, i) => {
        const open = seen.includes(i), state = open ? (cards[i] === wanted ? "found" : "turned") : i >= first && i <= last ? "in" : "out";
        button.dataset.state = state;
        button.textContent = open ? String(cards[i]) : "";
        button.setAttribute("aria-label", t(open ? "turned" : state === "in" ? "covered" : "out", { n: i + 1, value: cards[i] }));
      });
    };
  },
  say({ store, t }) {
    const { game, turned } = store.get(), { cards, wanted } = deal(game), seen = read(turned), { first, last } = stillIn(cards, wanted, seen);
    if (!seen.length) return t("start", { wanted, all: CARDS });
    if (isFound(store.get())) return t("end", { wanted, count: seen.length, halves: comparisons(search(cards, wanted)), most: looks(CARDS) });
    return t("going", { wanted, count: seen.length, left: last - first + 1 });
  },
  goals: { seven: (state) => isFound(state) && read(state.turned).length <= looks(CARDS) },
});
