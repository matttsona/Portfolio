// What the reader has done, in localStorage and nowhere else: the lessons seen, { "<lesson>": <version> }, and the
// exercises answered right, { "<lesson>": { version, of, right: ["<exercise>"] } }, `of` being how many the lesson has.
// Ids of lessons that no longer exist do no harm, and neither does a storage that is blocked or spoilt.
const KEY = "portfolio-learn", EXERCISES = "portfolio-learn-exercises";

export type Progress = Record<string, number>;

export interface Solved {
  version: number;
  of: number;
  right: string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
function readEntries<T>(stored: string | null, isGood: (value: unknown) => value is T): Record<string, T> {
  try {
    const value: unknown = JSON.parse(stored ?? "");
    return isRecord(value) ? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, T] => isGood(entry[1]))) : {};
  } catch {
    return {};
  }
}
const isSolved = (value: unknown): value is Solved =>
  isRecord(value) && typeof value.version === "number" && typeof value.of === "number" && Array.isArray(value.right) && value.right.every((id) => typeof id === "string");

export const readProgress = (stored: string | null): Progress => readEntries(stored, (value) => typeof value === "number");
export const readSolved = (stored: string | null): Record<string, Solved> => readEntries(stored, isSolved);

/** A lesson rewritten since (its version has grown) counts as new. */
export const isSeen = (progress: Progress, lesson: string, version: number) => Object.hasOwn(progress, lesson) && progress[lesson] >= version;

export function loadProgress(): Progress {
  try {
    return readProgress(localStorage.getItem(KEY));
  } catch {
    return {};
  }
}

export function saveSeen(lesson: string, version: number): void {
  const progress = loadProgress();
  if (isSeen(progress, lesson, version)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...progress, [lesson]: version }));
  } catch {
    // Not remembered: the lesson can still be read.
  }
}

/** The exercises of this version of the lesson answered right, and how many it has; null before the first. */
export function solvedOf(all: Record<string, Solved>, lesson: string, version: number): Solved | null {
  const known = Object.hasOwn(all, lesson) ? all[lesson] : null;
  return known && known.version >= version && known.right.length ? known : null;
}
export const isCompleted = (solved: Solved | null) => !!solved && solved.right.length >= solved.of;

/** Where the reader is with a lesson: the word beside it in the index, the filling of its mark on the map. */
export type LessonState = "todo" | "started" | "seen" | "completed";
export function stateOf(progress: Progress, solved: Record<string, Solved>, lesson: string, version: number): LessonState {
  const mine = solvedOf(solved, lesson, version);
  return isCompleted(mine) ? "completed" : isSeen(progress, lesson, version) ? "seen" : mine ? "started" : "todo";
}

/** One more answered right. (Once right, it stays so. `ids`: those the lesson has today.) */
export function withSolved(all: Record<string, Solved>, lesson: string, version: number, ids: readonly string[], id: string): Record<string, Solved> {
  const before = solvedOf(all, lesson, version)?.right ?? [];
  return { ...all, [lesson]: { version, of: ids.length, right: ids.filter((one) => one === id || before.includes(one)) } };
}

export function loadSolved(): Record<string, Solved> {
  try {
    return readSolved(localStorage.getItem(EXERCISES));
  } catch {
    return {};
  }
}

export function saveSolved(lesson: string, version: number, ids: readonly string[], id: string): void {
  try {
    localStorage.setItem(EXERCISES, JSON.stringify(withSolved(loadSolved(), lesson, version, ids, id)));
  } catch {
    // As above.
  }
}
