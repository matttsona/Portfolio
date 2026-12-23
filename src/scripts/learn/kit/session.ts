// A demo at work, apart from the page: its store, and its algorithm run on what the store holds. It outlives
// the drawing, so the other language finds the same numbers on the same step. Pure: no DOM.
import { createStepper, type Stepper } from "./stepper.ts";
import { createStore, type Store } from "./store.ts";

export interface Steps<T extends object, S> {
  /** The algorithm on this state: yields a plain object at each step, at least one. */
  run(state: Readonly<T>): Iterator<S>;
  /** The keys the algorithm reads: a change to any other leaves the run alone. All of them, if left out. */
  inputs?: (keyof T)[];
  /** ms from one step to the next at speed 1. */
  interval?: number;
}

export interface SessionDefinition<T extends object, S> {
  initial: T;
  /** Can the algorithm run on this state? For limits that depend on another value: a window no wider than the data. */
  accepts?(state: Readonly<T>): boolean;
  steps?: Steps<T, S>;
}

export interface Session<T extends object, S> {
  readonly store: Store<T>;
  readonly stepper: Stepper<S>;
  /** The numbers or the step have changed, or a change was refused: once each time, with both already in agreement. */
  subscribe(listener: () => void): () => void;
  destroy(): void;
}

/**
 * An edit the algorithm cannot take changes nothing: the last good run stays, and `store.refused` says what was
 * asked. `onError` hears only of the first values failing: nothing is left to go back to.
 */
export function createSession<T extends object, S>(definition: SessionDefinition<T, S>, onError: (error: unknown) => void): Session<T, S> {
  const { initial, steps, accepts = () => true } = definition;
  /**
   * Where to go back if this run fails further on, after its edit was taken; the last is the nearest. The first
   * values, the last whose run is known to end well, and the ones just before, whose run may have had no time to.
   */
  let earlier: Readonly<T>[] = [];
  /** This change has loaded another run, which has told already. */
  let told = false;
  const store = createStore(initial, { take, onRefused: () => tell() });
  if (!accepts(store.get())) throw new Error("The demo does not accept its own initial values");
  const run = () => steps?.run(store.get()) ?? [undefined as S].values();
  // (All of it, in slices: "3 / 12" is there from the start.)
  const stepper = createStepper<S>(run, { ahead: Infinity, interval: steps?.interval, onError: failLate });
  const first = store.get();
  let proven = first;

  function take(state: Readonly<T>, before: Readonly<T>): boolean {
    if (!accepts(state)) return false;
    const keys = steps ? (steps.inputs ?? (Object.keys(state) as (keyof T)[])) : [];
    if (keys.every((key) => Object.is(state[key], before[key]))) return true;
    // Seen to the end, it stays at the end: the reader sees the result move with the numbers.
    const atEnd = (stepper.done && stepper.index > 0) || stepper.seeking;
    const good = stepper.total !== undefined;
    if (!stepper.load(run, atEnd ? Infinity : 0)) return false;
    if (good) proven = before;
    earlier = [...new Set([first, proven, before])];
    return (told = true);
  }
  function failLate(error: unknown): void {
    const back = earlier.pop();
    if (!back) return onError(error);
    const rest = earlier, was = proven, failed = store.get();
    store.undo(back);
    // (What failed is not one to come back to.)
    [earlier, proven] = [rest, was];
    // (It was good once and is not now: further back.)
    if (store.get() === failed) failLate(error);
  }
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const listener of [...listeners]) listener();
  };
  stepper.subscribe(tell);
  store.subscribe(() => {
    if (!told) tell();
    told = false;
  });
  return {
    store,
    stepper,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    destroy() {
      listeners.clear();
      stepper.destroy();
    },
  };
}
