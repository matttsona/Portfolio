// From one point of the mountain, a walk in every direction: how steep it is, and where it is steepest.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlane, pair } from "@/scripts/learn/kit/plane";
import { createPlot } from "@/scripts/learn/kit/plot";
import { HERE, LANDS, percent, towards } from "../../ground";
import { gradient } from "../../model";
import { drawLand, newCanvas, sample, tall, words } from "../../view";

const SLOPES = gradient(LANDS.peak, ...HERE), STEEP = Math.hypot(SLOPES.east, SLOPES.north);
const steepAt = (angle: number) => {
  const value = percent(towards(SLOPES, angle));
  return Math.abs(value) < 1e-3 ? 0 : value;
};

export default defineDemo({
  initial: { angle: 0 },
  text: {
    it: { ...words.it, turn: "Direzione", axis: "direzione, gradi (0 est, 90 nord)", say: "Direzione {angle}°: {how}.", up: "si sale del {steep}%", down: "si scende del {steep}%", level: "non si sale e non si scende", most: "è la salita più ripida, la direzione del gradiente ({steep}%)", least: "è la discesa più ripida, opposta al gradiente ({steep}%)" },
    en: { ...words.en, turn: "Direction", axis: "direction, degrees (0 east, 90 north)", say: "Direction {angle}°: {how}.", up: "it climbs by {steep}%", down: "it goes down by {steep}%", level: "it neither climbs nor goes down", most: "it is the steepest climb, the direction of the gradient ({steep}%)", least: "it is the steepest descent, opposite to the gradient ({steep}%)" },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = newCanvas();
    const plane = createPlane(context, {
      reach: 3.6, height: () => tall(context, 330, 200, 330), labels: { x: t("east"), y: t("north") },
      paint(plane) {
        const angle = (store.get().angle * Math.PI) / 180, from = [...HERE], long = 1.5;
        drawLand(plane, "peak");
        plane.arrow([from[0] + (long * SLOPES.east) / STEEP, from[1] + (long * SLOPES.north) / STEEP], { from, dashed: true });
        plane.arrow([from[0] + long * Math.cos(angle), from[1] + long * Math.sin(angle)], { from });
        plane.plot.points([pair(from)], { shape: "square", size: 10 });
      },
    });
    const curve = createPlot(canvas, {
      x: { min: 0, max: 360, step: 90, label: t("axis") }, y: { min: -10, max: 10, step: 5, label: t("steep") },
      padding: { top: 24, right: 14, bottom: 38, left: 34 }, height: () => 170,
      paint(plot) {
        const { angle } = store.get();
        plot.axes();
        plot.line([{ x: 0, y: 0 }, { x: 360, y: 0 }], { thin: true });
        plot.line(sample((a) => percent(towards(SLOPES, a)), 0, 360));
        plot.points([{ x: angle, y: steepAt(angle) }], { shape: "square", size: 10 });
      },
    }, context);
    const slider = createSlider(context, "angle", { label: t("turn"), min: 0, max: 345, step: 15, show: (value) => `${number(value)}°` });
    root.append(slider.element, plane.canvas, canvas);
    return () => {
      slider.update();
      plane.plot.redraw();
      curve.redraw();
    };
  },
  say({ store, t, number }) {
    const { angle } = store.get(), slope = steepAt(angle), steep = number(Math.abs(slope), 1), most = percent(STEEP);
    const how = !slope ? "level" : Math.abs(slope - most) < 1e-3 ? "most" : Math.abs(slope + most) < 1e-3 ? "least" : slope > 0 ? "up" : "down";
    return t("say", { angle, how: t(how, { steep }) });
  },
  goals: { level: ({ angle }) => steepAt(angle) === 0 },
});
