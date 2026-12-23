// The 134 days, read one, ten or all at a time before each step: the path on the map, and the error against the days read.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { many, shuffled } from "../../days";
import { errorOf, inBatches, type Line } from "../../model";
import { beside, createHistory, createMap, drawTrail, pair, pointOf, writer } from "../../view";

const DAYS = many.x.length, RATE = 0.1, ROUNDS = 3, SINGLES = 10, LATER = 20;
/** The mean of the squares over all the days. */
const error = (line: Line) => errorOf(many.x, many.y, line) / DAYS;
interface Step extends Line {
  read: number;
  updates: number;
}
/** Every update is worked out; shown one by one at first, then some at a time. */
function* run({ size }: { size: string }): Generator<Step> {
  const total = ROUNDS * Math.ceil(DAYS / Number(size)), every = Math.max(1, Math.ceil((total - SINGLES) / LATER));
  let updates = 0;
  for (const line of inBatches(many.x, many.y, shuffled, Number(size), RATE, ROUNDS)) {
    if (updates <= SINGLES || updates === total || (updates - SINGLES) % every === 0) yield { ...line, updates };
    updates++;
  }
}

export default defineDemo({
  initial: { size: "10" },
  text: {
    it: {
      size: "Giorni per ogni passo", all: "tutti", error: "errore medio", read: "giorni letti", a: "a, per 10 gradi", b: "b, a 10 gradi",
      begin: "Si parte da a = 0 e b = 0: l’errore medio sui 134 giorni è {error}.",
      say: "Passi fatti: {updates}. Giorni letti: {read}. Ora a = {a}, b = {b}, e l’errore medio è {error}.",
    },
    en: {
      size: "Days for each step", all: "all", error: "mean error", read: "days read", a: "a, per 10 degrees", b: "b, at 10 degrees",
      begin: "The start is a = 0 and b = 0: the mean error over the 134 days is {error}.",
      say: "Steps taken: {updates}. Days read: {read}. Now a = {a}, b = {b}, and the mean error is {error}.",
    },
  },
  steps: { run, interval: 700 },
  mount(root, context) {
    const { stepper, t: text } = context;
    const path = () => Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!);
    const drawings = pair(context, root, (height) => createMap(context, "scaled", height, (sheet) => drawTrail(sheet, path().map(pointOf)), { a: text("a"), b: text("b") }), (height) => createHistory(context, {
      height, points: () => path().map((line) => ({ x: line.read, y: error(line) })), label: text("error"), floor: 14.06, max: 450,
      x: { min: 0, max: ROUNDS * DAYS, step: DAYS, label: text("read") },
    }), [240, 274]);
    const size = createChoice(context, "size", { label: text("size"), options: [{ value: "1", text: "1" }, { value: "10", text: "10" }, { value: "134", text: text("all") }] });
    root.append(beside("knobs", size.element));
    return () => {
      drawings.redraw();
      size.update();
    };
  },
  say({ stepper, t: text, locale }) {
    const now = stepper.current, write = writer(locale);
    if (!stepper.index) return text("begin", { error: write.plain(error(now)) });
    return text("say", { updates: now.updates, read: now.read, a: write.plain(now.a), b: write.plain(now.b), error: write.plain(error(now)) });
  },
});
