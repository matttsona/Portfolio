// Fifty rows of noise and five rounds: the same algorithm with its columns chosen before the rounds, on all the rows, and
// inside them, on the rows that teach. Each mark is a row that has been judged: a cross if the answer is wrong.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { noise, rounds } from "../../model";
import { createDrawing, percent, tall } from "../../view";

type State = { columns: number; keep: number; seed: number };
type Way = "before" | "inside";
type Round = Record<Way, boolean[]>;
const wrongIn = (all: readonly Round[], way: Way) => all.reduce((sum, round) => sum + round[way].filter(Boolean).length, 0);
/** The rounds so far, at each step. */
function* run({ columns, keep, seed }: Readonly<State>): Generator<Round[]> {
  const done: Round[] = [];
  for (const { before, inside } of rounds(noise(columns, seed), keep)) {
    done.push({ before, inside });
    yield [...done];
  }
}

export default defineDemo({
  initial: { columns: 2000, keep: 20, seed: 1 } as State,
  text: {
    it: {
      columns: "Colonne di rumore", before: "scelte prima, su tutte le righe", inside: "scelte dentro ogni giro", round: "giro {round}",
      say: "Errori su {judged} righe: {before} con le colonne scelte prima, {inside} scegliendole dentro ogni giro.",
      end: "Alla fine {before}% contro {inside}%. Con etichette tirate a sorte ci si aspetta il 50%.",
    },
    en: {
      columns: "Columns of noise", before: "chosen before, on all rows", inside: "chosen inside each round", round: "round {round}",
      say: "Errors on {judged} rows: {before} with the columns chosen before, {inside} choosing them inside each round.",
      end: "In the end {before}% against {inside}%. With labels drawn by chance, 50% is what to expect.",
    },
  },
  steps: { run, interval: 1300 },
  mount(root, context) {
    const { stepper, t } = context;
    const { canvas, plot } = createDrawing(context, {
      x: { min: 0, max: 30, step: 0 }, y: { min: 0, max: 10, step: 0 }, padding: { top: 4, right: 4, bottom: 22, left: 4 }, height: () => tall(context, 260, 210, 250),
      paint(plot) {
        const done = stepper.current as Round[], size = Math.min(8, plot.distanceX(0, 1) - 1);
        (["before", "inside"] as Way[]).forEach((way, half) => {
          const top = 9.4 - 5 * half;
          plot.text(t(way), { x: 0, y: top }, { align: "left", dy: 4 });
          for (let round = 0; round < 5; round++) {
            const places = Array.from({ length: 10 }, (_, i) => ({ x: 6 * round + 1 + (i % 5), y: top - 1.6 - 1.3 * Math.floor(i / 5) })), answers = done[round]?.[way];
            if (!answers) plot.points(places, { size: 3, quiet: true, packed: true });
            else {
              plot.points(places.filter((_, i) => !answers[i]), { size, shape: "ring", quiet: true, packed: true });
              plot.points(places.filter((_, i) => answers[i]), { size, shape: "cross", packed: true });
            }
          }
        });
        for (let round = 0; round < 5; round++) plot.text(round ? String(round + 1) : t("round", { round: 1 }), { x: 6 * round + 3, y: 0 }, { dy: 16 });
      },
    });
    const slider = createSlider(context, "columns", { label: t("columns"), min: 20, max: 3000, step: 20 });
    root.append(slider.element, canvas);
    return () => {
      slider.update();
      plot.redraw();
    };
  },
  say({ stepper, t, number }) {
    const done = stepper.current as Round[], judged = 10 * done.length, before = wrongIn(done, "before"), inside = wrongIn(done, "inside");
    const said = t("say", { judged, before, inside });
    return done.length < 5 ? said : `${said} ${t("end", { before: number(percent(before / judged), 0), inside: number(percent(inside / judged), 0) })}`;
  },
  goals: {
    same(state) {
      const all = [...run(state)].at(-1)!;
      return wrongIn(all, "before") === wrongIn(all, "inside");
    },
  },
});
