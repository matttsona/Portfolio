// The lesson's prover (Robinson, 1965): the demos run it and the text shows it, region by region.
// Pure (tests/unit/lesson-logica-del-primo-ordine.test.ts).

/** A variable is a piece of text, "x". A constant, a function or a predicate has a name and its arguments: none for a constant. */
export type Term = string | Named;
export interface Named {
  name: string;
  args: Term[];
}
export interface Literal {
  not: boolean;
  atom: Term;
}
export type Clause = Literal[];
/** What each variable stands for. */
export type Known = Record<string, Term>;

/** A term with the variables already known in their place. */
export function filled(term: Term, known: Known): Term {
  if (typeof term === "string") return Object.hasOwn(known, term) ? filled(known[term], known) : term;
  return { ...term, args: term.args.map((arg) => filled(arg, known)) };
}
const holds = (term: Term, name: string): boolean => (typeof term === "string" ? term === name : term.args.some((arg) => holds(arg, name)));

/** What to put in place of the variables so that the two become one, or null (the lesson "fatti-e-regole" explains it). */
export function unify(left: Term, right: Term, known: Known = {}): Known | null {
  const a = filled(left, known), b = filled(right, known);
  if (typeof a === "string" || typeof b === "string") {
    if (a === b) return known;
    const [name, value] = typeof a === "string" ? [a, b] : [b as string, a];
    return holds(value, name) ? null : { ...known, [name]: value };
  }
  if (a.name !== b.name || a.args.length !== b.args.length) return null;
  return a.args.reduce<Known | null>((found, arg, i) => found && unify(arg, b.args[i], found), known);
}

/** The variables of a clause, each once, in order. */
export function variablesOf(clause: Clause): string[] {
  const names = new Set<string>();
  const visit = (term: Term) => (typeof term === "string" ? void names.add(term) : term.args.forEach(visit));
  for (const { atom } of clause) visit(atom);
  return [...names];
}
const NAMES = ["x", "y", "z", "u", "v", "w"];
const inPlace = (clause: Clause, known: Known): Clause => clause.map(({ not, atom }) => ({ not, atom: filled(atom, known) }));
/** Its variables called x, y, z… in the order they come. */
function renamed(clause: Clause): Clause {
  // (By way of names nobody has: x may become y while y becomes x.)
  const own = variablesOf(clause), apart = inPlace(clause, Object.fromEntries(own.map((name, i) => [name, `${i}`])));
  return inPlace(apart, Object.fromEntries(own.map((_, i) => [`${i}`, NAMES[i] ?? `x${i}`])));
}
/** The second clause of a pair, with variables of its own: x₁, y₁. */
export const apart = (clause: Clause): Clause => inPlace(clause, Object.fromEntries(variablesOf(clause).map((name) => [name, `${name}₁`])));

const same = (a: Term, b: Term) => JSON.stringify(a) === JSON.stringify(b);
/** The values in their place, a literal that comes twice written once, the variables renamed. */
export function tidy(clause: Clause, known: Known): Clause {
  const full = inPlace(clause, known);
  return renamed(full.filter((literal, i) => !full.slice(0, i).some(({ not, atom }) => not === literal.not && same(atom, literal.atom))));
}

// #region resolve
export function resolve(first: Clause, second: Clause): Clause[] {
  const made: Clause[] = [];
  for (const one of first) {
    for (const other of apart(second)) {
      if (one.not === other.not) continue;
      const known = unify(one.atom, other.atom);
      if (known === null) continue;
      const left = [...without(first, one), ...without(apart(second), other)];
      made.push(tidy(left, known));
    }
  }
  return made;
}
// #endregion
function without(clause: Clause, { not, atom }: Literal): Clause {
  return clause.filter((literal) => literal.not !== not || !same(literal.atom, atom));
}

/** Two literals of one clause that can become the same one, made one: without this a proof can be missed. */
export function merge(clause: Clause): Clause[] {
  return clause.flatMap((one, i) => clause.slice(i + 1).flatMap((other) => {
    const known = one.not === other.not ? unify(one.atom, other.atom) : null;
    return known ? [tidy(clause, known)] : [];
  }));
}

