// A small Prolog, made for the lesson "Fatti e regole" and used again by "Un orario in tre modi". It matches two terms piece by piece, and answers a question by trying the lines
// of a program from the first to the last, going back when a road is closed. The demos run these functions, and the text
// shows two of them. Pure (tests/unit/lesson-regole.test.ts).
//
// Unlike a real Prolog, it never lets a variable stand for a term that holds the variable itself (the "occurs check").

/** A constant (`adda`: no args), a variable (`X`) or a predicate with its arguments (`sfocia(adda, po)`). */
export interface Term {
  name: string;
  args: Term[];
  variable?: true;
}
/** `head :- body.` A fact has an empty body. */
export interface Clause {
  head: Term;
  body: Term[];
}
/** What each variable stands for. */
export type Known = Record<string, Term>;

export const constant = (name: string): Term => ({ name, args: [] });
export const variable = (name: string): Term => ({ name, args: [], variable: true });

/** The signs written between their two arguments, and the one written before its own. */
export const COMPARISONS = [">=", "=<", ">", "<", "\\="] as const;
export const NOT = "\\+";
export const isComparison = ({ name, args }: Term) => args.length === 2 && (COMPARISONS as readonly string[]).includes(name);

export function write(term: Term): string {
  if (term.name === NOT) return `\\+ ${write(term.args[0])}`;
  if (isComparison(term)) return `${write(term.args[0])} ${term.name} ${write(term.args[1])}`;
  return term.args.length ? `${term.name}(${term.args.map(write).join(", ")})` : term.name;
}
export const writeClause = ({ head, body }: Clause) => `${write(head)}${body.length ? ` :- ${body.map(write).join(", ")}` : ""}.`;

/** What a term is once the variables already known are in their place. */
export function filled(term: Term, known: Known): Term {
  if (term.variable) return Object.hasOwn(known, term.name) ? filled(known[term.name], known) : term;
  return term.args.length ? { ...term, args: term.args.map((arg) => filled(arg, known)) } : term;
}
const holds = (term: Term, name: string): boolean => (term.variable ? term.name === name : term.args.some((arg) => holds(arg, name)));

/** A pair of pieces compared, and what came of it. */
export interface Pair {
  left: Term;
  right: Term;
  result: "same" | "open" | "fixed" | "different" | "circle";
  known: Known;
}

// #region match
export function* match(left: Term, right: Term, known: Known): Generator<Pair, Known | null> {
  left = filled(left, known);
  right = filled(right, known);
  const pair = { left, right, known };
  if (left.variable && right.variable && left.name === right.name) {
    yield { ...pair, result: "same" };
    return known;
  }
  if (left.variable || right.variable) {
    const [unknown, value] = right.variable ? [right, left] : [left, right];
    if (holds(value, unknown.name)) {
      yield { ...pair, result: "circle" };
      return null;
    }
    known = { ...known, [unknown.name]: value };
    yield { ...pair, known, result: "fixed" };
    return known;
  }
  if (left.name !== right.name || left.args.length !== right.args.length) {
    yield { ...pair, result: "different" };
    return null;
  }
  yield { ...pair, result: left.args.length ? "open" : "same" };
  for (const [i, arg] of left.args.entries()) {
    const after = yield* match(arg, right.args[i], known);
    if (after === null) return null;
    known = after;
  }
  return known;
}
// #endregion

/** The same, for whoever only wants the end of it. */
export function unify(left: Term, right: Term, known: Known = {}): Known | null {
  const pairs = match(left, right, known);
  for (;;) {
    const { done, value } = pairs.next();
    if (done) return value;
  }
}

/** The variables of some terms, each once, in order. */
export function variablesOf(terms: Term[]): string[] {
  const names = new Set<string>();
  const visit = (term: Term) => (term.variable ? void names.add(term.name) : term.args.forEach(visit));
  terms.forEach(visit);
  return [...names];
}

const DIGITS = "₀₁₂₃₄₅₆₇₈₉";
const small = (n: number) => [...String(n)].map((digit) => DIGITS[Number(digit)]).join("");
/** A line as it is used: its variables are its own, so each use writes them with a number of its own. */
function fresh({ head, body }: Clause, use: number): Clause {
  const rename = (term: Term): Term => (term.variable ? { ...term, name: `${term.name}${small(use)}` } : { ...term, args: term.args.map(rename) });
  return { head: rename(head), body: body.map(rename) };
}

