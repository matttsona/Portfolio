// The rule made by hand: the reader cuts the weights where they like, and each piece answers with its more common
// sex. Then forty penguins that nobody looked at while cutting.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createStrip } from "@/scripts/learn/kit/strip";
import { majority } from "../../model";
import { few, next } from "../../penguins";
import { errorCount, sexKey, words } from "../../view";

const AXIS = { min: 2800, max: 4850 };
/** One place to cut between each penguin and the one after. */
const places = few.slice(1).map((p, i) => (few[i].x + p.x) / 2);

/** What each piece answers: with as many of one as of the other, or none, female. */
const answersOf = (cuts: readonly number[]) => [...cuts, Infinity].map((end, i) => majority(few.filter((p) => p.x >= (cuts[i - 1] ?? -Infinity) && p.x < end), 0));
const pieceOf = (x: number, cuts: readonly number[]) => cuts.filter((cut) => x >= cut).length;
export const wrongOf = (group: typeof few, cuts: readonly number[]) => {
  const answers = answersOf(cuts);
  return group.map((p) => answers[pieceOf(p.x, cuts)] !== p.y);
};
const count = (group: typeof few, cuts: readonly number[]) => wrongOf(group, cuts).filter(Boolean).length;

export default defineDemo({
  initial: { cuts: [] as number[], show: "few" },
  text: {
    it: {
      ...words.it, side: "qui la regola risponde maschio", cuts: "Dove tagliare, in grammi", show: "Pinguini da giudicare", few: "I dodici", next: "40 nuovi",
      oneCut: "1 taglio", manyCuts: "{n} tagli", noCuts: "Nessun taglio", say: "{cuts}: {errors} sui 12 pinguini.", sayBoth: "{cuts}: {errors} sui 12 pinguini che hai guardato, {fresh} sui 40 nuovi.",
    },
    en: {
      ...words.en, side: "where the rule answers male", cuts: "Where to cut, in grams", show: "Penguins to judge", few: "The twelve", next: "40 new ones",
      oneCut: "1 cut", manyCuts: "{n} cuts", noCuts: "No cuts", say: "{cuts}: {errors} on the 12 penguins.", sayBoth: "{cuts}: {errors} on the 12 penguins you looked at, {fresh} on the 40 new ones.",
    },
  },
  mount(root, context) {
    const { store, t, number, signal } = context;
    const shown = () => (store.get().show === "few" ? few : next);
    const toggle = (place: number) => {
      const { cuts } = store.get();
      store.set({ cuts: (cuts.includes(place) ? cuts.filter((cut) => cut !== place) : [...cuts, place]).sort((a, b) => a - b) });
    };
    let wrong: boolean[] = [];
    const strip = createStrip(context, {
      axis: { ...AXIS, label: t("weight") }, items: shown, wrong: (i) => wrong[i], size: [6, 13], rows: 3, tallest: () => 190,
      behind(plot, y0, y1) {
        const { cuts } = store.get();
        answersOf(cuts).forEach((answer, i) => answer && plot.region({ x0: cuts[i - 1] ?? AXIS.min, x1: cuts[i] ?? AXIS.max }, { level: 0.0625 }));
        for (const cut of cuts) plot.line([{ x: cut, y: y0 }, { x: cut, y: y1 }]);
      },
    });
    // (With a pointer, right on the drawing; the buttons under it do the same, one by one.)
    strip.canvas.style.cursor = "pointer";
    strip.canvas.addEventListener("click", (event) => {
      const { x } = strip.plot.toData(event);
      toggle(places.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)));
    }, { signal });
    const box = document.createElement("fieldset"), legend = document.createElement("legend"), row = document.createElement("div");
    box.className = "cuts";
    legend.textContent = t("cuts");
    const inputs = places.map((place) => {
      const label = document.createElement("label"), input = document.createElement("input"), name = document.createElement("span");
      input.type = "checkbox";
      name.textContent = number(place);
      input.addEventListener("change", () => toggle(place), { signal });
      label.append(input, name);
      row.append(label);
      return input;
    });
    box.append(legend, row);
    const show = createChoice(context, "show", { label: t("show"), options: [{ value: "few", text: t("few") }, { value: "next", text: t("next") }] });
    root.append(sexKey(context, t("side")), strip.canvas, box, show.element);
    return () => {
      wrong = wrongOf(shown(), store.get().cuts);
      inputs.forEach((input, i) => (input.checked = store.get().cuts.includes(places[i])));
      show.update();
      strip.plot.redraw();
    };
  },
  say(context) {
    const { store, t } = context, { cuts, show } = store.get(), n = cuts.length;
    return t(show === "few" ? "say" : "sayBoth", {
      cuts: n === 0 ? t("noCuts") : n === 1 ? t("oneCut") : t("manyCuts", { n }),
      errors: errorCount(context, count(few, cuts)), fresh: errorCount(context, count(next, cuts)),
    });
  },
  goals: { zero: ({ cuts }) => count(few, cuts) === 0 },
});
