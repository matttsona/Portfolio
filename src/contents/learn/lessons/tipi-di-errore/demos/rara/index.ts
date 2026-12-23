// A thousand people and the same model: only how many of them are ill changes. Those who get a "yes" come first.
import { createChoice, createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { among, outcomes, precision, recall, type Cell } from "../../model";
import { aside } from "../../people";
import { createMatrix, element, percent, words } from "../../view";

const ACROSS = 50, DOWN = 20;
const THRESHOLDS = ["31", "38", "53"];
const measured = Object.fromEntries(THRESHOLDS.map((t) => [t, outcomes(aside.x, aside.y, Number(t))]));
const ORDER: Cell[] = ["tp", "fp", "fn", "tn"];

export default defineDemo({
  initial: { ill: 125, t: "38" },
  text: {
    it: {
      ...words.it, slider: "Malati ogni 1000 persone", which: "Soglia", never: "Rispondere sempre no: {value} di accuratezza.",
      say: "{ill} malati su 1000. Il modello dice positivo {yes} volte, e {tp} volte ha ragione: precisione {p}. Il richiamo sui dati veri era {r}.",
    },
    en: {
      ...words.en, slider: "Ill people in every 1000", which: "Threshold", never: "Always answering no: {value} accuracy.",
      say: "{ill} ill people in 1000. The model says positive {yes} times, and is right {tp} times: precision {p}. Its recall on the real data was {r}.",
    },
  },
  mount(root, context) {
    const { store, t: text } = context, canvas = document.createElement("canvas"), cells = () => among(store.get().ill, measured[store.get().t]);
    canvas.setAttribute("aria-hidden", "true");
    const cell = (width: number) => Math.min(13, width / ACROSS);
    const plot = createPlot(canvas, {
      x: { min: 0, max: ACROSS, step: 0 }, y: { min: 0, max: DOWN, step: 0 },
      // (Square cells, whatever the width.)
      padding: () => ({ top: 0, bottom: 0, left: 0, right: Math.max(0, canvas.clientWidth - ACROSS * cell(canvas.clientWidth)) }),
      height: (width) => Math.round(cell(width) * DOWN),
      paint(plot) {
        const now = cells(), size = cell(canvas.clientWidth);
        let i = 0;
        for (const name of ORDER) {
          const points = Array.from({ length: now[name] }, () => ({ x: (i % ACROSS) + 0.5, y: DOWN - Math.floor(i++ / ACROSS) - 0.5 }));
          if (name === "tn") plot.points(points, { size: Math.max(2, size * 0.25), quiet: true, packed: true });
          else plot.points(points, { shape: name === "tp" ? "square" : name === "fp" ? "disc" : "frame", size: size - 1.5, quiet: name === "fp", packed: true });
        }
      },
    }, context);
    const key = element("p", "demo-key people-key");
    for (const [name, mark] of [["tp", "square"], ["fp", "disc"], ["fn", "frame strong"], ["tn", "dot"]] as const) {
      const item = element("span");
      item.append(element("i", mark === "dot" ? mark : `mark ${mark}`), text(name));
      key.append(item);
    }
    const slider = createSlider(context, "ill", { label: text("slider"), min: 5, max: 500, step: 5 });
    const choice = createChoice(context, "t", { label: text("which"), options: THRESHOLDS.map((value) => ({ value, text: value })) });
    const matrix = createMatrix(context), never = element("p", "figures");
    root.append(key, canvas, slider.element, matrix.element, never, choice.element);
    return () => {
      plot.redraw();
      slider.update();
      choice.update();
      matrix.update(cells());
      never.textContent = text("never", { value: percent(context, 1 - store.get().ill / 1000) });
    };
  },
  say(context) {
    const { ill, t } = context.store.get(), now = among(ill, measured[t]);
    return context.t("say", { ill, yes: now.tp + now.fp, tp: now.tp, p: percent(context, precision(now)), r: percent(context, recall(measured[t])) });
  },
  goals: { few: ({ ill, t }) => t === "38" && precision(among(ill, measured[t])) < 0.1 },
});
