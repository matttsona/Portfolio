// src/contents/learn/text.ts
// Reads from a lesson's MDX what the checks need: its sections, the words it explains, its formulas, and the concepts,
// demos and exercises it names.
// A demo is named by its short id in all three tags that take one: <Demo id>, <CodePanel demo>, <Exercise demo>.
import type { ConceptId } from "./schema.ts";

export interface Section {
  title: string;
  level: number;
  demos: string[];
  /** "id (kind)", in order. */
  exercises: string[];
  /** The names of its formulas, in order: "" for one that has none. */
  formulas: string[];
}

export type Tag = "Concept" | "Term" | "LessonTitle" | "CourseTitle" | "Demo" | "CodePanel" | "Exercise" | "Formula";

export interface LessonText {
  sections: Section[];
  concepts: Set<ConceptId>;
  /** The lessons whose title, or whose course, is named: <LessonTitle id>, <CourseTitle of>. */
  lessons: { tag: Tag; name: string; id: string }[];
  /** The words explained here (<Term id>), in order. */
  terms: string[];
  /** Words in bold with no <Term> around them. */
  bold: string[];
  /** Every demo named, with the tag and the attribute that name it. */
  demos: { tag: Tag; name: string; id: string }[];
  /** The options of each `choice`, by exercise. */
  options: Map<string, { ids: string[]; right: string[] }>;
  /** Headings in a form that is not read. */
  headings: string[];
  /** Nothing but headings, imports and comments. */
  empty: boolean;
  /** Attributes that are missing or computed. */
  unreadable: { tag: Tag; name: string }[];
}

// Fenced code (also on the line of a list marker), MDX comments and inline code (which never crosses a blank line): nothing in them counts.
const NOT_TEXT =
  /^[ \t]*(?:(?:[-*+]|\d+[.)])[ \t]+)*(`{3,}(?=[^`\n]*\n)|~{3,})[^\n]*\n(?:[\s\S]*?^[ \t]*\1[`~]*[ \t]*$|[\s\S]*)|\{\s*\/\*[\s\S]*?\*\/\s*\}|(?<![`\\])(`+)(?!`)(?:(?!\n[ \t]*\n)[\s\S])*?(?<!`)\2(?!`)/gm;
const COMMENT = /\{\s*\/\*[\s\S]*?\*\/\s*\}/g;
const HEADING_OR_TAG = /^[ \t]*(#{1,6})[ \t]+(.+?)[ \t]*#*$|(?<!\\)<(Concept|Term|LessonTitle|CourseTitle|Demo|CodePanel|Exercise|Formula)(?=[\s/>])/gm;
// Headings the page and the checks do not find: in a quote or a list, as HTML, or a line of text underlined.
const OTHER_HEADING =
  /^[ \t]*(?:>|[-*+][ \t]|\d+[.)][ \t])[ \t>]*#{1,6}[ \t].*$|(?<!\\)<h[1-6][\s>].*$|^[ \t]*(?![-*+][ \t]|\d+[.)][ \t])[^\s<>#|{}\]/].*(?=\n {0,3}(?:-+|=+)[ \t]*$)/gm;
// Bold in Markdown or in HTML. (Not `2 ** 3`, nor an escaped \*\*.)
const BOLD = /(?<![\\*\w])(\*\*|__)(?![\s*_])(?:(?!\n[ \t]*\n)[\s\S])*?(?<![\s\\])\1(?![*\w])|<(strong|b)(?=[\s>])[\s\S]*?<\/\2>/g;
// One piece of a tag: its end, an attribute in plain text, any other name, or the start of a computed value.
const PIECE = /\s+|\/?(>)|([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')|[^\s{}>]|(\{)/y;
// One piece of a computed value. Its comments and strings may hold braces.
const COMPUTED = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`|([{}])|[^{}]/sy;

interface TagText {
  attributes: Map<string, string>;
  /** `options`, as it is written between its braces. */
  options: string;
  end: number;
}
/**
 * The plain text attributes of the tag whose name ends at `from`, its options, and where the tag ends. `original` is
 * the same text with nothing hidden: an id between backticks is there, and not inline code.
 */
function readTag(text: string, original: string, from: number): TagText {
  const attributes = new Map<string, string>();
  let at = from, depth = 0, start = 0, options = "";
  while (at < text.length) {
    const pattern = depth ? COMPUTED : PIECE;
    pattern.lastIndex = at;
    const match = pattern.exec(text);
    if (!match) break;
    at = pattern.lastIndex;
    if (depth) {
      depth += match[1] === "{" ? 1 : match[1] === "}" ? -1 : 0;
      if (depth === 0 && /\soptions\s*=\s*$/.test(text.slice(from, start))) options = original.slice(start + 1, at - 1);
    } else if (match[1]) return { attributes, options, end: at };
    else if (match[2]) attributes.set(match[2], match[3] ?? match[4]);
    else if (match[5]) [depth, start] = [1, match.index];
  }
  // Never closed: MDX itself stops the build there. The text after it is still read.
  return { attributes, options, end: from };
}

const OPTION_PIECE = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|[\w$]+|[^]/g;
const unquoted = (piece = "") => piece.replace(/^(["'`])(.*)\1$/s, "$2");

