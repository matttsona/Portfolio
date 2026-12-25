// What a report on a lesson says, and the two addresses that carry it: an email and a new issue on GitHub
// (components/learn/Report.astro, report.ts). Pure: also run while the site is built and by `node --test`.

const LINES = ["lesson", "where", "kind", "page", "language", "version"] as const;
/** A text for each line of a report: what the line is called, or what it says. */
export type Lines = Record<(typeof LINES)[number], string>;
/** What a report takes from the page, in one language: the script has no dictionary of these words. */
export interface ReportWords {
  course: string;
  names: Lines;
  /** As they are before the reader has chosen anything. */
  facts: Lines;
}

/** The whole report. The reader's own words come last: they are what gives way in an address with no room for all. */
export function reportText(names: Lines, facts: Lines, typed: string): string {
  const own = typed.trim();
  return LINES.map((line) => `${names[line]}: ${facts[line]}`).join("\n") + (own && `\n\n${own}`);
}

/** The subject of the email and the title of the issue. */
export const reportTitle = (course: string, { lesson, kind }: Lines): string => `${course} | ${lesson}: ${kind}`;

export interface Address {
  href: string;
  /** False when only the beginning of the text is in it. */
  whole: boolean;
}

/** Characters. On Windows most browsers do nothing, without a word, with a mail address longer than 2,048. */
const MAIL_ROOM = 2000;
/**
 * GitHub sends whoever has not signed in to its login page, with this address inside it, encoded once more. Tried on
 * 2026-12-24: over 6,000 characters there, it may answer with an error, or forget the text. Twice encoded, these are less.
 */
const ISSUE_ROOM = 3500;
const CUT = " […]";

/** (Half a sign, cut off by a field that counts to a thousand, cannot be encoded.) */
const encode = (text: string) => encodeURIComponent(text.toWellFormed());

/** An address that ends with a text, or with as much of it as there is room for. */
function carry(text: string, start: string, room: number): Address {
  const all = start + encode(text);
  if (all.length <= room) return { href: all, whole: true };
  let end = 0, length = start.length + encode(CUT).length;
  for (const sign of text) {
    length += encode(sign).length;
    if (length > room) break;
    end += sign.length;
  }
  // Without the word cut in half. (One that is not over by here is no word: a language without spaces, an address.)
  return { href: start + encode(text.slice(0, end).replace(/\s+\S{0,30}$/, "") + CUT), whole: false };
}

/** The lines of an email end with both signs (RFC 6068). */
export const mailAddress = (to: string, title: string, text: string): Address =>
  carry(text.replaceAll("\n", "\r\n"), `mailto:${to}?subject=${encode(title)}&body=`, MAIL_ROOM);

/** `title` and `body` may be filled in by anyone; labels and the rest ask for rights on the repository. */
export const issueAddress = (repository: string, title: string, text: string): Address =>
  carry(text, `${repository}/issues/new?title=${encode(title)}&body=`, ISSUE_ROOM);
