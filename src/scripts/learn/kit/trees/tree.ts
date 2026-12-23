// The algorithm of the lessons on trees: a tree of questions, grown from data. The demos run these functions and
// "L'albero decisionale" shows them, region by region. Pure (tests/unit/lesson-albero.test.ts).

/** A passenger as the algorithm sees it: x, the features (numbers); y, 1 if they survived, 0 if they died. */
export interface Passenger {
  x: number[];
  y: number;
}
/** "Is feature k at least t?" */
export interface Question {
  k: number;
  t: number;
}
export interface Trial extends Question {
  gain: number;
}
export interface TreeNode {
  people: Passenger[];
  depth: number;
  /** Missing in a leaf. */
  question?: Trial;
  no?: TreeNode;
  yes?: TreeNode;
}
/** How mixed a group is. */
export type Measure = (people: Passenger[]) => number;

// The worked example: twelve passengers of the training part (passengers.ts), chosen by hand. The same place in the
// four lists is the same person.
// #region twelve
export const woman = [1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0];
export const pclass = [1, 1, 2, 2, 3, 3, 3, 1, 1, 2, 3, 3];
export const age = [35, 58, 24, 30, 22, 37, 6, 36, 36, 30, 21, 40];
export const survived = [1, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 0];
export const maxDepth = 4;
// #endregion
export const table = (woman: readonly number[], pclass: readonly number[], age: readonly number[], survived: readonly number[]): Passenger[] =>
  survived.map((y, i) => ({ x: [woman[i], pclass[i], age[i]], y }));
export const twelve = table(woman, pclass, age, survived);

// #region gini
export function gini(people: Passenger[]) {
  const survived = people.filter((person) => person.y === 1).length;
  const p = survived / people.length;
  const q = 1 - p;
  return 1 - p * p - q * q;
}
// #endregion

// #region entropy
export function entropy(people: Passenger[]) {
  const survived = people.filter((person) => person.y === 1).length;
  const p = survived / people.length;
  const q = 1 - p;
  if (p === 0 || q === 0) return 0;
  return p * Math.log2(1 / p) + q * Math.log2(1 / q);
}
// #endregion

// #region gain
export function split(people: Passenger[], k: number, t: number) {
  const no = people.filter((person) => person.x[k] < t);
  const yes = people.filter((person) => person.x[k] >= t);
  return { no, yes };
}

export function gainOf(people: Passenger[], k: number, t: number, measure: Measure) {
  const { no, yes } = split(people, k, t);
  const after = (no.length * measure(no) + yes.length * measure(yes)) / people.length;
  return measure(people) - after;
}
// #endregion

/** Every question worth trying in a group: for each feature, the points halfway between neighbouring values. */
export function questions(people: Passenger[]): Question[] {
  return people[0].x.flatMap((_, k) => {
    const values = [...new Set(people.map(({ x }) => x[k]))].sort((a, b) => a - b);
    return values.slice(1).map((value, i) => ({ k, t: (values[i] + value) / 2 }));
  });
}

/** Two gains closer than this are the same: only the last bits of the division differ. */
export const TINY = 1e-9;

// #region best
export function bestQuestion(people: Passenger[], measure: Measure) {
  let best = { k: 0, t: 0, gain: 0 };
  for (const { k, t } of questions(people)) {
    const gain = gainOf(people, k, t, measure);
    if (gain > best.gain + TINY) best = { k, t, gain };
  }
  return best;
}
// #endregion

// #region grow
export function* grow(people: Passenger[], maxDepth: number, measure: Measure = gini) {
  const root: TreeNode = { people, depth: 0 };
  const waiting = [root];
  while (waiting.length > 0) {
    const node = waiting.shift()!;
    const best = bestQuestion(node.people, measure);
    if (node.depth < maxDepth && best.gain > 0) {
      const { no, yes } = split(node.people, best.k, best.t);
      node.question = best;
      node.no = { people: no, depth: node.depth + 1 };
      node.yes = { people: yes, depth: node.depth + 1 };
      waiting.push(node.no, node.yes);
    }
    yield { root, node };
  }
}
// #endregion

