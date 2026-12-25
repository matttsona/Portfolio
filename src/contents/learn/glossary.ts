// src/contents/learn/glossary.ts
// The words of the course: all those its lessons explain, each with where, and the order each language puts them in.
// Nothing is written by hand: a new lesson brings its own. Pure: also run by `node --test`.
import type { Catalogue, LessonLink, Term } from "./catalogue.ts";
import { usersOf } from "./graph.ts";
import type { CourseId, Localized } from "./schema.ts";

export interface GlossaryWord extends Term {
  /** Its address in the glossary, after the language's own word (ANCHORS, sections.ts): "parola-<anchor>". */
  anchor: string;
  /** Where it is explained, and the other lessons that name it, in the order of the courses. All of them can be read. */
  lesson: LessonLink & { url: string };
  course: CourseId;
  usedBy: LessonLink[];
}

export interface Letter {
  /** "A", or "#" for the names that begin with a sign or a number. */
  letter: string;
  /** Its address, like a word's. */
  anchor: string;
  words: GlossaryWord[];
}

const readable = (lesson: LessonLink): lesson is LessonLink & { url: string } => lesson.url !== null;

/** In the order of the courses. Two lessons may each have a word of their own with the same id: the first keeps the plain address. */
export function glossaryWords({ courses }: Pick<Catalogue, "courses">): GlossaryWord[] {
  const lessons = courses.flatMap((course) => course.lessons), taken = new Set<string>();
  return lessons.flatMap((lesson) => {
    const { id, title, course } = lesson;
    if (!readable(lesson)) return [];
    return lesson.terms.map((term): GlossaryWord => {
      const anchor = taken.has(term.id) ? `${term.id}-${id}` : term.id;
      taken.add(anchor);
      const usedBy = usersOf(term.id, lesson, lessons).filter(readable).map(({ id, title, url }) => ({ id, title, url }));
      return { ...term, anchor, lesson: { id, title, url: lesson.url }, course: course.id, usedBy };
    });
  });
}

/** A name's first letter, without its accent. */
const initialOf = (name: string) => /^[a-z]/i.exec(name.normalize("NFD"))?.[0].toUpperCase() ?? "#";

/** The words under their letters, as a dictionary in that language has them. */
export function byLetter(words: readonly GlossaryWord[], locale: keyof Localized): Letter[] {
  const { compare } = new Intl.Collator(locale, { numeric: true }), letters = new Map<string, GlossaryWord[]>();
  for (const word of [...words].sort((a, b) => compare(a.name[locale], b.name[locale]))) {
    const letter = initialOf(word.name[locale]);
    letters.set(letter, [...(letters.get(letter) ?? []), word]);
  }
  // (Signs come before the letters, or after them if they are Greek: here always at the end.)
  return [...letters]
    .map(([letter, words]) => ({ letter, anchor: letter === "#" ? "0" : letter.toLowerCase(), words }))
    .sort((a, b) => Number(a.letter === "#") - Number(b.letter === "#"));
}
