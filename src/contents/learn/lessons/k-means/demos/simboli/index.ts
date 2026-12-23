// The signs of the formulas, each on the thing it stands for.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { nearest, squared, settle, START, total, twelve } from "../../model";
import { beside, createField, drawCentres, drawPoints, drawThreads, FEW, isWide, share, words } from "../../view";

const PLACES: Record<string, { x: number; y: number }[]> = { start: START, end: settle(twelve, START).centres };
const of = ({ i, when }: Readonly<{ i: number; when: string }>) => {
  const centres = PLACES[when], groups = twelve.map((p) => nearest(p, centres));
  return { centres, groups, p: twelve[i - 1], g: groups[i - 1] };
};

export default defineDemo({
  initial: { i: 3, when: "end" },
  text: {
    it: { ...words.it, point: "Punto i", when: "Centri", start: "Alla partenza", end: "Alla fine", say: "i = {i}: p è ({x}; {y}) e g = {g}. Il centro c di quel gruppo è ({cx}; {cy}): ‖p − c‖² = {dx}² + {dy}² {=square}. In quel gruppo n = {n}. T = {total}." },
    en: { ...words.en, point: "Point i", when: "Centres", start: "At the start", end: "At the end", say: "i = {i}: p is ({x}, {y}) and g = {g}. The centre c of that group is ({cx}, {cy}): ‖p − c‖² = {dx}² + {dy}² {=square}. In that group n = {n}. T = {total}." },
  },
  mount(root, context) {
    const { store, t: text } = context;
    const field = createField(context, {
      box: FEW, equal: true, height: () => share(context, isWide() ? 330 : 390, 190, 380),
      paint(field) {
        const { centres, groups, p, g } = of(store.get()), { plot } = field, c = centres[g];
        drawThreads(field, twelve, groups, centres, "T");
        // The two differences, and the straight line between the two points.
        plot.line([p, { x: c.x, y: p.y }, c], { dashed: true, thin: true, symbol: "d" });
        plot.line([p, c], { symbol: "d" });
        drawPoints(field, twelve, groups, 10);
        plot.points(twelve.filter((_, j) => groups[j] === g), { shape: g ? "triangle" : "disc", size: 10, symbol: "g" });
        plot.points([p], { shape: g ? "triangle" : "disc", size: 13, symbol: "p" });
        plot.points(centres, { size: 22, symbol: "c" });
        drawCentres(field, centres);
        plot.text("p", { x: p.x, y: p.y }, { dy: p.y > c.y ? -12 : 20, symbol: "p" });
        plot.text("c", { x: c.x, y: c.y }, { dy: p.y > c.y ? 26 : -18, symbol: "c" });
      },
    });
    const point = createSlider(context, "i", { label: text("point"), min: 1, max: twelve.length, symbol: "i" });
    const when = createChoice(context, "when", { label: text("when"), options: [{ value: "start", text: text("start") }, { value: "end", text: text("end") }] });
    root.append(field.canvas, beside("knobs", point.element, when.element));
    return () => {
      point.update();
      when.update();
      field.plot.redraw();
    };
  },
  say({ store, t: text }) {
    const { centres, groups, p, g } = of(store.get()), c = centres[g];
    return text("say", { i: store.get().i, x: p.x, y: p.y, g: g + 1, cx: c.x, cy: c.y, dx: Math.abs(p.x - c.x), dy: Math.abs(p.y - c.y), square: squared(p, c), n: groups.filter((other) => other === g).length, total: total(twelve, groups, centres) });
  },
});
