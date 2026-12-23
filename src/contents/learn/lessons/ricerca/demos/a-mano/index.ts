// The road looked for by hand: from place to place, with the kilometres added up.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { exitsOf, GOAL, LENGTHS, START } from "../../map";
import { resultOf } from "../../model";
import { createMap, element, nameOf, roadBetween, SCENE, walk } from "../../view";

const BEST = resultOf(walk(SCENE)).length;
const exits = exitsOf(LENGTHS);
/** The places passed through, as "0,4,7". */
const read = (path: string) => path.split(",").map(Number);
const lengthsOf = (path: number[]) => path.slice(1).map((to, i) => LENGTHS[roadBetween(path[i], to)]);
const total = (path: number[]) => lengthsOf(path).reduce((a, b) => a + b, 0);

export default defineDemo({
  initial: { path: String(START) },
  text: {
    it: { map: "La mappa: dieci posti, quindici strade e i loro chilometri", go: "Da qui puoi andare a", back: "Un passo indietro", km: "{name}, {km} km", start: "Sei a {place}. Scegli dove andare.", at: "Sei a {place}. Finora: {sum} km.", stuck: "Sei a {place}, e da qui tutti i posti li hai già visti. Torna indietro.", end: "Sei arrivato: {place}. In tutto {sum} km." },
    en: { map: "The map: ten places, fifteen roads and their kilometres", go: "From here you can go to", back: "One step back", km: "{name}, {km} km", start: "You are at {place}. Choose where to go.", at: "You are at {place}. So far: {sum} km.", stuck: "You are at {place}, and you have already been everywhere it leads to. Go back.", end: "You have arrived: {place}. In all, {sum} km." },
  },
  mount(root, context) {
    const { store, t, signal } = context, map = createMap(context, t("map")), choices = element("div", "way-exits");
    choices.setAttribute("role", "group");
    choices.setAttribute("aria-label", t("go"));
    root.append(map.element, choices);
    let shown = "";
    return () => {
      const { path } = store.get(), places = read(path), here = places.at(-1)!;
      map.update({ start: START, goal: GOAL, lengths: LENGTHS, taken: places, now: here, road: places });
      if (shown === path) return;
      const had = choices.contains(document.activeElement);
      shown = path;
      const wasBack = document.activeElement?.className === "back";
      const button = (text: string, next: number[], className = "") => {
        const el = Object.assign(element("button", className, text), { type: "button" });
        el.addEventListener("click", () => store.set({ path: next.join() }), { signal });
        return el;
      };
      const ahead = here === GOAL ? [] : exits(here).filter(({ to }) => !places.includes(to));
      // The way back is always there and always first: it stays under the finger, whatever the exits.
      const back = button(t("back"), places.length > 1 ? places.slice(0, -1) : places, "back");
      if (places.length === 1) back.setAttribute("aria-disabled", "true");
      const onward = ahead.map(({ to, length }) => button(t("km", { name: nameOf(context, to), km: length }), [...places, to]));
      choices.replaceChildren(back, ...onward);
      // (The button pressed is gone: the keyboard goes on from the one in its place, or from the first way on.)
      if (had) (wasBack && places.length > 1 ? back : onward[0] ?? back).focus({ preventScroll: true });
    };
  },
  say(context) {
    const { store, t } = context, places = read(store.get().path), here = places.at(-1)!, parts = lengthsOf(places), place = nameOf(context, here);
    if (!parts.length) return t("start", { place });
    const sum = parts.length > 1 ? `${parts.join(" + ")} = ${total(places)}` : total(places);
    return t(here === GOAL ? "end" : exits(here).some(({ to }) => !places.includes(to)) ? "at" : "stuck", { place, sum });
  },
  goals: { best: ({ path }) => read(path).at(-1) === GOAL && total(read(path)) === BEST },
});
