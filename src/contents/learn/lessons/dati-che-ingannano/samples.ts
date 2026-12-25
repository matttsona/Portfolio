// What the other demos show: a poll in an invented town, the ballots of 1936, invented planes, the applications to Berkeley
// and what each column says of the Titanic's passengers. Pure (tests/unit/lesson-dati-che-ingannano.test.ts).
import berkeley from "./data/berkeley.json" with { type: "json" };
import titanic from "./data/titanic.json" with { type: "json" };

/** Numbers from 0 to 1, the same for the same seed (the generator of model.ts). */
export function dice(seed: number): () => number {
  let ticket = seed;
  return () => (ticket = (ticket * 48271) % 2147483647) / 2147483647;
}

/** The invented town: 100,000 people, and how many say yes among those with a telephone and those without. */
export const TOWN = { phone: { people: 40_000, yes: 16_000 }, other: { people: 60_000, yes: 39_000 } };
const yes = TOWN.phone.yes + TOWN.other.yes, people = TOWN.phone.people + TOWN.other.people;
export const LISTS = { everybody: yes / people, phone: TOWN.phone.yes / TOWN.phone.people };
export type ListName = keyof typeof LISTS;
export const TRUTH = LISTS.everybody;
/** How many are asked: each time four times as many. */
export const SIZES = [25, 100, 400, 1600, 6400];
export const POLLS = 40;
/** The share of yes in each of 40 polls. Whoever is asked goes back in the list. */
export function polls(list: ListName, size: number, seed = 1): number[] {
  const draw = dice(seed), share = LISTS[list];
  return Array.from({ length: POLLS }, () => {
    let yes = 0;
    for (let i = 0; i < size; i++) if (draw() < share) yes++;
    return yes / size;
  });
}
export const biasOf = (list: ListName) => LISTS[list] - TRUTH;
export const noiseOf = (list: ListName, size: number) => Math.sqrt((LISTS[list] * (1 - LISTS[list])) / size);
export const typical = (list: ListName, size: number) => Math.hypot(biasOf(list), noiseOf(list, size));

/** The Literary Digest, 1936: ballots sent and come back, and those for Roosevelt; his share of the real votes. */
export const DIGEST = { sent: 10_000_000, back: 2_376_523, roosevelt: 972_897, landon: 1_293_669, real: 0.61 };
/** `list`: his voters among those who get a ballot; `his`, `others`: how many of each group send it back. From 0 to 1. */
export function ballots(list: number, his: number, others: number): { back: number; share: number } {
  const back = list * his + (1 - list) * others;
  return { back, share: (list * his) / back };
}

export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
/** The plane from above, 100 squares in all: the area of a part is the share of the hits it gets. */
export const PARTS = {
  engines: [[-7, -5, 2, 4], [-4, -2, 2, 4], [2, 4, 2, 4], [5, 7, 2, 4]],
  cockpit: [[-1, 1, 4, 7]],
  body: [[-1, 1, -7, 4]],
  wings: [[-10, -1, 0, 3.1], [1, 10, 0, 3.1]],
  tail: [[-4, -1, -7, -5.5], [1, 4, -7, -5.5]],
} as const;
export type Part = keyof typeof PARTS;
export const PART_NAMES = Object.keys(PARTS) as Part[];
type Corners = readonly [number, number, number, number];
const area = ([x0, x1, y0, y1]: Corners) => Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
const shared = (a: Corners, b: Corners) => area([Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.min(a[3], b[3])]);
const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);
const inside = ([x0, x1, y0, y1]: readonly number[], x: number, y: number) => x >= x0 && x < x1 && y >= y0 && y < y1;
/** (The engines stand out of the wings, and cover part of them: they come first.) */
const partAt = (x: number, y: number) => PART_NAMES.find((part) => PARTS[part].some((box) => inside(box, x, y)));
export const AREA = Object.fromEntries(PART_NAMES.map((part) => [part, Math.round(10 * sum(PARTS[part].map((box) => area(box) - (part === "wings" ? sum(PARTS.engines.map((engine) => shared(box, engine))) : 0)))) / 10])) as Record<Part, number>;
/** How often a hit there brings the plane down. We made these up. */
export const DEADLY: Record<Part, number> = { engines: 0.5, cockpit: 0.5, body: 0.05, wings: 0.05, tail: 0.05 };
export interface Hit {
  x: number;
  y: number;
  part: Part;
}
export interface Flight {
  hits: Hit[];
  back: boolean;
}
export const PLANES = 200;
/** The draw of the lesson: one that gives about as many planes back as they are on average (139). */
const FLIGHT_SEED = 22;
/** 200 planes, each with 0 to 5 hits anywhere on it. The part with armour stops them. The same hits, whatever the armour. */
export function fly(armour: Part | "none", seed = FLIGHT_SEED): Flight[] {
  const draw = dice(seed);
  return Array.from({ length: PLANES }, () => {
    const hits: Hit[] = [], count = Math.floor(draw() * 6);
    let back = true;
    while (hits.length < count) {
      const x = -10 + 20 * draw(), y = -7 + 14 * draw(), luck = draw(), part = partAt(x, y);
      if (!part) continue;
      hits.push({ x, y, part });
      if (part !== armour && luck < DEADLY[part]) back = false;
    }
    return { hits, back };
  });
}
export const home = (flights: readonly Flight[]) => flights.filter(({ back }) => back).length;
/** How many hits each part has. */
export function holes(flights: readonly Flight[]): Record<Part, number> {
  const count = Object.fromEntries(PART_NAMES.map((part) => [part, 0])) as Record<Part, number>;
  for (const { hits } of flights) for (const { part } of hits) count[part]++;
  return count;
}

