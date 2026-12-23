// The code's own demo: the reader's twelve points and starting centres, in the panel, and the run on them.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { bill, flipper, pointsOf, settle, startBill, startFlipper } from "../../model";
import { createRun, runWords, sayRound } from "../../running";
import { FEW, isWide, openAtEnd, share } from "../../view";
import { rounds } from "../../walk";

interface State {
  flipper: number[];
  bill: number[];
  startFlipper: number[];
  startBill: number[];
}
const pointsIn = ({ flipper, bill }: Readonly<State>) => pointsOf(flipper, bill);
const startIn = ({ startFlipper, startBill }: Readonly<State>) => pointsOf(startFlipper, startBill);
const opened = new WeakSet<object>();

export default defineDemo({
  initial: { flipper, bill, startFlipper, startBill } as State,
  text: runWords,
  steps: { run: (state) => rounds(pointsIn(state), startIn(state)), interval: 1200 },
  mount(root, context) {
    openAtEnd(opened, context.stepper);
    const { field, update } = createRun(context, { box: FEW, equal: true, threads: true, points: () => pointsIn(context.store.get()), height: () => share(context, isWide() ? 210 : 260, 190, 400) });
    root.append(field.canvas);
    return update;
  },
  say: sayRound,
  goals: { three: (state) => startIn(state).length === 3 && settle(pointsIn(state), startIn(state)).total < 150 },
});
