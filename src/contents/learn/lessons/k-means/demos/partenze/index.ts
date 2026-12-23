// Three centres among the twelve penguins, started where the reader wants: where they end depends on it.
import { createSlider } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { dragPoint } from "@/scripts/learn/kit/drag";
import { settle, twelve, type Point } from "../../model";
import { createRun, runWords, sayRound } from "../../running";
import { beside, between, FEW, isWide, openAtEnd, share } from "../../view";
import { rounds } from "../../walk";

const KEYS = ["x1", "y1", "x2", "y2", "x3", "y3"] as const;
type State = Record<(typeof KEYS)[number], number>;
const startOf = ({ x1, y1, x2, y2, x3, y3 }: Readonly<State>): Point[] => [{ x: x1, y: y1 }, { x: x2, y: y2 }, { x: x3, y: y3 }];
const opened = new WeakSet<object>();

export default defineDemo({
  initial: { x1: 187, y1: 36, x2: 190, y2: 39, x3: 195, y3: 36 } as State,
  text: {
    it: { ...runWords.it, x1: "Pinna 1", y1: "Becco 1", x2: "Pinna 2", y2: "Becco 2", x3: "Pinna 3", y3: "Becco 3" },
    en: { ...runWords.en, x1: "Flipper 1", y1: "Bill 1", x2: "Flipper 2", y2: "Bill 2", x3: "Flipper 3", y3: "Bill 3" },
  },
  steps: { run: (state) => rounds(twelve, startOf(state)), interval: 1200 },
  mount(root, context) {
    const { store, stepper, signal, t: text } = context;
    openAtEnd(opened, stepper);
    const { field, update } = createRun(context, { box: FEW, equal: true, threads: true, points: () => twelve, height: () => share(context, isWide() ? 330 : 440, 180, 360) });
    const knobs = KEYS.map((key) => createSlider(context, key, { label: text(key), min: key[0] === "x" ? 180 : 32, max: key[0] === "x" ? 234 : 58 }));
    root.append(field.canvas, beside("knobs three", ...knobs.map(({ element }) => element)));
    dragPoint(field.canvas, field.plot, {
      grab(at, touch) {
        const unit = field.unit(), gaps = startOf(store.get()).map((c) => Math.hypot((c.x - at.x) * unit.x, (c.y - at.y) * unit.y)), near = Math.min(...gaps);
        return near <= (touch ? 30 : 16) ? { g: gaps.indexOf(near) } : null;
      },
      from: ({ g }) => startOf(store.get())[g],
      move: ({ g }, to) => void store.set({ [KEYS[2 * g]]: between(Math.round(to.x), 180, 234), [KEYS[2 * g + 1]]: between(Math.round(to.y), 32, 58) }),
    }, signal);
    return () => {
      for (const knob of knobs) knob.update();
      update();
    };
  },
  say: sayRound,
  goals: { best: (state) => settle(twelve, startOf(state)).total < 145.5 },
});
