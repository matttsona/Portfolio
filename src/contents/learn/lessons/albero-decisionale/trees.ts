// The big trees of the lesson, each grown once: on the training part of a draw, to the end.
import { countErrors, depthOf, grown, leavesOf, nodesOf, prune, type Pruning, type TreeNode } from "../../../../scripts/learn/kit/trees/tree.ts";
import { draw, SEED, type Draw } from "../../../../scripts/learn/kit/trees/passengers.ts";

export interface Full extends Draw {
  root: TreeNode;
  nodes: TreeNode[];
  depth: number;
}
const known = new Map<number, Full>();
export function fullTree(seed: number): Full {
  let full = known.get(seed);
  if (!full) {
    const parts = draw(seed), root = grown(parts.training);
    known.set(seed, (full = { ...parts, root, nodes: nodesOf(root), depth: depthOf(root) }));
  }
  return full;
}

export interface Level {
  depth: number;
  leaves: number;
  training: number;
  validation: number;
}
/** The same tree cut at each depth: the questions of a level do not depend on those that come after. */
export function* byDepth(seed: number): Generator<Level> {
  const { root, depth: deepest, training, validation } = fullTree(seed);
  for (let depth = 0; depth <= deepest; depth++) {
    yield { depth, leaves: leavesOf(root, depth).length, training: countErrors(root, training, depth), validation: countErrors(root, validation, depth) };
  }
}

export interface Cut extends Pruning {
  /** What is left after it: leaves, and errors on the validation passengers. */
  leaves: number;
  errors: number;
}
/** The pruning, with what is left of the tree after each step. */
export function* pruning(seed: number): Generator<Cut> {
  const { root, nodes, validation } = fullTree(seed), leaves = new Map<TreeNode, number>();
  // The leaves under each node, now.
  const under = (node: TreeNode): number => leaves.get(node) ?? (node.question ? under(node.no!) + under(node.yes!) : 1);
  let errors = countErrors(root, validation);
  for (const step of prune(root, validation)) {
    if (step.cut) {
      leaves.set(nodes[step.at], 1);
      errors -= step.branch - step.leaf;
    }
    yield { ...step, leaves: under(root), errors };
  }
}

/** The questions of a tree of three levels, learned without one tenth of the training part (0: with all of it). */
export function withoutTenth(tenth: number): { root: TreeNode; nodes: TreeNode[]; size: number } {
  const { training } = fullTree(SEED), people = tenth ? training.filter((_, i) => i % 10 !== tenth - 1) : training;
  const root = grown(people, 3);
  return { root, nodes: nodesOf(root), size: people.length };
}
/** Every question with its place in the tree: "" for the first, "n" for the one after a no, "ny"… */
export function placed(root: TreeNode): Map<string, TreeNode> {
  const found = new Map<string, TreeNode>();
  const visit = (node: TreeNode, at: string): void => {
    if (!node.question) return;
    found.set(at, node);
    visit(node.no!, `${at}n`);
    visit(node.yes!, `${at}y`);
  };
  visit(root, "");
  return found;
}
/** The questions of a tree that are not those of another at the same place. */
export function changed(root: TreeNode, other: TreeNode): TreeNode[] {
  const base = placed(other);
  return [...placed(root)].filter(([at, { question }]) => {
    const was = base.get(at)?.question;
    return was?.k !== question!.k || was.t !== question!.t;
  }).map(([, node]) => node);
}
