// How many colourings a threshold gives on some points: it slides from one end to the other, and each new row is written down.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { colourings, points } from "../../model";
import { inWords, tall } from "../../view";

type Step = ReturnType<typeof colourings> extends Generator<infer S> ? S : never;
interface State {
  points: number[];
  ways: string;
}
const sidesOf = ({ ways }: Readonly<State>) => (ways === "two" ? ["after", "before"] : ["after"]);
/** The most rows there can be: the drawing keeps room for them. */
const rowsOf = ({ points, ways }: Readonly<State>) => (ways === "two" ? 2 * points.length : points.length + 1);
/** The strip with the points is this many rows high. */
const STRIP = 2.4;

export default defineDemo<State, Step, "ways" | "one" | "two" | "fresh" | "again" | "end">({
  initial: { points, ways: "one" },
  accepts: ({ points }) => new Set(points).size === points.length,
  text: {
    it: {
      ways: "Soglia", one: "un verso", two: "due versi",
      fresh: "Soglia a {threshold}: {colouring}. È una colorazione nuova, la numero {count}.", again: "Soglia a {threshold}: {colouring}. Già vista.",
      end: "In tutto {count} colorazioni, sulle {all} possibili.",
    },
    en: {
      ways: "Threshold", one: "one way", two: "two ways",
      fresh: "Threshold at {threshold}: {colouring}. It is a new colouring, number {count}.", again: "Threshold at {threshold}: {colouring}. Seen already.",
      end: "In all, {count} colourings out of {all} possible.",
    },
  },
  steps: { run: (state) => colourings([...state.points].sort((a, b) => a - b), sidesOf(state)), interval: 700 },
  mount(root, context) {
    const { store, stepper, t, number } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const sorted = () => [...store.get().points].sort((a, b) => a - b);
    const plot = createPlot(canvas, {
      x: { min: -0.4, max: 11, step: 0 }, y: () => ({ min: -rowsOf(store.get()) - 0.6, max: STRIP, step: 0 }),
      padding: { top: 4, right: 4, bottom: 4, left: 4 },
      height: () => Math.min(tall(context, 270, 180, 330), Math.round((rowsOf(store.get()) + 0.6 + STRIP) * 24) + 8),
      paint(plot) {
        const { threshold, full, colouring } = stepper.current, xs = sorted();
        const marks = (row: string, y: number, size: number) => {
          for (const [digit, shape] of [["1", "disc"], ["0", "ring"]] as const) plot.points(xs.flatMap((x, i) => (row[i] === digit ? [{ x, y }] : [])), { shape, size });
        };
        plot.region(full === "after" ? { x0: threshold, y0: 0.15, y1: STRIP } : { x1: threshold, y0: 0.15, y1: STRIP });
        plot.line([{ x: threshold, y: 0.15 }, { x: threshold, y: STRIP }]);
        marks(colouring, 0.75, 13);
        for (const x of xs) plot.text(number(x), { x, y: 0.75 }, { dy: -13 });
        const rows: string[] = [];
        for (let i = 0; i <= stepper.index; i++) if (stepper.at(i)!.isNew) rows.push(stepper.at(i)!.colouring);
        rows.forEach((row, i) => {
          const y = -i - 0.5;
          if (row === colouring) plot.region({ y0: y - 0.5, y1: y + 0.5 }, { level: 0.07 });
          plot.text(String(i + 1), { x: 0.2, y }, { dy: 4 });
          marks(row, y, 9);
        });
      },
    }, context);
    const ways = createChoice(context, "ways", { label: t("ways"), options: [{ value: "one", text: t("one") }, { value: "two", text: t("two") }] });
    root.append(canvas, ways.element);
    return () => {
      ways.update();
      plot.redraw();
    };
  },
  say({ store, stepper, t, locale, number }) {
    const { points } = store.get(), { threshold, colouring, isNew, count } = stepper.current;
    const names = [...points].sort((a, b) => a - b).map((x) => number(x));
    const said = t(isNew ? "fresh" : "again", { threshold, colouring: inWords(colouring, locale, names), count });
    return stepper.done ? `${said} ${t("end", { count, all: 2 ** points.length })}` : said;
  },
});
