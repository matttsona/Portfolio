// Who is most like you? Three distances, three shapes of "near", and the nearest person changes.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { createPlane, pair } from "@/scripts/learn/kit/plane";
import { DISTANCES, nearest, PEOPLE, type Distance } from "../../films";
import { tall, words } from "../../view";

const clamp = (n: number) => Math.max(-5, Math.min(5, Math.round(n))) + 0;

export default defineDemo({
  initial: { distance: "euclidean", action: 2, comedy: 2 },
  text: {
    it: { ...words.it, distance: "Distanza", euclidean: "Euclidea", manhattan: "Manhattan", cosine: "Coseno", say: "Da te, ({action}; {comedy}): {all}.", near: "La persona più vicina è {name}.", tie: "Due persone sono alla stessa distanza.", nowhere: "Con (0; 0) la freccia non ha direzione: il coseno non si può calcolare." },
    en: { ...words.en, distance: "Distance", euclidean: "Euclidean", manhattan: "Manhattan", cosine: "Cosine", say: "From you, ({action}, {comedy}): {all}.", near: "The nearest person is {name}.", tie: "Two people are at the same distance.", nowhere: "With (0, 0) the arrow has no direction: the cosine cannot be worked out." },
  },
  mount(root, context) {
    const { store, t, signal } = context;
    const state = () => {
      const { distance, action, comedy } = store.get();
      return { distance: distance as Distance, you: [action, comedy] };
    };
    const plane = createPlane(context, {
      reach: 5.8, height: () => tall(context, 340), labels: { x: t("action"), y: t("comedy") },
      paint({ plot, arrow, shade }) {
        const { distance, you } = state(), byAngle = distance === "cosine";
        if (!byAngle || you.some(Boolean)) {
          const least = Math.min(...PEOPLE.map(({ at }) => DISTANCES[distance](you, [...at])));
          shade((x, y) => DISTANCES[distance](you, [x, y]) <= least + 1e-9, 0.125);
        }
        for (const { name, at } of PEOPLE) {
          if (byAngle) arrow(at, { thin: true });
          plot.points([pair(at)], { size: 9 });
          plot.text(name, pair(at), { dy: -10 });
        }
        if (byAngle) {
          // (Everything on this line goes your way: cosine 1.)
          const long = Math.max(Math.abs(you[0]) / plane.side(), Math.abs(you[1]) / 5.8);
          if (long) plot.line([pair(you), pair(you.map((n) => n / long))], { dashed: true });
          arrow(you);
        }
        plot.points([pair(you)], { shape: "square", size: 10 });
        plot.text(t("you"), pair(you), { dy: 20 });
      },
    });
    dragPoint(plane.canvas, plane.plot, {
      grab: (at, touch) => (Math.hypot(at.x - store.get().action, at.y - store.get().comedy) < (touch ? 1.1 : 0.7) ? store : null),
      from: () => ({ x: store.get().action, y: store.get().comedy }),
      move: (_, to) => store.set({ action: clamp(to.x), comedy: clamp(to.y) }),
    }, signal);
    const choice = createChoice(context, "distance", { label: t("distance"), options: (["euclidean", "manhattan", "cosine"] as const).map((value) => ({ value, text: t(value) })) });
    const sliders = [
      createSlider(context, "action", { label: t("yourAction"), min: -5, max: 5 }),
      createSlider(context, "comedy", { label: t("yourComedy"), min: -5, max: 5 }),
    ];
    root.append(choice.element, plane.canvas, ...sliders.map(({ element }) => element));
    return () => {
      choice.update();
      sliders.forEach(({ update }) => update());
      plane.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { action, comedy } = store.get(), distance = store.get().distance as Distance;
    if (distance === "cosine" && !action && !comedy) return t("nowhere");
    const best = nearest([action, comedy], distance);
    const all = PEOPLE.map(({ name, at }) => `${name} ${number(Math.max(0, DISTANCES[distance]([action, comedy], [...at])), 2)}`).join(", ");
    return `${t("say", { action, comedy, all })} ${best ? t("near", { name: best.name }) : t("tie")}`;
  },
  goals: {
    /** All three name Ada. */
    ada: ({ action, comedy }) => (["euclidean", "manhattan", "cosine"] as const).every((distance) => nearest([action, comedy], distance)?.id === "ada"),
  },
});
