// The lesson's algorithms: from a model's total to a probability, the two corrections (Platt's curve and the steps
// that only go up), and how to judge a probability. The demos run these functions and the text shows them, region by
// region. Pure (tests/unit/lesson-calibrazione.test.ts).

// #region probability
export function probability(total: number, a: number, b: number) {
  return 1 / (1 + Math.exp(-(a * total + b)));
}
// #endregion

// #region isotonic
export const spam = [0, 0, 1, 0, 0, 1, 0, 1, 1, 1];

export function* isotonic(spam: number[]) {
  const steps: { sum: number; count: number }[] = [];
  for (const y of spam) {
    steps.push({ sum: y, count: 1 });
    yield steps;
    while (steps.length > 1 && share(steps.at(-2)!) > share(steps.at(-1)!)) {
      const last = steps.pop()!;
      const before = steps.pop()!;
      steps.push({ sum: before.sum + last.sum, count: before.count + last.count });
      yield steps;
    }
  }
}
// #endregion

// #region share
export function share(step: { sum: number; count: number }) {
  return step.sum / step.count;
}
// #endregion

/** A message: the filter's total, and 1 for spam. */
export interface Row {
  total: number;
  y: number;
}
export type Rule = (total: number) => number;
export interface Curve {
  a: number;
  b: number;
}

/** How bad the probabilities are, on average: the surprise at what happened (natural logarithm). */
export const logLoss = (rows: readonly Row[], { a, b }: Curve) =>
  rows.reduce((sum, { total, y }) => {
    const m = a * total + b;
    // (The same as -log p, without a p that has been rounded to 0.)
    return sum + Math.max(m, 0) - m * y + Math.log1p(Math.exp(-Math.abs(m)));
  }, 0) / rows.length;

/** Platt's curve: the a and b with the lowest loss. (Newton's steps, halved when they go too far.) */
export function platt(rows: readonly Row[]): Curve {
  let now: Curve = { a: 0.1, b: 0 };
  for (let turn = 0; turn < 60; turn++) {
    let ga = 0, gb = 0, aa = 1e-9, ab = 0, bb = 1e-9;
    for (const { total, y } of rows) {
      const p = probability(total, now.a, now.b), off = p - y, w = p * (1 - p);
      ga += off * total;
      gb += off;
      aa += w * total * total;
      ab += w * total;
      bb += w;
    }
    const det = aa * bb - ab * ab, da = (bb * ga - ab * gb) / det, db = (aa * gb - ab * ga) / det;
    if (Math.abs(da) + Math.abs(db) < 1e-10) break;
    let size = 1;
    const moved = () => ({ a: now.a - size * da, b: now.b - size * db });
    while (size > 1e-6 && logLoss(rows, moved()) > logLoss(rows, now)) size /= 2;
    now = moved();
  }
  return now;
}

/** The steps that only go up, on real rows: from each total on, the share of its step. */
export function stairs(rows: readonly Row[]): { from: number; share: number; count: number }[] {
  const steps: { from: number; sum: number; count: number }[] = [];
  for (const { total, y } of [...rows].sort((p, q) => p.total - q.total)) {
    // (Equal totals must get equal answers.)
    if (steps.at(-1)?.from === total) {
      steps.at(-1)!.sum += y;
      steps.at(-1)!.count++;
    } else steps.push({ from: total, sum: y, count: 1 });
  }
  const up: typeof steps = [];
  for (const step of steps) {
    up.push({ ...step });
    while (up.length > 1 && share(up.at(-2)!) >= share(up.at(-1)!)) {
      const last = up.pop()!, before = up.at(-1)!;
      before.sum += last.sum;
      before.count += last.count;
    }
  }
  return up.map((step) => ({ from: step.from, share: share(step), count: step.count }));
}
export const climb = (steps: ReturnType<typeof stairs>): Rule => (total) => (steps.findLast(({ from }) => total >= from) ?? steps[0]).share;

/** The answer is the more probable one: the errors promised by the probabilities, and those made. */
export function errors(rows: readonly Row[], rule: Rule): { promised: number; made: number } {
  let promised = 0, made = 0;
  for (const { total, y } of rows) {
    const p = rule(total);
    promised += Math.min(p, 1 - p);
    if (p >= 0.5 !== (y === 1)) made++;
  }
  return { promised, made };
}
/** The mean of the squared distances between the probability and what happened. */
export const brier = (rows: readonly Row[], rule: Rule) => rows.reduce((sum, { total, y }) => sum + (rule(total) - y) ** 2, 0) / rows.length;
/** What the errors cost, when a good message blocked costs as much as `price` spam let through: it blocks from price / (price + 1) up. */
export const costOf = (rows: readonly Row[], rule: Rule, price: number) =>
  rows.reduce((sum, { total, y }) => sum + (rule(total) >= price / (price + 1) ? (y ? 0 : price) : y), 0);
