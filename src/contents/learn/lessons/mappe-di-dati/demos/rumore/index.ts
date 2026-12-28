// Three hundred points of one single cloud: with a low perplexity the map breaks them into small groups that are not there.
// One point is ringed with its five true nearest: another start puts them elsewhere.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { noiseFriends, noiseKept, noiseMap } from "../../running";
import { chartOf, pointsOf, tall } from "../../view";

const WHO = 0;

export default defineDemo({
  initial: { perplexity: "5", start: "1" as string },
  text: {
    it: { perplexity: "Perplessità", start: "Partenza a caso", say: "Perplessità {perplexity}, giro {round}. Dei 5 punti più vicini sulle 50 colonne, in media {kept} sono fra i 5 più vicini sulla mappa." },
    en: { perplexity: "Perplexity", start: "Random start", say: "Perplexity {perplexity}, round {round}. Of the 5 nearest points over the 50 columns, on average {kept} are among the 5 nearest on the map." },
  },
  steps: { run: ({ perplexity, start }) => noiseMap(Number(perplexity), Number(start)), interval: 120 },
  mount(root, context) {
    const { stepper, t } = context, at = () => pointsOf(stepper.current.map);
    const chart = chartOf(context, {
      height: () => tall(context, 330, 220, 380), points: at,
      paint({ plot }) {
        const all = at(), friends = noiseFriends(WHO);
        plot.points(all.filter((_, i) => i !== WHO && !friends.includes(i)), { size: 4, packed: true });
        plot.points(friends.map((i) => all[i]), { shape: "square", size: 9 });
        plot.points([all[WHO]], { size: 9 });
        plot.highlight(all[WHO], 9);
      },
    });
    const choices = [
      createChoice(context, "perplexity", { label: t("perplexity"), options: ["2", "5", "30"].map((value) => ({ value, text: value })) }),
      createChoice(context, "start", { label: t("start"), options: ["1", "2", "3"].map((value) => ({ value, text: value })) }),
    ];
    root.append(chart.canvas, ...choices.map(({ element }) => element));
    if (stepper.index === 0 && !stepper.playing) stepper.seek(Infinity);
    return () => {
      choices.forEach(({ update }) => update());
      chart.plot.redraw();
    };
  },
  say({ store, stepper, t, number }) {
    const { iteration, map } = stepper.current;
    return t("say", { perplexity: store.get().perplexity, round: iteration, kept: number(5 * noiseKept(map), 1) });
  },
});
