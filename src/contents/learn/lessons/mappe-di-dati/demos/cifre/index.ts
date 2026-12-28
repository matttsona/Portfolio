// The map of three hundred digits as it forms, from the PCA on: with three perplexities, and once with a bell on the map
// in place of the long tail.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { digitMap, keptOf } from "../../running";
import { DIGIT } from "../../samples";
import { chartOf, pointsOf, tall } from "../../view";

const BELL = "bell";

export default defineDemo({
  initial: { way: "30" as string },
  text: {
    it: { way: "Perplessità", bell: "30, con campana", say: "Giro {round}. Dei 10 più vicini di una cifra, in media {kept} sono fra i 10 più vicini anche sulla mappa. Divergenza {bits} bit." },
    en: { way: "Perplexity", bell: "30, with bell", say: "Round {round}. Of the 10 nearest to a digit, on average {kept} are among the 10 nearest on the map too. Divergence {bits} bits." },
  },
  steps: { run: ({ way }) => (way === BELL ? digitMap(30, "bell") : digitMap(Number(way), "long")), interval: 120 },
  mount(root, context) {
    const { stepper, t } = context, at = () => pointsOf(stepper.current.map);
    const chart = chartOf(context, { height: () => tall(context, 250, 220, 440), points: at, paint: ({ write }) => write(DIGIT, at()) });
    const choice = createChoice(context, "way", { label: t("way"), options: ["5", "30", "100", BELL].map((value) => ({ value, text: value === BELL ? t("bell") : value })) });
    root.append(chart.canvas, choice.element);
    return () => {
      choice.update();
      chart.plot.redraw();
    };
  },
  say({ stepper, t, number }) {
    const { iteration, map, bits } = stepper.current;
    return t("say", { round: iteration, kept: number(10 * keptOf(map), 1), bits: number(bits, 2) });
  },
});
