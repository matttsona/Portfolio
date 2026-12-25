// The methods the lesson compares, small and real: each learns from rows of numbers with their label, 0 or 1, and gives
// back a rule for the rows to come. The last four are checked against scikit-learn. Pure.
export type Row = readonly number[];
export type Rule = (row: Row) => number;
export type Method = (rows: readonly Row[], labels: readonly number[]) => Rule;

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const distance = (a: Row, b: Row) => a.reduce((total, value, i) => total + (value - b[i]) ** 2, 0);

/** Always the most common label. */
export const common: Method = (_, labels) => {
  const most = 2 * sum(labels) > labels.length ? 1 : 0;
  return () => most;
};

/** The most common label among the `k` nearest rows; of two as near, the first. */
export const nearest = (k: number): Method => (rows, labels) => (row) => {
  const near: { far: number; label: number }[] = [];
  rows.forEach((other, i) => {
    const far = distance(row, other);
    if (near.length === k && far >= near[k - 1].far) return;
    let at = near.length;
    while (at > 0 && near[at - 1].far > far) at--;
    near.splice(at, 0, { far, label: labels[i] });
    if (near.length > k) near.pop();
  });
  return 2 * sum(near.map(({ label }) => label)) > k ? 1 : 0;
};

/** Whatever the method says, the other label. */
export const opposite = (method: Method): Method => (rows, labels) => {
  const rule = method(rows, labels);
  return (row) => 1 - rule(row);
};

export interface Cut {
  column: number;
  at: number;
  /** The label from the cut up. */
  above: number;
  wrong: number;
}
/** The number that separates the two labels with the fewest errors, tried halfway between every two values of every column. */
export function bestCut(rows: readonly Row[], labels: readonly number[]): Cut {
  let best: Cut = { column: 0, at: 0, above: 0, wrong: Infinity };
  const ones = sum(labels);
  for (let column = 0; column < rows[0].length; column++) {
    const order = rows.map((row, i) => ({ value: row[column], label: labels[i] })).sort((a, b) => a.value - b.value);
    for (let i = 1, below = 0; i < order.length; i++) {
      below += order[i - 1].label;
      if (order[i].value === order[i - 1].value) continue;
      // Label 1 from the cut up: wrong on the ones below it and on the zeros above it.
      const wrong = below + order.length - i - (ones - below), at = (order[i].value + order[i - 1].value) / 2;
      if (wrong < best.wrong) best = { column, at, above: 1, wrong };
      if (order.length - wrong < best.wrong) best = { column, at, above: 0, wrong: order.length - wrong };
    }
  }
  return best;
}
export const threshold: Method = (rows, labels) => {
  const { column, at, above } = bestCut(rows, labels);
  return (row) => (row[column] > at ? above : 1 - above);
};

/** A straight border: logistic regression on two columns, with the light pull towards zero scikit-learn puts in (C = 1). */
export const logistic: Method = (rows, labels) => {
  let w = [0, 0, 0];
  const score = (row: Row) => w[0] + w[1] * row[0] + w[2] * row[1];
  // Newton's method: a few steps, each the solution of three equations.
  for (let step = 0; step < 50; step++) {
    const slope = [0, w[1], w[2]], bend = [[0, 0, 0], [0, 1, 0], [0, 0, 1]];
    rows.forEach((row, i) => {
      const p = 1 / (1 + Math.exp(-score(row))), x = [1, row[0], row[1]];
      for (let a = 0; a < 3; a++) {
        slope[a] += (p - labels[i]) * x[a];
        for (let b = 0; b < 3; b++) bend[a][b] += p * (1 - p) * x[a] * x[b];
      }
    });
    const move = solve(bend, slope);
    w = w.map((value, a) => value - move[a]);
    if (Math.max(...move.map(Math.abs)) < 1e-9) break;
  }
  return (row) => (score(row) > 0 ? 1 : 0);
};
/** The three numbers that multiplied by `table` give `goal`: elimination, with the largest pivot. */
function solve(table: number[][], goal: number[]): number[] {
  const rows = table.map((row, i) => [...row, goal[i]]);
  for (let i = 0; i < 3; i++) {
    const pivot = [0, 1, 2].slice(i).reduce((best, r) => (Math.abs(rows[r][i]) > Math.abs(rows[best][i]) ? r : best));
    [rows[i], rows[pivot]] = [rows[pivot], rows[i]];
    for (let r = 0; r < 3; r++) {
      if (r === i) continue;
      const times = rows[r][i] / rows[i][i];
      for (let c = i; c < 4; c++) rows[r][c] -= times * rows[i][c];
    }
  }
  return rows.map((row, i) => row[3] / row[i]);
}

/** Naive Bayes with a bell for each label and column: the label under whose bells the row is more probable. */
export const bayes: Method = (rows, labels) => {
  const bells = [0, 1].map((label) => {
    const own = rows.filter((_, i) => labels[i] === label);
    const columns = rows[0].map((_, column) => {
      const values = own.map((row) => row[column]), middle = sum(values) / values.length;
      return { middle, variance: sum(values.map((value) => (value - middle) ** 2)) / values.length };
    });
    return { share: own.length / rows.length, columns };
  });
  const score = (row: Row, { share, columns }: (typeof bells)[number]) =>
    Math.log(share) - sum(columns.map(({ middle, variance }, i) => Math.log(variance) / 2 + (row[i] - middle) ** 2 / (2 * variance)));
  return (row) => (score(row, bells[1]) > score(row, bells[0]) ? 1 : 0);
};

/** A decision tree, one question on one column at a time, until every group has a single label (Gini, as scikit-learn). */
export const tree: Method = (rows, labels) => {
  const ones = sum(labels);
  if (!ones || ones === labels.length) return () => (ones ? 1 : 0);
  let best = { column: 0, at: 0, mixed: Infinity };
  for (let column = 0; column < rows[0].length; column++) {
    const order = rows.map((row, i) => ({ value: row[column], label: labels[i] })).sort((a, b) => a.value - b.value);
    for (let i = 1, below = 0; i < order.length; i++) {
      below += order[i - 1].label;
      if (order[i].value === order[i - 1].value) continue;
      const above = ones - below, rest = order.length - i, mixed = (below * (i - below)) / i + (above * (rest - above)) / rest;
      if (mixed < best.mixed - 1e-12) best = { column, at: (order[i].value + order[i - 1].value) / 2, mixed };
    }
  }
  if (best.mixed === Infinity) return common(rows, labels);
  const side = (above: boolean) => {
    const own = rows.map((_, i) => i).filter((i) => rows[i][best.column] > best.at === above);
    return tree(own.map((i) => rows[i]), own.map((i) => labels[i]));
  };
  const [below, above] = [side(false), side(true)];
  return (row) => (row[best.column] > best.at ? above : below)(row);
};

/** The share of right answers, from 0 to 1. */
export const right = (rule: Rule, rows: readonly Row[], labels: readonly number[]) => rows.filter((row, i) => rule(row) === labels[i]).length / rows.length;

/** Cross-validation: each fifth of the rows (every fifth one, from each start) is answered by what the others teach. */
export function validate(method: Method, rows: readonly Row[], labels: readonly number[], parts = 5): number {
  let good = 0;
  for (let part = 0; part < parts; part++) {
    const kept = rows.map((_, i) => i).filter((i) => i % parts !== part), rule = method(kept.map((i) => rows[i]), kept.map((i) => labels[i]));
    rows.forEach((row, i) => void (i % parts === part && rule(row) === labels[i] && good++));
  }
  return good / rows.length;
}
