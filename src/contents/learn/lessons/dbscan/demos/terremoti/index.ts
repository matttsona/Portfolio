// The earthquakes on the map, and how large a circle each one needs to have enough company.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { portraits, QUAKES, SHORE } from "../../quakes";
import { groupsOf, hdbscan, reach } from "../../space";
import { beside, createField, drawCircle, isWide } from "../../view";

const LEAST = 12, NEED = reach(QUAKES, LEAST).sort((a, b) => a - b), kept = new Map<string, ReturnType<typeof look>>();
function look(groups: number[]) {
  return { groups, all: portraits(groups), alone: groups.filter((g) => g < 0).length };
}
function found({ method, radius }: Readonly<{ method: string; radius: number }>) {
  const key = method === "dbscan" ? String(radius) : method;
  if (!kept.has(key)) kept.set(key, look(method === "dbscan" ? groupsOf(QUAKES, radius, LEAST).groups : hdbscan(QUAKES, LEAST).groups));
  return kept.get(key)!;
}

export default defineDemo({
  initial: { method: "dbscan", radius: 15 },
  text: {
    it: { method: "Metodo", dbscan: "DBSCAN", hdbscan: "HDBSCAN", slider: "Raggio, km (solo DBSCAN)", need: "raggio per avere 12 punti, km", rank: "terremoti in ordine", say: "Gruppi: {n}. Terremoti isolati: {alone} su 1363. I più grandi: {list}.", one: "{size}, soprattutto del {year}" },
    en: { method: "Method", dbscan: "DBSCAN", hdbscan: "HDBSCAN", slider: "Radius, km (DBSCAN only)", need: "radius to have 12 points, km", rank: "earthquakes in order", say: "Groups: {n}. Earthquakes alone: {alone} of 1363. The largest: {list}.", one: "{size}, mostly from {year}" },
  },
  mount(root, context) {
    const { store, t } = context, height = () => (isWide() ? Math.max(300, Math.min(460, context.room() - 270)) : Math.max(250, Math.min(330, context.room() - 330)));
    const map = createField(context, { x: [-540, 540], y: [-670, 620], height, paint(plot) {
      const { groups, all } = found(store.get());
      for (const line of SHORE) plot.line(line, { thin: true });
      const alone = QUAKES.filter((_, i) => groups[i] < 0);
      if (alone.length) plot.points(alone, { shape: "disc", size: 2, quiet: true, packed: true });
      plot.points(QUAKES.filter((_, i) => groups[i] >= 0), { shape: "disc", size: 4, packed: true });
      if (store.get().method === "dbscan") drawCircle(plot, { x: -450, y: -330 }, store.get().radius);
      // The year of a group that is mostly one story.
      for (const { x, top, year } of all.filter(({ most, size }) => most / size >= 0.3).slice(0, 7)) plot.text(String(year), { x, y: top }, { align: "center", dy: -5 });
    } });
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const curve = createPlot(canvas, {
      x: { min: 0, max: 1400, step: 400, label: t("rank") }, y: { min: 0, max: 100, step: 20, label: t("need") }, height: () => (isWide() ? height() : 170), padding: { top: 24, left: 34, right: 12 },
      paint(plot) {
        plot.axes();
        plot.line(NEED.map((y, x) => ({ x: x + 1, y: Math.min(y, 100) })));
        if (store.get().method === "dbscan") plot.line([{ x: 0, y: store.get().radius }, { x: 1400, y: store.get().radius }], { dashed: true });
      },
    }, context);
    const radius = createSlider(context, "radius", { label: t("slider"), min: 5, max: 60, step: 5 }), method = createChoice(context, "method", { label: t("method"), options: (["dbscan", "hdbscan"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(beside("drawings", map.canvas, canvas), radius.element, method.element);
    return () => {
      radius.update();
      method.update();
      map.plot.redraw();
      curve.redraw();
    };
  },
  say({ store, t }) {
    const { all, alone } = found(store.get());
    return t("say", { n: all.length, alone, list: all.slice(0, 3).map(({ size, year }) => t("one", { size, year })).join("; ") });
  },
  goals: { chain: (state) => state.method === "dbscan" && found(state).all[0].size > 450 },
});
