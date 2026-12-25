// How often a move that lengthens the trip is accepted, at this temperature: the curve, and a hundred draws.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { accept, draws } from "../../model";
import { element, isWide, row } from "../../view";

const DRAWS = 100, MOST = 500;
const chance = (change: number, temperature: number) => Math.exp(-change / temperature);
/** The same hundred draws for every setting. */
function accepted(change: number, temperature: number): boolean[] {
  const random = draws(39);
  return Array.from({ length: DRAWS }, () => accept(change, temperature, random));
}

export default defineDemo({
  initial: { change: 100, temperature: 50 },
  text: {
    it: { change: "Peggioramento Δ, km", temperature: "Temperatura T", across: "peggioramento Δ, km", down: "accettati su 100", grid: "Cento sorteggi: pieno se il peggioramento è accettato", say: "Δ/T = {change}/{temperature} {=ratio}, e la probabilità è {percent}. Su questi 100 sorteggi il giro più lungo è accettato {k}." , once: "1 volta", times: "{k} volte" },
    en: { change: "Worsening Δ, km", temperature: "Temperature T", across: "worsening Δ, km", down: "accepted out of 100", grid: "A hundred draws: full if the worsening is accepted", say: "Δ/T = {change}/{temperature} {=ratio}, and the probability is {percent}. In these 100 draws the longer trip is accepted {k}.", once: "once", times: "{k} times" },
  },
  mount(root, context) {
    const { store, t } = context, canvas = element("canvas"), grid = element("div", "local-draws"), cells = Array.from({ length: DRAWS }, () => element("i"));
    canvas.setAttribute("aria-hidden", "true");
    grid.setAttribute("role", "img");
    grid.setAttribute("aria-label", t("grid"));
    grid.append(...cells);
    const plot = createPlot(canvas, {
      x: { min: 0, max: MOST, step: 100, label: t("across") }, y: { min: 0, max: 100, step: 25, label: t("down") }, height: () => (isWide() ? 250 : 190), padding: isWide() ? {} : { bottom: 42 },
      paint(plot) {
        const { change, temperature } = store.get(), at = { x: change, y: 100 * chance(change, temperature) };
        plot.axes();
        plot.line(Array.from({ length: 101 }, (_, i) => ({ x: i * 5, y: 100 * chance(i * 5, temperature) })), { symbol: "p" });
        plot.line([{ x: at.x, y: 0 }, at], { dashed: true, symbol: "change" });
        plot.points([at], { size: 11, symbol: "p" });
      },
    }, context);
    const change = createSlider(context, "change", { label: t("change"), min: 10, max: MOST, step: 10, symbol: "change" }), temperature = createSlider(context, "temperature", { label: t("temperature"), min: 5, max: MOST, step: 5, symbol: "T" });
    root.append(row("local-draw-desk", canvas, grid), row("local-knobs", change.element, temperature.element));
    return () => {
      const now = store.get();
      change.update();
      temperature.update();
      for (const [i, yes] of accepted(now.change, now.temperature).entries()) cells[i].toggleAttribute("data-yes", yes);
      plot.redraw();
    };
  },
  say({ store, t, number, locale }) {
    const { change, temperature } = store.get(), p = 100 * chance(change, temperature), k = accepted(change, temperature).filter(Boolean).length;
    const percent = `${p < 0.01 ? (locale === "it" ? "meno dello 0,01" : "less than 0.01") : number(p, p < 1 ? 2 : 1)}%`;
    return t("say", { change, temperature, ratio: change / temperature, percent, k: k === 1 ? t("once") : t("times", { k }) });
  },
  goals: { half: ({ change, temperature }) => change === 100 && Math.abs(chance(change, temperature) - 0.5) <= 0.02 },
});