/** What a variable of the question stands for in an answer. */
export type Answer = [name: string, value: Term][];
export interface Step {
  /**
   * asked: the question. used: a line (or a comparison, or a "not") has taken the place of the first goal. closed: none
   * could. over: no road is left. The last three stop the search: too long; a predicate no line speaks of; a comparison
   * of things that are not numbers.
   */
  kind: "asked" | "used" | "closed" | "over" | "limit" | "unknown" | "unready";
  /** The node of the tree this step has made; for the others, the one it has looked at. */
  node: number;
  parent: number;
  depth: number;
  /** What is still to be proved at the node, first goal first. Nothing: an answer. */
  goals: Term[];
  /** The goal taken on. */
  goal?: Term;
  /** The line used, from 0. */
  line?: number;
  /** What the match has settled, for the variables of the goal and of the rule's body. */
  fixed: Answer;
  /** The step before this one ended a road: the search has gone back to an earlier node. */
  back: boolean;
  /** The lines that could still take the goal's place: a choice point, if there are any. */
  left: number[];
  answer?: Answer;
}

/** A node whose first goal can still be taken on: by the line `next`, or by a later one. */
interface Place {
  node: number;
  depth: number;
  goals: Term[];
  answer: Answer;
  next: number;
}

/** Answers a question, one step at a time. `limit`: the most steps, those inside a "not" included. */
export function* solve(program: Clause[], question: Term[], limit = 200): Generator<Step> {
  const names = variablesOf(question).filter((name) => !name.startsWith("_"));
  let nodes = 1, uses = 0, steps = 0, back = false;
  yield { kind: "asked", node: 0, parent: -1, depth: 0, goals: question, fixed: [], back, left: [] };
  const open: Place[] = [{ node: 0, depth: 0, goals: question, answer: names.map((name) => [name, variable(name)]), next: 0 }];
  for (let place = open.pop(); place; place = open.pop()) {
    const [goal, ...rest] = place.goals;
    const at = { node: place.node, parent: -1, depth: place.depth, goals: place.goals, goal, fixed: [], back, left: [] };
    if (++steps > limit) return yield { ...at, kind: "limit" };
    // What takes the goal's place, or nothing: by a line of the program, or by a sign that needs none.
    let body: Term[] = [], known: Known | null = null, line: number | undefined, left: number[] = [];
    if (goal.name === NOT) {
      const proved = isTrue(program, goal.args[0], limit - steps);
      if (typeof proved === "string") return yield { ...at, kind: proved };
      if (!proved) known = {};
    } else if (isComparison(goal)) {
      const holds = compare(goal);
      if (holds === null) return yield { ...at, kind: "unready" };
      if (holds) known = {};
    } else {
      if (!program.some(({ head }) => head.name === goal.name && head.args.length === goal.args.length)) return yield { ...at, kind: "unknown" };
      [line, ...left] = program.map((_, i) => i).filter((i) => i >= place!.next && unify(goal, program[i].head));
      if (line !== undefined) {
        const clause = fresh(program[line], variablesOf([program[line].head, ...program[line].body]).length ? ++uses : uses);
        [body, known] = [clause.body, unify(goal, clause.head)];
      }
    }
    if (!known) {
      yield { ...at, kind: "closed" };
      back = true;
      continue;
    }
    if (left.length) open.push({ ...place, next: left[0] });
    const settled = known, put = (term: Term) => filled(term, settled);
    const goals = [...body, ...rest].map(put);
    const node: Place = { node: nodes++, depth: place.depth + 1, goals, answer: place.answer.map(([name, value]) => [name, put(value)]), next: 0 };
    const fixed = variablesOf([goal]).filter((name) => Object.hasOwn(settled, name)).map((name): Answer[number] => [name, put(variable(name))]);
    yield { ...at, kind: "used", node: node.node, parent: place.node, depth: node.depth, goals, line, fixed, left, ...(goals.length ? {} : { answer: node.answer }) };
    back = !goals.length;
    if (goals.length) open.push(node);
  }
  yield { kind: "over", node: 0, parent: -1, depth: 0, goals: [], fixed: [], back, left: [] };
}

/** Is there at least one answer? Or why nobody can say. */
export function isTrue(program: Clause[], goal: Term, limit = 200): boolean | "limit" | "unknown" | "unready" {
  for (const { kind, answer } of solve(program, [goal], limit)) {
    if (answer) return true;
    if (kind === "limit" || kind === "unknown" || kind === "unready") return kind;
  }
  return false;
}
/** Null: they cannot be compared yet, or ever. */
function compare({ name, args }: Term): boolean | null {
  if (name === "\\=") return unify(args[0], args[1]) === null;
  const [a, b] = args.map((arg) => (arg.variable || !/^\d+$/.test(arg.name) ? NaN : Number(arg.name)));
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return name === ">=" ? a >= b : name === "=<" ? a <= b : name === ">" ? a > b : a < b;
}

/** All the answers, in the order they come, and how the search ended. */
export function answersOf(program: Clause[], question: Term[], limit = 200): { answers: Answer[]; end: Step["kind"] } {
  const answers: Answer[] = [];
  let end: Step["kind"] = "over";
  for (const { kind, answer } of solve(program, question, limit)) {
    if (answer) answers.push(answer);
    end = kind;
  }
  return { answers, end };
}
