// Two centres moved by hand among the twelve penguins: each penguin goes to the nearer one.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { nearest, total, twelve, type Point } from "../../model";
import { beside, between, createField, drawCentres, drawPoints, drawThreads, element, FEW, isWide, share, words } from "../../view";

interface State {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}
const centresOf = ({ x1, y1, x2, y2 }: Readonly<State>): Point[] => [{ x: x1, y: y1 }, { x: x2, y: y2 }];
const groupsOf = (state: Readonly<State>) => twelve.map((p) => nearest(p, centresOf(state)));
const totalOf = (state: Readonly<State>) => total(twelve, groupsOf(state), centresOf(state));

export default defineDemo({
  initial: { x1: 200, y1: 52, x2: 212, y2: 36 },
  text: {
    it: { ...words.it, x1: "Pinna 1", y1: "Becco 1", x2: "Pinna 2", y2: "Becco 2", say: "Il centro 1 ha {a} pinguini, il centro 2 ne ha {b}. Il totale dei quadrati è {total}." },
    en: { ...words.en, x1: "Flipper 1", y1: "Bill 1", x2: "Flipper 2", y2: "Bill 2", say: "Centre 1 has {a} penguins, centre 2 has {b}. The total of the squares is {total}." },
  },
  mount(root, context) {
    const { store, signal, t: text } = context;
    const field = createField(context, {
      box: FEW, equal: true, height: () => share(context, isWide() ? 320 : 380, 190, 400),
      paint(field) {
        const centres = centresOf(store.get()), groups = groupsOf(store.get());
        drawThreads(field, twelve, groups, centres);
        drawPoints(field, twelve, groups, 11);
        drawCentres(field, centres);
      },
    });
    const knobs = (["x1", "y1", "x2", "y2"] as const).map((key) => createSlider(context, key, { label: text(key), min: key[0] === "x" ? 180 : 32, max: key[0] === "x" ? 234 : 58 }));
    const figures = element("p", "figures"), sum = element("span", "total");
    figures.append(sum);
    root.append(field.canvas, figures, beside("knobs", ...knobs.map(({ element }) => element)));
    dragPoint(field.canvas, field.plot, {
      grab(at, touch) {
        const unit = field.unit(), gaps = centresOf(store.get()).map((c) => Math.hypot((c.x - at.x) * unit.x, (c.y - at.y) * unit.y)), near = gaps[0] <= gaps[1] ? 0 : 1;
        return gaps[near] <= (touch ? 30 : 18) ? { g: near } : null;
      },
      from: ({ g }) => centresOf(store.get())[g],
      move({ g }, to) {
        const x = between(Math.round(to.x), 180, 234), y = between(Math.round(to.y), 32, 58);
        store.set(g ? { x2: x, y2: y } : { x1: x, y1: y });
      },
    }, signal);
    return () => {
      for (const knob of knobs) knob.update();
      sum.textContent = text("total", { total: totalOf(store.get()) });
      field.plot.redraw();
    };
  },
  say({ store, t: text }) {
    const groups = groupsOf(store.get()), a = groups.filter((g) => g === 0).length;
    return text("say", { a, b: groups.length - a, total: totalOf(store.get()) });
  },
  goals: { low: (state) => totalOf(state) < 450 },
});
