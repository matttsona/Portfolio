// The lesson's calculation: how much two divisions into groups agree, counting the pairs. The demos run it and the text
// shows it. Pure (tests/unit/lesson-clustering.test.ts).

// #region pairs
export function pairs(a = [1, 1, 1, 2, 2, 2], b = [1, 1, 2, 2, 3, 3]) {
  const n = Math.min(a.length, b.length);
  let both = 0, inA = 0, inB = 0, all = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const togetherA = a[i] === a[j], togetherB = b[i] === b[j];
      if (togetherA) inA++;
      if (togetherB) inB++;
      if (togetherA && togetherB) both++;
      all++;
    }
  }
  return { both, inA, inB, all };
}
// #endregion

// #region adjusted
export function adjusted(a: number[], b: number[]) {
  const { both, inA, inB, all } = pairs(a, b);
  const chance = (inA * inB) / all;
  const most = (inA + inB) / 2;
  if (most === chance) return 1;
  return (both - chance) / (most - chance);
}
// #endregion

/** The plain Rand index: the pairs on which the two agree, together or apart. */
export function rand(a: number[], b: number[]): number {
  const { both, inA, inB, all } = pairs(a, b);
  return (all + 2 * both - inA - inB) / all;
}
