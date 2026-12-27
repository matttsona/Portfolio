// The errors of two models on the same 152 days, one along each side: in two corners they cancel out, in the other two they stay.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { compare, MODELS } from "../../samples";
import { drawing, element, isNarrow, NAMES, tall } from "../../view";

const PAIRS = ["02", "01", "12", "34"], FAR = 15;
const pairOf = (key: string) => [Number(key[0]), Number(key[1])] as const;

export default defineDemo({
  initial: { pair: "02" },
  text: {
    it: { pair: "Due modelli", x: "errore {name}, migliaia di bici", y: "errore {name}", say: "Errori dalla stessa parte in {same} giorni su {days}. Somiglianza: {alike}. Errore tipico, {a}: {one}; {b}: {two}; media dei due: {average}." },
    en: { pair: "Two models", x: "error of the {name}, thousands of bikes", y: "error of the {name}", say: "Errors on the same side on {same} days out of {days}. Likeness: {alike}. Typical error, {a}: {one}; {b}: {two}; average of the two: {average}." },
  },
  mount(root, context) {
    const { store, t, locale } = context, canvas = drawing(), names = MODELS.map((name) => NAMES[locale][name]);
    const plot = createPlot(canvas, {
      x: () => ({ min: -FAR, max: FAR, step: 5, label: t("x", { name: names[pairOf(store.get().pair)[0]] }) }), y: () => ({ min: -FAR, max: FAR, step: 5, label: t("y", { name: names[pairOf(store.get().pair)[1]] }) }),
      padding: { top: 24, right: 12, bottom: 38, left: 32 }, height: (width) => Math.min(width, tall(context, 260, 230, 400)),
      paint(plot) {
        const { first, second } = compare(...pairOf(store.get().pair));
        plot.region({ x0: -FAR, x1: 0, y0: 0, y1: FAR }, { level: 0.1 });
        plot.region({ x0: 0, x1: FAR, y0: -FAR, y1: 0 }, { level: 0.1 });
        plot.axes();
        plot.line([{ x: -FAR, y: 0 }, { x: FAR, y: 0 }], { thin: true });
        plot.line([{ x: 0, y: -FAR }, { x: 0, y: FAR }], { thin: true });
        plot.points(first.map((x, i) => ({ x, y: second[i] })), { size: isNarrow() ? 5 : 6, packed: true });
      },
    }, context);
    const choice = createChoice(context, "pair", { label: t("pair"), options: PAIRS.map((value) => ({ value, text: pairOf(value).map((m) => names[m]).join(" + ") })) });
    choice.element.classList.add("two-by-two");
    root.append(choice.element, canvas);
    return () => {
      choice.update();
      plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const [a, b] = pairOf(store.get().pair), { same, first, alike, errors, average } = compare(a, b), names = MODELS.map((name) => NAMES[locale][name]);
    return t("say", { same, days: first.length, alike, a: names[a], b: names[b], one: errors[0], two: errors[1], average });
  },
});
