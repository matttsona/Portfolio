// Connect four: the rules, the mark given to a position, and alpha-beta stopped at a depth. The demos play with these
// functions and the text shows two of them. Pure (tests/unit/lesson-minimax.test.ts).

export const COLUMNS = 7;
export const ROWS = 6;
/** Column by column, each from the bottom: 1 is a disc of the reader, −1 one of the machine, 0 a free cell. */
export type Grid = number[];
export interface Weights {
  two: number;
  three: number;
  centre: number;
}

const cellAt = (column: number, row: number) => column * ROWS + row;
/** Every four cells in a row, in the four directions: 69. */
export const FOURS: number[][] = [];
for (let column = 0; column < COLUMNS; column++) {
  for (let row = 0; row < ROWS; row++) {
    for (const [across, up] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const [lastColumn, lastRow] = [column + 3 * across, row + 3 * up];
      if (lastColumn < COLUMNS && lastRow >= 0 && lastRow < ROWS) FOURS.push([0, 1, 2, 3].map((i) => cellAt(column + i * across, row + i * up)));
    }
  }
}
const THROUGH = Array.from({ length: COLUMNS * ROWS }, (_, cell) => FOURS.filter((four) => four.includes(cell)));
export const CENTRE = Array.from({ length: ROWS }, (_, row) => cellAt(3, row));
/** The middle columns are looked at first: more fours pass through them, and good moves found early cut more. */
export const ORDER = [3, 2, 4, 1, 5, 0, 6];

/** Where a disc dropped in a column stops; -1 when the column is full. */
export function landing(grid: Grid, column: number): number {
  for (let row = 0; row < ROWS; row++) if (grid[cellAt(column, row)] === 0) return cellAt(column, row);
  return -1;
}
/** The four made by the disc on this cell, if there is one. */
export const fourOf = (grid: Grid, cell: number) => THROUGH[cell].find((four) => four.every((other) => grid[other] === grid[cell]));

// #region mark
export function mark(grid: Grid, two = 1, three = 5, centre = 1): number {
  const worth = [0, 0, two, three];
  let total = 0;
  for (const four of FOURS) {
    let yours = 0;
    let others = 0;
    for (const cell of four) {
      if (grid[cell] === 1) yours = yours + 1;
      if (grid[cell] === -1) others = others + 1;
    }
    if (others === 0) total = total + worth[yours];
    if (yours === 0) total = total - worth[others];
  }
  for (const cell of CENTRE) total = total + centre * grid[cell];
  return total;
}
// #endregion

/** More than any mark: a game won. The moves left to look at are added, so that a win sooner is worth more. */
export const WIN = 10_000;
/** The positions reached since it was last put back to 0. */
export const count = { looked: 0 };

// #region search
export function search(grid: Grid, turn: number, depth: number, weights: Weights, alpha = -Infinity, beta = Infinity): number {
  if (!grid.includes(0)) return 0;
  if (depth === 0) return mark(grid, weights.two, weights.three, weights.centre);
  let best = -turn * Infinity;
  for (const column of ORDER) {
    const cell = landing(grid, column);
    if (cell < 0) continue;
    const value = valueOf(grid, cell, turn, depth, weights, alpha, beta);
    if (turn === 1) {
      best = Math.max(best, value);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, value);
      beta = Math.min(beta, best);
    }
    if (alpha >= beta) break;
  }
  return best;
}
// #endregion

/** What a disc on this cell is worth, looking `depth` moves ahead, this one included. */
export function valueOf(grid: Grid, cell: number, turn: number, depth: number, weights: Weights, alpha?: number, beta?: number): number {
  grid[cell] = turn;
  count.looked++;
  const value = fourOf(grid, cell) ? turn * (WIN + depth) : search(grid, -turn, depth - 1, weights, alpha, beta);
  grid[cell] = 0;
  return value;
}

/** The position after some moves, one digit a column, from 1 to 7; the reader's come first. */
export function gridOf(moves: string): Grid {
  const grid: Grid = Array(COLUMNS * ROWS).fill(0);
  [...moves].forEach((digit, i) => (grid[landing(grid, +digit - 1)] = i % 2 ? -1 : 1));
  return grid;
}
/** The best column for whoever moves, by the values given; among equals the one nearest the middle. Null: it is full. */
export const pick = (values: readonly (number | null)[], turn: number) =>
  ORDER.filter((column) => values[column] !== null).reduce((best, column) => (turn * values[column]! > turn * values[best]! ? column : best));
/** The value of each column, one at a time in the order they are looked at: a page can breathe between two. */
export function* columnValues(grid: Grid, turn: number, depth: number, weights: Weights): Generator<{ column: number; value: number | null }> {
  for (const column of ORDER) {
    const cell = landing(grid, column);
    yield { column, value: cell < 0 ? null : valueOf(grid, cell, turn, depth, weights) };
  }
}
export function valuesOf(grid: Grid, turn: number, depth: number, weights: Weights): (number | null)[] {
  const values: (number | null)[] = Array(COLUMNS).fill(null);
  for (const { column, value } of columnValues(grid, turn, depth, weights)) values[column] = value;
  return values;
}
