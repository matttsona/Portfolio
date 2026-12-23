// The eight-tile puzzle, counted whole: how many positions there are at each number of moves from the ordered one.
// A position is nine digits, row by row; 0 is the hole.
export const ORDERED = "123456780";

/** The positions one move away. */
export function moves(position: string): string[] {
  const hole = position.indexOf("0"), row = Math.floor(hole / 3), column = hole % 3;
  return [[row - 1, column], [row, column - 1], [row, column + 1], [row + 1, column]].flatMap(([r, c]) => {
    if (r < 0 || r > 2 || c < 0 || c > 2) return [];
    const tiles = [...position];
    [tiles[hole], tiles[3 * r + c]] = [tiles[3 * r + c], "0"];
    return [tiles.join("")];
  });
}
/** Breadth first from the ordered position, layer after layer: the new positions at 0 moves, 1 move, 2 moves… */
export function layers(): string[][] {
  const seen = new Set([ORDERED]), all = [[ORDERED]];
  for (;;) {
    const next: string[] = [];
    for (const position of all.at(-1)!) for (const other of moves(position)) if (!seen.has(other)) {
      seen.add(other);
      next.push(other);
    }
    if (!next.length) return all;
    all.push(next);
  }
}
/** For each tile, the rows and columns between it and its place, added up. A move shifts one tile by one: never too much. */
export function tilesAway(position: string): number {
  return [...position].reduce((sum, tile, i) => {
    if (tile === "0") return sum;
    const home = Number(tile) - 1;
    return sum + Math.abs(Math.floor(home / 3) - Math.floor(i / 3)) + Math.abs((home % 3) - (i % 3));
  }, 0);
}