/** The ids in `[{ id: "a", text: "…", right: true }, …]`, and which are right. Undefined if it is not such a list. */
function readOptions(source: string): { ids: string[]; right: string[] } | undefined {
  const pieces = (source.match(OPTION_PIECE) ?? []).filter((piece) => piece.trim() && !/^\/[/*]/.test(piece));
  if (pieces[0] !== "[") return undefined;
  const ids: string[] = [], right: string[] = [];
  let depth = 0, id: string | undefined, isRight = false;
  for (const [i, piece] of pieces.entries()) {
    if ("[{(".includes(piece)) {
      if (++depth === 2) [id, isRight] = [undefined, false];
    } else if ("]})".includes(piece)) {
      if (depth-- !== 2) continue;
      if (id === undefined) return undefined;
      ids.push(id);
      if (isRight) right.push(id);
    } else if (depth === 2 && pieces[i + 1] === ":" && "{,".includes(pieces[i - 1])) {
      const value = pieces[i + 2];
      if (unquoted(piece) === "id" && /^["'`]/.test(value) && !value.includes("${")) id = unquoted(value);
      if (unquoted(piece) === "right") isRight = value === "true";
    }
  }
  return ids.length ? { ids, right } : undefined;
}

/** The text with spaces in place of code and comments. */
export const withoutCode = (text: string) => text.replace(NOT_TEXT, (hidden) => hidden.replace(/[^\n]/g, " "));

export function readText(body: string): LessonText {
  const text = body.replace(/\r\n/g, "\n");
  const visible = withoutCode(text);
  const read: LessonText = { sections: [], concepts: new Set(), lessons: [], terms: [], bold: [], demos: [], options: new Map(), headings: [], empty: false, unreadable: [] };
  read.headings = [...visible.matchAll(OTHER_HEADING)].map(({ 0: whole, index }) => text.slice(index, index + whole.length).trim());
  read.bold = [...visible.matchAll(BOLD)].map(({ 0: whole, index }) => text.slice(index, index + whole.length));
  read.empty = !text.replace(COMMENT, "").replace(/^[ \t]*(?:#{1,6}[ \t].*|(?:import|export)\b.*)$/gm, "").trim();
  // Demos placed before the first heading belong to a section without a title.
  const section = () => read.sections.at(-1) ?? read.sections[read.sections.push({ title: "", level: 0, demos: [], exercises: [], formulas: [] }) - 1];

  const pattern = new RegExp(HEADING_OR_TAG);
  for (let match = pattern.exec(visible); match; match = pattern.exec(visible)) {
    const [whole, hashes] = match;
    if (hashes) {
      // From the original, so that a title keeps its `code`.
      const title = text.slice(match.index, match.index + whole.length).trim().replace(/^#+[ \t]+|[ \t]+#+$/g, "");
      read.sections.push({ title, level: hashes.length, demos: [], exercises: [], formulas: [] });
      continue;
    }
    const tag = match[3] as Tag;
    const { attributes, options, end } = readTag(visible, text, pattern.lastIndex);
    pattern.lastIndex = end;
    const plain = (name: string): string | undefined => {
      const value = attributes.get(name);
      if (!value) read.unreadable.push({ tag, name });
      return value || undefined;
    };
    const demo = (name: string): string | undefined => {
      const id = plain(name);
      if (id) read.demos.push({ tag, name, id });
      return id;
    };
    if (tag === "Concept") {
      const id = plain("id");
      if (id) read.concepts.add(id);
    } else if (tag === "Term") {
      const id = plain("id");
      if (id) read.terms.push(id);
    } else if (tag === "LessonTitle" || tag === "CourseTitle") {
      const name = tag === "LessonTitle" ? "id" : "of", id = plain(name);
      if (id) read.lessons.push({ tag, name, id });
    } else if (tag === "Demo") {
      const id = demo("id");
      if (id) section().demos.push(id);
    } else if (tag === "CodePanel") {
      demo("demo");
    } else if (tag === "Formula") {
      section().formulas.push(attributes.get("name") ?? "");
    } else {
      const id = plain("id"), kind = plain("kind");
      if (kind === "goal") demo("demo");
      if (id && kind === "choice") {
        const list = readOptions(options);
        if (list) read.options.set(id, list);
        else read.unreadable.push({ tag, name: "options" });
      }
      if (id && kind) section().exercises.push(`${id} (${kind})`);
    }
  }
  return read;
}
