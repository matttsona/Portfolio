// The angle between two arrows, and how much of the second goes the way of the first.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlane, pair } from "@/scripts/learn/kit/plane";
import { cosine, dot } from "../../model";
import { factor, tall, words } from "../../view";

const YOU = [4, 0];
const filmAt = (angle: number, long: number) => [long * Math.cos((angle * Math.PI) / 180), long * Math.sin((angle * Math.PI) / 180)];
/** (Without the last digits a sine leaves: at 90° it is 0.) */
const clean = (value: number) => Math.round(value * 1e9) / 1e9 + 0;

export default defineDemo({
  initial: { angle: 30, long: 3 },
  text: {
    it: { ...words.it, angle: "Angolo", long: "Lunghezza del film", film: "film", say: "Angolo {angle}°, coseno {cos}. Prodotto scalare: 4 × {long} × {times} {=dot}." },
    en: { ...words.en, angle: "Angle", long: "Length of the film", film: "film", say: "Angle {angle}°, cosine {cos}. Dot product: 4 × {long} × {times} {=dot}." },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const plane = createPlane(context, {
      reach: 5.4, height: () => tall(context, 240, 200, 340), labels: { x: t("action"), y: t("comedy") },
      paint({ plot, arrow }) {
        const { angle, long } = store.get(), film = filmAt(angle, long), along = [film[0], 0];
        plot.line(Array.from({ length: 25 }, (_, i) => pair(filmAt((angle * i) / 24, 1.1))), { thin: true });
        plot.line([pair(film), pair(along)], { dashed: true, thin: true });
        arrow(YOU);
        plot.text(t("you"), pair(YOU), { dy: 18 });
        arrow(film);
        plot.text(t("film"), pair(film), { dy: -9 });
        plot.points([pair(along)], { shape: "square", size: 8 });
      },
    });
    const sliders = [
      createSlider(context, "angle", { label: t("angle"), min: 0, max: 180, step: 15, show: (value) => `${number(value)}°` }),
      createSlider(context, "long", { label: t("long"), min: 1, max: 5 }),
    ];
    root.append(plane.canvas, ...sliders.map(({ element }) => element));
    return () => {
      sliders.forEach(({ update }) => update());
      plane.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { angle, long } = store.get(), film = filmAt(angle, long), cos = clean(cosine(YOU, film));
    return t("say", { angle, long, cos, times: factor(cos, number), dot: clean(dot(YOU, film)) });
  },
  goals: { right: ({ angle }) => angle === 90 },
});
