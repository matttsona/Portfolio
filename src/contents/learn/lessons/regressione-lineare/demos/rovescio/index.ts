// The same days read the other way round: the temperature worked out from the bikes. The line fits just as well.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { seen } from "../../days";
import { fitted, rSquared } from "../../model";
import { daysOf, drawLine, element, share, words } from "../../view";

const T = { min: -12, max: 26, step: 5 }, N = { min: 0, max: 40, step: 10 };
const ways = {
  bikes: { days: daysOf(seen), line: fitted(seen.x, seen.y), fit: rSquared(seen.x, seen.y, fitted(seen.x, seen.y)), x: T, y: N },
  degrees: { days: daysOf({ x: seen.y, y: seen.x }), line: fitted(seen.y, seen.x), fit: rSquared(seen.y, seen.x, fitted(seen.y, seen.x)), x: N, y: T },
};
type Way = keyof typeof ways;

export default defineDemo({
  initial: { way: "bikes" as string },
  text: {
    it: {
      ...words.it, which: "Che cosa vuoi prevedere", toBikes: "Le bici", toDegrees: "I gradi",
      sayBikes: "Per ogni grado in più, {a} mila bici in più. Rispetto a chi risponde sempre la media, la somma dei quadrati scende dell’{fit}%.",
      sayDegrees: "Per ogni mille bici in più, {a} gradi in più. Rispetto a chi risponde sempre la media, la somma dei quadrati scende dell’{fit}%: come prima.",
    },
    en: {
      ...words.en, which: "What you want to predict", toBikes: "The bikes", toDegrees: "The degrees",
      sayBikes: "For each degree more, {a} thousand bikes more. Compared with always answering the mean, the sum of squares falls by {fit}%.",
      sayDegrees: "For each thousand bikes more, {a} degrees more. Compared with always answering the mean, the sum of squares falls by {fit}%: the same as before.",
    },
  },
  mount(root, context) {
    const { store, t: text } = context;
    const canvas = element("canvas") as HTMLCanvasElement;
    canvas.setAttribute("aria-hidden", "true");
    const now = () => ways[store.get().way as Way];
    const labels = (way: string) => (way === "bikes" ? [text("temperature"), text("bikes")] : [text("bikes"), text("temperature")]);
    const plot = createPlot(canvas, {
      x: () => ({ ...now().x, label: labels(store.get().way)[0] }), y: () => ({ ...now().y, label: labels(store.get().way)[1] }),
      padding: { top: 24, right: 12, bottom: 36, left: 30 }, height: () => share(context, 210, 1, 220, 380),
      paint(plot) {
        const { days, line, x, y } = now();
        plot.axes();
        plot.points(days, { size: 6, packed: true, quiet: true });
        drawLine(plot, line, { x, y });
      },
    }, context);
    const choice = createChoice(context, "way", { label: text("which"), options: [{ value: "bikes", text: text("toBikes") }, { value: "degrees", text: text("toDegrees") }] });
    root.append(canvas, choice.element);
    return () => {
      choice.update();
      plot.redraw();
    };
  },
  say({ store, t: text, number }) {
    const { way } = store.get(), { line, fit } = ways[way as Way];
    return text(way === "bikes" ? "sayBikes" : "sayDegrees", { a: line.a, fit: number(100 * fit, 0) });
  },
});
