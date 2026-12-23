// tests/unit/learn-helpers.ts
// A small valid course as plain objects. Each test changes one thing.
import type { RawEntry, RawFile, RawLearn } from "../../src/contents/learn/schema.ts";

type Data = Record<string, unknown>;

export const both = (text: string) => ({ it: text, en: `${text} (en)` });
const entry = (folder: string, id: string, data: Data): RawEntry => ({ id, file: `${folder}/${id}.yaml`, data });

export const course = (id: string, position: number, lessons: string[], extra: Data = {}) =>
  entry("courses", id, { title: both(id), description: both(id), position, lessons, ...extra });

/** The introduction of a course: a group for each argument, lesson ids with what they are for. */
export const intro = (...groups: Record<string, ReturnType<typeof both>>[]) => ({
  title: both("intro"),
  what: [both("what")],
  where: [{ title: both("place"), text: both("place") }],
  path: both("path"),
  groups: groups.map((lessons, n) => ({ title: both(`group ${n}`), text: both(`group ${n}`), lessons })),
  start: both("start"),
});

export const concept = (id: string, home: string) => entry("concepts", id, { name: both(id), reminder: both(id), home });

export const lesson = (id: string, extra: Data = {}): RawEntry => ({
  id,
  file: `lessons/${id}/lesson.yaml`,
  data: {
    title: both(id),
    summary: both(id),
    status: "published",
    version: 1,
    minutes: 10,
    terms: { word: { name: both("word"), definition: both("word") } },
    sources: [{ title: "CART", url: "https://example.org/cart", kind: "book", checked: "2026-12-01" }],
    checked: "2026-12-01",
    ...extra,
  },
});

export const file = (lessonId: string, path: string, body = ""): RawFile => ({
  lesson: lessonId,
  path,
  file: `lessons/${lessonId}/${path}`,
  body,
});

/** Where a text explains a word. Every lesson of the sample has "word", and its own concepts. */
export const place = (id: string) => `<Term id="${id}">${id}</Term>\n`;

export const texts = (id: string, body = "## Uno\n\nTesto.\n", concepts: string[] = []) =>
  ["it.mdx", "en.mdx"].map((path) => file(id, path, `${body}\n${[...concepts, "word"].map(place).join("")}`));

/** base: model, error, tree (planned). vision: image, cnn. series: smoothing, series-cnn. */
export function sample(): RawLearn {
  return {
    courses: [
      course("vision", 2, ["image", "cnn"]),
      course("base", 1, ["model", "error", "tree"]),
      course("series", 3, ["smoothing", "series-cnn"]),
    ],
    concepts: [concept("model", "model"), concept("kernel", "cnn"), concept("split", "tree")],
    lessons: [
      lesson("model", { explains: ["model"] }),
      lesson("error", { needs: ["model"] }),
      { ...lesson("tree"), data: { title: both("tree"), summary: both("tree"), status: "planned", explains: ["split"], evolvesFrom: "model" } },
      lesson("image"),
      lesson("cnn", { explains: ["kernel"], needs: ["image", "model"], evolvesFrom: "smoothing" }),
      lesson("smoothing"),
      lesson("series-cnn", { needs: ["smoothing"], evolvesFrom: "cnn" }),
    ],
    files: [
      ...texts("model", undefined, ["model"]),
      ...texts("error", '## Uno\n\nVedi <Concept id="split" />.\n'),
      ...texts("image"),
      ...texts("cnn", '## Uno\n\n<Demo id="slide" />\n', ["kernel"]),
      file("cnn", "demos/slide/index.ts", 'import { rows } from "../../data/photo.json";\n'),
      file("cnn", "data/photo.json", '{ "source": "https://example.org/photo", "licence": "CC0", "rows": [] }'),
      ...texts("smoothing"),
      ...texts("series-cnn", '## Uno\n\nUn <Concept id="kernel" /> nel tempo.\n'),
    ],
    published: {
      file: "published.txt",
      body: "# note\n/learn/ai/base/model\n/learn/ai/base/error\n/learn/ai/vision/image\n/learn/ai/vision/cnn # note\n/learn/ai/series/smoothing\r\n/learn/ai/series/series-cnn\n",
    },
  };
}

/** What the build asks for when a lesson is published or moved: its new address in the list. */
export function list(raw: RawLearn, ...addresses: string[]): void {
  raw.published!.body += addresses.map((address) => `/learn/ai/${address}\n`).join("");
}

/** The data of one entry, to change it in place. */
export function edit(raw: RawLearn, kind: "courses" | "concepts" | "lessons", id: string, change: Data): void {
  const found = raw[kind].find((item) => item.id === id);
  if (!found) throw new Error(`No ${kind} ${id} in the sample`);
  found.data = { ...(found.data as Data), ...change };
}

/** Another text. It still explains the lesson's words, unless it says where by itself, or is `bare`. */
export function setText(raw: RawLearn, id: string, path: string, body: string, { bare = false } = {}): void {
  const found = raw.files.find((item) => item.lesson === id && item.path === path);
  if (!found) throw new Error(`No ${path} in ${id}`);
  const places = found.body.match(/<Term .*<\/Term>\n/g) ?? [];
  found.body = bare || body.includes("<Term ") ? body : `${body}\n${places.join("")}`;
}