/** The whole tree, grown to the end. */
export function grown(people: Passenger[], maxDepth = Infinity, measure: Measure = gini): TreeNode {
  let root: TreeNode = { people, depth: 0 };
  for (const step of grow(people, maxDepth, measure)) root = step.root;
  return root;
}

/** What a leaf answers: the more common label; with as many of one as of the other, 0. */
export const majority = (people: readonly Passenger[]): number => (people.filter(({ y }) => y === 1).length * 2 > people.length ? 1 : 0);

/** The nodes a passenger goes through, from the root to a leaf. (A tree cut at `maxDepth` stops there.) */
export function path(root: TreeNode, x: readonly number[], maxDepth = Infinity): TreeNode[] {
  const nodes = [root];
  let node = root;
  while (node.question && node.depth < maxDepth) {
    node = x[node.question.k] >= node.question.t ? node.yes! : node.no!;
    nodes.push(node);
  }
  return nodes;
}
export const predict = (root: TreeNode, x: readonly number[], maxDepth = Infinity): number => majority(path(root, x, maxDepth).at(-1)!.people);
export const countErrors = (root: TreeNode, people: readonly Passenger[], maxDepth = Infinity): number => people.filter(({ x, y }) => predict(root, x, maxDepth) !== y).length;

/** All the nodes, from the top, each level from the left: the order in which they are grown. */
export function nodesOf(root: TreeNode, maxDepth = Infinity): TreeNode[] {
  const nodes = [root];
  for (const node of nodes) if (node.question && node.depth < maxDepth) nodes.push(node.no!, node.yes!);
  return nodes;
}
export const leavesOf = (root: TreeNode, maxDepth = Infinity): TreeNode[] => nodesOf(root, maxDepth).filter((node) => !node.question || node.depth >= maxDepth);
export const depthOf = (root: TreeNode): number => Math.max(...nodesOf(root).map(({ depth }) => depth));

export interface Pruning {
  /** The question looked at, by its place in nodesOf(root). */
  at: number;
  /** How many validation passengers get there, and the errors on them: with the branch, and with a leaf in its place. */
  arrived: number;
  branch: number;
  leaf: number;
  cut: boolean;
}
/**
 * Reduced-error pruning (Quinlan, 1987): from the bottom up, a branch gives way to a leaf when the leaf makes no more
 * errors than it on passengers the tree has not learned from. The tree is left as it is: a step says what goes.
 */
export function* prune(root: TreeNode, validation: readonly Passenger[]): Generator<Pruning> {
  const nodes = nodesOf(root), gone = new Set<TreeNode>();
  const through = new Map(nodes.map((node): [TreeNode, Passenger[]] => [node, []]));
  for (const person of validation) for (const node of path(root, person.x)) through.get(node)!.push(person);
  const answer = (from: TreeNode, x: readonly number[]): number => {
    let node = from;
    while (node.question && !gone.has(node)) node = x[node.question.k] >= node.question.t ? node.yes! : node.no!;
    return majority(node.people);
  };
  // From the last level up: when a question's turn comes, those under it have had theirs.
  for (let at = nodes.length - 1; at >= 0; at--) {
    const node = nodes[at], people = through.get(node)!;
    if (!node.question) continue;
    const branch = people.filter(({ x, y }) => answer(node, x) !== y).length;
    const leaf = people.filter(({ y }) => majority(node.people) !== y).length;
    if (leaf <= branch) gone.add(node);
    yield { at, arrived: people.length, branch, leaf, cut: leaf <= branch };
  }
}
/** A copy of the tree with a leaf in place of each of these questions. */
export function without(root: TreeNode, gone: ReadonlySet<TreeNode>): TreeNode {
  const { people, depth, question, no, yes } = root;
  return question && !gone.has(root) ? { people, depth, question, no: without(no!, gone), yes: without(yes!, gone) } : { people, depth };
}
/** The tree that is left when the pruning is over. */
export function pruned(root: TreeNode, validation: readonly Passenger[]): TreeNode {
  const nodes = nodesOf(root);
  return without(root, new Set([...prune(root, validation)].filter(({ cut }) => cut).map(({ at }) => nodes[at])));
}
