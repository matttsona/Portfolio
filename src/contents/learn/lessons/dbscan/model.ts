// The lesson's calculation: DBSCAN on the lists of who is near whom. The demos run it and the text shows it.
// Pure (tests/unit/lesson-dbscan.test.ts).

// #region neighbours
export function neighbours(values = [1, 2, 2.6, 3, 8, 8.5, 9, 20], radius = 1) {
  return values.map((a) => {
    const near: number[] = [];
    values.forEach((b, j) => {
      if (Math.abs(a - b) <= radius) near.push(j);
    });
    return near;
  });
}
// #endregion

// #region dbscan
export function* dbscan(near: number[][], least = 3) {
  const group = near.map(() => -1);
  let count = 0;
  for (let i = 0; i < near.length; i++) {
    if (group[i] !== -1 || near[i].length < least) continue;
    group[i] = count;
    const queue = [i];
    while (queue.length > 0) {
      const p = queue.shift()!;
      yield { p, group, queue };
      if (near[p].length < least) continue;
      for (const q of near[p]) {
        if (group[q] !== -1) continue;
        group[q] = count;
        queue.push(q);
      }
    }
    count++;
  }
  return group;
}
// #endregion
