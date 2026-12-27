// Male and female penguins, and the line to turn again: where the shadows are widest the two are mixed, where they are
// narrowest they come apart.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlane, pair } from "@/scripts/learn/kit/plane";
import { createPlot } from "@/scripts/learn/kit/plot";
import { bestCut, MALE, PAIR, shadowsAt, split } from "../../samples";
import { drawing, handleAt, lineAt, tall, turnByHand } from "../../view";

const REACH = 2.9, FAR = 2.5, BINS = 24, WIDE = 3, MOST = 50;

export default defineDemo({
  initial: { angle: 135 },
  text: {
    it: { x: "profondità del becco", y: "massa", angle: "Angolo", males: "maschi", females: "femmine", say: "Retta a {angle}°: tiene il {share}% della varianza. Con il taglio migliore sbaglia {wrong} pinguini su 333." },
    en: { x: "bill depth", y: "mass", angle: "Angle", males: "males", females: "females", say: "Line at {angle}°: it holds {share}% of the variance. With the best cut it gets {wrong} penguins out of 333 wrong." },
  },
  mount(root, context) {
    const { store, t, number, signal } = context, canvas = drawing();
    const plane = createPlane(context, {
      reach: REACH, labels: { x: t("x"), y: t("y") }, height: () => tall(context, 360, 190, 340),
      paint(plane) {
        const { plot } = plane, { angle } = store.get();
        plot.points(PAIR.filter((_, i) => !MALE[i]).map(pair), { shape: "ring", size: 6, packed: true });
        plot.points(PAIR.filter((_, i) => MALE[i]).map(pair), { size: 6, packed: true });
        plot.line(lineAt(plane, angle, REACH));
        plot.points([handleAt(angle, FAR)], { shape: "square", size: 12 });
      },
    });
    // The shadows, counted by stretches of the line, left and right as on the plane: males up, females down.
    const plot = createPlot(canvas, {
      x: { min: -WIDE, max: WIDE, step: 0 }, y: { min: -MOST, max: MOST, step: 0 }, padding: { top: 4, right: 10, bottom: 4, left: 30 }, height: () => (innerWidth < 768 ? 104 : 140),
      paint(plot) {
        const { angle } = store.get(), shadows = shadowsAt(PAIR, angle > 90 ? angle - 180 : angle), { at } = bestCut(shadows, MALE), size = (2 * WIDE) / BINS;
        for (let k = 0; k < BINS; k++) {
          const x0 = -WIDE + k * size, inside = (i: number) => shadows[i] >= x0 && shadows[i] < x0 + size;
          const males = MALE.filter((male, i) => male && inside(i)).length, females = MALE.filter((male, i) => !male && inside(i)).length;
          if (males) plot.region({ x0, x1: x0 + size, y0: 0, y1: males }, { level: 1 });
          if (females) plot.region({ x0, x1: x0 + size, y0: -females, y1: 0 }, { level: 0.3 });
        }
        plot.line([{ x: -WIDE, y: 0 }, { x: WIDE, y: 0 }], { thin: true });
        if (Number.isFinite(at)) plot.line([{ x: at, y: -MOST }, { x: at, y: MOST }], { dashed: true });
        plot.text(t("males"), { x: -WIDE, y: MOST }, { align: "left", dy: 12 });
        plot.text(t("females"), { x: -WIDE, y: -MOST }, { align: "left", dy: -3 });
      },
    }, context);
    turnByHand(plane, FAR, () => store.get().angle, (angle) => store.set({ angle }), signal);
    const slider = createSlider(context, "angle", { label: t("angle"), min: 0, max: 179, show: (value) => `${number(value)}°` });
    root.append(plane.canvas, canvas, slider.element);
    return () => {
      slider.update();
      plane.plot.redraw();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { angle } = store.get(), { held, lost } = split(PAIR, angle);
    return t("say", { angle, share: number((100 * held) / (held + lost), 1), wrong: bestCut(shadowsAt(PAIR, angle), MALE).wrong });
  },
  goals: { few: ({ angle }) => bestCut(shadowsAt(PAIR, angle), MALE).wrong <= 35 },
});
