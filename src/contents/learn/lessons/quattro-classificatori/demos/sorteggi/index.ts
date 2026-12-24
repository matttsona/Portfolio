// The same four methods on twenty different draws of the messages: the winner changes.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { mean } from "../../model";
import { DRAWS, errorsOf, firstOf, METHODS } from "../../results";
import { createRows, names, piled, share, words } from "../../view";

const firstTimes = (draw: number) => METHODS.map((method) => ({ method, times: DRAWS.slice(0, draw).filter(({ errors }) => firstOf(errors).includes(method)).length })).filter(({ times }) => times).sort((a, b) => b.times - a.times);

export default defineDemo({
  initial: { draw: 1 },
  text: {
    it: { ...words.it, slider: "Sorteggio", x: "errori su 1017 messaggi", say: "Sorteggio {draw}. Errori: {errors}. Meno di tutti: {first}. Finora in testa, anche alla pari: {times}.", time: "{name} {times}" },
    en: { ...words.en, slider: "Draw", x: "errors out of 1017 messages", say: "Draw {draw}. Errors: {errors}. Fewest: {first}. In the lead so far, ties included: {times}.", time: "{name} {times}" },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createRows(context, {
      axis: { min: 5, max: 35, step: 5, label: t("x") }, height: () => share(context, 250, 230),
      paint(plot, rowOf) {
        const { draw } = store.get();
        METHODS.forEach((method, m) => {
          const all = errorsOf(method).slice(0, draw), points = piled(all, rowOf(m), 0.13), middle = mean(all);
          plot.line([{ x: middle, y: rowOf(m) - 0.28 }, { x: middle, y: rowOf(m) + 0.28 }]);
          plot.points(points.slice(0, -1), { shape: "ring", size: 7, quiet: true, packed: true });
          plot.points(points.slice(-1), { shape: "disc", size: 11 });
        });
      },
    });
    const slider = createSlider(context, "draw", { label: t("slider"), min: 1, max: DRAWS.length });
    root.append(canvas, slider.element);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say(context) {
    const { store, t, locale } = context, { draw } = store.get(), { errors } = DRAWS[draw - 1];
    return t("say", {
      draw, errors: METHODS.map((method, m) => `${words[locale][method]} ${errors[m]}`).join(", "), first: names(context, firstOf(errors)),
      times: firstTimes(draw).map(({ method, times }) => t("time", { name: words[locale][method], times })).join(", "),
    });
  },
  goals: { bayes: ({ draw }) => firstOf(DRAWS[draw - 1].errors).join() === "nb" },
});
