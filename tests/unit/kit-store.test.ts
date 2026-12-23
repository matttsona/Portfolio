import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { createSession, type SessionDefinition } from "../../src/scripts/learn/kit/session.ts";
import { createStore } from "../../src/scripts/learn/kit/store.ts";

// The kit works in slices of time. The clock here moves only when an algorithm says it has worked, so that a slow
// computer changes nothing.
let clock = 0;
mock.method(performance, "now", () => clock);

/** Lets the slices go on until something is so. */
async function until(isSo: () => boolean): Promise<void> {
  for (let tries = 0; !isSo(); tries++) {
    assert.ok(tries < 20_000, "it never comes");
    await new Promise((done) => setTimeout(done, 0));
  }
}
const unexpected = (error: unknown): void => { throw error; };

test("set merges, tells what changed, and is silent when nothing did", () => {
  const store = createStore({ a: 1, b: 2 });
  const heard: [object, object][] = [];
  const stop = store.subscribe((now, before) => heard.push([now, before]));
  store.set({ a: 5 });
  store.set({ a: 5 });
  assert.deepEqual(store.get(), { a: 5, b: 2 });
  assert.deepEqual(heard, [[{ a: 5, b: 2 }, { a: 1, b: 2 }]]);
  stop();
  store.set({ a: 6 });
  assert.equal(heard.length, 1);
});

test("reset gives back the first values, whatever was done to them", () => {
  const initial = { list: [1, 2, 3] };
  const store = createStore(initial);
  store.get().list.push(4);
  store.set({ list: [9] });
  store.reset();
  assert.deepEqual(store.get(), { list: [1, 2, 3] });
  assert.deepEqual(initial, { list: [1, 2, 3] });
});

const sums: SessionDefinition<{ values: number[]; note: string }, { sum: number }> = {
  initial: { values: [1, 2, 3], note: "" },
  steps: {
    inputs: ["values"],
    *run({ values }) {
      let sum = 0;
      for (const v of values) yield { sum: (sum += v) };
    },
  },
};

test("session: an edit while playing never leaves an old step on screen", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { store, stepper, subscribe } = createSession(sums, unexpected);
    const heard: [number, number, number][] = [];
    subscribe(() => heard.push([store.get().values.length, stepper.index, stepper.current.sum]));
    stepper.play();
    store.set({ values: [10, 20] });
    mock.timers.tick(10_000);
    assert.deepEqual(heard, [[3, 1, 3], [2, 0, 10]]);
    assert.equal(stepper.playing, false);
  } finally {
    mock.timers.reset();
  }
});

test("session: at the end it stays at the end; other keys do not touch the run", () => {
  const { store, stepper } = createSession(sums, unexpected);
  assert.equal(stepper.total, 3);
  stepper.seek(1);
  store.set({ note: "x" });
  assert.equal(stepper.index, 1);
  stepper.seek(Infinity);
  store.set({ values: [4, 4, 4, 4] });
  assert.equal(stepper.index, 3);
  assert.equal(stepper.current.sum, 16);
});

test("session: a demo without an algorithm has one step", () => {
  assert.equal(createSession({ initial: { t: 1 } }, unexpected).stepper.done, true);
});

/** Work that takes this many ms. */
const burn = (ms: number) => void (clock += ms);

/** Fails at once with more than 3 values, and only at its 2000th step with a 13 among them. */
const fragile: SessionDefinition<{ values: number[]; width: number }, { i: number }> = {
  initial: { values: [1, 2, 3], width: 2 },
  accepts: ({ values, width }) => width <= values.length,
  steps: {
    *run({ values }) {
      if (values.length > 3) throw new Error("too many");
      for (let i = 0; i < 3000; i++) {
        // (Longer than a slice: what follows comes in a later one, after the edit was taken.)
        if (i === 1000) burn(20);
        if (i === 2000 && values.includes(13)) throw new Error("late");
        yield { i };
      }
    },
  },
};

test("session: an edit it cannot take changes nothing, and says which", () => {
  const { store, stepper, subscribe } = createSession(fragile, unexpected);
  let heard = 0;
  subscribe(() => heard++);
  stepper.seek(5);
  heard = 0;
  assert.equal(store.set({ width: 9 }), false, "refused by accepts");
  assert.deepEqual([store.get().width, store.refused, stepper.index, heard], [2, ["width"], 5, 1]);
  assert.equal(store.set({ values: [1, 2, 3, 4] }), false, "its run fails");
  assert.deepEqual([store.get().values, store.refused, stepper.index, stepper.current.i, heard], [[1, 2, 3], ["values"], 5, 5, 2]);
  stepper.next();
  assert.equal(stepper.current.i, 6, "the good run goes on");
  assert.equal(store.set({ values: [3, 2, 1] }), true);
  assert.deepEqual([store.refused, stepper.index], [[], 0]);
});

test("session: a run that fails further on goes back to the last good one", async () => {
  const { store, stepper } = createSession(fragile, unexpected);
  store.set({ values: [7, 8, 9] });
  store.set({ values: [13, 8, 9] });
  assert.deepEqual(store.get().values, [13, 8, 9]);
  await until(() => stepper.total === 3000);
  assert.deepEqual([store.get().values, store.refused], [[7, 8, 9], ["values"]]);
  store.reset();
  assert.deepEqual([store.get().values, store.refused], [[1, 2, 3], []]);
  assert.equal(stepper.current.i, 0);
});

