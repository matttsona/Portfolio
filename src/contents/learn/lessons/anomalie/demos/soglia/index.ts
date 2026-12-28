// Two thousand payments in the forest's order, and ten of them frauds: how many alarms to raise? The squares are known to
// us alone.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { alarmsAt, fraud, FRAUDS, MONTH, ODDEST, PAYMENTS } from "../../samples";
import { cafe, pointOf, tall } from "../../view";

const dots = MONTH.map(pointOf), MOST = 125;

export default defineDemo({
  initial: { alarms: 100 },
  text: {
    it: { x: "ora", y: "euro", alarms: "Allarmi", say: "{alarms} allarmi: {caught} frodi e {honest} pagamenti onesti. Precisione {precision}%, richiamo {recall}%, accuratezza {accuracy}%.", none: "Nessun allarme e nessuna frode trovata. Accuratezza {accuracy}%." },
    en: { x: "hour", y: "euros", alarms: "Alarms", say: "{alarms} alarms: {caught} frauds and {honest} honest payments. Precision {precision}%, recall {recall}%, accuracy {accuracy}%.", none: "No alarm, and no fraud found. Accuracy {accuracy}%." },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const { canvas, plot } = cafe(context, {
      labels: { x: t("x"), y: t("y") }, most: MOST, height: () => tall(context, 220, 200, 360),
      paint(plot) {
        plot.axes();
        plot.points(dots.slice(0, PAYMENTS - FRAUDS), { size: 2, packed: true, quiet: true });
        const alarms = ODDEST.slice(0, store.get().alarms);
        alarms.filter((i) => !fraud(i)).forEach((i) => plot.points([dots[i]], { shape: "ring", size: 8 }));
        plot.points(dots.filter((_, i) => fraud(i)), { shape: "square", size: 6 });
        alarms.filter(fraud).forEach((i) => plot.highlight(dots[i], 8));
      },
    });
    const slider = createSlider(context, "alarms", { label: t("alarms"), min: 0, max: ODDEST.length, show: (value) => number(value) });
    root.append(canvas, slider.element);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { alarms } = store.get(), { caught, honest, precision, recall, accuracy } = alarmsAt(alarms);
    return t(alarms ? "say" : "none", { alarms, caught, honest, precision: number(100 * precision, 1), recall: number(100 * recall, 1), accuracy: number(100 * accuracy, 1) });
  },
  goals: {
    nine({ alarms }) {
      const { caught, honest } = alarmsAt(alarms);
      return caught >= 9 && honest <= 3;
    },
  },
});
