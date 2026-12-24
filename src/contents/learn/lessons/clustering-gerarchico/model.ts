// The lesson's calculation: agglomerative clustering on a table of distances. The demos run it and the text shows it.
// Pure (tests/unit/lesson-gerarchico.test.ts).

export type Link = "nearest" | "farthest" | "average";
export interface Join {
  a: number[];
  b: number[];
  height: number;
}

// #region distances
export function distances(values = [2, 3, 7, 9, 15]) {
  return values.map((a) => values.map((b) => Math.abs(a - b)));
}
// #endregion

// #region gap
export function gap(a: number[], b: number[], far: number[][], link: Link) {
  const all: number[] = [];
  for (const i of a) for (const j of b) all.push(far[i][j]);
  if (link === "nearest") return Math.min(...all);
  if (link === "farthest") return Math.max(...all);
  let sum = 0;
  for (const distance of all) sum += distance;
  return sum / all.length;
}
// #endregion

// #region closest
export function closest(groups: number[][], far: number[][], link: Link) {
  let best = { i: 0, j: 1, height: Infinity };
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      const height = gap(groups[i], groups[j], far, link);
      if (height < best.height) best = { i, j, height };
    }
  }
  return best;
}
// #endregion

// #region climb
export function climb(far: number[][], link: Link) {
  let groups = far.map((_, i) => [i]);
  const joins: Join[] = [];
  while (groups.length > 1) {
    const { i, j, height } = closest(groups, far, link);
    joins.push({ a: groups[i], b: groups[j], height });
    const both = [...groups[i], ...groups[j]];
    groups = groups.filter((_, g) => g !== i && g !== j);
    groups.push(both);
  }
  return joins;
}
// #endregion
