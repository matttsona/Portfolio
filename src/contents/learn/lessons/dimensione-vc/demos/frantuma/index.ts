// Choose a kind of model and some points: the page tries every colouring, and draws the first that cannot be done.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { allColourings, EDGE, type Kind, obstacle, type Place, reach, ruleFor } from "../../rules";
import { type Layout, placesOf } from "../../samples";
import { createField, createMinis, inWords, tall } from "../../view";

interface State {
  kind: Kind;
  points: number;
  /** Empty when the reader has moved a point. */
  layout: Layout | "";
  /** Where the points are then. */
  moved: Place[];
  /** The colouring asked for; empty, the first that cannot be done (or the last, if all can). */
  picked: string;
}
const KINDS: Kind[] = ["threshold", "either", "interval", "line", "rectangle"], LAYOUTS: Layout[] = ["scattered", "row", "diamond"];
const placesNow = ({ layout, points, moved }: Readonly<State>) => (layout ? placesOf(layout, points) : moved);
/** Every colouring, whether it can be done, and the one to draw. */
function tried(state: Readonly<State>) {
  const places = placesNow(state), all = allColourings(places.length), can = reach(state.kind, places), no = can.indexOf(false);
  const at = all.includes(state.picked) ? all.indexOf(state.picked) : no < 0 ? all.length - 2 : no;
  return { places, all, can, at, done: can.filter(Boolean).length };
}
const WHY = { threshold: "noThreshold", either: "noEither", interval: "noInterval", line: "noLine", rectangle: "noRectangle" } as const;
const whole = (value: number) => Math.max(-EDGE, Math.min(EDGE, Math.round(value)));

export default defineDemo({
  initial: { kind: "line", points: 3, layout: "scattered", moved: [], picked: "" } as State,
  text: {
    it: {
      kind: "Tipo di modello", threshold: "soglia", either: "due versi", interval: "intervallo", line: "retta", rectangle: "rettangolo",
      points: "Quanti punti", layout: "Dove stanno", scattered: "sparsi", row: "in fila", diamond: "a rombo",
      all: "Riescono tutte le {all} colorazioni: questi punti sono frantumati.", some: "Riescono {done} colorazioni su {all}.",
      can: "Nel disegno: {colouring}. Si può fare.", cannot: "Nel disegno: {colouring}. Non si può fare: {why}.",
      noThreshold: "c’è un vuoto a destra di un pieno", noEither: "da sinistra a destra il colore cambia più di una volta", noInterval: "c’è un vuoto fra due pieni",
      noLine: "la figura tratteggiata di un gruppo tocca l’altro gruppo", noRectangle: "il rettangolo più piccolo attorno ai pieni prende anche un vuoto",
    },
    en: {
      kind: "Kind of model", threshold: "threshold", either: "two ways", interval: "interval", line: "line", rectangle: "rectangle",
      points: "How many points", layout: "Where they stand", scattered: "spread", row: "in a row", diamond: "diamond",
      all: "All {all} colourings can be done: these points are shattered.", some: "{done} colourings out of {all} can be done.",
      can: "In the drawing: {colouring}. It can be done.", cannot: "In the drawing: {colouring}. It cannot be done: {why}.",
      noThreshold: "there is an empty point to the right of a full one", noEither: "from left to right the colour changes more than once", noInterval: "there is an empty point between two full ones",
      noLine: "the dashed figure of one group touches the other group", noRectangle: "the smallest rectangle around the full points takes an empty one too",
    },
  },
  mount(root, context) {
    const { store, t, more, locale, signal } = context;
    const field = createField(context, {
      height: () => tall(context, 400, 180, 300),
      paint(field) {
        const { kind } = store.get(), { places, all, at } = tried(store.get()), rule = ruleFor(kind, places, all[at]);
        if (rule) field.rule(rule);
        else for (const edge of obstacle(kind, places, all[at])) field.plot.line(edge, { dashed: true });
        field.points(places, all[at]);
      },
    });
    dragPoint<{ i: number }>(field.canvas, field.plot, {
      grab({ x, y }, touch) {
        const far = placesNow(store.get()).map((place) => Math.hypot(place.x - x, place.y - y)), least = Math.min(...far);
        return least * field.unit() < (touch ? 26 : 15) ? { i: far.indexOf(least) } : null;
      },
      from: ({ i }) => placesNow(store.get())[i],
      move({ i }, to) {
        const places = placesNow(store.get()), place = { x: whole(to.x), y: whole(to.y) };
        // (Never two points at the same x: three kinds of model see nothing else.)
        if (places.some(({ x }, j) => j !== i && x === place.x)) return;
        store.set({ layout: "", moved: places.map((other, j) => (j === i ? place : other)), picked: "" });
      },
    }, signal);
    const kind = createChoice(context, "kind", { label: t("kind"), options: KINDS.map((value) => ({ value, text: t(value) })) });
    const layout = createChoice(context, "layout", { label: t("layout"), options: LAYOUTS.map((value) => ({ value, text: t(value) })) });
    const points = createSlider(context, "points", { label: t("points"), min: 1, max: 5 });
    kind.element.classList.add("kinds");
    root.append(field.canvas, kind.element, layout.element, points.element);
    const minis = createMinis({ pick: (picked) => store.set({ picked }), label: ({ colouring }) => inWords(colouring, locale) });
    more.append(minis.element);
    return () => {
      const state = store.get();
      // (Another number of points: they go back to a layout, and a colouring of another length means nothing.)
      if (!state.layout && state.moved.length !== state.points) return void store.set({ layout: "scattered", moved: [], picked: "" });
      const { places, all, can, at } = tried(state);
      for (const control of [kind, layout, points]) control.update();
      minis.update(places, all.map((colouring, i) => ({ colouring, done: can[i], now: i === at })));
      field.plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const { kind } = store.get(), { all, can, at, done } = tried(store.get()), why = t(WHY[kind]);
    return `${t(done === all.length ? "all" : "some", { all: all.length, done })} ${t(can[at] ? "can" : "cannot", { colouring: inWords(all[at], locale), why })}`;
  },
  goals: { box: (state) => state.kind === "rectangle" && state.points === 4 && tried(state).done === 16 },
});
