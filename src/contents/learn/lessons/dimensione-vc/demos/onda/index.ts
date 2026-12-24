// A wave with a single knob, how close its crests are: with the right number it gives any colouring of four points.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { allColourings } from "../../rules";
import { HALVES, waveColouring, waveFor } from "../../samples";
import { createMinis, inWords, tall } from "../../view";

const NAMES = ["1/2", "1/4", "1/8", "1/16"], ALL = allColourings(HALVES.length);
/** In the small pictures the points are as in the drawing: 1/16 first. */
const PLACES = HALVES.map((_, i) => ({ x: 2.7 - 1.8 * i, y: 0 }));
const RIGHT = 0.56, HIGH = 1.45;

export default defineDemo({
  initial: { k: 1, found: [waveColouring(1)] },
  text: {
    it: { k: "Il numero k", say: "k = {k}: {colouring}. Colorazioni trovate: {found} su {all}.", all: "Ci sono tutte: un numero solo ha frantumato quattro punti." },
    en: { k: "The number k", say: "k = {k}: {colouring}. Colourings found: {found} of {all}.", all: "That is all of them: a single number has shattered four points." },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 0, max: RIGHT, step: 0 }, y: { min: -HIGH, max: HIGH, step: 0 }, padding: { top: 4, right: 4, bottom: 4, left: 4 },
      height: () => tall(context, 330, 180, 260),
      paint(plot) {
        const { k } = store.get(), wave = (x: number) => Math.sin(k * Math.PI * x), colouring = waveColouring(k);
        plot.line([{ x: 0, y: 0 }, { x: RIGHT, y: 0 }], { thin: true });
        plot.line(Array.from({ length: 561 }, (_, i) => ({ x: (RIGHT * i) / 560, y: wave((RIGHT * i) / 560) })));
        HALVES.forEach((x, i) => {
          plot.line([{ x, y: 0 }, { x, y: wave(x) }], { dashed: true });
          plot.points([{ x, y: wave(x) }], { shape: colouring[i] === "1" ? "disc" : "ring", size: 13 });
          // (On the other side of the line, where the wave's point is not.)
          plot.text(NAMES[i], { x, y: 0 }, { dy: colouring[i] === "1" ? 16 : -8 });
        });
      },
    }, context);
    const knob = createSlider(context, "k", { label: t("k"), min: 1, max: 31, step: 2, symbol: "k" });
    const minis = createMinis({ box: "-5.5 -1.8 11 3.6" });
    minis.element.classList.add("rows");
    root.append(canvas, minis.element, knob.element);
    return () => {
      const { k, found } = store.get(), colouring = waveColouring(k);
      if (!found.includes(colouring)) return void store.set({ found: [...found, colouring] });
      knob.update();
      minis.update(PLACES, ALL.map((each) => ({ colouring: each, done: found.includes(each), now: each === colouring, note: found.includes(each) ? String(waveFor(each)) : "?" })));
      plot.redraw();
    };
  },
  say({ store, t, locale }) {
    const { k, found } = store.get(), said = t("say", { k, colouring: inWords(waveColouring(k), locale, NAMES), found: found.length, all: ALL.length });
    return found.length === ALL.length ? `${said} ${t("all")}` : said;
  },
  goals: { wave: ({ k }) => waveColouring(k) === "0110" },
});
