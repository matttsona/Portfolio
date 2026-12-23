// The same descent twice, from the same line: with the temperature in degrees, and on the common scale. On the left
// both paths are on the map of the degrees; on the right the second one is on its own map.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createKey } from "@/scripts/learn/kit/strip";
import { degrees, descend, errorOf, inDegrees, x, y, type Line } from "../../model";
import { beside, createMap, drawTrail, pair, pointOf, writer } from "../../view";

const STEPS = 15, SLOW = 0.0007;
function* run({ rate }: { rate: number }): Generator<{ slow: Line; quick: Line }> {
  const quick = descend(x, y, 0, 0, rate, STEPS);
  for (const slow of descend(degrees, y, 0, 0, SLOW, STEPS)) yield { slow, quick: quick.next().value as Line };
}

export default defineDemo({
  initial: { rate: 0.05 },
  text: {
    it: {
      rate: "Tasso", degrees: "in gradi", scaled: "sulla scala comune", a: "a, per 10 gradi", b: "b, a 10 gradi",
      begin: "Tutte e due partono dalla stessa retta, a = 0 e b = 0: errore {error}.",
      say: "Passo {i}. In gradi: errore {slow}. Sulla scala comune: a = {a}, b = {b}, errore {quick}. In gradi è a = {a2}, b = {b2}.",
    },
    en: {
      rate: "Rate", degrees: "in degrees", scaled: "on the common scale", a: "a, per 10 degrees", b: "b, at 10 degrees",
      begin: "Both start from the same line, a = 0 and b = 0: error {error}.",
      say: "Step {i}. In degrees: error {slow}. On the common scale: a = {a}, b = {b}, error {quick}. In degrees it is a = {a2}, b = {b2}.",
    },
  },
  steps: { run, interval: 1200 },
  mount(root, context) {
    const { stepper, t: text } = context;
    const path = (of: (step: { slow: Line; quick: Line }) => Line) => Array.from({ length: stepper.index + 1 }, (_, i) => pointOf(of(stepper.at(i)!)));
    const drawings = pair(context, root, (height) => createMap(context, "degrees", height, (sheet) => {
      drawTrail(sheet, path(({ quick }) => inDegrees(quick)), { shape: "frame" });
      drawTrail(sheet, path(({ slow }) => slow));
    }), (height) => createMap(context, "scaled", height, (sheet) => drawTrail(sheet, path(({ quick }) => quick), { shape: "frame" }), { a: text("a"), b: text("b") }), [270, 290]);
    const slider = createSlider(context, "rate", { label: text("rate"), min: 0.01, max: 0.17, step: 0.01 });
    root.append(createKey([{ mark: "disc", text: text("degrees"), strong: true }, { mark: "frame", text: text("scaled"), strong: true }]), beside("knobs", slider.element));
    return () => {
      drawings.redraw();
      slider.update();
    };
  },
  say({ stepper, t: text, locale }) {
    const { slow, quick } = stepper.current, write = writer(locale), line = inDegrees(quick);
    if (!stepper.index) return text("begin", { error: errorOf(x, y, quick) });
    return text("say", { i: stepper.index, slow: write.plain(errorOf(degrees, y, slow)), a: write.plain(quick.a), b: write.plain(quick.b), quick: write.plain(errorOf(x, y, quick)), a2: write.plain(line.a), b2: write.plain(line.b) });
  },
});
