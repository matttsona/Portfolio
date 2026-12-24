// EM on the flippers: the bars are split between the bells, the bells move under their part, and again.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { refit, score, shares, type Bell } from "../../model";
import { FLIPPERS } from "../../penguins";
import { createBars, isWide, share } from "../../view";

const STARTS: Record<string, Bell[]> = { far: [172, 231].map((mean) => ({ weight: 0.5, mean, spread: 5 })), near: [175, 180].map((mean) => ({ weight: 0.5, mean, spread: 10 })) };
export type Step = { round: number; move: "start" | "share" | "refit" | "end"; bells: Bell[]; own?: number[][]; score: number };
/** Both moves of the first three rounds, then only some of the rounds, until the score stands still. */
export function* walk({ start }: Readonly<{ start: string }>): Generator<Step> {
  let bells = STARTS[start], now = score(FLIPPERS, bells);
  yield { round: 0, move: "start", bells, score: now };
  for (let round = 1; ; round++) {
    const own = shares(FLIPPERS, bells);
    if (round <= 3) yield { round, move: "share", bells, own, score: now };
    const next = refit(FLIPPERS, own), better = score(FLIPPERS, next);
    const still = better - now < 1e-6;
    bells = next;
    now = better;
    if (still) return yield { round, move: "end", bells, own: shares(FLIPPERS, bells), score: now };
    if (round <= 3 || round === 5 || round % 10 === 0) yield { round, move: "refit", bells, own, score: now };
  }
}

export default defineDemo({
  initial: { start: "far" },
  text: {
    it: { axis: "pinna, mm", choice: "Partenza", far: "Lontane", near: "Vicine", start: "Due campane messe a caso. Verosimiglianza media {score}.", share: "Giro {round}, dividi. Ogni barra si divide fra le due campane: la parte più fitta va alla prima.", refit: "Giro {round}, sposta. {bells}. Verosimiglianza media {score}.", end: "Giro {round}: non cambia quasi più niente. {bells}. Verosimiglianza media {score}.", bell: "{weight}% dei pinguini, media {mean}, larghezza {spread}" },
    en: { axis: "flipper, mm", choice: "Start", far: "Far apart", near: "Close together", start: "Two bells placed at random. Mean likelihood {score}.", share: "Round {round}, share. Each bar is split between the two bells: the denser part goes to the first.", refit: "Round {round}, move. {bells}. Mean likelihood {score}.", end: "Round {round}: almost nothing changes any more. {bells}. Mean likelihood {score}.", bell: "{weight}% of the penguins, mean {mean}, width {spread}" },
  },
  steps: { run: walk, interval: 1400 },
  mount(root, context) {
    const { stepper, t } = context;
    const { canvas, plot } = createBars(context, { bells: () => stepper.current.bells, own: () => stepper.current.own ?? FLIPPERS.map(() => [0, 1]), label: t("axis"), height: () => share(context, isWide() ? 270 : 330, 180, 340) });
    const start = createChoice(context, "start", { label: t("choice"), options: (["far", "near"] as const).map((value) => ({ value, text: t(value) })) });
    root.append(canvas, start.element);
    return () => {
      start.update();
      plot.redraw();
    };
  },
  say({ stepper, t, number }) {
    const { round, move, bells, score } = stepper.current;
    return t(move, { round, score: number(score, 3), bells: bells.map(({ weight, mean, spread }) => t("bell", { weight: Math.round(100 * weight), mean: number(mean, 1), spread: number(spread, 1) })).join("; ") });
  },
});
