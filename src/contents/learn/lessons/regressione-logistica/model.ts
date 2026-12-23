// The lesson's algorithm: logistic regression, learnt by gradient descent. The demos run it and the text shows it.
// Pure (tests/unit/lesson-logistica.test.ts).

// #region sigmoid
export function sigmoid(z: number) {
  return 1 / (1 + Math.exp(-z));
}
// #endregion

// #region slopes
export function slopes(x: number[], y: number[], w: number, b: number) {
  let slopeW = 0;
  let slopeB = 0;
  for (let i = 0; i < x.length; i++) {
    const p = sigmoid(w * x[i] + b);
    slopeW += (p - y[i]) * x[i];
    slopeB += p - y[i];
  }
  return { slopeW: slopeW / x.length, slopeB: slopeB / x.length };
}
// #endregion

// #region learn
export const x = [0, 0, 1, 2, 4, 6, 11, 14];
export const y = [0, 0, 0, 0, 1, 0, 1, 1];
export const rate = 0.1;
export const steps = 200;

export function* learn(x: number[], y: number[], rate: number, steps: number) {
  let w = 0;
  let b = 0;
  yield { w, b };
  for (let i = 0; i < steps; i++) {
    const { slopeW, slopeB } = slopes(x, y, w, b);
    w -= rate * slopeW;
    b -= rate * slopeB;
    yield { w, b };
  }
}
// #endregion

/** What one answer costs: the more sure of the wrong thing, the more. */
export const cost = (p: number, y: number) => -Math.log(y ? p : 1 - p);
/** The mean cost of a curve. */
export const costOf = (x: readonly number[], y: readonly number[], w: number, b: number) => x.reduce((sum, v, i) => sum + cost(sigmoid(w * v + b), y[i]), 0) / x.length;

/** The straight line of least squares through the same points (lesson "La regressione lineare"). */
export function straight(x: readonly number[], y: readonly number[]): { a: number; b: number } {
  const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const mx = mean(x), my = mean(y);
  let xy = 0, xx = 0;
  x.forEach((v, i) => {
    xy += (v - mx) * (y[i] - my);
    xx += (v - mx) ** 2;
  });
  return { a: xy / xx, b: my - (xy / xx) * mx };
}

/** A message as the numbers of its words. */
export interface Message {
  y: number;
  words: readonly number[];
}
export const totalOf = ({ words }: Message, w: ArrayLike<number>, b: number) => words.reduce((sum, i) => sum + w[i], b);
/** The same descent with a weight for each word, on many messages; one yield every `every` steps. The weights given are its own: they change. */
export function* learnWords(messages: readonly Message[], size: number, rate: number, steps: number, every: number): Generator<{ step: number; w: Float64Array; b: number }> {
  const w = new Float64Array(size), slope = new Float64Array(size);
  let b = 0;
  yield { step: 0, w, b };
  for (let step = 1; step <= steps; step++) {
    let slopeB = 0;
    slope.fill(0);
    for (const message of messages) {
      const miss = sigmoid(totalOf(message, w, b)) - message.y;
      slopeB += miss;
      for (const i of message.words) slope[i] += miss;
    }
    b -= (rate * slopeB) / messages.length;
    for (let i = 0; i < size; i++) w[i] -= (rate * slope[i]) / messages.length;
    if (step % every === 0) yield { step, w, b };
  }
}
