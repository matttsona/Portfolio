// The lesson's solver is in the kit: "Un orario in tre modi" uses it too. Here, the sudoku written for it.
// Pure (tests/unit/lesson-problemi-con-vincoli.test.ts).
import type { Problem } from "../../../../scripts/learn/kit/constraints/solver.ts";

export * from "../../../../scripts/learn/kit/constraints/solver.ts";

/** A sudoku of side 4 or 9: 0 is an empty box. */
export function sudoku(boxes: readonly number[]): Problem {
  const side = Math.sqrt(boxes.length), block = Math.sqrt(side), all = Array.from({ length: side }, (_, i) => i + 1);
  const row = (box: number) => Math.floor(box / side), column = (box: number) => box % side;
  const square = (box: number) => Math.floor(row(box) / block) * block + Math.floor(column(box) / block);
  return {
    domains: boxes.map((value) => (value ? [value] : all)),
    near: boxes.map((_, box) => boxes.flatMap((_, other) => (other !== box && (row(other) === row(box) || column(other) === column(box) || square(other) === square(box)) ? [other] : []))),
    agree: (_box, value, _other, its) => value !== its,
  };
}
