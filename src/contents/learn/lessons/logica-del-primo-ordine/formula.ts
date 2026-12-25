// Formulas of first-order logic, and the way from one of them to its clauses, a step at a time.
// Pure (tests/unit/lesson-logica-del-primo-ordine.test.ts).
import type { Clause, Literal, Term } from "./model.ts";

export type Formula =
  | { sign: "atom"; atom: Term }
  | { sign: "¬"; of: Formula }
  | { sign: "∧" | "∨" | "→"; left: Formula; right: Formula }
  | { sign: "∀" | "∃"; name: string; of: Formula };

const isVariable = (name: string) => /^[u-z][₀-₉]?$/.test(name);
/** What binds least comes first; "¬", "∀" and "∃" take only what comes straight after them. */
const ORDER = ["→", "∨", "∧"] as const;

/** The formula written with these signs. Only for those of the lesson: it stops at the first thing it cannot read. */
export function read(text: string): Formula {
  const signs = [...text.matchAll(/[¬∧∨→∀∃(),]|[^\s¬∧∨→∀∃(),]+/g)].map(([sign]) => sign);
  let at = 0;
  const take = (sign?: string): string => {
    if (at >= signs.length || (sign && signs[at] !== sign)) throw new Error(`"${text}": ${sign ?? "something"} is missing after ${signs.slice(0, at).join(" ")}`);
    return signs[at++];
  };
  function term(): Term {
    const name = take();
    if (isVariable(name)) return name;
    const args: Term[] = [];
    if (signs[at] === "(") {
      do {
        take();
        args.push(term());
      } while (signs[at] === ",");
      take(")");
    }
    return { name, args };
  }
  function single(): Formula {
    const sign = signs[at];
    if (sign === "¬") return { sign: take() as "¬", of: single() };
    if (sign === "∀" || sign === "∃") return { sign: take() as "∀" | "∃", name: take(), of: single() };
    if (sign !== "(") return { sign: "atom", atom: term() };
    take("(");
    const inner = level(0);
    take(")");
    return inner;
  }
  function level(rank: number): Formula {
    if (rank === ORDER.length) return single();
    const sign = ORDER[rank], left = level(rank + 1);
    if (signs[at] !== sign) return left;
    take();
    return { sign, left, right: level(rank) };
  }
  const whole = level(0);
  if (at < signs.length) throw new Error(`"${text}": too much from ${signs[at]}`);
  return whole;
}

export function writeTerm(term: Term, say = (name: string) => name): string {
  if (typeof term === "string") return term;
  const { name, args } = term;
  return args.length ? `${say(name)}(${args.map((arg) => writeTerm(arg, say)).join(", ")})` : say(name);
}
/** Written out, with a bracket around whatever stands inside something else. `say`: a name in the reader's language. */
export function write(formula: Formula, say?: (name: string) => string, inside = false): string {
  switch (formula.sign) {
    case "atom": return writeTerm(formula.atom, say);
    case "¬": return `¬${write(formula.of, say, true)}`;
    case "∀": case "∃": return `${formula.sign}${formula.name} ${write(formula.of, say, true)}`;
  }
  // (A row of "or", or of "and", needs no brackets inside.)
  const part = (one: Formula) => write(one, say, one.sign !== formula.sign || one.sign === "→");
  const text = `${part(formula.left)} ${formula.sign} ${part(formula.right)}`;
  return inside ? `(${text})` : text;
}
export const writeClause = (clause: Clause, say?: (name: string) => string) => (clause.length ? clause.map(({ not, atom }) => `${not ? "¬" : ""}${writeTerm(atom, say)}`).join(" ∨ ") : "□");

const not = (of: Formula): Formula => ({ sign: "¬", of });
/** The same change on every part of a formula. */
function inside(formula: Formula, change: (part: Formula) => Formula): Formula {
  if (formula.sign === "atom") return formula;
  return "of" in formula ? { ...formula, of: change(formula.of) } : { ...formula, left: change(formula.left), right: change(formula.right) };
}

