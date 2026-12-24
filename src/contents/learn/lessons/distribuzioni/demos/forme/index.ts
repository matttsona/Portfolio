// Three shapes, and what the width of the columns does to them.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { bins, FARES, FLIPPERS, THROWS } from "../../samples";
import { createHistogram, tall, words } from "../../view";

const SETS = {
  fares: { values: FARES, from: 0, to: 520, wide: [2, 5, 10, 40, 130], label: "pounds", count: "passengers", unit: "ofPounds" },
  flippers: { values: FLIPPERS, from: 170, to: 212, wide: [0.5, 1, 3, 7, 21], label: "mm", count: "penguins", unit: "ofMm" },
  die: { values: THROWS, from: 0.5, to: 6.5, wide: [1, 1, 1, 1, 1], label: "face", count: "throws", unit: "ofFaces" },
} as const;
type SetName = keyof typeof SETS;
const columns = (set: string, notch: number) => {
  const { values, from, to, wide } = SETS[set as SetName];
  return bins(values, from, to, wide[notch]);
};

export default defineDemo({
  initial: { set: "fares", notch: 2 },
  text: {
    it: { ...words.it, die: "Dado", face: "faccia del dado", throws: "lanci", wide: "Larghezza delle colonne", ofPounds: "{n} sterline", ofMm: "{n} mm", ofFaces: "una faccia", say: "{columns} colonne larghe {wide}. Nella più alta cadono {most} valori su {all}, il {share}%.", sayDie: "600 lanci di un dado, uno per colonna ogni faccia. La più alta ne ha {most}, la più bassa {least}." },
    en: { ...words.en, die: "Die", face: "face of the die", throws: "throws", wide: "Width of the columns", ofPounds: "{n} pounds", ofMm: "{n} mm", ofFaces: "one face", say: "{columns} columns, each {wide} wide. {most} values out of {all} fall in the tallest, {share}%.", sayDie: "600 throws of a die, a column for each face. The tallest has {most}, the shortest {least}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const set = () => SETS[store.get().set as SetName];
    const { canvas, plot } = createHistogram(context, {
      now: () => ({ bins: columns(store.get().set, store.get().notch), from: set().from, to: set().to, label: t(set().label), count: t(set().count) }),
      height: () => tall(context, 330, 200, 320),
    });
    const choice = createChoice(context, "set", { label: t("data"), options: (["fares", "flippers", "die"] as const).map((value) => ({ value, text: t(value) })) });
    const slider = createSlider(context, "notch", { label: t("wide"), min: 0, max: 4, show: (notch) => (set().unit === "ofPounds" ? `£ ${set().wide[notch]}` : t(set().unit, { n: set().wide[notch] })) });
    root.append(choice.element, slider.element, canvas);
    return () => {
      choice.update();
      slider.update();
      slider.element.hidden = store.get().set === "die";
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { set, notch } = store.get(), all = columns(set, notch), counts = all.map(({ count }) => count), most = Math.max(...counts);
    if (set === "die") return t("sayDie", { most, least: Math.min(...counts) });
    const { values, wide, unit } = SETS[set as SetName];
    return t("say", { columns: all.length, wide: t(unit, { n: wide[notch] }), most, all: values.length, share: number((100 * most) / values.length, 0) });
  },
});
