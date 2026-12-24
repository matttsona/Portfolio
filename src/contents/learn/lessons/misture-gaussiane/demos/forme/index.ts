// The shapes that k-means could not split: round and equal groups against hills of any width and slant.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { groupsOf, kmeansBest, mixture, type Hill } from "../../plane";
import { agreement, SHAPES, type Shape } from "../../shapes";
import { beside, createField, drawGroups, drawHill, isWide, share, SQUARE } from "../../view";

const kept = new Map<string, { groups: number[]; hills: Hill[] }>();
export function found({ shape, method }: Readonly<{ shape: string; method: string }>) {
  const key = `${shape} ${method}`, { points } = SHAPES[shape as Shape];
  if (!kept.has(key)) {
    const mixed = method === "mixture" ? mixture(points, 2) : null;
    kept.set(key, mixed ? { groups: groupsOf(mixed.own), hills: mixed.hills } : { groups: kmeansBest(points, 2), hills: [] });
  }
  return kept.get(key)!;
}

export default defineDemo({
  initial: { shape: "strips", method: "kmeans" },
  text: {
    it: { shape: "Forma", strips: "Strisce", sizes: "Grande e piccolo", ring: "Anello", method: "Metodo", kmeans: "K-means", mixture: "Due campane", say: "Nel gruppo giusto: {right} punti su {n}." },
    en: { shape: "Shape", strips: "Strips", sizes: "Large and small", ring: "Ring", method: "Method", kmeans: "K-means", mixture: "Two bells", say: "In the right group: {right} points out of {n}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createField(context, { ...SQUARE, height: () => share(context, isWide() ? 270 : 360), paint(plot) {
      const { groups, hills } = found(store.get());
      drawGroups(plot, SHAPES[store.get().shape as Shape].points, groups, 7);
      for (const hill of hills) drawHill(plot, hill);
    } });
    const shape = createChoice(context, "shape", { label: t("shape"), options: (["strips", "sizes", "ring"] as const).map((value) => ({ value, text: t(value) })) });
    const method = createChoice(context, "method", { label: t("method"), options: (["kmeans", "mixture"] as const).map((value) => ({ value, text: t(value) })) });
    shape.element.classList.add("long");
    root.append(canvas, beside("knobs", shape.element, method.element));
    return () => {
      shape.update();
      method.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const { points, made } = SHAPES[store.get().shape as Shape];
    return t("say", { right: agreement(found(store.get()).groups, made), n: points.length });
  },
  goals: { fails: (state) => state.method === "mixture" && agreement(found(state).groups, SHAPES[state.shape as Shape].made) < 100 },
});