/** 1. "If P, then Q" is "not P, or Q". */
export function withoutArrows(formula: Formula): Formula {
  const plain = inside(formula, withoutArrows);
  return plain.sign === "→" ? { sign: "∨", left: not(plain.left), right: plain.right } : plain;
}
const TURNED = { "∧": "∨", "∨": "∧", "∀": "∃", "∃": "∀" } as const;
/** 2. Every "not" goes in until it stands before a predicate, and turns what it goes through. (No arrows left.) */
export function inwards(formula: Formula): Formula {
  if (formula.sign !== "¬") return inside(formula, inwards);
  const { of } = formula;
  if (of.sign === "atom") return formula;
  if (of.sign === "¬") return inwards(of.of);
  if (of.sign === "→") throw new Error("The arrows go first");
  return inwards("of" in of ? { sign: TURNED[of.sign], name: of.name, of: not(of.of) } : { sign: TURNED[of.sign], left: not(of.left), right: not(of.right) });
}
const NAMES = ["x", "y", "z", "u", "v", "w"];
function put(formula: Formula, name: string, value: Term): Formula {
  const change = (term: Term): Term => (typeof term === "string" ? (term === name ? value : term) : { ...term, args: term.args.map(change) });
  if (formula.sign === "atom") return { sign: "atom", atom: change(formula.atom) };
  // (A quantifier with the same letter speaks of another thing.)
  return "name" in formula && formula.name === name ? formula : inside(formula, (part) => put(part, name, value));
}
/** 3. Two quantifiers with the same letter: the second takes a new one. */
export function apart(formula: Formula): Formula {
  const taken = new Set<string>();
  const visit = (part: Formula): Formula => {
    if (!("name" in part)) return inside(part, visit);
    const name = taken.has(part.name) ? NAMES.find((one) => !taken.has(one))! : part.name;
    taken.add(name);
    return { ...part, name, of: visit(name === part.name ? part.of : put(part.of, part.name, name)) };
  };
  return visit(formula);
}
/** 4. What exists gets a name: a constant, or a function of the "for all" it stands inside (Skolem). */
export function named(formula: Formula): Formula {
  const constants = ["k", "m", "n"], functions = ["f", "g", "h"];
  const visit = (part: Formula, all: string[]): Formula => {
    if (part.sign === "∀") return { ...part, of: visit(part.of, [...all, part.name]) };
    if (part.sign !== "∃") return inside(part, (inner) => visit(inner, all));
    const name = (all.length ? functions : constants).shift();
    if (!name) throw new Error("More names are needed");
    return visit(put(part.of, part.name, { name, args: all }), all);
  };
  return visit(formula, []);
}
/** 5. Only "for all" is left: it is understood. */
export function open(formula: Formula): Formula {
  return formula.sign === "∀" ? open(formula.of) : inside(formula, open);
}
/** 6. "Or" goes inside "and": what is left is a list of clauses. */
export function split(formula: Formula): Clause[] {
  if (formula.sign === "∧") return [...split(formula.left), ...split(formula.right)];
  if (formula.sign === "∨") return split(formula.left).flatMap((left) => split(formula.right).map((right) => [...left, ...right]));
  if (formula.sign === "atom") return [[{ not: false, atom: formula.atom }]];
  if (formula.sign === "¬" && formula.of.sign === "atom") return [[{ not: true, atom: formula.of.atom } satisfies Literal]];
  throw new Error("Not ready to be split");
}

export type Change = "start" | "arrows" | "inwards" | "apart" | "named" | "open" | "split";
export interface Stage {
  change: Change;
  /** The formula after this change; at the end, one for each clause. */
  lines: Formula[];
}
const formulaOf = (clause: Clause): Formula => clause.map(({ not: no, atom }): Formula => (no ? not({ sign: "atom", atom }) : { sign: "atom", atom })).reduceRight((right, left) => ({ sign: "∨", left, right }));
/** All the way, leaving out the changes that change nothing; the last one is always there. */
export function* toClauses(formula: Formula): Generator<Stage> {
  yield { change: "start", lines: [formula] };
  let now = formula;
  for (const [change, work] of [["arrows", withoutArrows], ["inwards", inwards], ["apart", apart], ["named", named], ["open", open]] as const) {
    const next = work(now);
    if (write(next) === write(now)) continue;
    now = next;
    yield { change, lines: [now] };
  }
  yield { change: "split", lines: split(now).map(formulaOf) };
}
