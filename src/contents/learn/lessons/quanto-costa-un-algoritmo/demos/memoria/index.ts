// The table of all the distances as a square, n by n, drawn to the same scale as the memory of a laptop.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { COLUMNS, distances, LAPTOP } from "../../samples";
import { big, bytesOf, tall } from "../../view";

const POINTS = [1000, 2000, 5000, 10_000, 20_000, 30_000, 40_000, 50_000, 60_000, 70_000, 80_000, 100_000, 150_000, 200_000];
const PAD = { top: 8, right: 8, bottom: 8, left: 8 };
const weight = ({ size, bytes, pairs }: { size: number; bytes: string; pairs: string }) => distances(POINTS[size], pairs) * Number(bytes);

export default defineDemo({
  initial: { size: POINTS.indexOf(10_000), bytes: "8", pairs: "all" },
  text: {
    it: {
      size: "Punti (n)", bytes: "Byte per numero", pairs: "Distanze", all: "Tutte", once: "Ogni coppia una volta", laptop: "16 GB", square: "distanze",
      fits: "{n} punti. La tabella dei dati, con {columns} colonne: {data}. Le distanze: {count} numeri, {weight}. In 16 GB ci stanno.",
      not: "{n} punti. La tabella dei dati, con {columns} colonne: {data}. Le distanze: {count} numeri, {weight}. In 16 GB non ci stanno.",
    },
    en: {
      size: "Points (n)", bytes: "Bytes per number", pairs: "Distances", all: "All", once: "Each pair once", laptop: "16 GB", square: "distances",
      fits: "{n} points. The table of the data, with {columns} columns: {data}. The distances: {count} numbers, {weight}. They fit in 16 GB.",
      not: "{n} points. The table of the data, with {columns} columns: {data}. The distances: {count} numbers, {weight}. They do not fit in 16 GB.",
    },
  },
  mount(root, context) {
    const { store, t, locale } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    /** The sides of the two squares, in numbers: the laptop holds so many by so many. */
    const now = () => {
      const { size, bytes, pairs } = store.get(), n = POINTS[size], laptop = Math.sqrt(LAPTOP / Number(bytes));
      return { n, pairs, laptop, side: Math.max(n, laptop) };
    };
    const plot = createPlot(canvas, {
      // (The same unit across and down, whatever the canvas's shape.)
      x: () => ({ min: 0, max: (now().side * (canvas.clientWidth - PAD.left - PAD.right)) / (canvas.clientHeight - PAD.top - PAD.bottom), step: 0 }),
      y: () => ({ min: 0, max: now().side, step: 0 }),
      padding: PAD, height: (width) => Math.min(width, tall(context, 420, 180, 280)),
      paint(plot) {
        const { n, pairs, laptop, side } = now(), corner = (at: number) => [{ x: 0, y: 0 }, { x: 0, y: at }, { x: at, y: at }, { x: at, y: 0 }, { x: 0, y: 0 }];
        if (pairs === "all") {
          plot.region({ x0: 0, x1: n, y0: 0, y1: n }, { level: 0.25 });
          plot.line(corner(n));
        } else {
          const step = n / 64;
          for (let x = 0; x < n; x += step) plot.region({ x0: x, x1: x + step, y0: 0, y1: n - x - step / 2 }, { level: 0.25 });
          plot.line([{ x: 0, y: 0 }, { x: 0, y: n }, { x: n, y: 0 }, { x: 0, y: 0 }]);
        }
        plot.line(corner(laptop), { dashed: true });
        plot.text(t("laptop"), { x: laptop, y: laptop }, { align: "right", dy: 18 });
        if (n > 0.45 * side) plot.text(`${big(n, locale)} × ${big(n, locale)}`, { x: 0, y: 0 }, { align: "left", dy: -8 });
      },
    }, context);
    const size = createSlider(context, "size", { label: t("size"), min: 0, max: POINTS.length - 1, show: (i) => big(POINTS[i], locale) });
    const bytes = createChoice(context, "bytes", { label: t("bytes"), options: ["8", "4"].map((value) => ({ value, text: value })) });
    const pairs = createChoice(context, "pairs", { label: t("pairs"), options: (["all", "once"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(size.element, bytes.element, pairs.element, canvas);
    return () => {
      for (const control of [size, bytes, pairs]) control.update();
      plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const state = store.get(), n = POINTS[state.size], all = weight(state);
    return t(all <= LAPTOP ? "fits" : "not", { n: big(n, locale), columns: COLUMNS, data: bytesOf(n * COLUMNS * Number(state.bytes), locale), count: big(distances(n, state.pairs), locale), weight: bytesOf(all, locale) });
  },
  goals: { fits: (state) => POINTS[state.size] === 50_000 && weight(state) <= LAPTOP },
});
