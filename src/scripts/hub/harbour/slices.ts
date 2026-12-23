// Long work of a scene's, given to the browser in short slices: other tasks (input, the navbar) run in between.
import { introWaiting } from "../../intro";

/** Work done between two pauses of a scene being made ready (ms): every task stays well under 50 ms. */
const SLICE = 12;

/** Gives the main thread back for a moment: other tasks (input, the navbar) run before the next slice. */
export function pause(): Promise<void> {
  const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  // (yield() comes back before anything else has its turn: the intro's code, arriving, must not wait for it.)
  if (scheduler?.yield && !introWaiting()) return scheduler.yield();
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => resolve();
    channel.port2.postMessage(null);
  });
}

/** Runs a generator of steps in slices of SLICE ms with a pause between them; null once aborted. */
export async function sliced<T>(steps: Generator<void, T, void>, signal: AbortSignal, slices: number[]): Promise<T | null> {
  let started = performance.now();
  for (;;) {
    const step = steps.next();
    if (step.done) {
      slices.push(performance.now() - started);
      return step.value;
    }
    if (performance.now() - started >= SLICE) {
      slices.push(performance.now() - started);
      await pause();
      if (signal.aborted) return null;
      started = performance.now();
    }
  }
}
