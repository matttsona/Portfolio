// One point at a time: who is inside the circle around it, and so what kind of point it is.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createKey } from "@/scripts/learn/kit/strip";
import { FEW } from "../../shapes";
import { nearOf } from "../../space";
import { createField, drawCircle, share, SQUARE } from "../../view";

export const LEAST = 4;
/** "core", "border" (inside the circle of a core point) or "alone". */
export function kinds(radius: number) {
  const near = nearOf(FEW, radius);
  return near.map((own) => (own.length >= LEAST ? "core" : own.some((j) => near[j].length >= LEAST) ? "border" : "alone"));
}

export default defineDemo({
  initial: { point: 3, radius: 1.2 },
  text: {
    it: { point: "Punto", slider: "Raggio", core: "centrale", border: "di bordo", alone: "isolato", say: "Nel cerchio del punto {point} i punti sono {n}, lui compreso. {why}", isCore: "Almeno 4: è un punto centrale.", isBorder: "Meno di 4, ma fra loro c’è un punto centrale: è di bordo.", isAlone: "Meno di 4, e nessuno di loro è centrale: è isolato." },
    en: { point: "Point", slider: "Radius", core: "core", border: "border", alone: "alone", say: "Inside the circle of point {point} there are {n} points, itself included. {why}", isCore: "At least 4: it is a core point.", isBorder: "Fewer than 4, but one of them is a core point: it is on the border.", isAlone: "Fewer than 4, and none of them is a core point: it is alone." },
  },
  mount(root, context) {
    const { store, t } = context;
    const { canvas, plot } = createField(context, { ...SQUARE, height: () => share(context, 270), paint(plot) {
      const { point, radius } = store.get(), kind = kinds(radius), of = (name: string) => FEW.filter((_, i) => kind[i] === name);
      drawCircle(plot, FEW[point - 1], radius);
      if (of("core").length) plot.points(of("core"), { shape: "disc", size: 10 });
      if (of("border").length) plot.points(of("border"), { shape: "ring", size: 10 });
      if (of("alone").length) plot.points(of("alone"), { shape: "cross", size: 7, quiet: true });
      plot.highlight(FEW[point - 1], 9);
    } });
    // A click on a point chooses it.
    canvas.addEventListener("click", (event) => {
      const at = plot.toData(event), far = FEW.map((p) => Math.hypot(p.x - at.x, p.y - at.y)), nearest = far.indexOf(Math.min(...far));
      if (far[nearest] < 0.8) store.set({ point: nearest + 1 });
    }, { signal: context.signal });
    const point = createSlider(context, "point", { label: t("point"), min: 1, max: FEW.length }), radius = createSlider(context, "radius", { label: t("slider"), min: 0.4, max: 3, step: 0.1 });
    root.append(canvas, createKey([{ mark: "disc", text: t("core"), strong: true }, { mark: "ring", text: t("border") }, { mark: "cross", text: t("alone") }]), point.element, radius.element);
    return () => {
      point.update();
      radius.update();
      plot.redraw();
    };
  },
  say({ store, t }) {
    const { point, radius } = store.get(), n = nearOf(FEW, radius)[point - 1].length, kind = kinds(radius)[point - 1];
    return t("say", { point, n, why: t(kind === "core" ? "isCore" : kind === "border" ? "isBorder" : "isAlone") });
  },
  goals: { border: ({ point, radius }) => kinds(radius)[point - 1] === "border" },
});
