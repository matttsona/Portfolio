// Looking for the deepest point of a sea floor one cannot see: only the depth here and on the two sides.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { DEEPEST, isPit, PLACES, SEA } from "../../samples";
import { createButton, element, isWide, row } from "../../view";

interface State {
  at: number;
  /** Which of the places the boat has been put down on. */
  place: number;
  seen: number[];
  open: boolean;
}
const LAST = SEA.length - 1;
const around = (at: number) => [at - 1, at, at + 1].filter((x) => x >= 0 && x <= LAST);
const sound = (seen: readonly number[], at: number) => [...new Set([...seen, ...around(at)])];

export default defineDemo({
  initial: { at: PLACES[0], place: 0, seen: around(PLACES[0]), open: false } as State,
  text: {
    it: {
      left: "← Vai a sinistra", right: "Vai a destra →", leftShort: "← Sinistra", rightShort: "Destra →", again: "Altro punto", open: "Scopri il fondale", close: "Copri il fondale", across: "metri dalla riva", down: "profondità, m",
      here: "Qui sotto ci sono {n} m.", sides: "A sinistra {a} m, a destra {b} m.", shore: "Di là c’è la riva: da questa parte ci sono {a} m.", pit: "Dai due lati è meno profondo.", count: "Punti misurati: {k} su {all}.",
      best: "È il punto più profondo di tutti.", not: "Il più profondo è di {n} m, da un’altra parte.",
    },
    en: {
      left: "← Go left", right: "Go right →", leftShort: "← Left", rightShort: "Right →", again: "Another place", open: "Uncover the sea floor", close: "Cover the sea floor", across: "metres from the shore", down: "depth, m",
      here: "Down here it is {n} m.", sides: "To the left {a} m, to the right {b} m.", shore: "Beyond is the shore: on this side it is {a} m.", pit: "On both sides it is shallower.", count: "Places measured: {k} out of {all}.",
      best: "It is the deepest place of all.", not: "The deepest is {n} m, somewhere else.",
    },
  },
  mount(root, context) {
    const { store, signal, t } = context, canvas = element("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const go = (step: number) => {
      const { at, seen } = store.get(), next = at + step;
      if (next >= 0 && next <= LAST) store.set({ at: next, seen: sound(seen, next) });
    };
    const left = createButton(context, t(isWide() ? "left" : "leftShort"), () => go(-1)), right = createButton(context, t(isWide() ? "right" : "rightShort"), () => go(1));
    const again = createButton(context, t("again"), () => {
      const place = (store.get().place + 1) % PLACES.length;
      store.set({ place, at: PLACES[place], seen: sound(store.get().seen, PLACES[place]) });
    });
    const open = createButton(context, t("open"), () => store.set({ open: !store.get().open }));
    const plot = createPlot(canvas, {
      x: { min: 0, max: LAST * 100, step: isWide() ? 500 : 1000, label: t("across") }, y: { min: -250, max: 12, step: 0 }, height: () => (isWide() ? 260 : 220), padding: { left: 8, right: 8, top: 26 },
      paint(plot) {
        const { at, seen, open } = store.get(), floor = SEA.map((depth, x) => ({ x: x * 100, y: -depth }));
        plot.axes();
        if (open) {
          for (const [x, depth] of SEA.entries()) plot.region({ x0: Math.max(0, x * 100 - 50), x1: Math.min(LAST * 100, x * 100 + 50), y0: -250, y1: -depth }, { level: 0.25 });
          plot.line(floor);
        }
        plot.line([{ x: 0, y: 0 }, { x: LAST * 100, y: 0 }], { thin: true });
        for (const x of seen) plot.line([{ x: x * 100, y: 0 }, floor[x]], { thin: true });
        plot.points(seen.filter((x) => x !== at).map((x) => floor[x]), { size: 6 });
        plot.line([{ x: at * 100, y: 0 }, floor[at]]);
        plot.points([floor[at]], { size: 11 });
        plot.points([{ x: at * 100, y: 5 }], { size: 12, shape: "square" });
        // (Under the deepest of the three marks: near the others it would cover them.)
        plot.text(String(SEA[at]), { x: at * 100, y: -Math.max(...around(at).map((x) => SEA[x])) }, { dy: 20 });
      },
    }, context);
    root.append(canvas, row("local-row", left, right, again, open));
    root.addEventListener("keydown", (event) => {
      if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && !event.altKey && !event.ctrlKey && !event.metaKey) go(event.key === "ArrowLeft" ? -1 : 1);
    }, { signal });
    return () => {
      const { at, open: shown } = store.get();
      left.setAttribute("aria-disabled", String(at === 0));
      right.setAttribute("aria-disabled", String(at === LAST));
      open.textContent = t(shown ? "close" : "open");
      plot.redraw();
    };
  },
  say({ store, t }) {
    const { at, seen, open } = store.get(), said = [t("here", { n: SEA[at] })];
    said.push(at === 0 || at === LAST ? t("shore", { a: SEA[at ? at - 1 : 1] }) : t("sides", { a: SEA[at - 1], b: SEA[at + 1] }));
    if (isPit(at)) said.push(t("pit"));
    if (open) said.push(at === DEEPEST ? t("best") : t("not", { n: SEA[DEEPEST] }));
    return [...said, t("count", { k: seen.length, all: SEA.length })].join(" ");
  },
  goals: { deepest: ({ at }) => at === DEEPEST },
});
