// Reads what the reader writes: a program, or a question. The first thing that cannot be read is told with its line and
// a code; the demo has the words for it (demos/programma of "Fatti e regole"). Pure.
import { COMPARISONS, isComparison, NOT, type Clause, type Term } from "./engine.ts";

export type Mistake = "stop" | "capital" | "bracket" | "comma" | "sign" | "space" | "term" | "goal" | "nested" | "empty" | "asking";
export class ReadError extends Error {
  code: Mistake;
  /** The line of the text, from 1. */
  line: number;
  /** The piece it stopped at, as written. */
  piece: string;
  constructor(code: Mistake, line: number, piece = "") {
    super(`${code} at line ${line}: ${piece}`);
    this.code = code;
    this.line = line;
    this.piece = piece;
  }
}

interface Token {
  text: string;
  kind: "name" | "variable" | "number" | "sign" | "end";
  line: number;
  /** A space comes before it. */
  apart: boolean;
}
const TOKEN = /(%[^\n]*)|(\s+)|(\p{Ll}[\p{L}\d_]*)|([\p{Lu}_][\p{L}\d_]*)|(\d+)|(:-|\?-|>=|=<|\\=|\\\+|[(),.<>])/uy;

function tokensOf(text: string): Token[] {
  const tokens: Token[] = [];
  let line = 1, apart = false;
  TOKEN.lastIndex = 0;
  for (let at = 0; at < text.length; at = TOKEN.lastIndex) {
    TOKEN.lastIndex = at;
    const match = TOKEN.exec(text);
    if (!match) throw new ReadError("sign", line, String.fromCodePoint(text.codePointAt(at)!));
    const [whole, comment, space, name, variable, number] = match;
    if (comment !== undefined || space !== undefined) apart = true;
    else {
      tokens.push({ text: whole, kind: name ? "name" : variable ? "variable" : number ? "number" : "sign", line, apart });
      apart = false;
    }
    line += whole.split("\n").length - 1;
  }
  return [...tokens, { text: "", kind: "end", line: tokens.at(-1)?.line ?? 1, apart }];
}

class Reader {
  tokens: Token[];
  at = 0;
  nested: boolean;
  /** Each lone `_` is a variable of its own. */
  unnamed = 0;
  constructor(text: string, nested: boolean) {
    this.tokens = tokensOf(text);
    this.nested = nested;
  }
  get now() { return this.tokens[this.at]; }
  fail(code: Mistake, token = this.now): never {
    throw new ReadError(code, token.line, token.text);
  }
  take(text: string): boolean {
    if (this.now.kind !== "sign" || this.now.text !== text) return false;
    this.at++;
    return true;
  }
  term(depth = 0): Term {
    const token = this.now;
    if (token.kind === "variable") {
      this.at++;
      return { name: token.text === "_" ? `_${++this.unnamed}` : token.text, args: [], variable: true };
    }
    if (token.kind !== "name" && token.kind !== "number") this.fail("term");
    this.at++;
    if (this.now.text !== "(" || token.kind === "number") return { name: token.text, args: [] };
    if (this.now.apart) this.fail("space", token);
    if (depth > 0 && !this.nested) this.fail("nested", token);
    this.at++;
    const args = [this.term(depth + 1)];
    while (this.take(",")) args.push(this.term(depth + 1));
    if (!this.take(")")) this.fail(this.now.kind === "name" || this.now.kind === "variable" || this.now.kind === "number" ? "comma" : "bracket");
    return { name: token.text, args };
  }
  goal(): Term {
    if (this.take(NOT)) return { name: NOT, args: [this.goal()] };
    const start = this.now, left = this.term();
    if (start.kind === "variable" && this.now.text === "(") this.fail("capital", start);
    const sign = COMPARISONS.find((comparison) => this.take(comparison));
    if (sign) return { name: sign, args: [left, this.term()] };
    if (left.variable) this.fail("goal", start);
    if (start.kind === "number") this.fail("goal", start);
    return left;
  }
  goals(): Term[] {
    const goals = [this.goal()];
    while (this.take(",")) goals.push(this.goal());
    return goals;
  }
}

/** The clauses of a program, and the line of the text each begins on (from 1). */
export function readProgram(text: string): { clauses: Clause[]; lines: number[] } {
  const reader = new Reader(text, false), clauses: Clause[] = [], lines: number[] = [];
  while (reader.now.kind !== "end") {
    const start = reader.now, last = () => reader.tokens[reader.at - 1];
    if (start.text === "?-") reader.fail("asking");
    reader.unnamed = 0;
    const head = reader.goal();
    if (head.name === NOT || isComparison(head)) reader.fail("goal", start);
    const body = reader.take(":-") ? reader.goals() : [];
    // (Told of the line that lacks it, not of the next one.)
    if (!reader.take(".")) {
      const { kind, line, text } = reader.now as Token;
      if (kind === "sign" && line === last().line) reader.fail("bracket", reader.now);
      throw new ReadError(kind !== "end" && line === last().line && body.length ? "comma" : "stop", last().line, text);
    }
    clauses.push({ head, body });
    lines.push(start.line);
  }
  if (!clauses.length) throw new ReadError("empty", 1);
  return { clauses, lines };
}

/** A question, with its `?-` and its full stop or without. */
export function readQuestion(text: string): Term[] {
  const reader = new Reader(text, false);
  reader.take("?-");
  if (reader.now.kind === "end") reader.fail("empty");
  const goals = reader.goals();
  reader.take(".");
  if (reader.now.kind !== "end") reader.fail(reader.now.kind === "sign" ? "bracket" : "comma");
  return goals;
}

/** One term, which may hold others. */
export function readTerm(text: string): Term {
  const reader = new Reader(text, true), term = reader.term();
  if (reader.now.kind !== "end") reader.fail(reader.now.kind === "sign" ? "bracket" : "comma");
  return term;
}
