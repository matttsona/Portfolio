// The two numbers of a line: where it starts, at 0 degrees, and how much it goes up at each degree.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { predict } from "../../model";
import { beside, createChart, drawLine, share, words } from "../../view";

export default defineDemo({
  initial: { a: 0.8, b: 10, x: 12 },
  text: {
    it: { ...words.it, day: "Temperatura x", say: "Si parte da {b} mila bici a 0 gradi. Poi {x} gradi da {a}: {x} × {a} {=climb}. In tutto {b} {sign} {size} {=answer} mila bici." },
    en: { ...words.en, day: "Temperature x", say: "Start from {b} thousand bikes at 0 degrees. Then {x} degrees of {a}: {x} × {a} {=climb}. In all {b} {sign} {size} {=answer} thousand bikes." },
  },
  mount(root, context) {
    const { store, t: text, number } = context;
    const chart = createChart(context, {
      height: () => share(context, 300),
      paint({ plot }) {
        const { a, b, x } = store.get(), at = (v: number) => ({ x: v, y: predict(v, a, b) });
        // One stair for each degree.
        const stairs = [at(0)];
        for (let v = 0; v < x; v++) stairs.push({ x: v + 1, y: at(v).y }, at(v + 1));
        plot.line([{ x: 0, y: 0 }, { x: 0, y: 40 }], { thin: true });
        drawLine(plot, { a, b });
        if (stairs.length > 1) plot.line(stairs, { thin: true });
        plot.line([{ x: 0, y: 0 }, { x: 0, y: b }], {});
        plot.points([{ x: 0, y: b }], { shape: "square", size: 10 });
        plot.text(`b = ${number(b)}`, { x: 0, y: b }, { align: "right", dy: -8 });
        plot.points([at(x)], { size: 11 });
        plot.highlight(at(x), 11);
        plot.text(number(at(x).y), at(x), { dy: -18 });
      },
    });
    const knobs = [
      createSlider(context, "a", { label: text("slope"), min: -1, max: 2, step: 0.1 }),
      createSlider(context, "b", { label: text("intercept"), min: 0, max: 30 }),
      createSlider(context, "x", { label: text("day"), min: 0, max: 25 }),
    ];
    root.append(chart.canvas, beside("knobs", ...knobs.map(({ element }) => element)));
    return () => {
      for (const knob of knobs) knob.update();
      chart.plot.redraw();
    };
  },
  say({ store, t: text, number }) {
    const { a, b, x } = store.get(), climb = Number((a * x).toFixed(6));
    return text("say", { a, b, x, climb, sign: climb < 0 ? "−" : "+", size: number(Math.abs(climb)), answer: Number((b + climb).toFixed(6)) });
  },
  goals: { city: ({ a, b }) => Math.abs(a - 0.5) < 1e-6 && b === 4 },
});
