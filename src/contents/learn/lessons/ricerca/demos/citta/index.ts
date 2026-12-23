// The five methods on the streets of Lucca: a crossing at each step.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { resultOf, roadTo, search, type Method, type Step } from "../../model";
import { CROSSINGS, flight, MARKS, STREETS, streetsFrom, type Mark } from "../../town";
import { createResults, createSelect, draw, element, placeResults, words } from "../../view";

interface City {
  method: string;
  from: string;
  to: string;
  weight: number;
}
const run = ({ method, from, to, weight }: City) => {
  const goal = MARKS[to as Mark];
  return search(streetsFrom, (place) => flight(place, goal), MARKS[from as Mark], goal, method as Method, weight);
};
/** Only where a crossing is taken: what is put in the list is seen on the map. The list itself is drawn, not read. */
function* taken(city: City): Generator<{ kind: Step["kind"]; now: Step["now"]; list: number[]; round: number }> {
  for (const { kind, now, list, round } of run(city)) if (kind !== "found") yield { kind, now, round, list: list.map(({ place }) => place) };
}
const line = new Map(STREETS.flatMap(({ a, b, points }) => {
  const path = `M${points[0]} ${points[1]}L${points.slice(2).join(" ")}`;
  return [[`${a} ${b}`, path], [`${b} ${a}`, path]];
}));
const dot = (place: number, r: number) => `M${CROSSINGS[place].x - r} ${CROSSINGS[place].y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const NAMES: Record<Mark, { it: string; en: string }> = {
  "porta-san-donato": { it: "Porta San Donato", en: "Porta San Donato" }, "porta-elisa": { it: "Porta Elisa", en: "Porta Elisa" }, "porta-san-pietro": { it: "Porta San Pietro", en: "Porta San Pietro" }, "porta-santa-maria": { it: "Porta Santa Maria", en: "Porta Santa Maria" },
  anfiteatro: { it: "Anfiteatro", en: "Amphitheatre" }, "san-frediano": { it: "San Frediano", en: "San Frediano" }, "torre-guinigi": { it: "Torre Guinigi", en: "Guinigi Tower" }, duomo: { it: "Duomo", en: "Cathedral" },
};

export default defineDemo({
  initial: { method: "astar", from: "porta-san-donato", to: "porta-elisa", weight: 1 } as City,
  text: {
    it: { ...words.it, data: "Dati delle strade", licence: "licenza", town: "Le strade dentro le mura di Lucca", looked: "{n} incroci", none: "nessuna", unit: "{n} m", begin: "Si parte da {place}.", sayCost: "Incrocio numero {n}: a {g} m dalla partenza.", sayGreedy: "Incrocio numero {n}: la stima è di {h} m.", sayAstar: "Incrocio numero {n}: {sum} m.", sayBlind: "Incrocio numero {n}: a {g} m dalla partenza, per la strada trovata.", arrived: "Arrivo a {place}: {g} m, dopo {n} incroci guardati su {all}.", keyTree: "strade già guardate", keyFront: "nella lista", keyRoad: "strada trovata" },
    en: { ...words.en, data: "Street data", licence: "licence", town: "The streets inside the walls of Lucca", looked: "{n} crossings", none: "none", unit: "{n} m", begin: "The start is {place}.", sayCost: "Crossing number {n}: {g} m from the start.", sayGreedy: "Crossing number {n}: the estimate is {h} m.", sayAstar: "Crossing number {n}: {sum} m.", sayBlind: "Crossing number {n}: {g} m from the start, along the road found.", arrived: "{place} is reached: {g} m, after looking at {n} crossings out of {all}.", keyTree: "streets already looked at", keyFront: "in the list", keyRoad: "road found" },
  },
  steps: { run: taken, interval: 70 },
  mount(root, context) {
    const { store, stepper, t, locale, more } = context;
    const options = (Object.keys(NAMES) as Mark[]).map((value) => ({ value, text: NAMES[value][locale] }));
    const from = createSelect(context, "from", t("start"), options, "to"), to = createSelect(context, "to", t("goal"), options, "from");
    const results = createResults(context, (n) => t("unit", { n }), (n) => t("looked", { n }), t("none"), (method) => resultOf(run({ ...store.get(), method })));
    const svg = draw("svg", { viewBox: "-24 -24 1630 1145", class: "way-town", role: "img", "aria-label": t("town") });
    const [, tree, road, front, ends] = ["streets", "tree", "road", "front", "ends"].map((name) => svg.appendChild(draw("path", { class: name })));
    svg.firstElementChild!.setAttribute("d", STREETS.map(({ a, b }) => line.get(`${a} ${b}`)).join(""));
    const desk = element("div", "way-desk town"), side = element("div"), row = element("div", "way-row"), key = element("p", "way-key town");
    row.append(from.element, to.element);
    side.append(row);
    desk.append(svg, side);
    root.append(desk);
    for (const [mark, word] of [["tree", "keyTree"], ["front", "keyFront"], ["road", "keyRoad"]] as const) {
      const item = element("span");
      item.append(element("i", mark), t(word));
      key.append(item);
    }
    // What the licence asks for, with the figure itself.
    const credit = element("p", "way-credit"), link = Object.assign(element("a", "", "OpenStreetMap"), { href: "https://www.openstreetmap.org/copyright" });
    credit.append(`${t("data")}: © `, link, ` contributors, ${t("licence")} ODbL`);
    more.append(key, credit);
    placeResults(context, side, results.element);
    return () => {
      for (const control of [from, to, results]) control.update();
      const { kind, now, list } = stepper.current, state = store.get();
      const seen = Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!).filter(({ kind }) => kind === "taken" || kind === "arrived").map(({ now }) => now);
      tree.setAttribute("d", seen.map(({ place, from }) => line.get(`${from} ${place}`) ?? "").join(""));
      front.setAttribute("d", list.map((place) => dot(place, 7)).join(""));
      const found = kind === "arrived" ? roadTo(now, seen) : [];
      road.setAttribute("d", found.slice(1).map((place, i) => line.get(`${found[i]} ${place}`)).join(""));
      ends.setAttribute("d", dot(MARKS[state.from as Mark], 17) + dot(MARKS[state.to as Mark], 17) + dot(MARKS[state.to as Mark], 28));
    };
  },
  say({ store, stepper, t, locale }) {
    const { kind, now: { g, h }, round: n } = stepper.current, { method, from, to, weight: w } = store.get();
    if (kind === "start") return t("begin", { place: NAMES[from as Mark][locale] });
    if (kind === "arrived") return t("arrived", { place: NAMES[to as Mark][locale], g, n, all: CROSSINGS.length });
    if (method === "astar") return t("sayAstar", { n, sum: t(w === 1 ? "sum" : "heavy", { g, h, w, f: g + w * h }) });
    return t(method === "cost" ? "sayCost" : method === "greedy" ? "sayGreedy" : "sayBlind", { n, g, h });
  },
});
