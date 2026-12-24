// Sixteen languages, known only by how they write the numbers from one to ten: how far apart two of them are. Pure.
import file from "./data/numerals.json" with { type: "json" };

export const LANGUAGES = file.languages.map(({ words, ...language }) => ({ ...language, words: words.split(" ") }));

/** The word without its accents, in the letters every keyboard has. */
export const bare = (word: string) => word.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** The fewest letters to change, add or take away to turn one word into the other. */
export function edits(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
/** From 0, the same word, to 1, every letter different. */
export const apart = (a: string, b: string) => edits(bare(a), bare(b)) / Math.max(a.length, b.length);
/** The mean over the ten numbers. */
export const APART = LANGUAGES.map(({ words }) => LANGUAGES.map((other) => words.reduce((sum, word, n) => sum + apart(word, other.words[n]), 0) / words.length));

/** The families the languages belong to, as linguists know them; the lesson's tree never sees them. */
export const FAMILIES = [["it", "es", "fr", "pt", "ro"], ["en", "de", "nl"], ["sv", "da"], ["pl", "cs", "hr"], ["fi", "et"], ["hu"]];
