// A walk along the trail: the height above, the slope below, at the same kilometre.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { LONG, percent } from "../../ground";
import { altitude, slopeAt } from "../../model";
import { createTrace, createTrail, tall, words } from "../../view";

export default defineDemo({
  initial: { x: 1 },
  text: {
    it: { ...words.it, say: "Km {x}, altezza {y} m. Pendenza {slope}%: {how}.", up: "si sale", down: "si scende", level: "qui è piano" },
    en: { ...words.en, say: "Km {x}, height {y} m. Slope {slope}%: {how}.", up: "it goes up", down: "it goes down", level: "here it is flat" },
  },
  mount(root, context) {
    const { store, t, number } = context, at = () => store.get().x;
    const trail = createTrail(context, { at, slope: () => slopeAt(at()), height: () => tall(context, 380, 180, 270) });
    const steep = createTrace(context, { at, value: (x) => percent(slopeAt(x)), label: t("steep"), min: -5, max: 25, step: 5, height: () => 170 });
    const slider = createSlider(context, "x", { label: t("walk"), min: 0, max: LONG, step: 0.1, show: (x) => `${number(x, 1)} km` });
    root.append(slider.element, trail.canvas, steep.canvas);
    return () => {
      slider.update();
      trail.plot.redraw();
      steep.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { x } = store.get(), slope = percent(slopeAt(x)), said = Math.abs(slope) < 0.05 ? 0 : slope;
    return t("say", { x: number(x, 1), y: number(altitude(x), 0), slope: number(said, 1), how: t(said > 0 ? "up" : said < 0 ? "down" : "level") });
  },
  goals: { valley: ({ x }) => Math.abs(x - 4) < 0.01 },
});