test("session: two edits in a row that fail further on go back to the last run seen to the end", async () => {
  const errors: unknown[] = [];
  const { store, stepper } = createSession(fragile, (error) => errors.push(error));
  const settled = () => until(() => stepper.total === 3000);
  await settled();
  store.set({ values: [7, 8, 9] });
  await settled();
  store.set({ values: [13, 8, 9] });
  store.set({ values: [13, 13, 9] });
  await settled();
  assert.deepEqual([store.get().values, store.refused, errors], [[7, 8, 9], ["values"], []]);
});

test("session: values that cannot be gone back to are passed over", async () => {
  let healthy = true;
  const { store, stepper } = createSession<{ k: number }, { i: number }>({
    initial: { k: 1 },
    steps: { *run({ k }) {
      if (k === 2 && !healthy) throw new Error("not any more");
      yield { i: 0 };
      burn(20);
      yield { i: 1 };
      if (k === 3) throw new Error("late");
    } },
  }, unexpected);
  await arrived({ stepper });
  store.set({ k: 2 });
  await arrived({ stepper });
  store.set({ k: 3 });
  healthy = false;
  await until(() => store.get().k !== 3);
  assert.equal(store.get().k, 1);
});

test("session: only the first values can end a demo", () => {
  const errors: unknown[] = [];
  createSession({ ...fragile, initial: { values: [1, 2, 3, 4], width: 1 } }, (error) => errors.push(error));
  assert.match(String(errors[0]), /too many/);
  assert.throws(() => createSession({ ...fragile, initial: { values: [1], width: 2 } }, unexpected), /initial values/);
});

// A 3x3 kernel over a 64x64 picture: one step for each cell.
const SIDE = 64;
const picture = Array.from({ length: SIDE * SIDE }, (_, i) => (i * 7919) % 256);
const cellOf = (centre: number, at: number) => {
  let sum = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = (at % SIDE) + dx, y = Math.floor(at / SIDE) + dy;
      if (x >= 0 && y >= 0 && x < SIDE && y < SIDE) sum += picture[y * SIDE + x] * (dx || dy ? 1 : centre);
    }
  }
  return sum;
};
const grid = (whole: boolean): SessionDefinition<{ centre: number }, { at: number; value: number; output?: number[] }> => ({
  initial: { centre: 1 },
  steps: {
    *run({ centre }) {
      const output: number[] = [];
      for (let at = 0; at < picture.length; at++) {
        const value = cellOf(centre, at);
        burn(0.05); // about 200 ms for the whole picture
        output.push(value);
        yield whole ? { at, value, output } : { at, value };
      }
    },
  },
});
const arrived = ({ stepper }: { stepper: { seeking: boolean; total?: number } }) => until(() => !stepper.seeking && stepper.total !== undefined);

test("a 64x64 grid: a step holds one cell, and the earlier ones give the rest", async () => {
  const session = createSession(grid(false), unexpected);
  await arrived(session);
  const { store, stepper } = session;
  assert.deepEqual([stepper.total, stepper.capped], [4096, false]);
  stepper.seek(Infinity);
  store.set({ centre: 5 });
  await arrived(session);
  assert.equal(stepper.index, 4095);
  const output = Array.from({ length: stepper.index + 1 }, (_, i) => stepper.at(i)!.value);
  assert.deepEqual(output, picture.map((_, at) => cellOf(5, at)));
  assert.equal(stepper.at(4096), undefined);
  assert.equal(stepper.at(-1), undefined);
});

test("a slider dragged at the end of a long run never holds the page, even with heavy steps", async () => {
  for (const whole of [false, true]) {
    const session = createSession(grid(whole), unexpected);
    const { store, stepper } = session;
    stepper.seek(Infinity);
    await arrived(session);
    // Steps that hold it all stop at the budget instead of filling the memory.
    assert.equal(stepper.capped, whole);
    for (let centre = 2; centre < 22; centre++) {
      const from = clock;
      store.set({ centre });
      assert.ok(clock - from < 25, `an edit takes ${clock - from} ms`);
      assert.equal(stepper.current.value, cellOf(centre, stepper.index), "what it shows is the new run's");
      await new Promise((done) => setTimeout(done, 0));
    }
    await arrived(session);
    assert.equal(stepper.done, true, "and it stays at the end");
  }
});

test("a slow algorithm is worked out in slices, on to the end that was asked for", async () => {
  const session = createSession<{ k: number }, number>({ initial: { k: 1 }, steps: { *run({ k }) {
    for (let i = 0; i < 120; i++) {
      burn(1);
      yield i * k;
    }
  } } }, unexpected);
  await arrived(session);
  session.stepper.seek(Infinity);
  for (let k = 2; k < 6; k++) {
    const from = clock;
    session.store.set({ k });
    assert.ok(clock - from < 25, `an edit takes ${clock - from} ms`);
    assert.ok(session.stepper.seeking);
    assert.equal(session.stepper.current, session.stepper.index * k);
  }
  await arrived(session);
  assert.equal(session.stepper.current, 119 * 5);
});
