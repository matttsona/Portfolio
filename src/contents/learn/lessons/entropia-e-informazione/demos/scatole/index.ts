// A coin in one of four boxes, and two ways of asking where it is: each box as wide as it is likely, as tall as the
// questions it takes. The area is the mean number of questions.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { BOXES, type BoxName, questions, type WayName, WAYS } from "../../samples";
import { createColumns, tall } from "../../view";

export default defineDemo({
  initial: { boxes: "equal", way: "halves" },
  text: {
    it: { boxes: "Scatole", equal: "Alla pari", unequal: "Diverse", way: "Domande", halves: "A metà", single: "Una alla volta", x: "probabilità, %", y: "domande", say: "Domande per arrivare ad A, B, C e D: {each}. In media ne servono {mean}." },
    en: { boxes: "Boxes", equal: "Equal", unequal: "Unequal", way: "Questions", halves: "By halves", single: "One at a time", x: "probability, %", y: "questions", say: "Questions to reach A, B, C and D: {each}. On average it takes {mean}." },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createColumns(context, {
      now: () => {
        const { boxes, way } = store.get();
        return BOXES[boxes as BoxName].map((share, i) => ({ wide: share / 8, high: WAYS[way as WayName][i], name: "ABCD"[i] }));
      },
      x: t("x"), y: () => ({ min: 0, max: 3.6, step: 1, label: t("y") }), lines: true, height: () => tall(context, 350, 190, 280),
    });
    const boxes = createChoice(context, "boxes", { label: t("boxes"), options: (["equal", "unequal"] as const).map((value) => ({ value, text: t(value) })) });
    const way = createChoice(context, "way", { label: t("way"), options: (["halves", "single"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(boxes.element, way.element, canvas);
    return () => {
      boxes.update();
      way.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { boxes, way } = store.get();
    return t("say", { each: WAYS[way as WayName].join(", "), mean: number(questions(boxes as BoxName, way as WayName), 2) });
  },
  goals: { less: ({ boxes, way }) => questions(boxes as BoxName, way as WayName) < 2 },
});
