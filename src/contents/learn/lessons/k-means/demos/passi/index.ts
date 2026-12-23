// The algorithm on the twelve penguins, with every distance and every mean written out.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { squared, START, twelve, type Point } from "../../model";
import { createField, createTable, drawCentres, drawPoints, drawThreads, drawWay, element, FEW, isWide, pairs, share, words, writer } from "../../view";
import { walk } from "../../walk";

/** Two penguins of the same side, as a draw may give them; or one from each side. */
const STARTS: Record<string, Point[]> = { near: START, apart: [twelve[2], twelve[9]] };

export default defineDemo({
  initial: { start: "near" },
  text: {
    it: {
      ...words.it, start: "Partenza", near: "Vicini", apart: "Lontani", flip: "pinna", beak: "becco", one: "dal centro 1", two: "dal centro 2", group: "gruppo", rounds: "I totali, giro per giro", round: "giro", half: "mossa", assign: "assegna", move: "sposta", sum: "totale",
      begin: "I due centri partono da due pinguini: ({a}) e ({b}). Nessuno ha ancora un gruppo.",
      point: "Pinguino ({p}). Dal centro 1: ({px} − {ax})² + ({py} − {ay})² {=da}. Dal centro 2: ({px} − {bx})² + ({py} − {by})² {=db}. Va nel gruppo {g}.",
      again: "Giro {round}: ogni pinguino rifà il confronto. Cambia gruppo: {who}. Il totale scende a {total}.",
      many: "Giro {round}: ogni pinguino rifà il confronto. Cambiano gruppo: {who}. Il totale scende a {total}.",
      centre: "Il centro {g} va alla media del suo gruppo. Pinna: {sx} / {n} {=x}. Becco: {sy} / {n} {=y}. Ora il totale è {total}.",
      end: "Giro {round}: nessuno cambia gruppo. Le medie resterebbero le stesse, quindi l’algoritmo si ferma. Totale {total}.",
    },
    en: {
      ...words.en, start: "Start", near: "Close", apart: "Apart", flip: "flipper", beak: "bill", one: "from centre 1", two: "from centre 2", group: "group", rounds: "The totals, round by round", round: "round", half: "move", assign: "assign", move: "shift", sum: "total",
      begin: "The two centres start on two penguins: ({a}) and ({b}). Nobody has a group yet.",
      point: "Penguin ({p}). From centre 1: ({px} − {ax})² + ({py} − {ay})² {=da}. From centre 2: ({px} − {bx})² + ({py} − {by})² {=db}. It joins group {g}.",
      again: "Round {round}: every penguin compares again. One changes group: {who}. The total goes down to {total}.",
      many: "Round {round}: every penguin compares again. These change group: {who}. The total goes down to {total}.",
      centre: "Centre {g} goes to the mean of its group. Flipper: {sx} / {n} {=x}. Bill: {sy} / {n} {=y}. The total is now {total}.",
      end: "Round {round}: nobody changes group. The means would stay the same, so the algorithm stops. Total {total}.",
    },
  },
  steps: { run: ({ start }) => walk(twelve, STARTS[start]), interval: 2200 },
  mount(root, context) {
    const { stepper, t: text, locale } = context, write = writer(locale);
    let grown = 1, before = stepper.index;
    const centresNow = () => {
      const { centres, kind, i } = stepper.current, old = stepper.at(stepper.index - 1);
      if (kind !== "centre" || !old || grown === 1) return centres;
      return centres.map((c, g) => (g === i ? { x: old.centres[g].x + (c.x - old.centres[g].x) * grown, y: old.centres[g].y + (c.y - old.centres[g].y) * grown } : c));
    };
    const field = createField(context, {
      box: FEW, equal: true, height: () => share(context, isWide() ? 290 : 350, 190, 400),
      paint(field) {
        const { kind, i, groups } = stepper.current, centres = centresNow();
        const past = Array.from({ length: stepper.index }, (_, s) => stepper.at(s)!).filter((step, s) => s === 0 || step.kind === "centre").map((step) => step.centres);
        drawWay(field, [...past, centres]);
        if (kind === "point") for (const centre of centres) field.plot.line([twelve[i], centre], { dashed: centre !== centres[groups[i]] });
        else drawThreads(field, twelve, groups, centres);
        drawPoints(field, twelve, groups, 11);
        if (kind === "point") field.plot.highlight(twelve[i], 11);
        if (kind === "assign") for (const j of stepper.current.changed) field.plot.highlight(twelve[j], 11);
        drawCentres(field, centres);
      },
    });
    const figures = element("p", "figures"), sum = element("span", "total");
    figures.append(sum);
    const start = createChoice(context, "start", { label: text("start"), options: [{ value: "near", text: text("near") }, { value: "apart", text: text("apart") }] });
    const table = createTable([text("flip"), text("beak"), text("one"), text("two"), text("group")], text("table"));
    const totals = createTable([text("round"), text("half"), text("sum")], text("rounds"));
    root.append(field.canvas, figures, start.element);
    context.more.append(table.element, totals.element);
    return () => {
      const { kind, i, groups, from, total } = stepper.current, now = stepper.index;
      start.update();
      sum.textContent = text("total", { total });
      table.update(twelve.map((p, j) => [write(p.x), write(p.y), ...(groups[j] < 0 ? ["", "", ""] : [...from.map((c) => write(squared(p, c))), String(groups[j] + 1)])]), kind === "point" ? i : undefined);
      // (A half is over at its last step: the twelfth penguin, the second centre.)
      const halves = Array.from({ length: now + 1 }, (_, s) => stepper.at(s)!).filter((step) => step.kind === "assign" || step.kind === "end" || (step.kind === "point" && step.i === twelve.length - 1) || (step.kind === "centre" && step.i === 1));
      totals.update(halves.map((step) => [String(step.round), text(step.kind === "centre" ? "move" : "assign"), write(step.total)]), halves.length - 1);
      const came = now === before + 1 && kind === "centre";
      before = now;
      if (!came) {
        grown = 1;
        return field.plot.redraw();
      }
      context.glide((progress) => {
        grown = progress;
        field.plot.redraw();
      });
    };
  },
  say({ stepper, t: text, locale }) {
    const { kind, i, round, groups, centres, from, total, changed } = stepper.current;
    const pair = pairs(locale);
    if (kind === "start") return text("begin", { a: pair(centres[0]), b: pair(centres[1]) });
    if (kind === "end") return text("end", { round, total });
    if (kind === "assign") return text(changed.length === 1 ? "again" : "many", { round, total, who: changed.map((j) => `(${pair(twelve[j])})`).join(", ") });
    if (kind === "point") {
      const p = twelve[i], [a, b] = from;
      return text("point", { p: pair(p), px: p.x, py: p.y, ax: a.x, ay: a.y, bx: b.x, by: b.y, da: squared(p, a), db: squared(p, b), g: groups[i] + 1 });
    }
    const own = twelve.filter((_, j) => groups[j] === i), sum = (values: number[]) => values.reduce((all, v) => all + v, 0);
    return text("centre", { g: i + 1, n: own.length, sx: sum(own.map(({ x }) => x)), sy: sum(own.map(({ y }) => y)), x: centres[i].x, y: centres[i].y, total });
  },
});