export interface Department {
  name: string;
  men: { asked: number; in: number };
  women: { asked: number; in: number };
}
export const DEPARTMENTS: Department[] = (berkeley.departments as [string, number, number, number, number][]).map(([name, men, menIn, women, womenIn]) => ({ name, men: { asked: men, in: menIn }, women: { asked: women, in: womenIn } }));
export type Group = "men" | "women";
export const total = (group: Group, what: "asked" | "in") => DEPARTMENTS.reduce((sum, department) => sum + department[group][what], 0);
/**
 * Where a group applies, department by department, from 0 to 1. `moved` (0 to 100) of the women's applications go where
 * the men's go; the rest stay where they were.
 */
export function shares(group: Group, moved = 0): number[] {
  return DEPARTMENTS.map((department) => {
    const own = department[group].asked / total(group, "asked"), men = department.men.asked / total("men", "asked");
    return own + (men - own) * (moved / 100);
  });
}
export const rateOf = (department: Department, group: Group) => department[group].in / department[group].asked;
/** The rate of the whole group: the rate of each department, by how much of the group is there. */
export const overall = (group: Group, moved = 0) => shares(group, moved).reduce((sum, share, i) => sum + share * rateOf(DEPARTMENTS[i], group), 0);

/** The columns, in the order in which they become known, and the moment: 0 at the departure, 1 during the sinking, 2 days later. */
export const COLUMNS = [
  { name: "port", at: 0 }, { name: "class", at: 0 }, { name: "sex", at: 0 }, { name: "boat", at: 1 }, { name: "body", at: 2 },
] as const;
export type Column = (typeof COLUMNS)[number]["name"];
type Person = Record<Column, string | number> & { survived: number };
const passengers: Person[] = (titanic.groups as [number, number, string, number, number, number, number][])
  .flatMap(([sex, classe, port, boat, body, survived, count]) => Array.from({ length: count }, () => ({ sex, class: classe, port, boat, body, survived })));
/** The same people in a drawn order. */
function shuffled(seed: number): Person[] {
  const draw = dice(seed);
  return passengers.map((person) => ({ person, ticket: draw() })).sort((a, b) => a.ticket - b.ticket).map(({ person }) => person);
}
const mixed = shuffled(1);
export const PASSENGERS = mixed.length;
export const SURVIVORS = mixed.filter(({ survived }) => survived).length;
/**
 * The right answers, out of 1309, of a model that has only these columns: whoever has the same values gets the answer of
 * the majority. In five rounds, each on people it has not learned from.
 */
export function right(columns: readonly Column[]): number {
  const keyOf = (person: Person) => columns.map((column) => person[column]).join();
  let count = 0;
  for (let round = 0; round < 5; round++) {
    const seen = new Map<string, number>();
    mixed.forEach((person, i) => i % 5 !== round && seen.set(keyOf(person), (seen.get(keyOf(person)) ?? 0) + (person.survived ? 1 : -1)));
    mixed.forEach((person, i) => i % 5 === round && ((seen.get(keyOf(person)) ?? 0) > 0 ? 1 : 0) === person.survived && count++);
  }
  return count;
}
export const known = (moment: number): Column[] => COLUMNS.filter(({ at }) => at <= moment).map(({ name }) => name);
