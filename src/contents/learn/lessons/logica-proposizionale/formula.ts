// Formulas of propositional logic, with the letters P, Q and R: read from their signs, worked out row by row.
// Pure (tests/unit/lesson-logica.test.ts).
export const LETTERS = ["P", "Q", "R"];
export type Row = Readonly<Record<string, boolean>>;
export type Formula = string | boolean | { sign: "¬"; of: Formula } | { sign: "∧" | "∨" | "→" | "↔"; left: Formula; right: Formula };

const OPERATIONS = {
  "∧": (a: boolean, b: boolean) => a && b,
  "∨": (a: boolean, b: boolean) => a || b,
  "→": (a: boolean, b: boolean) => !a || b,
  "↔": (a: boolean, b: boolean) => a === b,
};
/** What binds least comes first: "¬" is before them all, then "∧", "∨", "→", "↔". */
const ORDER = ["↔", "→", "∨", "∧"] as const;

/** The formula written with these signs, or null if it is not finished or not well made. */
export function read(text: string): Formula | null {
  const signs = [...text.replace(/\s/g, "")];
  let at = 0;
  const level = (rank: number): Formula | null => {
    if (rank === ORDER.length) return single();
    const sign = ORDER[rank];
    let left = level(rank + 1);
    while (left !== null && signs[at] === sign) {
      at++;
      // ("P → Q → R" is "P → (Q → R)"; for the others, from the left.)
      const right = level(sign === "→" ? rank : rank + 1);
      left = right === null ? null : { sign, left, right };
    }
    return left;
  };
  function single(): Formula | null {
    const sign = signs[at++];
    if (sign === "¬") {
      const of = single();
      return of === null ? null : { sign, of };
    }
    if (sign === "(") {
      const inner = level(0);
      return signs[at++] === ")" ? inner : null;
    }
    return LETTERS.includes(sign) ? sign : null;
  }
  const whole = level(0);
  return at === signs.length ? whole : null;
}

export const MOST_SIGNS = 14;
/** The signs that may come next, so that whoever writes with the buttons cannot go wrong. */
export function fitting(text: string): string[] {
  const signs = [...text], last = signs.at(-1), open = signs.filter((sign) => sign === "(").length - signs.filter((sign) => sign === ")").length;
  const left = MOST_SIGNS - signs.length - open;
  if (last && (last === ")" || LETTERS.includes(last))) return [...(left >= 2 ? ["∧", "∨", "→", "↔"] : []), ...(open ? [")"] : [])];
  return [...LETTERS, ...(left >= 2 ? ["¬"] : []), ...(left >= 3 ? ["("] : [])];
}

export function value(formula: Formula, row: Row): boolean {
  if (typeof formula === "boolean") return formula;
  if (typeof formula === "string") return row[formula];
  if (formula.sign === "¬") return !value(formula.of, row);
  return OPERATIONS[formula.sign](value(formula.left, row), value(formula.right, row));
}
export const lettersOf = (formula: Formula): string[] => (typeof formula === "string" ? [formula]
  : typeof formula === "boolean" ? [] : [...new Set(formula.sign === "¬" ? lettersOf(formula.of) : [...lettersOf(formula.left), ...lettersOf(formula.right)])].sort());

/** All the cases, true first: 2 to the number of letters. */
export function rows(letters: readonly string[]): Row[] {
  return Array.from({ length: 2 ** letters.length }, (_, i) => Object.fromEntries(letters.map((letter, k) => [letter, !((i >> (letters.length - 1 - k)) & 1)])));
}
export const column = (formula: Formula, letters = lettersOf(formula)) => rows(letters).map((row) => value(formula, row));

/** As it is worked out by hand: the values in place of the letters, then the operations that have all their values. */
export function working(formula: Formula, row: Row): Formula[] {
  const fill = (part: Formula): Formula => (typeof part === "boolean" ? part : typeof part === "string" ? row[part]
    : part.sign === "¬" ? { ...part, of: fill(part.of) } : { ...part, left: fill(part.left), right: fill(part.right) });
  const reduce = (part: Formula): Formula => {
    if (typeof part !== "object") return part;
    if (part.sign === "¬") return typeof part.of === "boolean" ? !part.of : { ...part, of: reduce(part.of) };
    const { left, right } = part;
    return typeof left === "boolean" && typeof right === "boolean" ? OPERATIONS[part.sign](left, right) : { ...part, left: reduce(left), right: reduce(right) };
  };
  const steps = [fill(formula)];
  while (typeof steps.at(-1) === "object") steps.push(reduce(steps.at(-1)!));
  return steps;
}
/** Written out, with a bracket around whatever stands inside something else. `yes` and `no`: how the values are written. */
export function written(formula: Formula, [yes, no]: readonly [string, string], inside = false): string {
  if (typeof formula === "boolean") return formula ? yes : no;
  if (typeof formula === "string") return formula;
  if (formula.sign === "¬") return `¬${written(formula.of, [yes, no], true)}`;
  const text = `${written(formula.left, [yes, no], true)} ${formula.sign} ${written(formula.right, [yes, no], true)}`;
  return inside ? `(${text})` : text;
}
