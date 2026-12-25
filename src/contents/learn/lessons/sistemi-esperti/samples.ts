// What the demos run on: two small knowledge bases (invented, on bread and on a bicycle), a consultation that asks only
// what it needs, two forecasts of which one may be a copy, the marks of the MYCIN trial, a shop's delivery charges.
// Pure (tests/unit/lesson-sistemi-esperti.test.ts).
import trial from "./data/mycin.json" with { type: "json" };
import { prove, type Rule } from "./model.ts";

export interface Base {
  rules: Rule[];
  /** The conclusions a person can act on, in the order the consultation tries them. */
  advice: string[];
  /** Two sets of facts to start from. */
  cases: [string[], string[]];
}
export const BASES = {
  bread: {
    rules: [
      { when: ["expired"], then: "dead" },
      { when: ["boiling"], then: "dead" },
      { when: ["flat-dough", "dead"], then: "restart" },
      { when: ["cold"], then: "slow" },
      { when: ["flat-dough", "slow"], then: "wait" },
      { when: ["sticky"], then: "flour" },
    ],
    advice: ["restart", "wait", "flour"],
    cases: [["flat-dough", "boiling", "sticky"], ["flat-dough", "cold", "expired"]],
  },
  bike: {
    rules: [
      { when: ["flat", "pumped"], then: "puncture" },
      { when: ["puncture"], then: "patch" },
      { when: ["flat", "idle"], then: "pump" },
      { when: ["slip"], then: "off" },
      { when: ["off", "often"], then: "gears" },
      { when: ["off"], then: "refit" },
      { when: ["squeal"], then: "dry" },
      { when: ["dry"], then: "oil" },
      { when: ["rub", "wobble"], then: "bent" },
      { when: ["bent"], then: "straighten" },
    ],
    advice: ["patch", "pump", "gears", "refit", "oil", "straighten"],
    cases: [["flat", "pumped", "squeal"], ["slip", "often"]],
  },
} satisfies Record<string, Base>;
export type BaseName = keyof typeof BASES;

/** The number a rule has in its base, from 1. (A step holds copies of the rules.) */
export const numberOf = (rules: readonly Rule[], { when, then }: Rule) => rules.findIndex((rule) => rule.then === then && rule.when.join() === when.join()) + 1;
/** What no rule concludes: only a person can say it. In the order the rules name it. */
export const askable = ({ rules }: Base) => [...new Set(rules.flatMap(({ when }) => when))].filter((fact) => rules.every((rule) => rule.then !== fact));

/** By hand: the rules laid down, in order, and what is known after them. A rule that does not fit adds nothing. */
export function lay({ rules }: Base, facts: string[], laid: number[]): string[] {
  const known = [...facts];
  for (const i of laid) if (rules[i].when.every((fact) => known.includes(fact)) && !known.includes(rules[i].then)) known.push(rules[i].then);
  return known;
}

/** The consultation stops here: an answer is missing. */
class Pending {
  readonly fact: string;
  readonly why: Rule[];
  constructor(fact: string, why: Rule[]) {
    this.fact = fact;
    this.why = why;
  }
}
export interface Consultation {
  asked: string[];
  /** The question to ask now, and the rules it is for. */
  question?: string;
  why: Rule[];
  /** The conclusion reached, and the rules that led there, in the order they are used. */
  advice?: string;
  how: Rule[];
}
/** Backwards from each piece of advice, asking the person only what the open rules need; the first that holds is the answer. */
export function consult({ rules, advice }: Base, answers: Readonly<Record<string, boolean>>): Consultation {
  const asked: string[] = [];
  const ask = (fact: string, why: Rule[]) => {
    if (!(fact in answers)) throw new Pending(fact, why);
    if (!asked.includes(fact)) asked.push(fact);
    return answers[fact];
  };
  const used = (goal: string): Rule[] => {
    const rule = rules.find(({ when, then }) => then === goal && when.every((fact) => prove(fact, rules, ask)));
    return rule ? [...rule.when.flatMap(used), rule] : [];
  };
  try {
    const found = advice.find((goal) => prove(goal, rules, ask));
    return { asked, why: [], advice: found, how: found ? used(found) : [] };
  } catch (stop) {
    if (!(stop instanceof Pending)) throw stop;
    return { asked, question: stop.fact, why: stop.why, how: [] };
  }
}

