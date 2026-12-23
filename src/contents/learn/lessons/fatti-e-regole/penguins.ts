// The penguins of lesson 1, and the rules somebody writes for them by hand: each penguin the rules get wrong becomes an
// exception. The engine of the lesson answers for every penguin.
import file from "./data/penguins.json" with { type: "json" };
import { constant, isTrue, type Clause } from "./model.ts";
import { readProgram, readQuestion } from "./parse.ts";

export type Penguin = { x: number; papua: boolean };
const group = ({ Adelie, Gentoo }: { Adelie: number[]; Gentoo: number[] }): Penguin[] => [...Adelie.map((x) => ({ x, papua: false })), ...Gentoo.map((x) => ({ x, papua: true }))];
/** Those the rules are written on (2007 and 2008), and those that come after (2009). */
export const known = group(file.known), fresh = group(file.fresh);

/** The length exceptions are made for, one more at each round. */
export const EXCEPTIONS = [200, 202, 205, 208];
export function rulesWith(exceptions: readonly number[]): string {
  return [
    "adelie(X) :- pinna(X, L), L < 200.",
    exceptions.length ? "papua(X) :- pinna(X, L), L >= 200, \\+ eccezione(L)." : "papua(X) :- pinna(X, L), L >= 200.",
    ...(exceptions.length ? ["adelie(X) :- pinna(X, L), eccezione(L)."] : []),
    ...exceptions.map((length) => `eccezione(${length}).`),
  ].join("\n");
}

const [gentoo, adelie] = ["papua(p)", "adelie(p)"].map((text) => readQuestion(text)[0]);
/** What the rules say of a penguin this long: they may say both, or neither. */
export function saysOf(rules: Clause[], x: number): { papua: boolean; adelie: boolean } {
  const program = [...rules, { head: { name: "pinna", args: [constant("p"), constant(String(x))] }, body: [] }];
  return { papua: isTrue(program, gentoo) === true, adelie: isTrue(program, adelie) === true };
}
export function mistakes(rules: Clause[], penguins: Penguin[]): Penguin[] {
  const said = new Map([...new Set(penguins.map(({ x }) => x))].map((x) => [x, saysOf(rules, x)]));
  return penguins.filter(({ x, papua }) => said.get(x)!.papua !== papua || said.get(x)!.adelie === papua);
}

export interface Round {
  exceptions: number[];
  known: number;
  fresh: number;
  /** The new exception puts these right, and gets these wrong, among the known. */
  mended: number;
  broken: number;
}
/** The rules, and then an exception at a time. */
export function* rounds(): Generator<Round> {
  let before: Penguin[] = [];
  for (let n = 0; n <= EXCEPTIONS.length; n++) {
    const exceptions = EXCEPTIONS.slice(0, n), rules = readProgram(rulesWith(exceptions)).clauses, wrong = mistakes(rules, known);
    yield {
      exceptions, known: wrong.length, fresh: mistakes(rules, fresh).length,
      mended: before.filter((penguin) => !wrong.includes(penguin)).length, broken: n ? wrong.filter((penguin) => !before.includes(penguin)).length : 0,
    };
    before = wrong;
  }
}
