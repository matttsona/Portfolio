// The test days, opened once: along the year, how far each model falls from what really happened. The answers were
// worked out beforehand by the functions of the lesson (data/prova.json, checked by the unit test).
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import answers from "../../data/prova.json";
import { NUMBER, parts } from "../../days";
import { judge } from "../../model";
import { element, fixed, room, words } from "../../view";

const { test } = parts, NAMES = ["line", "tree", "forest", "boosting"] as const;
type Name = (typeof NAMES)[number];

export default defineDemo({
  initial: { model: "line" as string },
  text: {
    it: { ...words.it, which: "Modello", line: "Retta", tree: "Albero", forest: "Foresta", boosting: "Boosting", days: "giorni dal 1º dicembre 2017", say: "{model}: MAE {mae}, RMSE {rmse}. Il giorno peggiore sbaglia di {worst} mila bici; {far} giorni su {n} sbagliano di più di 5 mila." },
    en: { ...words.en, which: "Model", line: "Line", tree: "Tree", forest: "Forest", boosting: "Boosting", days: "days from 1 December 2017", say: "{model}: MAE {mae}, RMSE {rmse}. The worst day is off by {worst} thousand bikes; {far} days out of {n} are off by more than 5 thousand." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const real = test.map(({ x, y }) => ({ x: x[NUMBER], y }));
    const plot = createPlot(canvas, {
      x: { min: 0, max: 365, step: 100, label: t("days") }, y: { min: 0, max: 40, step: 10, label: t("bikes") }, padding: { top: 24, right: 12, bottom: 36, left: 30 }, height: () => room(context, 200, 1, 220, 380),
      paint(plot) {
        const guesses = answers[store.get().model as Name];
        plot.axes();
        real.forEach(({ x, y }, i) => plot.line([{ x, y }, { x, y: guesses[i] }]));
        plot.points(real, { size: 6, packed: true });
      },
    }, context);
    const choice = createChoice(context, "model", { label: t("which"), options: NAMES.map((value) => ({ value, text: t(value) })) });
    choice.element.classList.add("names");
    root.append(element("div", "", canvas), choice.element);
    return () => {
      choice.update();
      plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const model = store.get().model as Name, guesses = answers[model], { mae, rmse } = judge(test, guesses), gaps = test.map(({ y }, i) => Math.abs(y - guesses[i]));
    return t("say", { model: t(model), mae: fixed(mae, locale), rmse: fixed(rmse, locale), worst: fixed(Math.max(...gaps), locale, 1), far: gaps.filter((gap) => gap > 5).length, n: test.length });
  },
});
