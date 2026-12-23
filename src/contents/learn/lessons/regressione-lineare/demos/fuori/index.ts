// The line goes on where it has learned nothing: colder than any day, and hotter than the days it was given.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { aside, HOT, hot, seen } from "../../days";
import { fitted, mean, predict } from "../../model";
import { createChart, daysOf, drawLine, share, words } from "../../view";

const line = fitted(seen.x, seen.y), low = Math.min(...seen.x);
const cool = daysOf({ x: [...seen.x, ...aside.x], y: [...seen.y, ...aside.y] }), warm = daysOf(hot);
const X = { min: -25, max: 40, step: 10 }, Y = { min: -20, max: 50, step: 10 };
/** The real days within a degree of this temperature. */
const around = (t: number) => [...cool, ...warm].filter(({ x }) => Math.abs(x - t) <= 1);

export default defineDemo({
  initial: { t: 18, days: "cool" },
  text: {
    it: {
      ...words.it, slider: "Temperatura", which: "Giorni sul disegno", cool: "Sotto 25 °C", all: "Tutti",
      say: "A {t} gradi la retta risponde {guess} mila bici. {check}", real: "I giorni veri entro un grado sono {n}, in media {mean} mila.", none: "Nessun giorno vero entro un grado: non c’è modo di controllare.",
      hidden: "I giorni così caldi non li ha mai visti: guardali con «Tutti».",
    },
    en: {
      ...words.en, slider: "Temperature", which: "Days in the drawing", cool: "Under 25 °C", all: "All",
      say: "At {t} degrees the line answers {guess} thousand bikes. {check}", real: "Real days within one degree: {n}, with a mean of {mean} thousand.", none: "No real day within one degree: there is no way to check.",
      hidden: "It has never seen days this hot: look at them with “All”.",
    },
  },
  mount(root, context) {
    const { store, t: text, number } = context;
    const chart = createChart(context, {
      x: X, y: Y, height: () => share(context, 250, 1, 220, 400),
      paint({ plot }) {
        const { t, days } = store.get(), at = { x: t, y: predict(t, line.a, line.b) };
        plot.line([{ x: X.min, y: 0 }, { x: X.max, y: 0 }], { thin: true });
        plot.points(cool, { size: 4, quiet: true, packed: true });
        if (days === "all") plot.points(warm, { size: 6, packed: true, shape: "triangle" });
        // Solid where it has learned, dashed beyond.
        drawLine(plot, line, { x: { ...X, max: low }, y: Y, dashed: true });
        drawLine(plot, line, { x: { ...X, min: low, max: HOT }, y: Y });
        drawLine(plot, line, { x: { ...X, min: HOT }, y: Y, dashed: true });
        plot.line([{ x: t, y: Y.min }, { x: t, y: Y.max }], { thin: true });
        plot.points([at], { shape: "square", size: 11 });
        plot.text(number(at.y, 1), at, { dy: t > 28 ? 24 : -12, align: t > 32 ? "right" : t < -20 ? "left" : "center" });
      },
    });
    const slider = createSlider(context, "t", { label: text("slider"), min: X.min, max: X.max });
    const choice = createChoice(context, "days", { label: text("which"), options: [{ value: "cool", text: text("cool") }, { value: "all", text: text("all") }] });
    root.append(chart.canvas, slider.element, choice.element);
    return () => {
      slider.update();
      choice.update();
      chart.plot.redraw();
    };
  },
  say({ store, t: text, number }) {
    const { t, days } = store.get(), near = around(t);
    const check = t >= HOT && days === "cool" ? text("hidden") : near.length ? text("real", { n: near.length, mean: number(mean(near.map(({ y }) => y)), 1) }) : text("none");
    return text("say", { t, guess: number(predict(t, line.a, line.b), 1), check });
  },
  goals: { below: ({ t }) => predict(t, line.a, line.b) < 0 },
});
