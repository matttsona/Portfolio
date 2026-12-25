// The reader's own sample: how many cases, how many wrong, and where the error on all the others can be.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { between, margin, n, risk, rules, wrong } from "../../model";
import { createCanvas, createMarks } from "../../view";

export default defineDemo({
  initial: { n, wrong, rules, risk },
  accepts: ({ n, wrong }) => wrong <= n,
  text: {
    it: { x: "errori, %", say: "Errore visto: {seen}%. Margine: {gap} punti. L’errore vero sta fra {from}% e {to}%, per almeno {sure} campioni su 100.", none: "Il margine copre tutto: questi esempi non dicono niente." },
    en: { x: "errors, %", say: "Error seen: {seen}%. Margin: {gap} points. The true error is between {from}% and {to}%, for at least {sure} samples in 100.", none: "The margin covers everything: these examples say nothing." },
  },
  mount(root, context) {
    const { store, t, number } = context;
    const marks = createMarks(context, { high: 84, count: () => store.get().n, full: (i) => i < store.get().wrong });
    const { canvas, plot } = createCanvas(context, {
      x: { min: 0, max: 100, step: 25, label: t("x") }, y: { min: 0, max: 2, step: 0 }, padding: { top: 4, right: 22, bottom: 38, left: 22 }, height: () => 104,
      paint(plot) {
        const { n, wrong, rules, risk } = store.get(), { from, to } = between(wrong, n, rules, risk);
        plot.axes();
        plot.region({ x0: 100 * from, x1: 100 * to, y0: 0.35, y1: 1 }, { level: 0.25 });
        plot.line([{ x: 100 * from, y: 0.35 }, { x: 100 * to, y: 0.35 }, { x: 100 * to, y: 1 }, { x: 100 * from, y: 1 }, { x: 100 * from, y: 0.35 }], { thin: true });
        plot.points([{ x: (100 * wrong) / n, y: 0.675 }], { size: 11 });
        for (const x of [from, to]) plot.text(`${number(100 * x, 1)}%`, { x: 100 * x, y: 1 }, { dy: -8 });
      },
    });
    root.append(marks.canvas, canvas);
    return () => {
      marks.plot.redraw();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const { n, wrong, rules, risk } = store.get(), { from, to } = between(wrong, n, rules, risk);
    const said = t("say", { seen: number((100 * wrong) / n, 1), gap: number(100 * margin(n, rules, risk), 1), from: number(100 * from, 1), to: number(100 * to, 1), sure: number(100 * (1 - risk), 2) });
    return from === 0 && to === 1 ? `${said} ${t("none")}` : said;
  },
});
