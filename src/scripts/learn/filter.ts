// Which lessons a search and the filters of the index leave in. Pure: also run by `node --test`.
import type { LessonState } from "./progress-store";

export interface Wanted {
  text: string;
  /** None chosen: all of them. */
  courses: readonly string[];
  states: readonly string[];
}
export interface Entry {
  course: string;
  /** Null for an introduction: it is read, not completed, and only a search or its course finds it. */
  state: LessonState | null;
  /** The title and the summary, in both languages. */
  text: string;
  /** The words it explains, each in both languages. */
  words: readonly string[];
}

/** As it is searched: no capitals, no accents, no apostrophes. (Signs that belong to a name stay: "A*", "K-means++".) */
const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}*+#%\-‐‑–]+/gu, " ").trim();
const DASH = /[-‐‑–]/g;
const parts = (text: string) => plain(text).replace(DASH, " ").split(" ").filter(Boolean);
/** "K-means" is found as "k-means", "k means" and "kmeans". */
const readable = (text: string) => ` ${plain(text).replace(DASH, " ")} ${plain(text).replace(DASH, "")}`;
/** Every part of the search begins a word of the text. */
const has = (text: string, wanted: readonly string[]) => wanted.every((part) => text.includes(` ${part}`));

export const isIdle = ({ text, courses, states }: Wanted) => !parts(text).length && !courses.length && !states.length;

/** Letters: a search shorter than this names no word, it is still being written. */
const SHORT = 2;

/** Null when it is left out; else its words that the search names, by number. */
export function matches({ text, courses, states }: Wanted, entry: Entry): number[] | null {
  if (courses.length && !courses.includes(entry.course)) return null;
  if (states.length && !(entry.state && states.includes(entry.state))) return null;
  const wanted = parts(text);
  if (!has([entry.text, ...entry.words].map(readable).join(" "), wanted)) return null;
  return wanted.join("").length < SHORT ? [] : entry.words.flatMap((word, i) => (has(readable(word), wanted) ? [i] : []));
}
