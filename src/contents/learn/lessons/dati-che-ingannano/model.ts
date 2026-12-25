// The lesson's algorithm: a table of pure noise, the columns that look best, and a cross-validation done in two ways,
// with the columns chosen before the rounds and inside them. The demo runs these functions and the text shows them,
// region by region. Pure (tests/unit/lesson-dati-che-ingannano.test.ts).

/** x: a number for each column; y: the label, 0 or 1. */
export interface Row {
  x: number[];
  y: number;
}

// (Lehmer's generator, with the numbers of minstd_rand in the C++ standard library.)
// #region noise
export function noise(columns = 2000, seed = 1) {
  let ticket = seed;
  const draw = () => (ticket = (ticket * 48271) % 2147483647) / 2147483647;
  const rows: Row[] = [];
  for (let i = 0; i < 50; i++) {
    const x = [];
    for (let j = 0; j < columns; j++) x.push(draw());
    rows.push({ x, y: draw() < 0.5 ? 0 : 1 });
  }
  return rows;
}
// #endregion

// #region compare
export function compare(rows: Row[], j: number) {
  const sum = [0, 0], count = [0, 0];
  for (const { x, y } of rows) {
    sum[y] += x[j];
    count[y] += 1;
  }
  const [zero, one] = [sum[0] / count[0], sum[1] / count[1]];
  return { gap: one - zero, middle: (zero + one) / 2 };
}
// #endregion

// #region choose
export function choose(rows: Row[], keep: number) {
  const columns = rows[0].x.map((_, j) => ({ j, size: Math.abs(compare(rows, j).gap) }));
  columns.sort((a, b) => b.size - a.size);
  return columns.slice(0, keep).map(({ j }) => j);
}
// #endregion

// #region answers
export function errors(judged: Row[], seen: Row[], chosen: number[]) {
  const known = chosen.map((j) => ({ j, ...compare(seen, j) }));
  return judged.map(({ x, y }) => {
    let points = 0;
    for (const { j, gap, middle } of known) points += gap * (x[j] - middle);
    return (points > 0 ? 1 : 0) !== y;
  });
}
// #endregion

// #region rounds
export function* rounds(rows: Row[], keep = 20) {
  const before = choose(rows, keep);
  for (let round = 0; round < 5; round++) {
    const judged = rows.filter((_, i) => i % 5 === round);
    const seen = rows.filter((_, i) => i % 5 !== round);
    const inside = choose(seen, keep);
    yield { round, before: errors(judged, seen, before), inside: errors(judged, seen, inside) };
  }
}
// #endregion
