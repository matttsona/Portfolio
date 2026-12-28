// Six points in three columns and their map, round by round: each arrow is the sum of the pulls and the pushes on a point.
// Below, the pairs of the first point: how much they weigh in the data and on the map.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { a, b, c, descend, divergence, nearness, pairsOf, perplexity, totalOf } from "../../model";
import { RATE, SCATTERED, STEPS } from "../../samples";
import { chartOf, element, tall } from "../../view";

type State = { a: number[]; b: number[]; c: number[]; perplexity: number };
const rowsOf = ({ a, b, c }: Readonly<State>) => a.map((_, i) => [a[i], b[i], c[i]]);
/** The arrows are drawn so many times as long as the move. */
const LONGER = 3;

export default defineDemo({
  initial: { a, b, c, perplexity } as State,
  accepts: ({ a, b, c }) => [a, b, c].every(({ length }) => length === 6),
  text: {
    it: { pair: "coppia", data: "nei dati", map: "sulla mappa", say: "Giro {step}. Coppia 1–2: {p}% e {q}%. Divergenza {bits} bit." },
    en: { pair: "pair", data: "in the data", map: "on the map", say: "Round {step}. Pair 1–2: {p}% and {q}%. Divergence {bits} bits." },
  },
  steps: { *run(state) { yield* descend(pairsOf(rowsOf(state), state.perplexity), SCATTERED, RATE, STEPS); }, interval: 350 },
  mount(root, context) {
    const { store, stepper, t, number } = context;
    const chart = chartOf(context, {
      least: 3.6, height: () => (innerWidth < 768 ? 170 : tall(context, 330, 200, 320)),
      points: () => stepper.current.map.map(([x, y]) => ({ x, y })),
      paint({ plot, write }) {
        const { map, pull } = stepper.current, at = map.map(([x, y]) => ({ x, y }));
        // (Each arrow starts beside the number; one shorter than that is not drawn.)
        const edge = 9 / plot.distanceX(0, 1);
        map.forEach(([x, y], i) => {
          const [dx, dy] = pull[i].map((value) => LONGER * RATE * value), far = Math.hypot(dx, dy);
          if (far > edge) plot.line([{ x: x + (dx * edge) / far, y: y + (dy * edge) / far }, { x: x + dx, y: y + dy }]);
        });
        write([1, 2, 3, 4, 5, 6], at);
      },
    });
    const table = element("table", "pairs"), head = element("tr"), top = element("thead"), body = element("tbody");
    head.append(...(["pair", "data", "map"] as const).map((key) => {
      const cell = element("th", "", t(key));
      cell.scope = "col";
      return cell;
    }));
    top.append(head);
    const rows = [1, 2, 3, 4, 5].map((j) => {
      const line = element("tr"), name = element("th", "", `1–${j + 1}`), cells = [0, 1].map(() => {
        const cell = element("td"), bar = element("i"), value = element("span");
        cell.append(bar, value);
        return { cell, bar, value };
      });
      name.scope = "row";
      line.append(name, ...cells.map(({ cell }) => cell));
      body.append(line);
      return cells;
    });
    table.append(top, body);
    root.append(chart.canvas, table);
    return () => {
      const above = pairsOf(rowsOf(store.get()), store.get().perplexity), near = nearness(stepper.current.map), total = totalOf(near);
      rows.forEach((cells, k) => [above[0][k + 1], near[0][k + 1] / total].forEach((share, side) => {
        cells[side].bar.style.width = `${Math.min(100, 250 * share)}%`;
        cells[side].value.textContent = `${number(100 * share, 1)}%`;
      }));
      chart.plot.redraw();
    };
  },
  say({ store, stepper, t, number }) {
    const above = pairsOf(rowsOf(store.get()), store.get().perplexity), { map, step } = stepper.current, near = nearness(map);
    return t("say", { step, p: number(100 * above[0][1], 1), q: number((100 * near[0][1]) / totalOf(near), 1), bits: number(divergence(above, map), 2) });
  },
});
