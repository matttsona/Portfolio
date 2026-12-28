// Three groups whose true sizes and distances the reader sets; below, the map of t-SNE, which shows neither.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { threeMap } from "../../running";
import { partsOf, placesOf, shadows, shapeOf, three } from "../../samples";
import { chartOf, element, pointsOf, tall, type Chart } from "../../view";
import type { Point } from "@/scripts/learn/kit/plot";

const SHAPES = [{ shape: "disc", size: 5 }, { shape: "ring", size: 6 }, { shape: "cross", size: 5 }] as const;
const draw = ({ plot }: Chart, at: readonly Point[]) => partsOf(at).forEach((part, k) => plot.points(part, { ...SHAPES[k], packed: true }));

export default defineDemo({
  initial: { wide: 1, far: 1 },
  text: {
    it: { wide: "Anelli larghi", far: "Croci lontane", true: "Come sono davvero (ombre della PCA)", map: "La mappa di t-SNE", say: "Anelli rispetto ai dischi: larghi {wide}×, sulla mappa {onWide}×. Croci rispetto agli anelli: lontane {far}×, sulla mappa {onFar}×." },
    en: { wide: "Rings wide", far: "Crosses far", true: "As they really are (PCA shadows)", map: "The t-SNE map", say: "Rings against discs: {wide}× as wide, on the map {onWide}×. Crosses against rings: {far}× as far, on the map {onFar}×." },
  },
  steps: { run: ({ wide, far }) => threeMap(wide, far), interval: 200 },
  mount(root, context) {
    const { store, stepper, t, number } = context;
    let above: Point[] = [], drawn = "";
    const charts = [
      chartOf(context, { height: () => (innerWidth < 768 ? 104 : 150), points: () => above, paint: (chart) => draw(chart, above) }),
      chartOf(context, { height: () => tall(context, 420, 170, 280), points: () => pointsOf(stepper.current.map), paint: (chart) => draw(chart, pointsOf(stepper.current.map)) }),
    ];
    const times = (value: number) => `${number(value)}×`;
    const sliders = [createSlider(context, "wide", { label: t("wide"), min: 1, max: 3, step: 0.5, show: times }), createSlider(context, "far", { label: t("far"), min: 1, max: 10, show: times })];
    root.append(element("p", "over", t("true")), charts[0].canvas, element("p", "over", t("map")), charts[1].canvas, ...sliders.map(({ element }) => element));
    // The finished map is what this demo is about: the reader can go back to its start with the bar.
    if (stepper.index === 0 && !stepper.playing) stepper.seek(Infinity);
    return () => {
      const { wide, far } = store.get(), now = `${wide} ${far}`;
      if (now !== drawn) above = shadows(three(wide, far)).map(([x, y]) => ({ x, y }));
      drawn = now;
      sliders.forEach(({ update }) => update());
      charts.forEach(({ plot }) => plot.redraw());
    };
  },
  say({ store, stepper, t, number }) {
    const { wide, far } = store.get(), rows = three(wide, far), up = shapeOf(rows), down = shapeOf(placesOf(stepper.current.map));
    return t("say", { wide: number(up.wide, 1), far: number(up.far, 1), onWide: number(down.wide, 1), onFar: number(down.far, 1) });
  },
});