/** How many predicates, names and variables there are in it. */
export function size(clause: Clause): number {
  const count = (term: Term): number => (typeof term === "string" ? 1 : 1 + term.args.reduce((sum, arg) => sum + count(arg), 0));
  return clause.reduce((sum, { atom }) => sum + count(atom), 0);
}
/** The ways kept open at each literal: all of them up to four literals; beyond, a repeat may slip through, but time stays short. */
const WAYS = 24;
/** The same for two clauses that say the same thing with other variables, or in another order: of all the orders, the one that reads first. */
export function keyOf(clause: Clause): string {
  let ways = [{ key: "", names: {} as Known, left: clause }];
  for (let i = 0; i < clause.length; i++) {
    const next = ways.flatMap(({ key, names, left }) => left.map((literal) => {
      const all = { ...names };
      for (const name of variablesOf([literal])) all[name] ??= `${Object.keys(all).length}`;
      return { key: key + JSON.stringify(inPlace([literal], all)), names: all, left: left.filter((other) => other !== literal) };
    }));
    const first = next.reduce((least, { key }) => (key < least ? key : least), next[0].key);
    ways = next.filter(({ key }) => key === first).slice(0, WAYS);
  }
  return ways[0].key;
}
/** P or not P: true whatever happens, no use to a proof. */
const isEmptyTalk = (clause: Clause) => clause.some((one) => clause.some((other) => one.not !== other.not && same(one.atom, other.atom)));

export type Order = "short" | "old";
export interface Line {
  clause: Clause;
  /** The lines it comes from: none for the clauses given. */
  from: number[];
}
export interface Step {
  /** The line taken from those waiting, or −1 at the start. */
  taken: number;
  /** The new lines this step has made (the ones given, at the start). */
  made: Line[];
  waiting: number;
}

/** Where, among the lines waiting, is the one to take: the smallest, or the oldest. */
function choose(waiting: number[], lines: Line[], order: Order): number {
  if (order === "old") return 0;
  const sizes = waiting.map((line) => size(lines[line].clause));
  return sizes.indexOf(Math.min(...sizes));
}

// #region prove
export function* prove(start: Clause[], order: Order, most = 100): Generator<Step> {
  const lines = start.map((clause): Line => ({ clause, from: [] }));
  const waiting = [...lines.keys()];
  const used: number[] = [];
  const add = addTo(lines, waiting);
  yield { taken: -1, made: [...lines], waiting: waiting.length };
  while (waiting.length > 0 && used.length < most) {
    const [taken] = waiting.splice(choose(waiting, lines, order), 1);
    const before = lines.length;
    used.push(taken);
    for (const other of used) {
      for (const clause of resolve(lines[taken].clause, lines[other].clause)) add(clause, [taken, other]);
    }
    for (const clause of merge(lines[taken].clause)) add(clause, [taken]);
    const made = lines.slice(before);
    yield { taken, made, waiting: waiting.length };
    if (made.some(({ clause }) => clause.length === 0)) return;
  }
}
// #endregion

/** Adds a line, and puts it among those waiting: not if it is there already, nor after the empty clause. */
function addTo(lines: Line[], waiting: number[]) {
  const known = new Set(lines.map(({ clause }) => keyOf(clause)));
  let over = false;
  return (clause: Clause, from: number[]): void => {
    const key = keyOf(clause);
    if (over || known.has(key) || isEmptyTalk(clause)) return;
    known.add(key);
    waiting.push(lines.length);
    lines.push({ clause, from });
    over = clause.length === 0;
  };
}

/** The lines a proof has gone through, from the ones given to this one. */
export function ancestors(lines: readonly Line[], line: number): Set<number> {
  const all = new Set<number>(), visit = (n: number) => {
    if (all.has(n)) return;
    all.add(n);
    lines[n].from.forEach(visit);
  };
  visit(line);
  return all;
}
