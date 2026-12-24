// Two crowded groups and a sparse one: no radius suits all three.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { SHAPES } from "../../shapes";
import { groupsOf, hdbscan } from "../../space";
import { createField, drawCircle, drawGroups, isWide, share, SQUARE } from "../../view";

const { points, made } = SHAPES.crowds, LEAST = 5, INSIDE = hdbscan(points, 10).groups;
const found = ({ method, radius }: Readonly<{ method: string; radius: number }>) => (method === "dbscan" ? groupsOf(points, radius, LEAST).groups : INSIDE);
/** Of a group made: into how many it is broken, how many of its points are alone. */
export function broken(groups: readonly number[], own: number) {
  const mine = groups.filter((_, i) => made[i] === own);
  return { pieces: new Set(mine.filter((g) => g >= 0)).size, alone: mine.filter((g) => g < 0).length };
}
const joined = (groups: readonly number[]) => groups[0] >= 0 && groups[0] === groups[60];

export default defineDemo({
  initial: { method: "dbscan", radius: 1.8 },
  text: {
    it: { method: "Metodo", dbscan: "DBSCAN", hdbscan: "HDBSCAN", slider: "Raggio (solo DBSCAN)", together: "I due gruppi fitti sono uno solo.", apart: "I due gruppi fitti sono separati.", sparse: "Quello rado: pezzi {pieces}, punti isolati {alone} su 40." },
    en: { method: "Method", dbscan: "DBSCAN", hdbscan: "HDBSCAN", slider: "Radius (DBSCAN only)", together: "The two crowded groups are one.", apart: "The two crowded groups are separate.", sparse: "The sparse one: pieces {pieces}, points alone {alone} of 40." },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createField(context, { ...SQUARE, height: () => share(context, isWide() ? 250 : 320), paint(plot) {
      drawGroups(plot, points, found(store.get()), 7);
      if (store.get().method === "dbscan") drawCircle(plot, { x: isWide() ? -1.5 : 1.6, y: 2.4 }, store.get().radius);
    } });
    const radius = createSlider(context, "radius", { label: t("slider"), min: 0.2, max: 2.4, step: 0.1 }), method = createChoice(context, "method", { label: t("method"), options: (["dbscan", "hdbscan"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(canvas, radius.element, method.element);
    return () => {
      radius.update();
      method.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const groups = found(store.get());
    return `${t(joined(groups) ? "together" : "apart")} ${t("sparse", broken(groups, 2))}`;
  },
  goals: { apart: (state) => state.method === "dbscan" && !joined(found(state)) && [0, 1].every((own) => broken(found(state), own).pieces === 1 && broken(found(state), own).alone === 0) },
});
