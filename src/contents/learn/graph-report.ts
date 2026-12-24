// What scripts/learn-map.mjs says about the course's graph: the links a lesson lacks, and the graph as graphify reads it
// (NetworkX's node-link JSON). Pure: also run by `node --test`.
import type { LearnGraph } from "./graph.ts";
import type { ConceptId, LessonId, RawLearn } from "./schema.ts";

export interface MissingLinks {
  lesson: LessonId;
  /** Concepts of other lessons whose name is in the Italian text, with no <Concept> for them; the most said first. */
  words: { id: ConceptId; home: LessonId; times: number }[];
}

const plain = (text: string) => text.toLowerCase().replace(/[’`]/g, "'");
/** Only what a reader reads as text: no code, formulas, tags, imports, and no link that is there already. */
const prose = (body: string) => plain(body
  .replace(/^import .*$/gm, "")
  .replace(/```[\s\S]*?```|`[^`]*`/g, " ")
  .replace(/<Concept\b[\s\S]*?(?:\/>|<\/Concept>)/g, " ")
  .replace(/<[^>]*>|\{[^{}]*\}/g, " "));

export function missingLinks(raw: RawLearn, { nodes }: LearnGraph): MissingLinks[] {
  const concepts = nodes.flatMap(({ lesson }) => lesson.terms.filter(({ id }) => lesson.explains.includes(id)).map(({ id, name }) => ({ id, home: lesson.id, name: plain(name.it) })));
  return nodes.flatMap(({ lesson }) => {
    const body = raw.files.find((file) => file.lesson === lesson.id && file.path === "it.mdx")?.body;
    if (!body) return [];
    const text = prose(body);
    const words = concepts.filter(({ id, home }) => home !== lesson.id && !lesson.uses.includes(id)).flatMap(({ id, home, name }) => {
      const times = text.match(new RegExp(`(?<![\\p{L}\\p{N}-])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}+*-])`, "gu"))?.length ?? 0;
      return times ? [{ id, home, times }] : [];
    });
    return words.length ? [{ lesson: lesson.id, words: words.sort((a, b) => b.times - a.times || (a.id < b.id ? -1 : 1)) }] : [];
  });
}

/** Lessons, words and courses as graphify's nodes, one community for each course. */
export function toGraphify({ courses, nodes, links }: LearnGraph) {
  const file = (lesson: LessonId) => `src/contents/learn/lessons/${lesson}/it.mdx`;
  const edge = (source: string, target: string, relation: string, weight: number, lesson: LessonId) => ({ source, target, relation, confidence: "EXTRACTED", confidence_score: 1, weight, source_file: file(lesson), source_location: null });
  const community = (course: string) => courses.findIndex(({ id }) => id === course);
  const word = (lesson: LessonId, id: string) => `word:${lesson}/${id}`;
  return {
    directed: false,
    multigraph: false,
    graph: { hyperedges: [] },
    nodes: nodes.flatMap(({ lesson, words }) => [
      { id: `lesson:${lesson.id}`, label: lesson.title.it, norm_label: plain(lesson.title.it), file_type: "document", source_file: file(lesson.id), source_location: null, community: community(lesson.course.id) },
      ...words.map(({ id, name }) => ({ id: word(lesson.id, id), label: name.it, norm_label: plain(name.it), file_type: "document", source_file: file(lesson.id), source_location: null, community: community(lesson.course.id) })),
    ]),
    links: [
      ...links.map(({ from, to, needed, ancestor, weight }) => edge(`lesson:${from}`, `lesson:${to}`, ancestor ? "evolves_into" : needed ? "needed_by" : "shares_words_with", weight, to)),
      ...nodes.flatMap(({ lesson, words }) => words.flatMap(({ id, usedBy }) => [
        edge(`lesson:${lesson.id}`, word(lesson.id, id), "explains", 1, lesson.id),
        ...usedBy.map((other) => edge(`lesson:${other}`, word(lesson.id, id), "uses", 1, other)),
      ])),
    ],
  };
}
