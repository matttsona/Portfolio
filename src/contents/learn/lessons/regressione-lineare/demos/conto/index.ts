// The least squares on the six days.
import { defineDemo } from "@/scripts/learn/kit/demo";
import { count, countWords, createCount, sayCount } from "../../counting";
import { x, y } from "../../model";

export default defineDemo({
  initial: { x, y },
  text: countWords,
  steps: { run: count, interval: 2400 },
  mount(root, context) {
    const { chart, update } = createCount(context, { rest: 170 });
    root.append(chart.canvas);
    return update;
  },
  say: sayCount,
});
