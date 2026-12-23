// The rivers of the lesson, and the rules about them. Each river flows where the encyclopedia says (lesson.yaml, sources).
// Programs are kept in Italian: `inLanguage` puts the names in the reader's own.
import type { Locale } from "@/scripts/learn/kit/format";

export const FACTS = `sfocia(brembo, adda).
sfocia(serio, adda).
sfocia(adda, po).
sfocia(ticino, po).
sfocia(po, adriatico).
sfocia(tevere, tirreno).`;
/** Two steps down the water, no more and no fewer. */
export const TWO_STEPS = `${FACTS}
arriva(X, Z) :- sfocia(X, Y), sfocia(Y, Z).`;

/** The rule that uses itself: its two lines, and its two goals, in either order. */
export function anyDistance(first: "base" | "again" = "base", goals: "near" | "far" = "near"): string {
  const base = "arriva(X, Z) :- sfocia(X, Z).";
  const again = goals === "near" ? "arriva(X, Z) :- sfocia(X, Y), arriva(Y, Z)." : "arriva(X, Z) :- arriva(Y, Z), sfocia(X, Y).";
  return [FACTS, ...(first === "base" ? [base, again] : [again, base])].join("\n");
}

const ENGLISH: Record<string, string> = {
  sfocia: "flows", arriva: "reaches", incontra: "meets", adriatico: "adriatic", tirreno: "tyrrhenian", tevere: "tiber",
  pinna: "flipper", papua: "gentoo", eccezione: "exception", giorno: "day", mese: "month", dicembre: "december", data: "date",
};
const ITALIAN = Object.fromEntries(Object.entries(ENGLISH).map(([it, en]) => [en, it]));
const replaced = (text: string, names: Record<string, string>) => text.replace(/[\p{L}_][\p{L}\d_]*/gu, (word) => (Object.hasOwn(names, word) ? names[word] : word));
export const inLanguage = (text: string, locale: Locale) => (locale === "en" ? replaced(text, ENGLISH) : text);
/** What the reader has typed, as it is kept. */
export const fromLanguage = (text: string, locale: Locale) => (locale === "en" ? replaced(text, ITALIAN) : text);
