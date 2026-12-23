// The formula with a place put in: the road walked, the straight line that is left, and their sum.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { GOAL, LENGTHS, PLACES, START, straight } from "../../map";
import { resultOf } from "../../model";
import { createMap, createSelect, element, nameOf, SCENE, walk } from "../../view";

/** The shortest road from the start to each place, and the true distance from it to the goal. */
const REACHED = PLACES.map((_, goal) => resultOf(walk({ ...SCENE, method: "cost", goal })));
const LEFT = PLACES.map((_, start) => resultOf(walk({ ...SCENE, method: "cost", start })).length);

export default defineDemo({
  initial: { place: 7 },
  text: {
    it: { map: "La mappa, con la strada fino al posto scelto e la linea d’aria fino all’arrivo", place: "Posto n", walked: "la strada fatta: {road}", left: "la linea d’aria fino a {goal}, in km interi", sum: "la somma", say: "Per {place}: {g} + {h} = {f}. La vera strada più corta che passa di lì è di {g} + {left} = {true} km." },
    en: { map: "The map, with the road up to the chosen place and the straight line to the goal", place: "Place n", walked: "the road walked: {road}", left: "the straight line to {goal}, in whole km", sum: "the sum", say: "For {place}: {g} + {h} = {f}. The true shortest road through it is {g} + {left} = {true} km." },
  },
  mount(root, context) {
    const { store, t } = context, map = createMap(context, t("map"));
    const select = createSelect(context, "place", t("place"), PLACES.map((_, value) => ({ value, text: nameOf(context, value) })));
    const rows = element("dl", "way-signs"), cells = (["g", "h", "f"] as const).map((symbol) => {
      const row = element("div"), name = element("dt", "", `${symbol}(n)`), value = element("dd");
      row.dataset.symbol = symbol;
      row.append(name, value);
      rows.append(row);
      return value;
    });
    root.append(select.element, map.element, rows);
    return () => {
      const { place } = store.get(), { road, length: g } = REACHED[place], h = straight(place, GOAL);
      select.update();
      map.update({ start: START, goal: GOAL, lengths: LENGTHS, now: place, road, line: place });
      const says = [t("walked", { road: road.map((at) => nameOf(context, at)).join(" → ") }), t("left", { goal: nameOf(context, GOAL) }), t("sum")];
      cells.forEach((cell, i) => cell.replaceChildren(element("b", "", `= ${[g, h, g + h][i]}`), says[i]));
    };
  },
  say(context) {
    const { store, t } = context, { place } = store.get(), g = REACHED[place].length, h = straight(place, GOAL);
    return t("say", { place: nameOf(context, place), g, h, f: g + h, left: LEFT[place], true: g + LEFT[place] });
  },
});
