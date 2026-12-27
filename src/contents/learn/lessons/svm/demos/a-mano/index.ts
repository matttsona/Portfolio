// Twenty penguins of two species and a border the reader moves: many make no mistake, one leaves the widest street.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { type Border, lengthOf, mistakes, scoreOf, TWENTY } from "../../samples";
import { drawing, groups, lineAt, tall } from "../../view";

/** The flipper at which the height of the border is read, and the window, in millimetres. */
const MIDDLE = 195, LOW = 33, HIGH = 55, PAD = { top: 24, right: 12, bottom: 36, left: 30 };
interface State {
  height: number;
  slope: number;
  others: "no" | "yes";
}
const borderOf = ({ height, slope }: Readonly<State>): Border => ({ w: [-slope, 1], b: slope * MIDDLE - height });
/** From edge to edge, in millimetres, with the border in the middle; not above 0 when someone is on the wrong side. */
const widthAt = (state: Readonly<State>) => {
  const border = borderOf(state);
  return 2 * Math.min(...TWENTY.seen.x.map((row, i) => (TWENTY.seen.y[i] * scoreOf(border, row)) / lengthOf(border.w)));
};

export default defineDemo({
  initial: { height: 44.25, slope: 0.45, others: "no" } as State,
  text: {
    it: {
      flipper: "pinna, mm", bill: "becco, mm", height: "Altezza", slope: "Pendenza", others: "Gli altri 194", no: "nascosti", yes: "mostrati",
      clean: "Nessuno sbaglio sui 20. Strada larga {width} mm.", one: "Uno sbaglio sui 20: non c’è una strada libera.", wrong: "{n} sbagli sui 20: non c’è una strada libera.", rest: "{say} Sui 194 nuovi: {n} sbagli.",
    },
    en: {
      flipper: "flipper, mm", bill: "bill, mm", height: "Height", slope: "Slope", others: "The other 194", no: "hidden", yes: "shown",
      clean: "No mistakes on the 20. Street {width} mm wide.", one: "One mistake on the 20: there is no clear street.", wrong: "{n} mistakes on the 20: there is no clear street.", rest: "{say} On the 194 new ones: {n} mistakes.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context, canvas = drawing();
    const down = () => canvas.clientHeight - PAD.top - PAD.bottom, side = () => ((canvas.clientWidth - PAD.left - PAD.right) / down()) * ((HIGH - LOW) / 2);
    const plot = createPlot(canvas, {
      // (The same millimetre both ways, so that the width of the street is what is seen.)
      x: () => ({ min: MIDDLE - side(), max: MIDDLE + side(), step: 10, label: t("flipper") }), y: { min: LOW, max: HIGH, step: 5, label: t("bill") }, padding: PAD,
      height: (width) => Math.min(tall(context, 290), ((width - PAD.left - PAD.right) * (HIGH - LOW)) / 33 + PAD.top + PAD.bottom),
      paint(plot) {
        const state = store.get(), border = borderOf(state), width = widthAt(state), window = { x0: MIDDLE - side(), x1: MIDDLE + side(), y0: LOW, y1: HIGH };
        plot.axes();
        if (width > 0) {
          const half = (width / 2) * lengthOf(border.w), columns = Math.round((canvas.clientWidth - PAD.left - PAD.right) / 4), wide = (window.x1 - window.x0) / columns;
          for (let k = 0; k < columns; k++) {
            const x0 = window.x0 + k * wide, y = -scoreOf(border, [x0 + wide / 2, 0]), y0 = Math.max(LOW, y - half), y1 = Math.min(HIGH, y + half);
            if (y1 > y0) plot.region({ x0, x1: x0 + wide, y0, y1 });
          }
          for (const level of [-half, half]) {
            const edge = lineAt(border, level, window);
            if (edge) plot.line(edge, { dashed: true, thin: true });
          }
        }
        const inside = ({ x, y }: typeof TWENTY.rest) => {
          const rows = x.map((_, i) => i).filter((i) => x[i][0] > window.x0 && x[i][0] < window.x1 && x[i][1] > LOW && x[i][1] < HIGH);
          return { x: rows.map((i) => x[i]), y: rows.map((i) => y[i]) };
        };
        if (state.others === "yes") groups(plot, inside(TWENTY.rest), 6, true);
        const line = lineAt(border, 0, window);
        if (line) plot.line(line);
        groups(plot, inside(TWENTY.seen));
      },
    }, context);
    const parts = [
      createSlider(context, "height", { label: t("height"), min: 38, max: 50, step: 0.25, show: (value) => number(value, 2) }),
      createSlider(context, "slope", { label: t("slope"), min: -0.5, max: 1, step: 0.05, show: (value) => number(value, 2) }),
      createChoice(context, "others", { label: t("others"), options: [{ value: "no", text: t("no") }, { value: "yes", text: t("yes") }] }),
    ];
    root.append(canvas, ...parts.map(({ element }) => element));
    return () => {
      parts.forEach((part) => part.update());
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const state = store.get(), width = widthAt(state), wrong = mistakes(borderOf(state), TWENTY.seen);
    const say = wrong ? t(wrong === 1 ? "one" : "wrong", { n: wrong }) : t("clean", { width: number(width, 1) });
    return state.others === "yes" ? t("rest", { say, n: mistakes(borderOf(state), TWENTY.rest) }) : say;
  },
  goals: { wide: (state) => widthAt(state) >= 3.3 },
});
