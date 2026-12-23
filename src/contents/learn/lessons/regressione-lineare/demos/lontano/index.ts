// A seventh day, of heavy rain, far from the others: how much it moves the line on its own.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { WET } from "../../days";
import { fitted, predict, x, y, type Line } from "../../model";
import { beside, between, createChart, daysOf, dragHandles, drawLine, drawSquare, share, words } from "../../view";

const without = fitted(x, y), days = daysOf({ x, y });
const lineWith = ({ px, py }: { px: number; py: number }): Line => fitted([...x, px], [...y, py]);

export default defineDemo({
  initial: { px: WET.x, py: WET.y, seventh: "out" },
  text: {
    it: {
      ...words.it, which: "Settimo giorno", out: "Lascialo fuori", in: "Mettilo nel conto", px: "I suoi gradi", py: "Le sue bici",
      say: "{who} la retta ha pendenza {a} e intercetta {b}. Per 18 gradi risponde {guess} mila bici.", six: "Con i sei giorni", seven: "Con il settimo giorno",
    },
    en: {
      ...words.en, which: "Seventh day", out: "Leave it out", in: "Count it in", px: "Its degrees", py: "Its bikes",
      say: "{who} the line has slope {a} and intercept {b}. For 18 degrees it answers {guess} thousand bikes.", six: "With the six days", seven: "With the seventh day",
    },
  },
  mount(root, context) {
    const { store, signal, t: text } = context;
    let shown = store.get().seventh === "in" ? lineWith(store.get()) : without, was = store.get().seventh;
    const chart = createChart(context, {
      height: () => share(context, 300, 1, 190, 380),
      paint(chart) {
        const { plot } = chart, { px, py, seventh } = store.get(), far = { x: px, y: py };
        if (seventh === "in") {
          for (const day of [...days, far]) drawSquare(chart, day, shown);
          drawLine(plot, without, { dashed: true, thin: true });
        }
        drawLine(plot, shown);
        plot.points(days, { size: 10 });
        plot.points([far], { shape: "triangle", size: 13, quiet: seventh === "out" });
        plot.highlight(far, 12);
      },
    });
    const choice = createChoice(context, "seventh", { label: text("which"), options: [{ value: "out", text: text("out") }, { value: "in", text: text("in") }] });
    const across = createSlider(context, "px", { label: text("px"), min: -10, max: 27 }), up = createSlider(context, "py", { label: text("py"), min: 0, max: 40 });
    root.append(chart.canvas, choice.element, beside("knobs", across.element, up.element));
    dragHandles(chart, () => ({ far: { x: store.get().px, y: store.get().py } }), (_, to) => store.set({ px: between(Math.round(to.x), -10, 27), py: between(Math.round(to.y), 0, 40), seventh: "in" }), signal);
    return () => {
      const state = store.get(), to = state.seventh === "in" ? lineWith(state) : without, from = shown, turned = state.seventh !== was;
      was = state.seventh;
      choice.update();
      across.update();
      up.update();
      const draw = (progress: number) => {
        shown = progress === 1 ? to : { a: from.a + (to.a - from.a) * progress, b: from.b + (to.b - from.b) * progress };
        chart.plot.redraw();
      };
      if (turned) context.glide(draw);
      else draw(1);
    };
  },
  say({ store, t: text }) {
    const state = store.get(), into = state.seventh === "in", { a, b } = into ? lineWith(state) : without;
    return text("say", { who: text(into ? "seven" : "six"), a, b, guess: predict(18, a, b) });
  },
  goals: { flat: (state) => state.seventh === "in" && lineWith(state).a < 0.3 },
});
