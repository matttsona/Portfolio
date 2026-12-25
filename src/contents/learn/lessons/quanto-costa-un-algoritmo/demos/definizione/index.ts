// The definition of big O with its two numbers in the reader's hands: a ceiling c × law, and from which n on it must
// hold. Under the ceiling the cost of the text; darker, where past n₀ the cost breaks through.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot, type Point } from "@/scripts/learn/kit/plot";
import { type Ceiling, CEILINGS, cost, holdsFrom, holdsUntil } from "../../samples";
import { big, tall } from "../../view";

const NOTCHES = [1, 2, 3, 4, 5, 6, 8, 10, 20, 50, 100, 200, 500, 1000];
const NAMES: Record<Ceiling, string> = { n: "n", n2: "n²", n3: "n³" };
const MOST = 60;

const read = ({ law, notch, from }: { law: string; notch: number; from: number }) => ({ law: law as Ceiling, c: NOTCHES[notch], from });
const roofOf = (law: Ceiling, c: number) => (n: number) => c * CEILINGS[law](n);
/** How far the drawing goes: past the place where the cost breaks through. */
const reach = (law: Ceiling, c: number) => (law === "n" ? Math.max(MOST, 1.4 * holdsUntil(law, c)) : MOST);

export default defineDemo({
  initial: { law: "n2", notch: NOTCHES.indexOf(3), from: 10 },
  text: {
    it: {
      law: "Legge", c: "c", from: "n₀", x: "n", y: "operazioni", cost: "costo",
      holds: "Vale. Da n = {from} in poi il costo non supera mai {roof}.",
      early: "Non ancora. A n = {from} il costo è {cost} e {roof} vale {value}. Il tetto sta sopra da n = {start} in poi.",
      under: "Non vale. {roof} sta sotto il costo per ogni n: nessun n₀ va bene.",
      breaks: "Non vale. {roof} sta sopra solo fino a n = {until}. A n = {next} il costo è {cost}, il tetto {value}, e da lì in poi resta sotto.",
    },
    en: {
      law: "Law", c: "c", from: "n₀", x: "n", y: "operations", cost: "cost",
      holds: "It holds. From n = {from} on the cost never goes over {roof}.",
      early: "Not yet. At n = {from} the cost is {cost} and {roof} is {value}. The ceiling is above from n = {start} on.",
      under: "It does not hold. {roof} is under the cost for every n: no n₀ will do.",
      breaks: "It does not hold. {roof} is above only up to n = {until}. At n = {next} the cost is {cost}, the ceiling {value}, and from there on it stays below.",
    },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const now = () => {
      const { law, c, from } = read(store.get()), end = reach(law, c);
      return { law, c, from, end, top: 1.3 * cost(end), roof: roofOf(law, c) };
    };
    const plot = createPlot(canvas, {
      x: () => ({ min: 0, max: now().end, label: t("x") }), y: () => ({ min: 0, max: now().top, step: 0, label: t("y") }),
      padding: { top: 26, right: 14, bottom: 38, left: 12 }, height: () => tall(context, 440, 190, 300),
      paint(plot) {
        const { law, c, from, end, top, roof } = now(), step = end / 240;
        /** The curve, up to where it leaves the drawing. */
        const curve = (f: (n: number) => number) => {
          const points: Point[] = [];
          for (let x = 0; x <= end + 1e-9 && f(x) <= top; x += step) points.push({ x, y: f(x) });
          return points;
        };
        plot.axes();
        plot.region({ x0: 0, x1: from }, { level: 0.0625 });
        for (let x = from; x < end; x += step) if (roof(x) < cost(x)) plot.region({ x0: x, x1: Math.min(end, x + step), y0: roof(x), y1: cost(x) }, { level: 0.5 });
        plot.line([{ x: from, y: 0 }, { x: from, y: top }], { thin: true });
        const above = curve(roof), below = curve(cost);
        plot.line(below);
        plot.line(above, { dashed: true });
        // The higher curve has its name over its end, the lower one under its slope.
        const high = roof(end) > cost(end), [over, under] = high ? [above, cost] : [below, roof], names = [`${c} · ${NAMES[law]}`, t("cost")];
        const { x, y } = over.at(-1)!;
        plot.text(names[high ? 0 : 1], { x, y }, x < 0.25 * end ? { align: "left", dy: -4 } : { align: "right", dy: -8 });
        plot.text(names[high ? 1 : 0], { x: end, y: under(0.76 * end) }, { align: "right", dy: 12 });
      },
    }, context);
    const law = createChoice(context, "law", { label: t("law"), options: Object.entries(NAMES).map(([value, text]) => ({ value, text })) });
    const sliders = [
      createSlider(context, "notch", { label: t("c"), min: 0, max: NOTCHES.length - 1, symbol: "c", show: (i) => String(NOTCHES[i]) }),
      createSlider(context, "from", { label: t("from"), min: 1, max: MOST, symbol: "from" }),
    ];
    for (const { element } of sliders) element.classList.add("letter");
    root.append(law.element, ...sliders.map(({ element }) => element), canvas);
    return () => {
      law.update();
      for (const slider of sliders) slider.update();
      plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const { law, c, from } = read(store.get()), start = holdsFrom(law, c), until = holdsUntil(law, c), show = (value: number) => big(value, locale);
    const at = start === null ? until + 1 : from, words = { roof: `${show(c)} · ${NAMES[law]}`, from, start: start ?? 0, until, next: until + 1, cost: show(cost(at)), value: show(roofOf(law, c)(at)) };
    return t(start === null ? (until ? "breaks" : "under") : from < start ? "early" : "holds", words);
  },
  goals: {
    holds: (state) => {
      const { law, c, from } = read(state), start = holdsFrom(law, c);
      return law === "n2" && start !== null && from >= start;
    },
  },
});
