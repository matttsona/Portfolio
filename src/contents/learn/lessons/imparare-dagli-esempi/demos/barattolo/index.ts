// A jar nobody can open: handful after handful, the share of full balls in each piles up around the hidden one.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createKey } from "@/scripts/learn/kit/strip";
import { HANDFULS, handfuls, type Jar, share, SIZES } from "../../samples";
import { createCanvas, createMarks, pileOf, tall } from "../../view";

const PADDING = { top: 8, right: 14, bottom: 38, left: 14 };
const drawn = new Map<string, boolean[][]>();
const handfulsOf = ({ size, jar }: { size: string; jar: string }) => {
  const known = drawn.get(size + jar) ?? handfuls(Number(size), jar as Jar);
  drawn.set(size + jar, known);
  return known;
};

export default defineDemo({
  initial: { size: "10", jar: "small" },
  text: {
    it: {
      size: "Palline per manciata", jar: "Palline nel barattolo", small: "10 mila", huge: "1 miliardo", full: "piena: sbaglia", hollow: "vuota: indovina", x: "palline piene nella manciata, %",
      one: "piena", many: "piene", first: "Manciata 1: {full} {balls} su {size}, {share}%.", say: "Manciata {i}: {full} {balls} su {size}, {share}%. Le {i} manciate vanno da {low}% a {high}%.",
    },
    en: {
      size: "Balls per handful", jar: "Balls in the jar", small: "10 thousand", huge: "1 billion", full: "full: wrong", hollow: "hollow: right", x: "full balls in the handful, %",
      one: "full", many: "full", first: "Handful 1: {full} {balls} out of {size}, {share}%.", say: "Handful {i}: {full} {balls} out of {size}, {share}%. The {i} handfuls go from {low}% to {high}%.",
    },
  },
  steps: {
    *run() {
      for (const shown of [1, 2, 3, 5, 10, 20, 50, HANDFULS]) yield shown;
    },
    inputs: [],
    interval: 1100,
  },
  mount(root, context) {
    const { store, stepper, t } = context, now = () => handfulsOf(store.get())[stepper.current - 1];
    const key = createKey([{ mark: "disc", text: t("full"), strong: true }, { mark: "ring", text: t("hollow") }]);
    const marks = createMarks(context, { key, high: 72, count: () => now().length, full: (i) => now()[i] });
    const { canvas, plot } = createCanvas(context, {
      x: { min: 0, max: 100, step: 25, label: t("x") }, y: () => ({ min: 0, max: piled().top, step: 0 }), padding: PADDING, height: () => tall(context, 400, 150, 230),
      paint(plot) {
        const { size, rows } = piled(), points = rows.map((row, i) => ({ x: 100 * share(handfulsOf(store.get())[i]), y: row + 0.5 }));
        plot.axes();
        plot.points(points, { size: size - 1, packed: true });
        plot.highlight(points.at(-1)!, size / 2 + 3);
      },
    });
    const piled = () => {
      const all = handfulsOf(store.get()).map((balls) => 100 * share(balls));
      return pileOf(all.slice(0, stepper.current), all, canvas.clientWidth - PADDING.left - PADDING.right, canvas.clientHeight - PADDING.top - PADDING.bottom);
    };
    const choices = [
      createChoice(context, "size", { label: t("size"), options: SIZES.map((size) => ({ value: String(size), text: String(size) })) }),
      createChoice(context, "jar", { label: t("jar"), options: (["small", "huge"] as const).map((value) => ({ value, text: t(value) })) }),
    ];
    root.append(...choices.map(({ element }) => element), key, marks.canvas, canvas);
    return () => {
      for (const choice of choices) choice.update();
      marks.plot.redraw();
      plot.redraw();
    };
  },
  say({ store, stepper, t, number }) {
    const { size } = store.get(), i = stepper.current, shares = handfulsOf(store.get()).slice(0, i).map((balls) => 100 * share(balls)), full = Math.round((shares[i - 1] * Number(size)) / 100);
    const values = { i, full, balls: t(full === 1 ? "one" : "many"), size, share: number(shares[i - 1], 1) };
    return i === 1 ? t("first", values) : t("say", { ...values, low: number(Math.min(...shares), 1), high: number(Math.max(...shares), 1) });
  },
});
