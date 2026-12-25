// Turning a stretch of the round trip round: by hand, or the first move that shortens it, found by the descent.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { changeOf, lengthOf, movesOf, turn } from "../../model";
import { ALPHABET, KM, NAMES, nextMove } from "../../samples";
import { createButton, createMap, isWide, type Road, row } from "../../view";

const LAST = ALPHABET.length - 1;
interface State {
  trip: number[];
  /** The ends of the stretch, as places in the trip. */
  first: number;
  last: number;
  /** Where the machine goes on from in its list of moves. */
  next: number;
  /** How many moves were made, how many tried by the machine. */
  moves: number;
  tries: number;
  /** What the last button did; nothing while the reader is choosing. */
  made: { by: "hand" | "machine" | "end"; before: number; tries: number } | null;
}
const START: State = { trip: [...ALPHABET], first: 4, last: 9, next: 0, moves: 0, tries: 0, made: null };
const stretch = ({ first, last }: Readonly<State>) => [Math.min(first, last), Math.max(first, last)] as const;

export default defineDemo({
  initial: START,
  text: {
    it: {
      map: "L’Italia con il giro dei venti capoluoghi", from: "Dal posto", to: "al posto", turn: "Gira il pezzo", machine: "Mossa della macchina", again: "Da capo",
      one: "Scegli due posti diversi: un pezzo ha almeno due città. Il giro è di {before} km.", whole: "Così giri tutto: è lo stesso giro fatto al contrario, {before} km.",
      sum: "Togli {ab} e {cd} km, metti {ac} e {bd} km.", look: "Da {b} a {c}: {sum} Il giro passerebbe da {before} a {after} km.", hand: "Pezzo girato, da {c} a {b}: il giro è passato da {before} a {after} km.",
      auto: "Dopo {tries} prove la macchina ha girato il pezzo fra {c} e {b}: da {before} a {after} km.", autoOne: "Alla prima prova la macchina ha girato il pezzo fra {c} e {b}: da {before} a {after} km.", end: "Provate tutte le {all} mosse: nessuna accorcia. Fermo a {before} km, dopo {moves} mosse.",
    },
    en: {
      map: "Italy with the round trip of the twenty capitals", from: "From place", to: "to place", turn: "Turn the stretch", machine: "The machine’s move", again: "From the start",
      one: "Choose two different places: a stretch has at least two cities. The trip is {before} km.", whole: "This turns everything: it is the same trip the other way round, {before} km.",
      sum: "Take away {ab} and {cd} km, put in {ac} and {bd} km.", look: "From {b} to {c}: {sum} The trip would go from {before} to {after} km.", hand: "Stretch turned, from {c} to {b}: the trip has gone from {before} to {after} km.",
      auto: "After {tries} tries the machine has turned the stretch between {c} and {b}: from {before} to {after} km.", autoOne: "At the first try the machine has turned the stretch between {c} and {b}: from {before} to {after} km.", end: "All {all} moves tried: none shortens it. Stopped at {before} km, after {moves} moves.",
    },
  },
  mount(root, context) {
    const { store, locale, signal, t } = context, map = createMap(context, t("map"), isWide() ? 330 : 262);
    const place = (value: number) => `${value + 1}. ${NAMES[locale][store.get().trip[value]]}`;
    const from = createSlider(context, "first", { label: t("from"), min: 1, max: LAST, show: place }), to = createSlider(context, "last", { label: t("to"), min: 1, max: LAST, show: place });
    for (const { element } of [from, to]) element.addEventListener("input", () => store.set({ made: null }), { signal });
    const hand = createButton(context, t("turn"), () => {
      const now = store.get(), [i, j] = stretch(now);
      if (i < j) store.set({ trip: turn(now.trip, i, j), next: 0, moves: now.moves + 1, made: { by: "hand", before: lengthOf(now.trip, KM), tries: 1 } });
    });
    const machine = createButton(context, t("machine"), () => {
      const now = store.get(), found = nextMove(now.trip, now.next), before = lengthOf(now.trip, KM);
      if (!found) return store.set({ made: { by: "end", before, tries: movesOf(LAST + 1).length } });
      const [first, last] = found.move;
      store.set({ trip: turn(now.trip, first, last), first, last, next: found.next, moves: now.moves + 1, tries: now.tries + found.tries, made: { by: "machine", before, tries: found.tries } });
    });
    const again = createButton(context, t("again"), () => store.set(START));
    const side = row("local-side", from.element, to.element, row("local-row", hand, machine, again));
    root.append(row("local-desk", map.element as unknown as HTMLElement, side));
    return () => {
      const now = store.get(), { trip, made } = now, [i, j] = stretch(now), a = trip[i - 1], b = trip[i], c = trip[j], d = trip[(j + 1) % trip.length];
      from.update();
      to.update();
      hand.setAttribute("aria-disabled", String(i === j || made !== null));
      // Chosen or just made, the drawing is the same: dashed what goes, thick what comes.
      const [old, fresh]: Road[][] = [[[a, b], [c, d]], [[a, c], [b, d]]], still = i === j || made?.by === "end";
      map.update("few", still ? { trip } : { trip: made ? trip : turn(trip, i, j), gone: made ? fresh : old, fresh: made ? old : fresh, named: [a, b, c, d] });
    };
  },
  say({ store, locale, t }) {
    const now = store.get(), { trip, made } = now, [i, j] = stretch(now), names = NAMES[locale], all = movesOf(trip.length).length;
    const [a, b, c, d] = [trip[i - 1], trip[i], trip[j], trip[(j + 1) % trip.length]], length = lengthOf(trip, KM);
    if (made?.by === "end") return t("end", { all, before: length, moves: now.moves });
    if (made) return t(made.by === "hand" ? "hand" : made.tries === 1 ? "autoOne" : "auto", { b: names[b], c: names[c], before: made.before, after: length, tries: made.tries });
    if (i === j) return t("one", { before: length });
    if (i === 1 && j === LAST) return t("whole", { before: length });
    return t("look", { b: names[b], c: names[c], sum: t("sum", { ab: KM[a][b], cd: KM[c][d], ac: KM[a][c], bd: KM[b][d] }), before: length, after: length + changeOf(trip, i, j, KM) });
  },
  goals: { one: ({ moves, trip }) => moves === 1 && lengthOf(trip, KM) < 8000, stuck: ({ made }) => made?.by === "end" },
});
