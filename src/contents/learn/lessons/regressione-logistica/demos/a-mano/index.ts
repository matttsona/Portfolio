// The reader lays the S over the real shares: where it is half way, and how steep.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { sigmoid } from "../../model";
import { groups } from "../../messages";
import { createCurve } from "../../view";

const share = (digits: number, half: number, steep: number) => sigmoid(steep * (digits - half));
/** How far the curve is from the squares, in points of a hundred, each square as much as the others. */
const distance = ({ half, steep }: { half: number; steep: number }) => (100 * groups.reduce((sum, { digits, share: real }) => sum + Math.abs(share(digits, half, steep) - real), 0)) / groups.length;

export default defineDemo({
  initial: { half: 15, steep: 0.2 },
  text: {
    it: { x: "cifre nel messaggio", y: "spam, %", half: "Punto a metà", steep: "Ripidità", say: "La curva arriva al 50% a {half} cifre. In media è lontana {far} punti dai quadrati." },
    en: { x: "digits in the message", y: "spam, %", half: "Half-way point", steep: "Steepness", say: "The curve reaches 50% at {half} digits. On average it is {far} points away from the squares." },
  },
  mount(root, context) {
    const { store, t } = context;
    const curve = createCurve(context, { x: t("x"), y: t("y"), height: () => Math.max(180, Math.min(300, context.room() - 270)), line: (digits) => share(digits, store.get().half, store.get().steep), at: () => store.get().half });
    const half = createSlider(context, "half", { label: t("half"), min: 0, max: 20, step: 0.5 }), steep = createSlider(context, "steep", { label: t("steep"), min: 0.1, max: 2, step: 0.1 });
    root.append(curve.canvas, half.element, steep.element);
    return () => {
      curve.plot.redraw();
      half.update();
      steep.update();
    };
  },
  say: ({ store, t, number }) => t("say", { half: store.get().half, far: number(distance(store.get()), 1) }),
  goals: { close: (state) => distance(state) < 6 },
});
