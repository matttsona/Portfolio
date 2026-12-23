// One flipper copied wrong: its square pulls a centre, and in the end takes one for itself.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { settle, twelve, type Point } from "../../model";
import { between, createField, drawCentres, drawPoints, drawThreads, isWide, pairs, share, words } from "../../view";

/** The eighth penguin: flipper 230 mm. */
const WHO = 7;
const pointsWith = (x: number): Point[] => twelve.map((p, i) => (i === WHO ? { x, y: p.y } : p));
const found = new Map<number, ReturnType<typeof settle>>();
/** The best of all the starts on two of the points; the group of the short flippers first. */
function divide(x: number) {
  let best = found.get(x);
  if (!best) {
    const points = pointsWith(x);
    for (let a = 0; a < points.length; a++) for (let b = a + 1; b < points.length; b++) {
      const next = settle(points, [points[a], points[b]]);
      if (!best || next.total < best.total - 1e-9) best = next;
    }
    if (best!.groups[0] === 1) best = { ...best!, groups: best!.groups.map((g) => 1 - g), centres: [...best!.centres].reverse() };
    found.set(x, best!);
  }
  return best!;
}
const alone = (x: number) => divide(x).groups.filter((g) => g === divide(x).groups[WHO]).length === 1;

export default defineDemo({
  initial: { flipper: 230 },
  text: {
    it: { ...words.it, slider: "Pinna dell’ottavo pinguino", say: "Il centro 1 è a ({a}), il centro 2 a ({b}). Totale {total}.", alone: "L’ottavo pinguino ha un centro tutto per sé, a ({b}). Gli altri undici sono insieme, con il centro a ({a}). Totale {total}." },
    en: { ...words.en, slider: "Flipper of the eighth penguin", say: "Centre 1 is at ({a}), centre 2 at ({b}). Total {total}.", alone: "The eighth penguin has a centre all to itself, at ({b}). The other eleven are together, with their centre at ({a}). Total {total}." },
  },
  mount(root, context) {
    const { store, t: text } = context;
    const field = createField(context, {
      box: { x: { min: 178, max: 336, step: 20 }, y: { min: 30, max: 60, step: 10 } }, height: () => share(context, isWide() ? 260 : 330, 180, 320),
      paint(field) {
        const { flipper } = store.get(), points = pointsWith(flipper), { groups, centres } = divide(flipper);
        drawThreads(field, points, groups, centres);
        drawPoints(field, points, groups, 11);
        field.plot.highlight(points[WHO], 12);
        // (On the penguin that has it to itself the centre would hide it.)
        drawCentres(field, centres, alone(flipper) ? { size: 9 } : {});
      },
    });
    const slider = createSlider(context, "flipper", { label: text("slider"), min: 200, max: 330 });
    root.append(field.canvas, slider.element);
    field.plot.dragX({
      grab(at, touch) {
        const p = pointsWith(store.get().flipper)[WHO];
        return field.plot.distanceX(at.x, p.x) <= (touch ? 30 : 16) ? { x: p.x } : null;
      },
      move: (_, x) => void store.set({ flipper: between(Math.round(x), 200, 330) }),
    });
    return () => {
      slider.update();
      field.plot.redraw();
    };
  },
  say({ store, t: text, locale }) {
    const { flipper } = store.get(), { centres, total } = divide(flipper), pair = pairs(locale);
    return text(alone(flipper) ? "alone" : "say", { a: pair(centres[0]), b: pair(centres[1]), total });
  },
  goals: { alone: ({ flipper }) => alone(flipper) },
});
