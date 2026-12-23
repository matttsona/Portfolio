import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { createStepper } from "../../src/scripts/learn/kit/stepper.ts";

/** Yields the same array each time, one number longer: what a real algorithm does with its output. */
function* growing(n: number) {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    out.push(i * i);
    yield { i, out };
  }
}
function* endless() {
  for (let i = 0; ; i++) yield i;
}

test("back after forward gives the very same states, even if the algorithm reuses its objects", () => {
  const s = createStepper(() => growing(6));
  const seen = [structuredClone(s.current)];
  while (!s.done) {
    s.next();
    seen.push(structuredClone(s.current));
  }
  assert.deepEqual(seen.map((x) => x.out.length), [1, 2, 3, 4, 5, 6]);
  const last = s.current;
  for (let i = 5; i >= 0; i--) {
    assert.equal(s.index, i);
    assert.deepEqual(s.current, seen[i]);
    s.back();
  }
  assert.equal(s.index, 0);
  s.seek(5);
  assert.equal(s.current, last);
});

test("the algorithm runs once, however often the reader goes back and forth", () => {
  let made = 0;
  const s = createStepper(function* () {
    for (let i = 0; i < 4; i++) {
      made++;
      yield i;
    }
  });
  s.seek(3); s.seek(0); s.seek(3); s.restart(); s.next();
  assert.equal(made, 4);
  assert.equal(s.current, 1);
});

test("done and total are known on time", () => {
  const lazy = createStepper(() => growing(3));
  assert.equal(lazy.total, undefined);
  lazy.next();
  assert.equal(lazy.done, false);
  lazy.next();
  assert.equal(lazy.done, true);
  assert.equal(lazy.total, 3);
  lazy.next();
  assert.equal(lazy.index, 2);
  assert.equal(createStepper(() => growing(3), { ahead: 10 }).total, 3);
  assert.equal(createStepper(() => growing(1)).done, true);
});

test("seek stays inside the run", () => {
  const s = createStepper(() => growing(4));
  s.seek(99);
  assert.equal(s.index, 3);
  s.seek(-5);
  assert.equal(s.index, 0);
  s.seek(Number.NaN);
  assert.equal(s.index, 0);
  s.seek(2.9);
  assert.equal(s.index, 2);
  s.seek(Infinity);
  assert.equal(s.index, 3);
});

test("the cap stops an endless algorithm, and only that one", () => {
  const s = createStepper(endless, { limit: 50, ahead: 10 });
  assert.equal(s.total, undefined);
  s.seek(Infinity);
  assert.equal(s.index, 49);
  assert.equal(s.done, true);
  assert.equal(s.capped, true);
  const exact = createStepper(() => growing(5), { limit: 5 });
  exact.seek(Infinity);
  assert.equal(exact.capped, false);
});

test("play goes one step at a time at the chosen speed, then stops by itself", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const s = createStepper(() => growing(5), { interval: 1000 });
    s.play();
    assert.equal(s.index, 1, "the first step answers the press at once");
    mock.timers.tick(999);
    assert.equal(s.index, 1);
    mock.timers.tick(1);
    assert.equal(s.index, 2);
    s.speed = 4;
    assert.equal(s.pace, 250);
    mock.timers.tick(250);
    assert.equal(s.index, 3);
    s.pause();
    mock.timers.tick(5000);
    assert.equal(s.index, 3);
    s.play();
    assert.equal(s.playing, false, "at the last step it is over");
    assert.equal(s.index, 4);
    s.play();
    assert.equal(s.index, 0, "from the end it starts again");
    assert.equal(s.playing, true);
    s.back();
    assert.equal(s.playing, false, "a step by hand takes over");
  } finally {
    mock.timers.reset();
  }
});

test("load replaces the run: nothing of the old one is left", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const s = createStepper<{ i: number; out: number[] }>(() => growing(5));
    const heard: number[] = [];
    s.subscribe(() => heard.push(s.index));
    s.play();
    s.load(() => growing(2));
    assert.equal(s.index, 0);
    assert.equal(s.playing, false);
    mock.timers.tick(10_000);
    assert.equal(s.index, 0);
    assert.deepEqual(heard, [1, 0]);
    s.load(() => growing(3), Infinity);
    assert.equal(s.index, 2);
    assert.equal(s.total, 3);
  } finally {
    mock.timers.reset();
  }
});

test("destroy stops the clock, the listeners and the algorithm", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    let closed = false, heard = 0;
    const s = createStepper(function* () {
      try {
        for (let i = 0; ; i++) yield i;
      } finally {
        closed = true;
      }
    });
    s.subscribe(() => heard++);
    s.play();
    s.destroy();
    mock.timers.tick(10_000);
    s.next();
    s.play();
    assert.equal(heard, 1);
    assert.equal(s.index, 1);
    assert.equal(closed, true);
  } finally {
    mock.timers.reset();
  }
});

test("errors: thrown to the caller, or given to onError; no step at all is one", () => {
  function* broken() {
    yield 1;
    yield 2;
    throw new Error("boom");
  }
  const s = createStepper(broken);
  assert.throws(() => s.next(), /boom/);
  const errors: unknown[] = [];
  createStepper(broken, { ahead: 5, onError: (e) => errors.push(e) });
  assert.match(String(errors[0]), /boom/);
  assert.throws(() => createStepper(() => [].values()), /at least one step/);
});

test("the end of a run is told, even when the step stays the same", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    // One step for each slice.
    let clock = 0;
    const now = mock.method(performance, "now", () => (clock += 20));
    const stepper = createStepper(() => [1, 2, 3].values());
    const heard: [number, number | undefined][] = [];
    stepper.subscribe(() => heard.push([stepper.index, stepper.total]));
    stepper.seek(Infinity);
    stepper.next();
    assert.deepEqual(heard, [[2, undefined], [2, 3]]);
    now.mock.restore();
  } finally {
    mock.timers.reset();
  }
});

test("maps, sets and long words count towards the size of a run", () => {
  const steps = {
    map: () => new Map(Array.from({ length: 1000 }, (_, i) => [i, i])),
    set: () => new Set(Array.from({ length: 2000 }, (_, i) => i)),
    text: () => "x".repeat(16_000),
    words: () => Array.from({ length: 1000 }, () => "Adelie penguin"),
  };
  for (const [name, make] of Object.entries(steps)) {
    const stepper = createStepper(function* () {
      for (let i = 0; i < 1000; i++) yield { value: make() };
    }, { ahead: Infinity });
    stepper.seek(Infinity);
    for (let slices = 0; stepper.total === undefined && slices < 2000; slices++) stepper.seek(Infinity);
    assert.equal(stepper.capped, true, name);
  }
});
