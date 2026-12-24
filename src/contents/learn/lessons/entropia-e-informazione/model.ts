// The lesson's calculations: the surprise of an event and the entropy of some counts. The demos run these functions
// and the text shows them, region by region. Pure (tests/unit/lesson-entropia-e-informazione.test.ts).

// #region values
export const counts = [4, 2, 1, 1];
// #endregion

// #region surprise
export function surprise(p: number) {
  return Math.log2(1 / p);
}
// #endregion

// #region entropy
export function entropy(counts: number[]) {
  let total = 0;
  for (const count of counts) total += count;
  let bits = 0;
  for (const count of counts) {
    const p = count / total;
    if (p > 0) bits += p * surprise(p);
  }
  return bits;
}
// #endregion
