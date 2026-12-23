// A new penguin among twelve known ones: it is what most of its nearest are.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { nearest, vote } from "../../model";
import { TWELVE } from "../../penguins";
import { createField, createSpeciesKey, drawNew, drawPenguins, FEW, share, votes, words } from "../../view";

interface State {
  x: number;
  y: number;
  k: string;
}
const around = (p: { x: number; y: number }, k: number) => nearest(TWELVE, p, k).map(({ i }) => TWELVE[i]);
const answer = (p: { x: number; y: number }, k: number) => vote(around(p, k).map(({ species }) => species));
const between = (value: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(value)));

export default defineDemo({
  initial: { x: 200, y: 45, k: "3" },
  text: {
    it: { ...words.it, x: "Pinna, mm", yy: "Becco, mm", k: "Quanti vicini: k", one: "Il più vicino: {votes}. Risposta: {answer}.", say: "I {k} più vicini: {votes}. Risposta: {answer}." },
    en: { ...words.en, x: "Flipper, mm", yy: "Bill, mm", k: "How many neighbours: k", one: "The nearest: {votes}. Answer: {answer}.", say: "The {k} nearest: {votes}. Answer: {answer}." },
  },
  mount(root, context) {
    const { store, t, signal } = context;
    const { canvas, plot } = createField(context, {
      box: FEW, height: () => share(context, 330, 190),
      paint(plot) {
        const { x, y, k } = store.get();
        drawNew(plot, { x, y }, around({ x, y }, Number(k)));
        drawPenguins(plot, TWELVE, 10);
      },
    });
    const across = createSlider(context, "x", { label: t("x"), min: 182, max: 214 }), up = createSlider(context, "y", { label: t("yy"), min: 36, max: 54 });
    const k = createChoice(context, "k", { label: t("k"), options: ["1", "3", "5", "7"].map((value) => ({ value, text: value })) });
    root.append(canvas, createSpeciesKey(context), across.element, up.element, k.element);
    dragPoint(canvas, plot, {
      grab(at, touch) {
        const { x, y } = store.get(), wide = canvas.clientWidth / (FEW.x.max - FEW.x.min), tall = canvas.clientHeight / (FEW.y.max - FEW.y.min);
        return Math.hypot((x - at.x) * wide, (y - at.y) * tall) <= (touch ? 30 : 18) ? {} : null;
      },
      from: () => ({ x: store.get().x, y: store.get().y }),
      move: (_, to) => store.set({ x: between(to.x, 182, 214), y: between(to.y, 36, 54) }),
    }, signal);
    return () => {
      for (const control of [across, up, k]) control.update();
      plot.redraw();
    };
  },
  say(context) {
    const { x, y, k } = context.store.get(), labels = around({ x, y }, Number(k)).map(({ species }) => species);
    return context.t(k === "1" ? "one" : "say", { k, votes: votes(context, labels), answer: words[context.locale][vote(labels) as "A"] });
  },
  goals: { split: ({ x, y }: State) => answer({ x, y }, 1) !== answer({ x, y }, 5) },
});
