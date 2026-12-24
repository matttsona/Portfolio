// The land from above: at every point two slopes, one to the east and one to the north, and the arrow they make.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { createPlane, pair } from "@/scripts/learn/kit/plane";
import { LANDS, percent, type Land } from "../../ground";
import { gradient } from "../../model";
import { drawLand, tall, words } from "../../view";

const REACH = 3.6, EAST = 3, NORTH = 2;
const clamp = (n: number, most: number) => Math.max(-most, Math.min(most, Math.round(2 * n) / 2)) + 0;
/** How long the arrows are drawn: 100 m every km, two km and a half; less where they would leave the map. */
const scaleOf = (at: number[], slopes: number[], edges: number[]) =>
  Math.min(0.025, ...slopes.map((slope, i) => (slope ? (edges[i] - 0.2 - Math.sign(slope) * at[i]) / Math.abs(slope) : Infinity)));
const slopes = (land: string, x: number, y: number) => {
  const { east, north } = gradient(LANDS[land as Land], x, y);
  // (Measured over a millimetre: the last digits are the measure's.)
  return { east: Math.round(100 * east) / 100 + 0, north: Math.round(100 * north) / 100 + 0 };
};

export default defineDemo({
  initial: { land: "peak", x: 2, y: 1 },
  text: {
    it: { ...words.it, land: "Terreno", peak: "Cima", bowl: "Conca", saddle: "Sella", goEast: "Verso est", goNorth: "Verso nord", say: "Altezza {z} m. Pendenza verso est {east}%, verso nord {north}%.", along: "Lungo la freccia si sale del {steep}%.", flat: "Il gradiente è zero: qui è piano in ogni direzione." },
    en: { ...words.en, land: "Land", peak: "Peak", bowl: "Bowl", saddle: "Saddle", goEast: "To the east", goNorth: "To the north", say: "Height {z} m. Slope to the east {east}%, to the north {north}%.", along: "Along the arrow it climbs by {steep}%.", flat: "The gradient is zero: here it is flat in every direction." },
  },
  mount(root, context) {
    const { store, t, number, signal } = context;
    const plane = createPlane(context, {
      reach: REACH, height: () => tall(context, 330, 210, 380), labels: { x: t("east"), y: t("north") },
      paint(plane) {
        const { land, x, y } = store.get(), { east, north } = slopes(land, x, y), from = [x, y], scale = scaleOf(from, [east, north], [plane.side(), REACH]);
        drawLand(plane, land as Land);
        if (east) plane.arrow([x + scale * east, y], { from, dashed: true });
        if (north) plane.arrow([x, y + scale * north], { from, dashed: true });
        if (east || north) plane.arrow([x + scale * east, y + scale * north], { from });
        plane.plot.points([pair(from)], { shape: "square", size: 10 });
      },
    });
    dragPoint(plane.canvas, plane.plot, {
      grab: (at, touch) => (Math.hypot(at.x - store.get().x, at.y - store.get().y) < (touch ? 0.8 : 0.45) ? store : null),
      from: () => ({ x: store.get().x, y: store.get().y }),
      move: (_, to) => store.set({ x: clamp(to.x, EAST), y: clamp(to.y, NORTH) }),
    }, signal);
    const choice = createChoice(context, "land", { label: t("land"), options: (["peak", "bowl", "saddle"] as const).map((value) => ({ value, text: t(value) })) });
    const show = (km: number) => `${number(km)} km`;
    const sliders = [createSlider(context, "x", { label: t("goEast"), min: -EAST, max: EAST, step: 0.5, show }), createSlider(context, "y", { label: t("goNorth"), min: -NORTH, max: NORTH, step: 0.5, show })];
    root.append(choice.element, plane.canvas, ...sliders.map(({ element }) => element));
    return () => {
      choice.update();
      sliders.forEach(({ update }) => update());
      plane.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { land, x, y } = store.get(), { east, north } = slopes(land, x, y);
    const said = t("say", { z: number(LANDS[land as Land](x, y), 0), east: number(percent(east), 1), north: number(percent(north), 1) });
    return `${said} ${east || north ? t("along", { steep: number(percent(Math.hypot(east, north)), 1) }) : t("flat")}`;
  },
  goals: { pass: ({ land, x, y }) => land === "saddle" && x === 0 && y === 0 },
});
