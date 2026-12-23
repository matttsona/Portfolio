// src/contents/manifest/plain-text.ts
// The manifesto as one run of plain text (the story's symbol is drawn with it): the chapters' body
// paragraphs in chapter order, without frontmatter, headings, MDX imports/exports, JSX/HTML tags,
// footnotes or markdown marks; links keep their text; whitespace collapsed to single spaces.
import type { Locale } from "../manifest.config";
import type { ChapterView } from "./query";

/** Markdown and MDX syntax out of one block of text, its words kept. */
function stripInline(text: string): string {
  return text
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // images
    .replace(/\[\^[^\]]*\]/g, "") // footnote references
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links keep their text
    .replace(/\[([^\]]*)\]\[[^\]]*\]/g, "$1") // reference links
    .replace(/<\/?[A-Za-z][^>]*>/g, " ") // JSX/HTML tags, their content kept
    .replace(/\{[^{}]*\}/g, " ") // MDX expressions
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, "$2")
    .replace(/(^|[^\w*])[*_](?=\S)([^*_]*?\S)[*_](?![\w*])/g, "$1$2")
    .replace(/~~(?=\S)([\s\S]*?\S)~~/g, "$1")
    .replace(/\\([\\`*_{}[\]()#+\-.!|>~])/g, "$1");
}

/** The prose of one chapter body, block by block: headings, imports, footnote definitions, code and rules dropped. */
function bodyText(body: string): string {
  const source = body.replace(/^﻿?---\r?\n[\s\S]*?\r?\n---\r?\n/, "").replace(/```[\s\S]*?```/g, "\n");
  const kept: string[] = [];
  for (const block of source.split(/\r?\n\s*\r?\n/)) {
    const lines = block.split(/\r?\n/).filter((line) => {
      const text = line.trim();
      return !(
        !text ||
        /^#{1,6}(\s|$)/.test(text) ||
        /^(import|export)\s/.test(text) ||
        /^\[\^[^\]]+\]:/.test(text) ||
        /^([-*_=])(\s*\1){2,}$/.test(text) ||
        /^\|.*\|$/.test(text)
      );
    });
    // List markers and quote marks go; the items' words stay.
    const prose = lines.map((line) => line.trim().replace(/^(>\s*)+/, "").replace(/^([-*+]|\d+[.)])\s+/, "")).join(" ");
    if (prose.trim()) kept.push(stripInline(prose));
  }
  return kept.join(" ");
}

export function chapterPlainText(views: ChapterView[], locale: Locale, maxChars = 20000): string {
  const text = views
    .map((view) => view.text[locale]?.entry.body ?? "")
    .map(bodyText)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= maxChars) return text;
  // Cut at the last space that fits, so the text does not end mid-word.
  const cut = text.slice(0, maxChars + 1);
  const space = cut.lastIndexOf(" ");
  return (space > 0 ? cut.slice(0, space) : text.slice(0, maxChars)).trimEnd();
}
