// src/contents/learn/formulas.ts
// The formulas of the lessons, for the formula sheet: taken from the lessons' own texts, never written a second time.
// The sheet renders each text with FormulaMark.astro in the place of <Formula>: the mark holds the whole formula, and
// here it is read back with the section it was in. Pure: also run by `node --test`.
import type { LessonId, Localized } from "./schema.ts";
import { formulaAddresses, nameInAddress, pairSections } from "./sections.ts";

/** A <Formula> of a text, in its language. */
export interface FormulaText {
  name?: string;
  words: string;
  legend: { symbol: string; sign: string; text: string }[];
  /** MathML. */
  signs: string;
}

/** The same formula in both languages. */
export interface LessonFormula {
  name: Localized;
  /** Whether the name is its own. Otherwise it is that of its section. */
  named: boolean;
  /** Its address in the lesson: an id. */
  anchor: Localized;
  words: Localized;
  signs: Localized;
  legend: { symbol: string; sign: Localized; text: Localized }[];
}

const MARK = /<!--formula (\S+)-->/g;
export const formulaMark = (formula: FormulaText) => `<!--formula ${encodeURIComponent(JSON.stringify(formula))}-->`;
const marksIn = (html: string): FormulaText[] => [...html.matchAll(MARK)].map(([, mark]) => JSON.parse(decodeURIComponent(mark)));

/** Before each text of the page that takes them out: whose it is. */
export const textMark = (lesson: LessonId, locale: keyof Localized) => `<!--text ${lesson} ${locale}-->`;
const TEXT = /<!--text (\S+) (it|en)-->/;
export function readTexts(html: string): Map<LessonId, Localized> {
  const texts = new Map<LessonId, Localized>(), [, ...parts] = html.split(TEXT);
  for (let i = 0; i < parts.length; i += 3) texts.set(parts[i], { ...(texts.get(parts[i]) ?? { it: "", en: "" }), [parts[i + 1]]: parts[i + 2] });
  return texts;
}

const SIGNS: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" };
/** A heading as plain text. */
const textOf = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&(amp|lt|gt|quot|#39);/g, (_, sign: string) => SIGNS[sign]);

/** The formulas of a lesson, in the order of its text. `title`: the lesson's, for one that comes before the first section. */
export function takeFormulas(text: Localized, title: Localized): LessonFormula[] {
  const { intro, sections } = pairSections(text.it, text.en);
  const places = [{ title, ...intro }, ...sections.map(({ it, en }) => ({ title: { it: textOf(it.name), en: textOf(en.name) }, it: it.html, en: en.html }))];
  const found = places.flatMap(({ title, it, en }) => {
    const [here, there] = [marksIn(it), marksIn(en)];
    // (The build's own checks say it first, and better: checks.ts.)
    if (here.length !== there.length) throw new Error(`"${title.it}": ${here.length} formulas in Italian, ${there.length} in English`);
    return here.map((formula, i) => ({ title, it: formula, en: there[i] }));
  });
  const addresses = (locale: keyof Localized) => formulaAddresses(found.map((formula) => nameInAddress(formula[locale].name)), locale), it = addresses("it"), en = addresses("en");
  return found.map((formula, i) => {
    const same = (read: (text: FormulaText) => string): Localized => ({ it: read(formula.it), en: read(formula.en) });
    const named = Boolean(formula.it.name && formula.en.name), name = named ? same((text) => text.name!) : formula.title;
    return {
      name,
      named,
      anchor: { it: it[i], en: en[i] },
      words: same((text) => text.words),
      signs: same((text) => text.signs),
      legend: formula.it.legend.map(({ symbol, sign, text }) => {
        const other = formula.en.legend.find((entry) => entry.symbol === symbol);
        if (!other || formula.en.legend.length !== formula.it.legend.length) throw new Error(`"${name.it}": the two languages explain different signs`);
        return { symbol, sign: { it: sign, en: other.sign }, text: { it: text, en: other.text } };
      }),
    };
  });
}
