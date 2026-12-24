// A matrix moves every point of the plane: a letter and the two arrows its columns come from.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlane, pair } from "@/scripts/learn/kit/plane";
import { MOVES, type Move } from "../../films";
import { times } from "../../model";
import { tall } from "../../view";

/** An F: turned over or back to front, it shows. */
const LETTER = [[0, 0], [0, 2.5], [1.7, 2.5], [1.7, 2], [0.6, 2], [0.6, 1.5], [1.3, 1.5], [1.3, 1], [0.6, 1], [0.6, 0], [0, 0]];
const STILL = [[1, 0], [0, 1]];

export default defineDemo({
  initial: { move: "none" },
  text: {
    it: { x: "primo numero", y: "secondo numero", move: "Matrice", none: "Nessuna", stretch: "Allarga", turn: "Ruota", slant: "Inclina", flat: "Schiaccia", still: "La F prima di moltiplicare. Le due frecce sono (1; 0) e (0; 1).", say: "Righe della matrice: ({a}; {b}) e ({c}; {d}). La freccia (1; 0) va in ({a}; {c}), la freccia (0; 1) in ({b}; {d})." },
    en: { x: "first number", y: "second number", move: "Matrix", none: "None", stretch: "Stretch", turn: "Turn", slant: "Slant", flat: "Flatten", still: "The F before multiplying. The two arrows are (1, 0) and (0, 1).", say: "Rows of the matrix: ({a}, {b}) and ({c}, {d}). The arrow (1, 0) goes to ({a}, {c}), the arrow (0, 1) to ({b}, {d})." },
  },
  mount(root, context) {
    const { store, t, glide } = context;
    const target = () => (store.get().move === "none" ? STILL : MOVES[store.get().move as Move]);
    let shown = target().map((row) => [...row]), last = store.get().move;
    const plane = createPlane(context, {
      reach: 4.3, height: () => tall(context, 260), labels: { x: t("x"), y: t("y") },
      paint({ plot, arrow }) {
        const go = (point: number[]) => times(shown, point);
        if (last !== "none") plot.line(LETTER.map(pair), { thin: true });
        plot.line(LETTER.map((point) => pair(go(point))));
        arrow(go([1, 0]));
        arrow(go([0, 1]));
      },
    });
    const choice = createChoice(context, "move", { label: t("move"), options: (["none", "stretch", "turn", "slant", "flat"] as const).map((value) => ({ value, text: t(value) })) });
    choice.element.classList.add("moves");
    root.append(choice.element, plane.canvas);
    return () => {
      choice.update();
      const to = target(), from = shown.map((row) => [...row]), moved = last !== store.get().move;
      last = store.get().move;
      const draw = (progress: number) => {
        shown = to.map((row, i) => row.map((value, j) => from[i][j] + (value - from[i][j]) * progress));
        plane.plot.redraw();
      };
      if (moved) glide(draw);
      else draw(1);
    };
  },
  say({ store, t }) {
    const { move } = store.get();
    if (move === "none") return t("still");
    const [[a, b], [c, d]] = MOVES[move as Move];
    return t("say", { a, b, c, d });
  },
  goals: { flat: ({ move }) => move === "flat" },
});
