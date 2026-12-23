// The lesson's algorithm: gradient descent for a straight line, one step at a time. The demos run these functions and
// the text shows them, region by region. Pure (tests/unit/lesson-gradiente.test.ts).

// #region step
export function step(value: number, slope: number, rate: number) {
  return value - rate * slope;
}
// #endregion

// #region slopes
export function slopes(x: number[], y: number[], a: number, b: number) {
  let slopeA = 0;
  let slopeB = 0;
  for (let i = 0; i < x.length; i++) {
    const residual = y[i] - (a * x[i] + b);
    slopeA = slopeA - 2 * residual * x[i];
    slopeB = slopeB - 2 * residual;
  }
  return { slopeA, slopeB };
}
// #endregion

// #region descend
export function* descend(x: number[], y: number[], a = 0, b = 0, rate = 0.02, steps = 12) {
  yield { a, b };
  for (let i = 0; i < steps; i++) {
    const { slopeA, slopeB } = slopes(x, y, a, b);
    a = step(a, slopeA, rate);
    b = step(b, slopeB, rate);
    yield { a, b };
  }
}
// #endregion

/** The six days: the mean temperature in °C, the bikes in thousands. */
export const degrees = [-6, 4, 9, 13, 17, 23];
export const y = [6, 12, 18, 22, 19, 31];
/** The common scale: tens of degrees above the mean of the six days. */
export const MEAN = 10, TEN = 10;
export const toScale = (degree: number) => (degree - MEAN) / TEN;
export const x = degrees.map(toScale);

export interface Line {
  a: number;
  b: number;
}
/** The same line, for a temperature in degrees. */
export const inDegrees = ({ a, b }: Line): Line => ({ a: a / TEN, b: b - (a * MEAN) / TEN });
/** The bottom of the map, in degrees and on the common scale: what least squares give (previous lesson). */
export const BOTTOM: Line = { a: 0.8, b: 10 }, BOTTOM_SCALED: Line = { a: 8, b: 18 };

export const residuals = (x: readonly number[], y: readonly number[], { a, b }: Line) => x.map((v, i) => y[i] - (a * v + b));
export const errorOf = (x: readonly number[], y: readonly number[], line: Line) => residuals(x, y, line).reduce((sum, r) => sum + r * r, 0);

/** One parameter only: from `value`, with the slope of whatever curve. */
export function* downhill(value: number, slopeAt: (value: number) => number, rate: number, steps: number): Generator<{ value: number; slope: number }> {
  for (let i = 0; i <= steps; i++) {
    const slope = slopeAt(value);
    yield { value, slope };
    value = step(value, slope, rate);
  }
}
/** The slope measured: go a little further, and see how much the error changes. */
export const measured = (error: (value: number) => number, at: number, move: number) => (error(at + move) - error(at)) / move;

/** With the slope of the line held at `a`, the error and its slope for each b. */
export const alone = (a: number) => ({
  error: (b: number) => errorOf(degrees, y, { a, b }),
  slope: (b: number) => slopes(degrees, y, a, b).slopeB,
});

/** A few examples at a time: the slope is the mean over them, `order` says which come next, at each round. */
export function* inBatches(x: readonly number[], y: readonly number[], order: (round: number) => number[], size: number, rate: number, rounds: number): Generator<Line & { read: number }> {
  let a = 0, b = 0, read = 0;
  yield { a, b, read };
  for (let round = 0; round < rounds; round++) {
    const days = order(round);
    for (let from = 0; from < days.length; from += size) {
      const batch = days.slice(from, from + size);
      const { slopeA, slopeB } = slopes(batch.map((i) => x[i]), batch.map((i) => y[i]), a, b);
      a = step(a, slopeA / batch.length, rate);
      b = step(b, slopeB / batch.length, rate);
      yield { a, b, read: (read += batch.length) };
    }
  }
}

/** Two curves made up for the lesson: one with two bottoms, one almost flat far from its only bottom. */
export const curves = {
  two: { error: (w: number) => w ** 4 / 4 - (13 * w ** 3) / 3 + 22 * w ** 2 - 32 * w + 50, slope: (w: number) => (w - 1) * (w - 4) * (w - 8) },
  flat: { error: (w: number) => 60 - 200 / (4 + (w - 7) ** 2), slope: (w: number) => (400 * (w - 7)) / (4 + (w - 7) ** 2) ** 2 },
};