/**
 * Two sites forecast rain. It rains on 200 days out of 1000; a site says "rain" on 80 rainy days out of 100 and on 10
 * dry ones. On `copied` days out of 100 the second site copies the first; on the others it makes its own forecast.
 */
export const SKY = { days: 1000, rainy: 200, hit: 0.8, alarm: 0.1 };
export function twoSites(copied: number): { rainy: number; dry: number; share: number } {
  const { days, rainy: wet, hit, alarm } = SKY, copy = copied / 100;
  const both = (says: number) => says * (copy + (1 - copy) * says);
  const rainy = wet * both(hit), dry = (days - wet) * both(alarm);
  return { rainy, dry, share: rainy / (rainy + dry) };
}
/** The certainty factor of a clue `ratio` times more frequent when the thing is so, in the reading Heckerman gave of it. */
export const factorOf = (ratio: number) => 1 - 1 / ratio;
/** The other way round: from a factor and a starting probability to a probability. */
export function believed(factor: number, prior: number): number {
  const odds = prior / (1 - prior) / (1 - factor);
  return odds / (1 + odds);
}

export const TRIAL = trial;
export type Measure = "liked" | "cases" | "missed";
/** The lines as the reader finds them: in an order that says nothing. */
export const LINES = trial.order.map((who) => ({ who, ...trial.prescribers[who as keyof typeof trial.prescribers] }));

/** Every pair, once. */
export const pairs = (rules: number) => (rules * (rules - 1)) / 2;

/** A shop's delivery charges. Every parcel is one of 96 cases; of the rules that fit, the last one written wins. */
export interface Parcel {
  zone: "mainland" | "islands" | "abroad";
  heavy: boolean;
  large: boolean;
  urgent: boolean;
  member: boolean;
  fragile: boolean;
}
export const CHARGES: { id: string; fits(parcel: Parcel): boolean; price: number }[] = [
  { id: "any", fits: () => true, price: 5 },
  { id: "heavy", fits: ({ heavy }) => heavy, price: 9 },
  { id: "islands", fits: ({ zone }) => zone === "islands", price: 8 },
  { id: "abroad", fits: ({ zone }) => zone === "abroad", price: 15 },
  { id: "large", fits: ({ large }) => large, price: 0 },
  { id: "urgent", fits: ({ urgent }) => urgent, price: 12 },
  { id: "member", fits: ({ member }) => member, price: 0 },
  { id: "fragile", fits: ({ fragile }) => fragile, price: 10 },
];
const BOTH = [false, true];
/** Twelve to a row: the zones, light or heavy, small or large order; down the rows urgent, member, fragile. */
export const PARCELS: Parcel[] = BOTH.flatMap((urgent) => BOTH.flatMap((member) => BOTH.flatMap((fragile) =>
  (["mainland", "islands", "abroad"] as const).flatMap((zone) => BOTH.flatMap((heavy) => BOTH.map((large) => ({ zone, heavy, large, urgent, member, fragile })))))));
const priceOf = (parcel: Parcel, rules: number) => CHARGES.slice(0, rules).findLast(({ fits }) => fits(parcel))?.price;
/** Two rules that fit the same parcel and give it two prices. */
const clash = (i: number, j: number) => CHARGES[i].price !== CHARGES[j].price && PARCELS.some((parcel) => CHARGES[i].fits(parcel) && CHARGES[j].fits(parcel));

export interface Growth {
  rules: number;
  /** The parcels whose price is another one since the last rule. */
  changed: number[];
  pairs: number;
  clashes: number;
  /** The parcel whose price moved most, and between which prices. */
  worst?: { parcel: Parcel; from: number; to: number };
}
/** The same shop, a rule more at each step. */
export function* grow(): Generator<Growth> {
  for (let rules = 1; rules <= CHARGES.length; rules++) {
    const moved = PARCELS.map((parcel, i) => ({ i, parcel, from: priceOf(parcel, rules - 1), to: priceOf(parcel, rules)! })).filter(({ from, to }) => from !== undefined && from !== to);
    const [worst] = moved.toSorted((x, y) => Math.abs(y.to - y.from!) - Math.abs(x.to - x.from!));
    let clashes = 0;
    for (let i = 0; i < rules; i++) for (let j = i + 1; j < rules; j++) clashes += Number(clash(i, j));
    yield { rules, changed: moved.map(({ i }) => i), pairs: pairs(rules), clashes, worst: worst && { parcel: worst.parcel, from: worst.from!, to: worst.to } };
  }
}
