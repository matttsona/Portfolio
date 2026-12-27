// Ninety females and ten males: with one price the border gives up some males, with a higher price for them it moves.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { FEW, rescale, scoreOf, widest } from "../../samples";
import { createStreet, groups, tall } from "../../view";

const MOST = 12, { seen, rest } = rescale(FEW.seen, FEW.rest), count = (side: number) => rest.y.filter((value) => value === side).length;
const results = Array.from({ length: MOST }, (_, i) => {
  const border = widest(seen, seen.y.map((side) => (side > 0 ? i + 1 : 1)), 1e-5), found = (side: number) => rest.x.filter((row, k) => rest.y[k] === side && side * scoreOf(border, row) > 0).length;
  return { border, males: found(1), females: found(-1) };
});

export default defineDemo({
  initial: { times: 1 },
  text: {
    it: { mass: "massa, scala comune", depth: "becco, scala comune", times: "Prezzo dei maschi", say: "Pinguini nuovi riconosciuti: {males} maschi su {allMales} e {females} femmine su {allFemales}." },
    en: { mass: "mass, common scale", depth: "bill, common scale", times: "Price of the males", say: "New penguins recognised: {males} males out of {allMales} and {females} females out of {allFemales}." },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const plane = createStreet(context, {
      reach: 2.9, labels: { x: t("mass"), y: t("depth") }, height: () => tall(context, 230), border: () => results[store.get().times - 1].border,
      paint: ({ plot }) => groups(plot, seen, 8),
    });
    const slider = createSlider(context, "times", { label: t("times"), min: 1, max: MOST, show: (value) => `× ${number(value, 0)}` });
    root.append(plane.canvas, slider.element);
    return () => {
      slider.update();
      plane.plot.redraw();
    };
  },
  say({ store, t }) {
    const { males, females } = results[store.get().times - 1];
    return t("say", { males, females, allMales: count(1), allFemales: count(-1) });
  },
  goals: { both: ({ times }) => Math.min(results[times - 1].males / count(1), results[times - 1].females / count(-1)) >= 0.85 },
});
