// The lesson's films and people, invented: how much action and how much comedy, against an average film, from -5 to 5.
// Pure (tests/unit/lesson-vettori.test.ts).
import { cosineDistance, euclidean, manhattan } from "./model.ts";

export const FILMS = [
  { id: "volcano", at: [4, -2] },
  { id: "heist", at: [5, 1] },
  { id: "escape", at: [3, 3] },
  { id: "wedding", at: [-2, 4] },
  { id: "letters", at: [-4, 1] },
  { id: "silence", at: [-2, -4] },
] as const;
export type FilmId = (typeof FILMS)[number]["id"];

/** Four of the films with a third number, the fright: the table of the matrix. */
export const TABLE = [
  { id: "volcano", row: [4, -2, 1] },
  { id: "escape", row: [3, 3, -1] },
  { id: "wedding", row: [-2, 4, -4] },
  { id: "silence", row: [-2, -4, 5] },
] as const;
export const ROWS: number[][] = TABLE.map(({ row }) => [...row]);

/** The tastes of three people. */
export const PEOPLE = [
  { id: "ada", name: "Ada", at: [5, 5] },
  { id: "bruno", name: "Bruno", at: [4, 0] },
  { id: "carla", name: "Carla", at: [-1, 2] },
] as const;

export const DISTANCES = { euclidean, manhattan, cosine: cosineDistance };
export type Distance = keyof typeof DISTANCES;
/** The person nearest to `you`, and how far; none if two are as near (or you are at 0, which points nowhere). */
export function nearest(you: number[], distance: Distance): { id: string; name: string; far: number } | null {
  if (distance === "cosine" && !you.some(Boolean)) return null;
  const all = PEOPLE.map(({ id, name, at }) => ({ id, name, far: DISTANCES[distance](you, [...at]) })).sort((a, b) => a.far - b.far);
  return all[1].far - all[0].far < 1e-9 ? null : all[0];
}

/** What a matrix does to the plane: its columns are where (1, 0) and (0, 1) go. */
export const MOVES = {
  stretch: [[1.5, 0], [0, 0.5]],
  turn: [[0, -1], [1, 0]],
  slant: [[1, 1], [0, 1]],
  flat: [[1, 0.5], [0.5, 0.25]],
};
export type Move = keyof typeof MOVES;
