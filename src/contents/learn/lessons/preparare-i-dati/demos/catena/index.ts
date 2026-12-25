// The whole chain on all the passengers, piece by piece: the errors of twenty draws against those of the table as it was.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { pile } from "@/scripts/learn/kit/swarm";
import { average, duel, errors, GAPS, type Gaps, type Method, METHODS, OUT, SCALINGS, type Scale, WORDS, type Words } from "../../results";
import { tall } from "../../view";

interface State {
  method: string;
  gaps: string;
  words: string;
  scale: string;
}
const START = { gaps: "median", words: "out", scale: "none" } as const;
const now = ({ method, gaps, words, scale }: State) => errors(method as Method, gaps as Gaps, words as Words, scale as Scale);
const before = ({ method }: State) => errors(method as Method, START.gaps, START.words, START.scale);

export default defineDemo({
  initial: { method: "knn", ...START } as State,
  text: {
    it: {
      method: "Metodo", knn: "KNN", tree: "Albero", gaps: "Età mancanti", median: "Mediana", group: "Del gruppo", flag: "Più «mancava»", words: "Sesso e porto", out: "Fuori", order: "Numeri", hot: "Sì o no", scale: "Scala", none: "Nessuna", minmax: "Min-max", standard: "Media", quartiles: "Quartili",
      x: "errori sui {out} della prova", first: "tabella di partenza", yours: "la tua catena", same: "La tabella di partenza: {mean} errori su {out}, in media su 20 sorteggi, da {least} a {most}.", say: "La tua catena: {mean} errori su {out}, in media. Rispetto alla partenza ({start}) ne fa meno in {fewer} {draws} su 20, di più in {more}.", draw: "sorteggio", draws: "sorteggi",
    },
    en: {
      method: "Method", knn: "KNN", tree: "Tree", gaps: "Missing ages", median: "Median", group: "Of the group", flag: "Plus “missing”", words: "Sex and port", out: "Out", order: "Numbers", hot: "Yes or no", scale: "Scale", none: "None", minmax: "Min-max", standard: "Mean", quartiles: "Quartiles",
      x: "errors on the {out} of the test", first: "table at the start", yours: "your chain", same: "The table at the start: {mean} errors out of {out}, on average over 20 draws, from {least} to {most}.", say: "Your chain: {mean} errors out of {out}, on average. Against the start ({start}) it makes fewer in {fewer} {draws} out of 20, more in {more}.", draw: "draw", draws: "draws",
    },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { min: 45, max: 115, step: 10, label: t("x", { out: OUT }) }, y: { min: 0, max: 2, step: 0 },
      padding: { top: 6, right: 14, bottom: 38, left: 14 }, height: () => tall(context, 420, 170, 240),
      paint(plot) {
        plot.axes();
        const rows = [{ all: before(store.get()), name: "first", shape: "ring" }, { all: now(store.get()), name: "yours", shape: "disc" }] as const;
        rows.forEach(({ all, name, shape }, i) => {
          const base = 1.08 - i, center = average(all), up = pile(all, 1);
          // (The mean first: no draw is hidden behind it.)
          plot.line([{ x: center, y: base }, { x: center, y: base + 0.62 }]);
          plot.points(all.map((x, k) => ({ x, y: base + 0.09 + 0.13 * up[k] })), { shape, size: 6, packed: true });
          plot.text(t(name), { x: center > 80 ? 45 : 115, y: base + 0.72 }, { align: center > 80 ? "left" : "right", dy: 4 });
        });
      },
    }, context);
    const choices = [
      createChoice(context, "method", { label: t("method"), options: METHODS.map((value) => ({ value, text: t(value) })) }),
      createChoice(context, "gaps", { label: t("gaps"), options: GAPS.map((value) => ({ value, text: t(value) })) }),
      createChoice(context, "words", { label: t("words"), options: WORDS.map((value) => ({ value, text: t(value) })) }),
      createChoice(context, "scale", { label: t("scale"), options: SCALINGS.map((value) => ({ value, text: t(value) })) }),
    ];
    const box = document.createElement("div");
    box.className = "chain";
    box.append(...choices.map(({ element }) => element));
    root.append(box, canvas);
    return () => {
      for (const choice of choices) choice.update();
      plot.redraw();
    };
  },
  say({ store, t, number }) {
    const state = store.get(), all = now(state), start = before(state);
    if (all === start) return t("same", { mean: number(average(all), 1), out: OUT, least: Math.min(...all), most: Math.max(...all) });
    const { fewer, more } = duel(all, start);
    return t("say", { mean: number(average(all), 1), out: OUT, start: number(average(start), 1), fewer, draws: t(fewer === 1 ? "draw" : "draws"), more });
  },
  goals: {
    good: (state) => state.method === "knn" && average(now(state)) < 65,
  },
});
