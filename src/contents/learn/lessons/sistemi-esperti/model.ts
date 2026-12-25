// The lesson's calculations: the two ways of running the rules, and how two certainty factors add up. The demos run
// these functions and the text shows them, region by region. Pure (tests/unit/lesson-sistemi-esperti.test.ts).

/** "If all the facts in `when` are known, then `then` is known too." */
export interface Rule {
  when: string[];
  then: string;
}

// #region forward
export function* forward(rules: Rule[], facts: string[]) {
  const known = [...facts];
  while (true) {
    const ready = rules.filter((rule) =>
      rule.when.every((fact) => known.includes(fact)) &&
      !known.includes(rule.then));
    yield { known, ready };
    if (ready.length === 0) return;
    known.push(ready[0].then);
  }
}
// #endregion

/** Asks the person whether something is so. `why`: the rules left open on the way here, the first one opened first. */
export type Ask = (fact: string, why: Rule[]) => boolean;

// #region backward
export function prove(goal: string, rules: Rule[], ask: Ask, why: Rule[] = []): boolean {
  const useful = rules.filter((rule) => rule.then === goal);
  if (useful.length === 0) return ask(goal, why);
  return useful.some((rule) =>
    rule.when.every((fact) => prove(fact, rules, ask, [...why, rule])));
}
// #endregion

// #region clues
export const a = 0.6;
export const b = 0.5;
// #endregion

// #region combine
export function combine(a: number, b: number) {
  if (a >= 0 && b >= 0) return a + b * (1 - a);
  if (a < 0 && b < 0) return a + b * (1 + a);
  return (a + b) / (1 - Math.min(Math.abs(a), Math.abs(b)));
}
// #endregion
