// The lessons the reader has seen: { "<lesson>": <version> } in localStorage, and nowhere else.
// Ids of lessons that no longer exist do no harm, and neither does a storage that is blocked or spoilt.
const KEY = "portfolio-learn";

export type Progress = Record<string, number>;

export function readProgress(stored: string | null): Progress {
  try {
    const value: unknown = JSON.parse(stored ?? "");
    if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, version]) => typeof version === "number"));
  } catch {
    return {};
  }
}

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
