// More and more trees, three shares and a forest: what one more tree does to the error on days kept aside.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dry } from "../../days";
import { answer, judge, learn } from "../../model";
import { forestTree } from "../../rivals";
import { createErrors, element, fixed, room, until, words } from "../../view";

const TREES = 300, DEPTH = 2, SHARES = [1, 0.3, 0.1];
const { training, validation } = dry;
interface Step {
  m: number;
  /** The validation RMSE for each share, then for the forest. */
  errors: number[];
}
export function* race(): Generator<Step> {
  const runs = SHARES.map((share) => learn(training, validation, TREES, share, DEPTH, Infinity)), sums = validation.map(() => 0);
  // (With no trees they are the mean, all four: the race starts from the first.)
  for (const run of runs) run.next();
  for (let m = 1; m <= TREES; m++) {
    const tree = forestTree(training, m);
    validation.forEach(({ x }, i) => (sums[i] += answer(tree, x)));
    yield { m, errors: [...runs.map((run) => run.next().value!.error), judge(validation, sums.map((sum) => sum / m)).rmse] };
  }
}

export default defineDemo({
  initial: {},
  text: {
    it: { ...words.it, forest: "foresta", label: "quota {share}", say: "Alberi: {m}. RMSE in validazione: {a} con quota 1, {b} con 0,3, {c} con 0,1; {d} con la foresta." },
    en: { ...words.en, forest: "forest", label: "share {share}", say: "Trees: {m}. RMSE in validation: {a} with share 1, {b} with 0.3, {c} with 0.1; {d} with the forest." },
  },
  steps: { run: race, interval: 60 },
  mount(root, context) {
    const { stepper, t } = context;
    const { canvas, plot } = createErrors(context, {
      trees: () => TREES, height: () => room(context, 160, 1, 240, 380), y: { min: 3, max: 7, step: 1 }, right: 84,
      lines() {
        const all = until(stepper), now = stepper.current.errors;
        // Two names on the same spot: the lower one goes down.
        const order = now.map((_, i) => i).sort((a, b) => now[b] - now[a]), gaps = new Map<number, number>();
        let floor = -Infinity;
        for (const i of order) {
          const place = -now[i] * ((canvas.clientHeight - 60) / 4), at = Math.max(place, floor + 13);
          gaps.set(i, at - place + 4);
          floor = at;
        }
        return now.map((_, i) => ({ points: all.map(({ m, errors }) => ({ x: m, y: errors[i] })), dashed: i === 3, name: i === 3 ? t("forest") : t("label", { share: SHARES[i] }), dy: gaps.get(i) }));
      },
    });
    root.append(element("div", "", canvas));
    return () => plot.redraw();
  },
  say({ stepper, t, locale }) {
    const { m, errors } = stepper.current, [a, b, c, d] = errors.map((value) => fixed(value, locale));
    return t("say", { m, a, b, c, d });
  },
});
