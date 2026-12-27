// Sixty cities by two of their months, and a line to turn through their centre: the shadows on it spread as the threads
// that lead to it shorten, and the two together never change.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlane, pair } from "@/scripts/learn/kit/plane";
import { arrowAt, shadowsAt, split, TWO } from "../../samples";
import { element, handleAt, lineAt, tall, turnByHand } from "../../view";

/** The plane holds them all: so many degrees up and down, so many to the sides. */
const REACH = 21, WIDE = 37, FAR = 17.5;

export default defineDemo({
  initial: { angle: 100 },
  text: {
    it: { x: "gennaio, °C dalla media", y: "aprile, °C dalla media", angle: "Angolo", shadows: "ombre", threads: "fili", say: "Retta a {angle}°. Varianza delle ombre {held}, media dei fili al quadrato {lost}: insieme {whole}." },
    en: { x: "January, °C from the mean", y: "April, °C from the mean", angle: "Angle", shadows: "shadows", threads: "threads", say: "Line at {angle}°. Variance of the shadows {held}, mean of the squared threads {lost}: together {whole}." },
  },
  mount(root, context) {
    const { store, t, number, signal } = context;
    const plane = createPlane(context, {
      reach: REACH, labels: { x: t("x"), y: t("y") }, height: () => Math.min(tall(context, 220, 180, 360), ((root.clientWidth - 40) * REACH) / WIDE + 62),
      paint(plane) {
        const { plot } = plane, { angle } = store.get(), [c, s] = arrowAt(angle), shadows = shadowsAt(TWO, angle).map((at) => [at * c, at * s]);
        plot.line(lineAt(plane, angle, REACH));
        TWO.forEach((point, i) => plot.line([pair(point), pair(shadows[i])], { thin: true }));
        plot.points(TWO.map(pair), { shape: "ring", size: 7, packed: true });
        plot.points(shadows.map(pair), { size: 4, packed: true });
        plot.points([handleAt(angle, FAR)], { shape: "square", size: 12 });
      },
    });
    turnByHand(plane, FAR, () => store.get().angle, (angle) => store.set({ angle }), signal);
    const bar = element("div", "shares"), names = [t("shadows"), t("threads")], parts = names.map(() => element("span"));
    bar.setAttribute("aria-hidden", "true");
    bar.append(...parts);
    const slider = createSlider(context, "angle", { label: t("angle"), min: 0, max: 179, show: (value) => `${number(value)}°` });
    root.append(plane.canvas, bar, slider.element);
    return () => {
      const { held, lost } = split(TWO, store.get().angle);
      parts.forEach((part, i) => {
        const share = [held, lost][i] / (held + lost);
        part.style.width = `${100 * share}%`;
        // A name that does not fit is left out: the sentence below says both numbers.
        part.textContent = share * bar.clientWidth > 8 * names[i].length ? names[i] : "";
      });
      slider.update();
      plane.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { angle } = store.get(), { held, lost } = split(TWO, angle);
    return t("say", { angle, held: number(held, 1), lost: number(lost, 1), whole: number(held + lost, 1) });
  },
  goals: { widest: ({ angle }) => split(TWO, angle).held > 210 },
});
