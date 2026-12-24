// The two choices, on shapes made on purpose: how large the circle is, and how many points it must hold.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { SHAPES, type Shape } from "../../shapes";
import { groupsOf } from "../../space";
import { beside, createField, drawCircle, drawGroups, isWide, share, SQUARE } from "../../view";

type State = Readonly<{ shape: string; radius: number; least: number }>;
let kept: { key: string; groups: number[] } | null = null;
function found({ shape, radius, least }: State): number[] {
  const key = [shape, radius, least].join();
  if (kept?.key !== key) kept = { key, groups: groupsOf(SHAPES[shape as Shape].points, radius, least).groups };
  return kept.groups;
}
const sizes = (groups: number[]) => Array.from({ length: Math.max(...groups) + 1 }, (_, g) => groups.filter((own) => own === g).length).sort((a, b) => b - a);

export default defineDemo({
  initial: { shape: "strips", radius: 0.5, least: 5 },
  text: {
    it: { shape: "Forma", strips: "Strisce", ring: "Anello", noisy: "Con disturbo", slider: "Raggio", least: "Almeno quanti nel cerchio", none: "Nessun gruppo: tutti i {alone} punti sono isolati.", say: "Gruppi: {n}, i più grandi di {sizes} punti. Isolati: {alone}." },
    en: { shape: "Shape", strips: "Strips", ring: "Ring", noisy: "With noise", slider: "Radius", least: "At least how many in the circle", none: "No groups: all {alone} points are alone.", say: "Groups: {n}, the largest of {sizes} points. Alone: {alone}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createField(context, { ...SQUARE, height: () => share(context, isWide() ? 270 : 370), paint(plot) {
      drawGroups(plot, SHAPES[store.get().shape as Shape].points, found(store.get()), 7);
      drawCircle(plot, { x: isWide() ? -1 : 0.9, y: 8.9 }, store.get().radius);
    } });
    const shape = createChoice(context, "shape", { label: t("shape"), options: (["strips", "ring", "noisy"] as const).map((value) => ({ value, text: t(value) })) });
    const radius = createSlider(context, "radius", { label: t("slider"), min: 0.2, max: 2, step: 0.1 }), least = createSlider(context, "least", { label: t("least"), min: 1, max: 15 });
    root.append(canvas, shape.element, beside("knobs", radius.element, least.element));
    return () => {
      shape.update();
      radius.update();
      least.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const groups = found(store.get()), alone = groups.filter((g) => g < 0).length, all = sizes(groups);
    return all.length ? t("say", { n: all.length, sizes: all.slice(0, 3).join(", "), alone }) : t("none", { alone });
  },
  goals: {
    ring: (state) => state.shape === "ring" && sizes(found(state)).join() === "110,50",
    noisy: (state) => state.shape === "noisy" && sizes(found(state)).length === 2 && sizes(found(state))[1] >= 80,
  },
});
