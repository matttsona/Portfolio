// The same penguins written in three ways: the algorithm sees only the numbers, and the groups change.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { ALL, UNITS, type Unit } from "../../penguins";
import { agreement } from "../../shapes";
import { bestOf } from "../../starts";
import { createField, drawBorders, drawCentres, drawPoints, isWide, MANY, share, words } from "../../view";

const found = new Map<string, { groups: number[]; centres: { x: number; y: number }[] }>();
/** Three groups, the best of a hundred starts (in cm, twenty miss the best one); the centres back in mm, and in order of flipper. */
function divide(unit: string) {
  let known = found.get(unit);
  if (!known) {
    const { to, from } = UNITS[unit as Unit], best = bestOf(ALL.map(to), 3, 100), order = [0, 1, 2].sort((a, b) => best.centres[a].x - best.centres[b].x);
    found.set(unit, (known = { groups: best.groups.map((g) => order.indexOf(g)), centres: order.map((g) => from(best.centres[g])) }));
  }
  return known;
}

export default defineDemo({
  initial: { unit: "mm" },
  text: {
    it: { ...words.it, unit: "Il becco è scritto", mm: "In mm", cm: "In cm", scale: "Scala comune", say: "Nei tre gruppi ci sono {a}, {b} e {c} pinguini.", moved: "Rispetto ai millimetri, {n} pinguini su 342 cambiano gruppo." },
    en: { ...words.en, unit: "The bill is written", mm: "In mm", cm: "In cm", scale: "Common scale", say: "The three groups hold {a}, {b} and {c} penguins.", moved: "Compared with millimetres, {n} penguins out of 342 change group." },
  },
  mount(root, context) {
    const { store, t: text } = context;
    const field = createField(context, {
      box: MANY, height: () => share(context, isWide() ? 230 : 290, 220, 440),
      paint(field) {
        const { unit } = store.get(), { groups, centres } = divide(unit);
        drawPoints(field, ALL, groups, 6);
        drawBorders(field, centres, UNITS[unit as Unit]);
        drawCentres(field, centres);
      },
    });
    const unit = createChoice(context, "unit", { label: text("unit"), options: (["mm", "cm", "scale"] as const).map((value) => ({ value, text: text(value) })) });
    root.append(field.canvas, unit.element);
    return () => {
      unit.update();
      field.plot.redraw();
    };
  },
  say({ store, t: text }) {
    const { unit } = store.get(), { groups } = divide(unit), [a, b, c] = [0, 1, 2].map((g) => groups.filter((other) => other === g).length);
    return text("say", { a, b, c }) + (unit === "mm" ? "" : ` ${text("moved", { n: ALL.length - agreement(groups, divide("mm").groups) })}`);
  },
});
