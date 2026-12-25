// The lesson "Giocare contro qualcuno": its calculations, and the numbers in its two texts against the code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { CENTRE, columnValues, fourOf, FOURS, type Grid, gridOf, landing, mark, ORDER, pick, ROWS, search, valuesOf, WIN } from "../../src/contents/learn/lessons/minimax/four.ts";
import { alphabeta, board, type Board, free, isOver, minimax, play, type Tree, winner } from "../../src/contents/learn/lessons/minimax/model.ts";
import { BADLY, boardOf, endsSeen, follow, look, POINTS, reply, swap, TRAP, valuesIn, worth } from "../../src/contents/learn/lessons/minimax/samples.ts";

const EMPTY: Board = Array(9).fill(0), WEIGHTS = { two: 1, three: 5, centre: 1 };

/** A lesson's text as the reader finds it: the marks out, the signs plain. */
const textOf = (locale: string) => readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/minimax/${locale}.mdx`), "utf-8")
  .replace(/<\/?(Term|Concept)[^>]*>/g, "").replace(/\s+/g, " ").replaceAll("’", "'").replaceAll("−", "-");
const TEXT = { it: textOf("it"), en: textOf("en") };
function said(it: string[], en: string[]): void {
  for (const [locale, phrases] of [["it", it], ["en", en]] as const) for (const phrase of phrases) assert.ok(TEXT[locale].includes(phrase), `${locale}.mdx does not say "${phrase}"`);
}
/** Whole numbers as each text writes them: Italian leaves four digits together. */
const it = (n: number) => (n < 10_000 ? String(n) : String(n).replace(/\B(?=(\d{3})+$)/g, "."));
const en = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");

test("noughts and crosses: how many games, positions and calls, and what is saved", () => {
  let calls = 0, games = 0;
  const positions = new Set<string>();
  assert.equal(minimax(EMPTY, 1, (now, value) => {
    if (value === undefined) return;
    calls++;
    if (isOver(now)) games++;
    positions.add(now.join());
  }), 0);
  assert.deepEqual([games, positions.size, calls], [255_168, 5478, 549_946]);

  /** Alpha-beta on the same game, by the lesson's rule. */
  function cuts(order: number[]): number {
    let looked = 0;
    const go = (now: Board, turn: number, alpha: number, beta: number): number => {
      looked++;
      if (isOver(now)) return winner(now);
      let best = -turn * Infinity;
      for (const square of order.filter((square) => now[square] === 0)) {
        const value = go(play(now, square, turn), -turn, alpha, beta);
        if (turn === 1) alpha = Math.max(alpha, best = Math.max(best, value));
        else beta = Math.min(beta, best = Math.min(best, value));
        if (alpha >= beta) break;
      }
      return best;
    };
    assert.equal(go(EMPTY, 1, -Infinity, Infinity), 0);
    return looked;
  }
  const reading = cuts([0, 1, 2, 3, 4, 5, 6, 7, 8]), centre = cuts([4, 0, 2, 6, 8, 1, 3, 5, 7]), sides = cuts([1, 3, 5, 7, 0, 2, 6, 8, 4]);
  assert.deepEqual([reading, centre, sides], [18_297, 7275, 42_094]);
  said([`sono ${it(games)}, e per percorrerle tutte la funzione viene chiamata ${it(calls)} volte`, `molte meno, ${it(positions.size)}`, `| Tris | ${it(positions.size)} posizioni`, `nel tris sono ${it(positions.size)} invece di ${it(calls)}`,
    `senza tagli | ${it(calls)}`, `prima i lati | ${it(sides)}`, `ordine di lettura | ${it(reading)}`, `poi gli angoli | ${it(centre)}`],
  [`we counted ${en(games)}, and to go through them all the function is called ${en(calls)} times`, `far fewer, ${en(positions.size)}`, `| Noughts and crosses | ${en(positions.size)} positions`, `noughts and crosses ${en(positions.size)} instead of ${en(calls)}`,
    `without cuts | ${en(calls)}`, `sides first | ${en(sides)}`, `reading order | ${en(reading)}`, `then the corners | ${en(centre)}`]);
});

test("the machine at noughts and crosses never loses, and its values are minimax's", () => {
  assert.deepEqual(free(EMPTY).map((square) => worth(play(EMPTY, square, 1), -1)), Array(9).fill(0));
  assert.equal(worth(board, 1), minimax(board, 1));
  for (const first of [1, -1]) {
    const go = (moves: string): void => {
      const now = boardOf(moves, first), turn = moves.length % 2 ? -first : first;
      if (isOver(now)) return assert.notEqual(winner(now), 1, moves);
      if (turn === -1) return go(moves + reply(now));
      for (const square of free(now)) go(moves + square);
    };
    go("");
  }
  // The machine goes first, in the centre: the sides lose, the corners hold.
  assert.equal(reply(EMPTY), 4);
  const after = boardOf("4", -1);
  assert.deepEqual(free(after).map((square) => worth(play(after, square, 1), -1)), [0, -1, 0, -1, -1, 0, -1, 0]);
  said(["i lati valgono -1 e gli angoli 0"], ["the sides are worth -1 and the corners 0"]);
});

test("the end of a game: 14 positions, one move that wins", () => {
  const { places, told, ends } = follow(board);
  assert.deepEqual([places.length, ends, told.length], [14, 6, 22]);
  assert.deepEqual([3, 6, 8].map((square) => minimax(play(board, square, 1), -1)), [-1, 1, -1]);
  assert.equal(minimax(board, 1), 1);
  // Two rows opened at once, and some games after the other two moves that are won all the same.
  const fork = play(board, 6, 1);
  assert.equal(free(fork).filter((square) => winner(play(fork, square, 1)) === 1).length, 2);
  for (const square of [3, 8]) assert.ok(places.some(({ board: now }) => now[square] === 1 && now[6] !== 1 && winner(now) === 1) || places.some(({ board: now }) => now[square] === 1 && winner(now) === 1));
});

test("the small tree: 5 at the top in every order, with 5 to 8 endings looked at", () => {
  assert.deepEqual(valuesIn(POINTS).slice(1, 8), [5, 5, 4, 5, 8, 4, 9]);
  assert.deepEqual([endsSeen(POINTS), endsSeen(BADLY)], [5, 8]);
  // Every pair of branches changed round is the other order.
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].reduce((points, node) => swap(points, node), [...POINTS]), BADLY);
  const orders = new Map<string, readonly number[]>([[POINTS.join(), POINTS]]), waiting: (readonly number[])[] = [POINTS];
  while (waiting.length) {
    const points = waiting.pop()!;
    for (let node = 1; node < 8; node++) {
      const other = swap(points, node), key = other.join();
      if (!orders.has(key)) waiting.push(orders.set(key, other).get(key)!);
    }
  }
  const seen = [...orders.values()].map((points) => {
    assert.equal(look(points).at(-1)!.best, 5);
    // The best first for whoever chooses: five are enough.
    const values = valuesIn(points), sorted = [1, 2, 3, 4, 5, 6, 7].every((node) => ([1, 4, 5, 6, 7].includes(node) ? values[2 * node] > values[2 * node + 1] : values[2 * node] < values[2 * node + 1]));
    if (sorted) assert.equal(endsSeen(points), 5);
    return endsSeen(points);
  });
  assert.deepEqual([seen.length, Math.min(...seen), Math.max(...seen)], [128, 5, 8]);
  // The two cuts told in the text: the ending worth 2, then the branch with 9 and 6.
  const { cut } = look(POINTS).at(-1)!;
  assert.deepEqual(cut.map((node) => valuesIn(POINTS)[node]), [2, 9]);
});

test("Knuth and Moore's count, on trees with the best branch first", () => {
  const best = (b: number, m: number) => b ** Math.ceil(m / 2) + b ** Math.floor(m / 2) - 1;
  /** A regular tree where the first branch is always the best; its value is `value`. */
  const grow = (b: number, m: number, yours: boolean, value: number): Tree => (m === 0 ? value : Array.from({ length: b }, (_, i) => grow(b, m - 1, !yours, value + (yours ? -i : i))));
  for (const [b, m] of [[2, 3], [3, 4], [5, 4], [7, 4], [3, 5]]) {
    let looked = 0;
    alphabeta(grow(b, m, true, 0), true, undefined, undefined, (_, _a, _b, _c, branch) => typeof branch === "number" && looked++);
    assert.equal(looked, best(b, m), `${b} ${m}`);
  }
  // The value at the top is already the highest there is: told to the search as β, the second proof is not made.
  const told = (beta: number) => {
    let looked = 0;
    assert.equal(alphabeta(grow(3, 4, true, 0), true, -Infinity, beta, (_, _a, _b, _c, branch) => typeof branch === "number" && looked++), 0);
    return looked;
  };
  assert.deepEqual([told(Infinity), told(0)], [17, 9]);
  assert.deepEqual([best(2, 3), best(3, 4), 3 ** 4, 7 ** 3, best(7, 5), 7 ** 5, 7 * 5], [5, 17, 81, 343, 391, 16_807, 35]);
  said([`costa ${it(35 ** 4)} finali`, `${it(best(35, 8))} bastano per guardarne 8`, `= ${it(7 ** 5)} finali`, `- 1 = ${best(7, 5)}`, "7 × 5 = 35 mosse", "Con 5 mosse sono 16.807", "3 × 3 + 3 × 3 - 1 = 17", "sono quasi 4 miliardi"],
    [`costs ${en(35 ** 4)} endings`, `${en(best(35, 8))} are enough to look 8 ahead`, `= ${en(7 ** 5)} endings`, `- 1 = ${best(7, 5)}`, "7 × 5 = 35 moves", "With 5 moves it is 16,807", "3 × 3 + 3 × 3 - 1 = 17", "almost 4 billion"]);
  assert.equal(((250 ** 4) / 1e9).toFixed(1), "3.9");
  // Shannon: 30 × 30 for a move each, 40 times; at a million a second, more than 10¹⁰⁰ years.
  assert.ok(Math.abs(Math.log10((30 * 30) ** 40) - 120) < 2 && Math.log10(1e120 / 1e6 / 3.2e7) > 100);
});

test("connect four: the fours, the mark, and alpha-beta against the plain rule", () => {
  assert.deepEqual([FOURS.length, CENTRE.length], [69, 6]);
  assert.equal(new Set(FOURS.map((four) => four.join())).size, 69);
  assert.deepEqual([mark(gridOf("")), mark(gridOf("4")), mark(gridOf("14")), mark(gridOf("435"), 0, 0, 0)], [0, 1, -1, 0]);
  // (By hand: the reader's in columns 3 and 4, the machine's in 1 and 7. The two fours of the bottom row are 2 to 5 and 3 to 6.)
  const two = gridOf("3147");
  assert.deepEqual([mark(two, 1, 0, 0), mark(two, 0, 0, 1)], [2, 1]);
  const plain = (grid: Grid, turn: number, depth: number): number => {
    if (!grid.includes(0)) return 0;
    if (depth === 0) return mark(grid);
    const values = ORDER.flatMap((column) => {
      const cell = landing(grid, column);
      if (cell < 0) return [];
      const next = grid.with(cell, turn);
      return [FOURS.some((four) => four.every((at) => next[at] === turn)) ? turn * (WIN + depth) : plain(next, -turn, depth - 1)];
    });
    return turn === 1 ? Math.max(...values) : Math.min(...values);
  };
  for (const moves of ["", "4433", TRAP, "1122335", "444444"]) {
    const grid = gridOf(moves), turn = moves.length % 2 ? -1 : 1;
    for (const depth of [1, 2, 3, 4]) assert.equal(search(grid, turn, depth, WEIGHTS), plain(grid, turn, depth), `${moves} ${depth}`);
  }
  assert.ok([...columnValues(gridOf("111111"), 1, 1, WEIGHTS)].some(({ column, value }) => column === 0 && value === null));
  said(["ce ne sono 69", "`FOURS` sono le 69"], ["the board has 69", "`FOURS` are the 69"]);
});

test("the machine at depth 1 falls for three in a row at the bottom, at depth 2 no more", () => {
  const against = (depth: number) => [4, 3, 5].reduce((moves, column) => {
    const next = moves + column;
    return next + (pick(valuesOf(gridOf(next), -1, depth, WEIGHTS), -1) + 1);
  }, "");
  const wins = (moves: string) => [1, 2, 3, 4, 5, 6, 7].filter((column) => valuesOf(gridOf(moves), 1, 1, WEIGHTS)[column - 1]! >= WIN);
  assert.ok(wins(against(1)).includes(2));
  assert.deepEqual(wins(against(2)), []);
  said(["per esempio 4, 3 e 5"], ["4, 3 and 5, say"]);
});

test("the horizon: column 4 is advised at 4 and 5, and lost at 6", () => {
  const grid = gridOf(TRAP), at = (depth: number) => valuesOf(grid, 1, depth, WEIGHTS), advised = (depth: number) => pick(at(depth), 1) + 1;
  const lost = (depth: number) => at(depth).flatMap((value, column) => (value! <= -WIN ? [column + 1] : []));
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(advised), [4, 3, 3, 4, 4, 3, 3]);
  assert.deepEqual([lost(3), lost(4), lost(5), lost(6)], [[], [1, 2, 5, 6, 7], [1, 2, 5, 6, 7], [1, 2, 4, 5, 6, 7]]);
  // Column 4 threatens column 5; the other closes it, and wins two moves later.
  const after = gridOf(`${TRAP}4`);
  assert.equal(after.length, 7 * ROWS);
  assert.ok(FOURS.some((four) => four.every((cell) => after.with(landing(after, 4), 1)[cell] === 1)));
  // To the very end of the game: 3 wins, the others lose.
  const known = new Map<string, number>();
  const ends = (now: Grid, turn: number): number => {
    if (!now.includes(0)) return 0;
    const key = now.join(), cells = ORDER.map((column) => landing(now, column)).filter((cell) => cell >= 0);
    if (known.has(key)) return known.get(key)!;
    let value = -1;
    if (cells.some((cell) => fourOf(now.with(cell, turn), cell))) value = 1;
    else for (const cell of cells) if ((value = Math.max(value, -ends(now.with(cell, turn), -turn))) === 1) break;
    known.set(key, value);
    return value;
  };
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((column) => -ends(grid.with(landing(grid, column), 1), -1)), [-1, -1, 1, -1, -1, -1, -1]);
  said(["È 6. A 4 vede perse cinque colonne", "profondità 2 e 3 la macchina consigliava già la colonna 3", "guardando fino alla fine della partita, vince"], ["It is 6. At 4 it sees five columns", "depths 2 and 3 the machine was already advising column 3", "looked at to the very end of the game, it wins"]);
});

test("both texts have the same exercises, demos and sections", () => {
  const parts = (locale: string, sign: RegExp) => [...readFileSync(resolve(import.meta.dirname, `../../src/contents/learn/lessons/minimax/${locale}.mdx`), "utf-8").matchAll(sign)].map(([, id]) => id);
  for (const sign of [/<Exercise\s+id="([^"]+)"/g, /<Demo id="([^"]+)"/g, /region="([^"]+)"/g, /\{ id: "([^"]+)"/g, /answer=\{(\d+)\}/g]) assert.deepEqual(parts("it", sign), parts("en", sign));
  assert.equal(parts("it", /^(## )/gm).length, parts("en", /^(## )/gm).length);
});
