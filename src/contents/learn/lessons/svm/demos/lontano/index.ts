// A ninth point goes far away, on the right side and on the wrong one: what the two borders do.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { pair } from "@/scripts/learn/kit/plane";
import { type Cases, EIGHT, hinge, logistic, mistakes, ninth, scoreOf, softly, widest } from "../../samples";
import { createStreet, groups, rule, tall } from "../../view";

const REACH = 7.4, FAR = 8;
/** The two borders with the point X at `far` from the first border: the same brake, 1, for both. */
const results = Array.from({ length: 2 * FAR + 1 }, (_, i) => {
  const cases: Cases = { x: [...EIGHT.x, ninth(i - FAR)], y: [...EIGHT.y, 1] };
  return { cases, svm: widest(cases, 1), curve: logistic(cases, 1) };
});
const at = (far: number) => results[far + FAR];

export default defineDemo({
  initial: { far: 4 },
  text: {
    it: {
      x: "x₁", y: "x₂", far: "Dove sta X", say: "X paga {hinge} nella SVM e {soft} nella logistica. {wrong}", none: "Sugli otto punti nessuno dei due confini sbaglia.",
      some: "Sugli otto punti la SVM non sbaglia, la logistica sbaglia {n} volta.",
    },
    en: {
      x: "x₁", y: "x₂", far: "Where X is", say: "X pays {hinge} in the SVM and {soft} in the logistic. {wrong}", none: "On the eight points neither border makes a mistake.",
      some: "On the eight points the SVM makes no mistake, the logistic makes {n}.",
    },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const plane = createStreet(context, {
      reach: REACH, edges: 0, labels: { x: t("x"), y: t("y") }, height: () => tall(context, 220), border: () => at(store.get().far).svm,
      paint({ plot }, window) {
        const { far } = store.get();
        rule(plot, at(far).curve, window, { edges: 0, dashed: true });
        groups(plot, EIGHT, 10);
        plot.points([pair(ninth(far))], { shape: "square", size: 12 });
        plot.text("X", pair(ninth(far)), { dy: -11 });
      },
    });
    const slider = createSlider(context, "far", { label: t("far"), min: -FAR, max: FAR, show: (value) => number(value, 0) });
    root.append(plane.canvas, slider.element);
    return () => {
      slider.update();
      plane.plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { far } = store.get(), { svm, curve } = at(far), x = ninth(far), wrong = mistakes(curve, EIGHT);
    return t("say", { hinge: number(hinge(scoreOf(svm, x)), 2), soft: number(softly(scoreOf(curve, x)), 3), wrong: wrong ? t("some", { n: wrong }) : t("none") });
  },
  goals: { pulled: ({ far }) => mistakes(at(far).curve, EIGHT) > 0 },
});
