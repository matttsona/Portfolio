// The map in the reader's hands: roads closed or made longer, start and goal moved, and the five methods side by side.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { LENGTHS, LONGEST, PLACES, ROADS, shortest } from "../../map";
import { createKey, createMap, createResults, createSelect, element, mapState, nameOf, placeResults, resultOn, sayStep, SCENE, walk, words } from "../../view";

export default defineDemo({
  initial: { ...SCENE, road: 11 },
  text: {
    it: { ...words.it, road: "Strada", less: "Un km in meno", plus: "Un km in più", close: "Chiudi", open: "Riapri", closed: "chiusa", looked: "{n} posti", none: "nessuna", unit: "{n} km" },
    en: { ...words.en, road: "Road", less: "One km less", plus: "One km more", close: "Close", open: "Open", closed: "closed", looked: "{n} places", none: "none", unit: "{n} km" },
  },
  steps: { run: walk, inputs: ["method", "start", "goal", "lengths", "weight"], interval: 2200 },
  mount(root, context) {
    const { store, t, signal } = context;
    const map = createMap(context, t("map"), (road) => store.set({ road }));
    const places = PLACES.map((_, value) => ({ value, text: nameOf(context, value) }));
    const start = createSelect(context, "start", t("start"), places, "goal"), goal = createSelect(context, "goal", t("goal"), places, "start");
    const road = createSelect(context, "road", t("road"), ROADS.map(([a, b], value) => ({ value, text: `${nameOf(context, a)} – ${nameOf(context, b)}` })));
    const ends = element("div", "way-row"), edit = element("div", "way-row edit"), value = element("output");
    const button = (text: string, act: (length: number, road: number) => number, label = "") => {
      const el = Object.assign(element("button", "", text), { type: "button" });
      if (label) el.setAttribute("aria-label", label);
      el.addEventListener("click", () => {
        if (el.getAttribute("aria-disabled") === "true") return;
        const { road, lengths } = store.get();
        store.set({ lengths: lengths.map((length, i) => (i === road ? act(length, i) : length)) });
      }, { signal });
      return el;
    };
    const less = button("−", (length) => length - 1, t("less")), more = button("+", (length) => length + 1, t("plus"));
    // (Reopened, a road is as long as it was drawn.)
    const gate = button("", (length, i) => (length ? 0 : LENGTHS[i]));
    gate.className = "gate";
    ends.append(start.element, goal.element);
    edit.append(road.element, less, value, more, gate);
    const results = createResults(context, (n) => t("unit", { n }), (n) => t("looked", { n }), t("none"), (method) => resultOn({ ...store.get(), method }));
    const desk = element("div", "way-desk"), side = element("div");
    side.append(ends, edit);
    desk.append(map.element, side);
    root.append(desk);
    createKey(context);
    placeResults(context, side, results.element);
    return () => {
      const { road: chosen, lengths } = store.get(), length = lengths[chosen];
      for (const control of [start, goal, road, results]) control.update();
      value.textContent = length ? t("unit", { n: length }) : t("closed");
      less.setAttribute("aria-disabled", String(length <= shortest[chosen]));
      more.setAttribute("aria-disabled", String(!length || length >= LONGEST));
      gate.textContent = t(length ? "close" : "open");
      map.update({ ...mapState(context), guesses: false, chosen });
    };
  },
  say: (context) => sayStep(context),
  goals: { lucky: (scene) => resultOn({ ...scene, method: "greedy" }).road.length > 0 && resultOn({ ...scene, method: "greedy" }).length === resultOn({ ...scene, method: "cost" }).length },
});
