// The code's own demo: the pairs one by one, then the score.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { adjusted, pairs } from "../../model";
import { share } from "../../view";

type State = Readonly<{ a: number[]; b: number[] }>;
export type Step = { i: number; j: number; both: number; inA: number; inB: number; all: number };
export function* walk({ a, b }: State): Generator<Step> {
  const n = Math.min(a.length, b.length), now = { both: 0, inA: 0, inB: 0, all: 0 };
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const inA = Number(a[i] === a[j]), inB = Number(b[i] === b[j]);
    now.inA += inA;
    now.inB += inB;
    now.both += inA * inB;
    now.all++;
    yield { i, j, ...now };
  }
  yield { i: -1, j: -1, ...pairs([...a], [...b]) };
}

export default defineDemo({
  initial: { a: [1, 1, 1, 2, 2, 2], b: [1, 1, 2, 2, 3, 3] },
  text: {
    it: { together: "insieme", apart: "separati", say: "Punti {i} e {j}: {x} in a, {y} in b. Finora insieme in tutti e due {both}, in a {inA}, in b {inB}.", end: "Coppie {all}: insieme in tutti e due {both}, in a {inA}, in b {inB}. Per caso ne aspetti {chance}. Voto corretto: {score}." },
    en: { together: "together", apart: "apart", say: "Points {i} and {j}: {x} in a, {y} in b. So far together in both {both}, in a {inA}, in b {inB}.", end: "Pairs {all}: together in both {both}, in a {inA}, in b {inB}. By chance you expect {chance}. Adjusted score: {score}." },
  },
  steps: { run: walk, interval: 800 },
  mount(root, context) {
    const { store, stepper } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const size = () => Math.min(store.get().a.length, store.get().b.length);
    const plot = createPlot(canvas, {
      x: () => ({ min: 0, max: size() + 0.6, step: 0 }), y: { min: 0, max: 2.4, step: 0 }, height: () => share(context, 330, 120, 150), padding: { top: 8, bottom: 8, left: 8, right: 8 },
      paint(plot) {
        const { i, j } = stepper.current;
        [store.get().a, store.get().b].forEach((groups, row) => {
          const y = 1.7 - row;
          plot.text(row ? "b" : "a", { x: 0.15, y }, { align: "left", dy: 4 });
          if (i >= 0 && groups[i] === groups[j]) plot.line([{ x: i + 1, y: y + 0.42 }, { x: j + 1, y: y + 0.42 }]);
          for (let p = 0; p < size(); p++) plot.text(String(groups[p]), { x: p + 1, y }, { dy: 4 });
          for (const p of [i, j]) if (p >= 0) plot.highlight({ x: p + 1, y }, 12);
        });
      },
    }, context);
    root.append(canvas);
    return () => plot.redraw();
  },
  say({ store, stepper, t, number }) {
    const { a, b } = store.get(), { i, j, both, inA, inB, all } = stepper.current;
    if (i < 0) return t("end", { all, both, inA, inB, chance: number((inA * inB) / all), score: number(Number(adjusted([...a], [...b]).toFixed(2)) + 0) });
    return t("say", { i: i + 1, j: j + 1, x: t(a[i] === a[j] ? "together" : "apart"), y: t(b[i] === b[j] ? "together" : "apart"), both, inA, inB });
  },
});
