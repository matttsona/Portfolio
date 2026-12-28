// The painting with sixteen colours, chosen by each method with the same work.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { formatNumber } from "@/scripts/learn/kit/format";
import painting from "../../data/painting.json";
import { nearest, type Point } from "../../model";
import { judge } from "../../runs";
import { COLOURS, LOWEST, pixelsOf, SUN } from "../../samples";
import { type Painter, painting as painted, PASSES } from "../../scenes";
import { box, createCanvas, element, inSlices } from "../../view";

const { width, height } = painting, pixels = pixelsOf(painting.pixels);
interface Done {
  colours: Point[];
  above: number;
  /** The sun is painted red: much more red than blue, as it is. */
  sun: boolean;
}
const known = new Map<string, Done>(), keyOf = ({ who, work, draw }: { who: string; work: number; draw: number }) => `${who} ${work} ${draw}`;
function show(canvas: HTMLCanvasElement, colourOf: (pixel: Point) => Point): void {
  const pen = canvas.getContext("2d")!, image = pen.createImageData(width, height);
  pixels.forEach((pixel, i) => image.data.set([...colourOf(pixel), 255], 4 * i));
  pen.putImageData(image, 0, 0);
}

export default defineDemo({
  initial: { who: "k-means", work: 1, draw: 1, ready: "" },
  text: {
    it: {
      who: "Metodo", "k-means": "K-means", batch: "Mini-batch", e: "E-means", work: "Letture", draw: "Sorteggio", own: "I colori veri", few: "Sedici colori", palette: "I sedici colori",
      busy: "{who} è al lavoro.", say: "{who}, letture del quadro: {passes}. Totale {above}% sopra il più basso che conosciamo.",
    },
    en: {
      who: "Method", "k-means": "K-means", batch: "Mini-batch", e: "E-means", work: "Readings", draw: "Draw", own: "The true colours", few: "Sixteen colours", palette: "The sixteen colours",
      busy: "{who} is at work.", say: "{who}, readings of the painting: {passes}. Total {above}% above the lowest we know.",
    },
  },
  mount(root, context) {
    const { store, t, signal, locale } = context, [own, few] = [0, 1].map(() => Object.assign(createCanvas(), { width, height, className: "painting" }));
    const palette = box("palette", ...Array.from({ length: COLOURS }, () => element("i")));
    palette.setAttribute("aria-hidden", "true");
    show(own, (pixel) => pixel);
    const figures = ([["own", own], ["few", few]] as const).map(([name, canvas]) => {
      const figure = element("figure");
      figure.append(canvas, element("figcaption", "", t(name)));
      return figure;
    });
    const who = createChoice(context, "who", { label: t("who"), options: (["k-means", "batch", "e"] as const).map((value) => ({ value, text: t(value) })) });
    who.element.classList.add("alone");
    const work = createSlider(context, "work", { label: t("work"), min: 0, max: PASSES.length - 1, show: (value) => formatNumber(PASSES[value], locale) });
    const draw = createSlider(context, "draw", { label: t("draw"), min: 1, max: 10 });
    root.append(box("paintings", ...figures), palette, box("knobs", who.element, work.element, draw.element));
    let now: { key: string; stop(): void } | null = null, shown = "";
    signal.addEventListener("abort", () => now?.stop(), { once: true });
    return () => {
      for (const control of [who, work, draw]) control.update();
      const state = store.get(), key = keyOf(state), done = known.get(key);
      if (now && now.key !== key) {
        now.stop();
        now = null;
      }
      if (done && shown !== key) {
        shown = key;
        const colours = [...done.colours].sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
        show(few, (pixel) => colours[nearest(pixel, colours)]);
        [...palette.children].forEach((cell, i) => ((cell as HTMLElement).style.background = `rgb(${colours[i].map(Math.round).join(" ")})`));
      }
      if (done || now) return;
      now = {
        key,
        stop: inSlices(painted(pixels, state.who as Painter, PASSES[state.work], state.draw), {
          done(colours) {
            now = null;
            const [red, , blue] = colours[nearest(SUN, colours)];
            known.set(key, { colours, above: 100 * (judge(pixels, colours).total / LOWEST - 1), sun: red - blue > 110 });
            store.set({ ready: key });
          },
        }),
      };
    };
  },
  say({ store, t, locale }) {
    const state = store.get(), done = known.get(keyOf(state)), who = t(state.who as Painter);
    return done ? t("say", { who, passes: formatNumber(PASSES[state.work], locale), above: formatNumber(done.above, locale, 1) }) : t("busy", { who });
  },
  goals: { sun: (state) => !!known.get(keyOf(state))?.sun },
});
