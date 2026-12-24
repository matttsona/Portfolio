// The reader's tastes as an arrow, six films as points: on one side of the line the films with a score above zero.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { createPlane, pair } from "@/scripts/learn/kit/plane";
import { FILMS } from "../../films";
import { dot } from "../../model";
import { tall, words } from "../../view";

const scoresOf = (action: number, comedy: number) => FILMS.map(({ id, at }) => ({ id, at, score: dot([...at], [action, comedy]) })).sort((a, b) => b.score - a.score);
const clamp = (n: number) => Math.max(-5, Math.min(5, Math.round(n))) + 0;

export default defineDemo({
  initial: { action: 3, comedy: 1 },
  text: {
    it: { ...words.it, say: "Gusti ({action}; {comedy}). Punteggi: {scores}.", none: "Gusti (0; 0): nessuna preferenza, tutti i punteggi sono 0." },
    en: { ...words.en, say: "Tastes ({action}, {comedy}). Scores: {scores}.", none: "Tastes (0, 0): no preference, every score is 0." },
  },
  mount(root, context) {
    const { store, t, signal } = context;
    const plane = createPlane(context, {
      reach: 5.8, height: () => tall(context, 260), labels: { x: t("action"), y: t("comedy") },
      paint({ plot, arrow, shade }) {
        const { action, comedy } = store.get();
        if (action || comedy) shade((x, y) => x * action + y * comedy > 0, 0.0625);
        plot.points(FILMS.map(({ at }) => pair(at)), { size: 8 });
        for (const { id, at } of FILMS) plot.text(t(id), pair(at), { dy: -9 });
        arrow([action, comedy], { symbol: "tastes" });
        plot.text(t("you"), pair([action, comedy]), { dy: comedy < 0 ? 18 : -9, symbol: "tastes" });
      },
    });
    dragPoint(plane.canvas, plane.plot, {
      grab(at, touch) {
        const { action, comedy } = store.get();
        return Math.hypot(at.x - action, at.y - comedy) < (touch ? 1.1 : 0.7) ? store : null;
      },
      from: () => ({ x: store.get().action, y: store.get().comedy }),
      move: (_, to) => store.set({ action: clamp(to.x), comedy: clamp(to.y) }),
    }, signal);
    const sliders = [
      createSlider(context, "action", { label: t("yourAction"), min: -5, max: 5 }),
      createSlider(context, "comedy", { label: t("yourComedy"), min: -5, max: 5 }),
    ];
    root.append(plane.canvas, ...sliders.map(({ element }) => element));
    return () => {
      sliders.forEach(({ update }) => update());
      plane.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { action, comedy } = store.get();
    return action || comedy ? t("say", { action, comedy, scores: scoresOf(action, comedy).map(({ id, score }) => `${t(id)} ${number(score)}`).join(", ") }) : t("none");
  },
  goals: {
    silence({ action, comedy }) {
      const [first, second] = scoresOf(action, comedy);
      return first.id === "silence" && first.score > second.score;
    },
  },
});
