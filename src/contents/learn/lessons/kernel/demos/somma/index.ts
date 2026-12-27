// The score of an SVM with the bell, on the plants: a bell for each plant that holds the street up, and their sum.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { bell, score } from "../../model";
import { bellOf, GAMMAS, learn, MOST_WATER, PLANTS } from "../../samples";
import { drawing, groups, tall } from "../../view";

const PRICE = 10, REACH = 3.2, across = Array.from({ length: 376 }, (_, i) => i / 50);
const results = GAMMAS.map((gamma) => {
  const { points, pull, b } = learn(PLANTS, bellOf(gamma), PRICE, 1e-8), at = points.map(([x]) => x), force = pull.map(Math.abs), side = pull.map(Math.sign);
  const scoreOf = (x: number) => score(x, at, force, side, b, gamma), line = across.map((x) => ({ x, y: scoreOf(x) }));
  /** The stretches of water where the answer is "it grows". */
  const grows: [number, number][] = [];
  line.forEach(({ x, y }, i) => {
    if (y > 0 && !(line[i - 1]?.y > 0)) grows.push([x, x]);
    if (y > 0) grows.at(-1)![1] = x;
  });
  return { gamma, bells: at.map((x, i) => ({ x, high: force[i] * side[i] })), line, grows, wrong: PLANTS.x.filter(([x], i) => PLANTS.y[i] * scoreOf(x) <= 0).length };
});
const first = results.findIndex(({ wrong }) => wrong === 0);

export default defineDemo({
  initial: { notch: 2 },
  text: {
    it: {
      water: "acqua, litri a settimana", score: "punteggio", say: "γ = {gamma}: {n} campane, {wrong}. {where}", clean: "nessuno sbaglio sulle 13 piante", single: "uno sbaglio sulle 13 piante", some: "{n} sbagli sulle 13 piante",
      never: "Risponde «secca» dappertutto.", once: "«Cresciuta» da {a} a {b} litri.", more: "«Cresciuta» in {n} tratti separati.",
    },
    en: {
      water: "water, litres a week", score: "score", say: "γ = {gamma}: {n} bells, {wrong}. {where}", clean: "no mistakes on the 13 plants", single: "one mistake on the 13 plants", some: "{n} mistakes on the 13 plants",
      never: "It answers “withered” everywhere.", once: "“Grew” from {a} to {b} litres.", more: "“Grew” in {n} separate stretches.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = drawing();
    const plot = createPlot(canvas, {
      x: { min: 0, max: MOST_WATER, step: 1, label: t("water") }, y: { min: -REACH, max: REACH, step: 1, label: t("score") }, padding: { top: 24, right: 12, bottom: 46, left: 28 }, height: () => tall(context, 220, 200, 340),
      paint(plot) {
        const { gamma, bells, line, grows } = results[store.get().notch], inside = ({ y }: { y: number }) => Math.abs(y) <= REACH;
        plot.axes();
        for (const [x0, x1] of grows) plot.region({ x0, x1 });
        plot.line([{ x: 0, y: 0 }, { x: MOST_WATER, y: 0 }], { thin: true });
        for (const { x, high } of bells) plot.line(across.filter((at) => bell(x, at, gamma) > 0.01).map((at) => ({ x: at, y: high * bell(x, at, gamma) })).filter(inside), { dashed: true, thin: true });
        plot.line(line.filter(inside));
        groups(plot, PLANTS.x.map(([x]) => ({ x, y: 0 })), PLANTS.y, 9);
      },
    }, context);
    const slider = createSlider(context, "notch", { label: "γ", min: 0, max: GAMMAS.length - 1, show: (notch) => number(GAMMAS[notch], 2) });
    root.append(canvas, slider.element);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { gamma, bells, grows, wrong } = results[store.get().notch];
    const where = !grows.length ? t("never") : grows.length > 1 ? t("more", { n: grows.length }) : t("once", { a: number(grows[0][0], 1), b: number(grows[0][1], 1) });
    return t("say", { gamma: number(gamma, 2), n: bells.length, wrong: wrong > 1 ? t("some", { n: wrong }) : t(wrong ? "single" : "clean"), where });
  },
  goals: { zero: ({ notch }) => notch === first },
});
