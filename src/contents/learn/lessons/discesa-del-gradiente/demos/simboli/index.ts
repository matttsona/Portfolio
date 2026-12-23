// The signs of the formulas on the map: a point, its two slopes, and where one step takes it.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { errorOf, slopes, step, x, y } from "../../model";
import { beside, createMap, mapWords, share, writer } from "../../view";

export default defineDemo({
  initial: { a: 2, b: 32, rate: 0.04 },
  text: {
    it: { a: "Pendenza a", b: "Intercetta b", rate: "Tasso η", say: "∂S/∂a {slopeA}, ∂S/∂b {slopeB}. Nuova a = {a} − {rate} × {afterA} {newA}. Nuova b = {b} − {rate} × {afterB} {newB}. S scende da {from} a {to}.", up: "∂S/∂a {slopeA}, ∂S/∂b {slopeB}. Nuova a = {a} − {rate} × {afterA} {newA}. Nuova b = {b} − {rate} × {afterB} {newB}. S passa da {from} a {to}." },
    en: { a: "Slope a", b: "Intercept b", rate: "Rate η", say: "∂S/∂a {slopeA}, ∂S/∂b {slopeB}. New a = {a} − {rate} × {afterA} {newA}. New b = {b} − {rate} × {afterB} {newB}. S goes down from {from} to {to}.", up: "∂S/∂a {slopeA}, ∂S/∂b {slopeB}. New a = {a} − {rate} × {afterA} {newA}. New b = {b} − {rate} × {afterB} {newB}. S goes from {from} to {to}." },
  },
  mount(root, context) {
    const { store, t: text, locale } = context;
    const map = createMap(context, "scaled", () => share(context, 330, 1, 200, 380), ({ plot, within }) => {
      const { a, b, rate } = store.get(), { slopeA, slopeB } = slopes(x, y, a, b), next = { x: step(a, slopeA, rate), y: step(b, slopeB, rate) };
      within(() => {
        plot.line([{ x: a, y: b }, { x: next.x, y: b }], { symbol: "da" });
        plot.line([{ x: a, y: b }, { x: a, y: next.y }], { symbol: "db" });
        plot.line([{ x: next.x, y: b }, next, { x: a, y: next.y }], { dashed: true, thin: true });
        plot.line([{ x: a, y: b }, next], { symbol: "eta" });
        plot.points([next], { shape: "frame", size: 10, symbol: "next" });
        plot.points([{ x: a, y: b }], { size: 11, symbol: "now" });
      });
    }, { a: mapWords[locale].a, b: mapWords[locale].b });
    const knobs = [
      createSlider(context, "a", { label: text("a"), min: -4, max: 20, symbol: "now" }),
      createSlider(context, "b", { label: text("b"), min: -4, max: 40, symbol: "now" }),
      createSlider(context, "rate", { label: text("rate"), min: 0, max: 0.17, step: 0.01, symbol: "eta" }),
    ];
    root.append(map.canvas, beside("knobs", ...knobs.map(({ element }) => element)));
    return () => {
      map.plot.redraw();
      for (const knob of knobs) knob.update();
    };
  },
  say({ store, t: text, locale }) {
    const { a, b, rate } = store.get(), { slopeA, slopeB } = slopes(x, y, a, b), write = writer(locale), next = { a: step(a, slopeA, rate), b: step(b, slopeB, rate) };
    const from = errorOf(x, y, { a, b }), to = errorOf(x, y, next);
    return text(to < from ? "say" : "up", { slopeA: write.result(slopeA), slopeB: write.result(slopeB), a, b, rate, afterA: write.after(slopeA), afterB: write.after(slopeB), newA: write.result(next.a), newB: write.result(next.b), from: write.plain(from), to: write.plain(to) });
  },
});
