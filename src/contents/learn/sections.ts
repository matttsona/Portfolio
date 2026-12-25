// src/contents/learn/sections.ts
// A lesson's rendered text, cut at its "##" headings. The page holds both languages, and each section is one
// element with one id (the Italian title's) around both: so ids never repeat, a link to a section works in
// either language, and the contents, the rail and the language switch find it where it is.
// Pure: also run by `node --test`.

export interface SectionText {
  id: string;
  /** The heading, as HTML. */
  title: string;
  /** The heading for the contents, which are links: only text and `code`. */
  name: string;
  html: string;
}
export interface PairedSection {
  id: string;
  it: SectionText;
  en: SectionText;
}

const HEADING = /<h2 id="([^"]*)">([\s\S]*?)<\/h2>/g;
const CONTAINERS = ["div", "details", "section", "aside", "figure", "blockquote", "li"];

/** The browser writes other letters as %C3%A8 in an address, and the link no longer equals the id. */
const plain = (id: string) => id.normalize("NFD").replace(/[^a-z0-9_-]/gi, "").replace(/^-+|-+$/g, "");

function closed(html: string): boolean {
  return CONTAINERS.every((tag) => (html.match(new RegExp(`<${tag}[\\s>]`, "g"))?.length ?? 0) === (html.match(new RegExp(`</${tag}>`, "g"))?.length ?? 0));
}

export function splitSections(html: string): { intro: string; sections: SectionText[] } {
  const headings = [...html.matchAll(HEADING)];
  const wanted = headings.map(([, id], i) => plain(id) || `section-${i + 1}`);
  const used = new Set(["top"]); // the article's own (LessonLayout.astro)
  const sections = headings.map(([whole, , title], i): SectionText => {
    let id = wanted[i];
    for (let n = 2; used.has(id) || (id !== wanted[i] && wanted.includes(id)); n++) id = `${wanted[i]}-${n}`;
    used.add(id);
    const start = headings[i].index + whole.length;
    const body = html.slice(start, headings[i + 1]?.index).trim();
    if (!closed(body)) throw new Error(`Section "${title}": a "##" heading is inside another block. Use "###" there.`);
    return { id, title, name: title.replace(/<(?!\/?code>)[^>]*>/g, "").trim(), html: body };
  });
  return { intro: html.slice(0, headings[0]?.index).trim(), sections };
}

/**
 * How an address begins, in each language: the place where a word is explained (and, in the glossary, the word and its
 * letter), its definition at the end of the lesson, a sign, a formula.
 */
export const ANCHORS = {
  it: { term: "parola", letter: "lettera", definition: "definizione", sign: "segno", formula: "formula" },
  en: { term: "word", letter: "letter", definition: "definition", sign: "sign", formula: "equation" },
} as const;

/** "Indice di Gini" is "indice-di-gini" in an address. */
export const nameInAddress = (name = "") => plain(name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-"));

/** The addresses of a text's formulas, in its order: by their names (nameInAddress), or by their number. */
export function formulaAddresses(names: readonly string[], locale: keyof typeof ANCHORS): string[] {
  const taken = new Set<string>();
  return names.map((name, i) => {
    const own = `${ANCHORS[locale].formula}-${name || i + 1}`;
    let address = own;
    for (let n = 2; taken.has(address); n++) address = `${own}-${n}`;
    taken.add(address);
    return address;
  });
}

/** (Astro writes an empty one without its value: a formula that has no name.) */
const FORMULA = / data-formula(?:="([^"]*)")?(?=[\s>])/g;

/**
 * The ids and the links of the words a text explains (Term.astro), of its formulas and of the signs in their legends
 * (Formula.astro): only here, where the language is known, since the page holds both.
 */
export function languageAnchors(html: string, locale: keyof typeof ANCHORS): string {
  const { term, definition, sign } = ANCHORS[locale], signs = new Set<string>();
  const formulas = formulaAddresses([...html.matchAll(FORMULA)].map(([, name = ""]) => name), locale)[Symbol.iterator]();
  return html
    .replace(FORMULA, (attribute) => ` id="${formulas.next().value}"${attribute}`)
    .replace(/ data-term="([^"]+)"/g, (attribute, id) => ` id="${term}-${id}"${attribute}`)
    .replace(/ data-term-back="([^"]+)"/g, (attribute, id) => ` href="#${definition}-${id}"${attribute}`)
    .replace(/ data-symbol="([^"]+)" data-sign/g, (attribute, symbol) => (signs.has(symbol) ? attribute : (signs.add(symbol), ` id="${sign}-${symbol}"${attribute}`)));
}

/** The signs of a text's formulas, from their legends: each once, as it is explained the first time. HTML. */
export function formulaSigns(html: string): { symbol: string; sign: string; text: string }[] {
  const found = new Map<string, { symbol: string; sign: string; text: string }>();
  for (const [, symbol, sign, text] of html.matchAll(/<button[^>]* data-symbol="([^"]+)" data-sign[^>]*>\s*<span[^>]*>([\s\S]*?)<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>/g)) {
    if (!found.has(symbol)) found.set(symbol, { symbol, sign, text });
  }
  return [...found.values()];
}

export function pairSections(it: string, en: string): { intro: { it: string; en: string }; sections: PairedSection[] } {
  const italian = splitSections(it), english = splitSections(en);
  // (The build's own checks say it first, and better: checks.ts.)
  if (italian.sections.length !== english.sections.length) throw new Error("The two languages have different sections");
  return {
    intro: { it: italian.intro, en: english.intro },
    sections: italian.sections.map((section, i) => ({ id: section.id, it: section, en: english.sections[i] })),
  };
}
