// The lesson's calculations: minimax on noughts and crosses, and alpha-beta on a tree of points. The demos run these
// functions and the text shows them, region by region. Pure (tests/unit/lesson-minimax.test.ts).

/** Who moves, and whose mark is on a square: 1 is ✕, the reader; −1 is ○, the other. */
export type Player = 1 | -1;
/** The nine squares, from the top left: 1, −1, or 0 when free. */
export type Board = readonly number[];
/** Hears of every position: without a value when it is reached, with it when it is known. */
type See = (board: Board, value?: number) => void;

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/** The three squares in a row, if there are; else nothing. */
export const lineOf = (board: Board) => LINES.find(([a, b, c]) => board[a] !== 0 && board[a] === board[b] && board[b] === board[c]);
export function winner(board: Board): number {
  const line = lineOf(board);
  return line ? board[line[0]] : 0;
}
export const free = (board: Board) => board.flatMap((mark, square) => (mark === 0 ? [square] : []));
export const isOver = (board: Board) => winner(board) !== 0 || !board.includes(0);
export const play = (board: Board, square: number, turn: number): number[] => board.with(square, turn);

// #region position
export const board = [1, -1, -1, 0, -1, 1, 0, 1, 0];
// #endregion

// #region minimax
export function minimax(board: Board, turn: number, see: See = () => {}): number {
  see(board);
  let best = winner(board);
  if (!isOver(board)) {
    const values = [];
    for (const square of free(board)) {
      const next = play(board, square, turn);
      values.push(minimax(next, -turn, see));
    }
    best = turn === 1 ? Math.max(...values) : Math.min(...values);
  }
  see(board, best);
  return best;
}
// #endregion

/** A position is a list of those it leads to; at the bottom, the points the reader gets. */
export type Tree = number | readonly Tree[];
/** Hears of a position when it is reached and after each of its branches, the last one looked at. */
type Watch = (node: Tree, alpha: number, beta: number, best: number, branch?: Tree) => void;

// #region alphabeta
export function alphabeta(node: Tree, yours: boolean, alpha = -Infinity, beta = Infinity, watch: Watch = () => {}): number {
  if (typeof node === "number") return node;
  let best = yours ? -Infinity : Infinity;
  watch(node, alpha, beta, best);
  for (const branch of node) {
    const value = alphabeta(branch, !yours, alpha, beta, watch);
    if (yours) {
      best = Math.max(best, value);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, value);
      beta = Math.min(beta, best);
    }
    watch(node, alpha, beta, best, branch);
    if (alpha >= beta) break;
  }
  return best;
}
// #endregion
