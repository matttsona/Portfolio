// The lesson's algorithms: searching by halves, and two ways of putting a list in order. The demos run these very
// functions and the text shows them, region by region. Pure (tests/unit/lesson-quanto-costa-un-algoritmo.test.ts).

// #region search
export function* search(cards: number[], wanted: number) {
  let first = 0;
  let last = cards.length - 1;
  while (first <= last) {
    const middle = Math.floor((first + last) / 2);
    yield middle;
    if (cards[middle] === wanted) return;
    if (cards[middle] < wanted) first = middle + 1;
    else last = middle - 1;
  }
}
// #endregion

// #region values
export const list = [3750, 3800, 3250, 3450, 3650, 3625, 4675, 3475, 4250, 3300, 3700, 3200];
// #endregion

// #region insertion
export function* insertionSort(list: number[]) {
  const row = [...list];
  for (let i = 1; i < row.length; i++) {
    for (let j = i; j > 0; j--) {
      yield { row, i, j };
      if (row[j - 1] <= row[j]) break;
      [row[j - 1], row[j]] = [row[j], row[j - 1]];
    }
  }
  return row;
}
// #endregion

// #region merging
export function* mergeSort(list: number[]) {
  let groups = list.map((value) => [value]);
  while (groups.length > 1) {
    const longer: number[][] = [];
    for (let g = 0; g < groups.length; g += 2) {
      const a = groups[g];
      const b = groups[g + 1] ?? [];
      const joined: number[] = [];
      let i = 0;
      let j = 0;
      while (i < a.length && j < b.length) {
        yield { groups, longer, joined, g, i, j };
        if (a[i] <= b[j]) joined.push(a[i++]);
        else joined.push(b[j++]);
      }
      longer.push([...joined, ...a.slice(i), ...b.slice(j)]);
    }
    groups = longer;
  }
  return groups[0];
}
// #endregion
