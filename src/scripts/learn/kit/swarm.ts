// Many points on one line, some with the same value: piles them up so that none covers another. Pure: no DOM.

/** For each value the row it goes on, from 0: the lowest where no other lies within `gap` of it. */
export function pile(values: readonly number[], gap: number): number[] {
  const rows: number[] = new Array(values.length);
  /** The last value on each row: they come in order, so it is the nearest. */
  const last: number[] = [];
  for (const i of values.map((_, i) => i).sort((a, b) => values[a] - values[b] || a - b)) {
    let row = 0;
    while (row < last.length && values[i] - last[row] < gap - 1e-9) row++;
    last[row] = values[i];
    rows[i] = row;
  }
  return rows;
}
