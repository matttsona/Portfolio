// The rounds on screen, the same for the lesson's numbers and for the reader's own: the penguins judged in the round,
// over what the model has learned from the others, and the board with the error of each round.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import { crossValidate, mean, type Penguin } from "./model";
import { rest } from "./penguins";
import { countWrong, createAnswers, createBoard, percent, sexKey, words, type Round } from "./view";

export interface Turn extends Round {
  judged: Penguin[];
  answers: number[];
  error: number;
  /** The last step: the mean of them all. */
  end?: boolean;
}
export interface Knobs {
  m: number;
  k: number;
  seed: number;
}
export function* turns({ m, k, seed }: Knobs): Generator<Turn> {
  let last: Turn | undefined;
  for (const { judged, answers, error } of crossValidate(rest, m, k, seed)) yield (last = { judged, answers, error, errors: countWrong(judged, answers), size: judged.length });
  if (last) yield { ...last, end: true };
}

export const roundWords = {
  it: {
    ...words.it,
    say: "Giro {j}. Il modello impara da {seen} pinguini e viene giudicato sugli altri {size}: {n} su {size}, il {share}%.",
    end: "Media dei {k} giri: {mean}%. Il giro migliore è al {low}%, il peggiore al {high}%.",
  },
  en: {
    ...words.en,
    say: "Round {j}. The model learns from {seen} penguins and is judged on the other {size}: {n} out of {size} wrong, {share}%.",
    end: "Mean of the {k} rounds: {mean}%. The best round is at {low}%, the worst at {high}%.",
  },
};
type Word = keyof (typeof roundWords)["it"];
type Context<T extends object> = DemoContext<T, Turn, Word>;

const done = ({ stepper }: Context<object>) => Array.from({ length: stepper.index + (stepper.current.end ? 0 : 1) }, (_, i) => stepper.at(i)!);

/** `k`: how many rounds the board has. */
export function createRounds<T extends object>(context: Context<T>, k: () => number): { elements: HTMLElement[]; update(): void } {
  const { stepper } = context, board = createBoard(context);
  const strip = createAnswers(context, {
    items: () => stepper.current.judged, answers: () => stepper.current.answers, size: [3, 8], rows: 3,
    tallest: () => Math.max(110, context.room() - 34 * (k() + 1) - 210),
  });
  return {
    elements: [sexKey(context), strip.canvas, board.element],
    update() {
      const rounds = done(context as unknown as Context<object>);
      board.update(k(), rounds, stepper.current.end ? -1 : stepper.index, stepper.current.end ? mean(rounds.map(({ error }) => error)) : null);
      strip.plot.redraw();
    },
  };
}

export function sayRound<T extends object>(context: Context<T>, k: number): string {
  const { stepper, t } = context, { errors, size, end } = stepper.current;
  if (!end) return t("say", { j: stepper.index + 1, seen: rest.length - size, size, n: errors, share: percent(context, errors / size) });
  const shares = done(context as unknown as Context<object>).map(({ error }) => error);
  return t("end", { k, mean: percent(context, mean(shares)), low: percent(context, Math.min(...shares)), high: percent(context, Math.max(...shares)) });
}
