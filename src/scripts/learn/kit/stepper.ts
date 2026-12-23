// Walks through a real algorithm one step at a time. The algorithm is a generator that yields what it has
// just done; every step is copied as it comes and kept, so going back shows exactly what was there, and the
// algorithm runs once. A long run is worked out a slice at a time, never holding the page.
// Pure: no DOM (tests/unit/kit-stepper.test.ts).

export interface StepperOptions {
  /** From one step to the next at speed 1, in ms. */
  interval?: number;
  /** The most steps a run may have: an endless algorithm stops here. */
  limit?: number;
  /** Steps worked out beyond the current one (at least 1): when they reach the end, `total` is known. */
  ahead?: number;
  /** Where the algorithm's errors go. Without it they are thrown. */
  onError?: (error: unknown) => void;
}

export interface Stepper<S> {
  readonly current: S;
  /** A step worked out already, to read only: all those up to `index` are. A step can hold just what it changed. */
  at(index: number): S | undefined;
  readonly index: number;
  /** How many steps there are, once known. */
  readonly total: number | undefined;
  /** On the last step. */
  readonly done: boolean;
  /** The last step is only where the cap fell: `limit` steps, or BUDGET values. */
  readonly capped: boolean;
  /** On its way to a step asked for: a long run takes more than one slice to get there. */
  readonly seeking: boolean;
  readonly playing: boolean;
  /** 1 is normal, 2 twice as fast. */
  speed: number;
  /** ms from one step to the next at this speed. */
  readonly pace: number;
  /** The next step at once, then one every `pace`; from the last step, from the start. */
  play(): void;
  pause(): void;
  next(): void;
  back(): void;
  restart(): void;
  /** Goes to a step, or to the nearest there is (`Infinity`: the last). */
  seek(index: number): void;
  /**
   * Another run (other data, other parameters) in place of this one, paused on step `at`. False: it fails, and
   * this one stays as it was.
   */
  load(run: () => Iterator<S>, at?: number): boolean;
  subscribe(listener: () => void): () => void;
  destroy(): void;
}

/** The most values (numbers, mostly) the steps of a run may hold together: 8 MB of them. */
const BUDGET = 1_000_000;
/** ms of work in one go: less than a frame. */
const SLICE = 10;

/** How many values a step holds, 8 bytes each. */
function sizeOf(value: unknown): number {
  if (typeof value === "string") return 1 + value.length / 8;
  if (typeof value !== "object" || value === null) return 1;
  if (ArrayBuffer.isView(value)) return value.byteLength / 8;
  if (Array.isArray(value) && typeof value[0] === "number") return value.length;
  let size = 1;
  for (const inner of value instanceof Map ? [...value].flat() : value instanceof Set ? value : Object.values(value)) size += sizeOf(inner);
  return size;
}

export function createStepper<S>(run: () => Iterator<S>, options: StepperOptions = {}): Stepper<S> {
  const { interval = 1000, limit = 5000, ahead = 1 } = options;
  const fail = options.onError ?? ((error: unknown) => { throw error; });
  const listeners = new Set<() => void>();
  let steps: S[] = [];
  let algorithm: Iterator<S> | undefined;
  let capped = false;
  let held = 0;
  let index = 0;
  /** The step asked for: `index`, once the run has got there. */
  let wanted = 0;
  let speed = 1;
  let playing = false;
  let alive = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let slice: ReturnType<typeof setTimeout> | undefined;

  /** Works out the steps up to `last`, as far as there are any and the time goes. */
  function produce(last: number): void {
    const until = performance.now() + SLICE;
    while (algorithm && steps.length <= last) {
      const { done, value } = algorithm.next();
      if (done) {
        algorithm = undefined;
      } else if (steps.length === limit || (steps.length && held > BUDGET)) {
        capped = true;
        close();
      } else {
        steps.push(structuredClone(value));
        held += sizeOf(value);
      }
      if (performance.now() > until) return;
    }
  }
  function close(): void {
    const open = algorithm;
    algorithm = undefined;
    open?.return?.();
  }
  /** Towards the step asked for, and beyond it; what does not fit in this slice comes in the next ones. */
  function work(): void {
    const last = wanted + Math.max(1, ahead);
    clearTimeout(slice);
    produce(last);
    index = Math.max(0, Math.min(wanted, steps.length - 1));
    if (algorithm && steps.length <= last) slice = setTimeout(goOn, 0);
  }
  function goOn(): void {
    const before = index;
    if (safely(work) && (index !== before || !algorithm)) tell();
  }
  /** The run ends where the algorithm fails. False: it did, and whoever hears of it may have loaded another. */
  function safely(job: () => void): boolean {
    try {
      job();
      return true;
    } catch (error) {
      algorithm = undefined;
      index = Math.max(0, Math.min(wanted, steps.length - 1));
      rest();
      fail(error);
      return false;
    }
  }
  const stepOf = (target: number) => (target > 0 ? Math.trunc(target) : 0);
  function moveTo(target: number): boolean {
    wanted = stepOf(target);
    return safely(work);
  }
  function begin(from: () => Iterator<S>, at: number): void {
    steps = [];
    held = 0;
    capped = false;
    wanted = stepOf(at);
    algorithm = from();
    produce(0);
    if (!steps.length) throw new Error("The algorithm must yield at least one step");
    work();
  }
  const isDone = () => !algorithm && index >= steps.length - 1;

  function rest(): void {
    clearTimeout(timer);
    playing = false;
  }
  function wait(): void {
    clearTimeout(timer);
    timer = setTimeout(advance, interval / speed);
  }
  function advance(): void {
    if (!moveTo(index + 1)) return;
    if (isDone()) rest();
    else if (playing) wait();
    tell();
  }
  function tell(): void {
    for (const listener of [...listeners]) listener();
  }
  /** A step chosen by hand. */
  function go(target: number): void {
    if (!alive) return;
    const before = index, was = playing, known = !algorithm;
    rest();
    // (The end of the run may have been reached without a step more: the total is news.)
    if (moveTo(target) && (index !== before || was || !algorithm !== known)) tell();
  }

  safely(() => begin(run, 0));

  return {
    get current() { return steps[index]; },
    at: (i) => steps[i],
    get index() { return index; },
    get total() { return algorithm ? undefined : steps.length; },
    get done() { return isDone(); },
    get capped() { return capped; },
    get seeking() { return algorithm !== undefined && index < wanted; },
    get playing() { return playing; },
    get pace() { return interval / speed; },
    get speed() { return speed; },
    set speed(value) {
      if (!alive || value === speed || !(value > 0)) return;
      speed = value;
      if (playing) wait();
      tell();
    },
    play() {
      if (!alive || playing || (isDone() && index === 0)) return;
      playing = true;
      if (!isDone()) return advance();
      if (!moveTo(0)) return;
      wait();
      tell();
    },
    pause() {
      if (!playing) return;
      rest();
      tell();
    },
    next: () => go(index + 1),
    back: () => go(index - 1),
    restart: () => go(0),
    seek: go,
    load(next, at = 0) {
      if (!alive) return false;
      const old = { steps, algorithm, capped, held, index, wanted };
      clearTimeout(slice);
      try {
        begin(next, at);
      } catch {
        ({ steps, algorithm, capped, held, index, wanted } = old);
        if (algorithm) slice = setTimeout(goOn, 0);
        return false;
      }
      old.algorithm?.return?.();
      rest();
      tell();
      return true;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    destroy() {
      rest();
      clearTimeout(slice);
      alive = false;
      listeners.clear();
      close();
    },
  };
}
