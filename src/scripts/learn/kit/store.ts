// What the reader can change in a demo: its data and its parameters. One store for each demo, shared by its
// two languages, the code panel and the exercises. Pure: no DOM.

export interface Store<T extends object> {
  get(): Readonly<T>;
  /** Replaces the values given; the rest stays. False: they cannot be taken, and nothing has changed. */
  set(patch: Partial<T>): boolean;
  /** The keys of the last change, if it could not be taken. */
  readonly refused: readonly (keyof T)[];
  /** Hears of every change, with the state before it. */
  subscribe(listener: (state: Readonly<T>, before: Readonly<T>) => void): () => void;
  /** The first values again. */
  reset(): void;
  /** Goes back to an earlier state: the change since then turned out to be one that cannot be taken. */
  undo(state: Readonly<T>): void;
}

export interface StoreOptions<T> {
  /** Tries a new state, already in the store: false puts the one before back, and nobody hears of it. */
  take?: (state: Readonly<T>, before: Readonly<T>) => boolean;
  /** `refused` has changed. */
  onRefused?: () => void;
}

export function createStore<T extends object>(initial: T, { take = () => true, onRefused = () => {} }: StoreOptions<T> = {}): Store<T> {
  const first = structuredClone(initial);
  const listeners = new Set<(state: Readonly<T>, before: Readonly<T>) => void>();
  let state = structuredClone(first);
  let refused: (keyof T)[] = [];

  function refuse(keys: (keyof T)[]): void {
    if (!keys.length && !refused.length) return;
    refused = keys;
    onRefused();
  }
  function set(patch: Partial<T>): boolean {
    const before = state;
    const keys = (Object.keys(patch) as (keyof T)[]).filter((key) => !Object.is(patch[key], before[key]));
    if (keys.length) {
      const old = refused;
      refused = [];
      state = { ...before, ...patch };
      if (!take(state, before)) {
        state = before;
        refused = old;
        refuse(keys);
        return false;
      }
      for (const listener of [...listeners]) listener(state, before);
    } else refuse([]);
    return true;
  }
  return {
    get: () => state,
    get refused() { return refused; },
    set,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    reset: () => void set(structuredClone(first)),
    undo(earlier) {
      const keys = (Object.keys(earlier) as (keyof T)[]).filter((key) => !Object.is(earlier[key], state[key]));
      set(earlier);
      refuse(keys);
    },
  };
}
