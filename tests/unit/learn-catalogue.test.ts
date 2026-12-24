// tests/unit/learn-catalogue.test.ts
// What the catalogue derives, and that a change to one lesson leaves the others as they were.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCatalogue, lessonPaths, type Catalogue, type Lesson } from "../../src/contents/learn/catalogue.ts";
import type { RawLearn } from "../../src/contents/learn/schema.ts";
import { both, concept, course, edit, file, intro, lesson, list, place, sample, setText, texts } from "./learn-helpers.ts";

function build(change: (raw: RawLearn) => void = () => {}, drafts = false): Catalogue {
  const raw = sample();
  change(raw);
  return buildCatalogue(raw, { drafts });
}
const idsOf = (list: readonly { id: string }[]) => list.map((item) => item.id);
const all = (catalogue: Catalogue) => new Map(catalogue.courses.flatMap((item) => item.lessons).map((item) => [item.id, item]));

/** Lessons whose derived data differ, new and removed ones aside. */
function changed(before: Catalogue, after: Catalogue, ignore: (keyof Lesson)[] = []): string[] {
  const later = all(after);
  const strip = (item: Lesson) => ({ ...item, ...Object.fromEntries(ignore.map((key) => [key, null])) });
  return [...all(before)].flatMap(([id, item]) => {
    const other = later.get(id);
    if (!other) return [];
    try {
      assert.deepEqual(strip(other), strip(item));
      return [];
    } catch {
      return [id];
    }
  });
}

test("courses follow their position, lessons their course", () => {
  const { courses } = build();
  assert.deepEqual(idsOf(courses), ["base", "vision", "series"]);
  assert.deepEqual(courses[0].lessons.map((item) => [item.number, item.id, item.url]), [
    [1, "model", "/learn/ai/base/model"],
    [2, "error", "/learn/ai/base/error"],
    [3, "tree", null],
  ]);
});

test("previous and next stay inside the course; a planned lesson has no address", () => {
  const catalogue = build();
  assert.equal(catalogue.lesson("model").previous, null);
  assert.equal(catalogue.lesson("model").next?.id, "error");
  assert.equal(catalogue.lesson("error").next?.id, "tree");
  assert.equal(catalogue.lesson("error").next?.url, null);
  assert.equal(catalogue.lesson("image").previous, null);
  assert.equal(catalogue.lesson("cnn").next, null);
});

test("the definitions of a lesson: its concepts and its own words, in the order of the text", () => {
  const change = (raw: RawLearn) => {
    edit(raw, "lessons", "model", { terms: { word: { name: both("word"), definition: both("word") }, zero: { name: both("Zero"), definition: both("Nothing") } } });
    for (const path of ["it.mdx", "en.mdx"]) setText(raw, "model", path, `## Uno\n\n${["zero", "model", "word"].map(place).join("")}`);
  };
  assert.deepEqual(build(change).lesson("model").terms, [
    { id: "zero", name: both("Zero"), definition: both("Nothing") },
    // From concepts/model.yaml: written once.
    { id: "model", name: both("model"), definition: both("model") },
    { id: "word", name: both("word"), definition: both("word") },
  ]);
  assert.deepEqual(build().lesson("tree").terms, []);
});

test("needs, and where a lesson is used, by prerequisite or by concept", () => {
  const catalogue = build();
  assert.deepEqual(catalogue.lesson("cnn").needs, [
    { id: "image", title: { it: "image", en: "image (en)" }, url: "/learn/ai/vision/image" },
    { id: "model", title: { it: "model", en: "model (en)" }, url: "/learn/ai/base/model" },
  ]);
  assert.deepEqual(idsOf(catalogue.lesson("model").usedBy), ["error", "cnn"]);
  assert.deepEqual(idsOf(catalogue.lesson("cnn").usedBy), ["series-cnn"]);
  assert.deepEqual(idsOf(catalogue.lesson("tree").usedBy), ["error"]);
});

test("a text can name any lesson and its course, by their present titles; a link only to what can be opened", () => {
  const { title } = build((raw) => {
    raw.lessons.push(lesson("sketch", { status: "draft" }));
    raw.files.push(...texts("sketch"));
    edit(raw, "courses", "vision", { lessons: ["image", "cnn", "sketch"] });
  });
  assert.deepEqual(title("error"), { id: "error", title: both("error"), url: "/learn/ai/base/error", course: { id: "base", title: both("base") } });
  assert.deepEqual([title("tree").url, title("sketch").url], [null, null]);
  assert.throws(() => title("nope"), /No lesson "nope"/);
});

test("a concept of a planned lesson has no address; it gets one as soon as the lesson can be read", () => {
  assert.deepEqual(build().concept("split").home, { id: "tree", title: both("tree"), url: null });
  const later = build((raw) => {
    raw.lessons = raw.lessons.map((item) => (item.id === "tree" ? lesson("tree", { explains: ["split"], evolvesFrom: "model" }) : item));
    raw.files.push(...texts("tree", undefined, ["split"]));
    list(raw, "base/tree");
  });
  assert.equal(later.concept("split").home?.url, "/learn/ai/base/tree");
});

test("evolution crosses courses, and the next steps are derived", () => {
  const catalogue = build();
  assert.equal(catalogue.lesson("cnn").evolution.previous?.id, "smoothing");
  assert.deepEqual(idsOf(catalogue.lesson("cnn").evolution.next), ["series-cnn"]);
  assert.deepEqual(idsOf(catalogue.lesson("model").evolution.next), ["tree"]);
  assert.deepEqual(catalogue.lesson("image").evolution, { previous: null, next: [] });
});

test("a concept leads to its home", () => {
  const catalogue = build();
  assert.equal(catalogue.concept("kernel").home?.url, "/learn/ai/vision/cnn");
  assert.equal(catalogue.concept("split").home?.url, null);
  assert.throws(() => catalogue.concept("ghost"), /No concept "ghost"/);
  assert.throws(() => catalogue.lesson("ghost"), /No lesson "ghost"/);
});

test("drafts are there in development only", () => {
  const draft = (raw: RawLearn) => {
    raw.lessons.push(lesson("filter", { status: "draft", needs: ["cnn"], explains: ["sobel"], evolvesFrom: "cnn" }));
    raw.files.push(...texts("filter", undefined, ["sobel"]));
    raw.concepts.push(concept("sobel", "filter"));
    setText(raw, "image", "it.mdx", '## Uno\n\n<Concept id="sobel" />\n');
    raw.courses.push(course("empty", 4, ["filter"]));
  };
  const shown = build(draft, true);
  assert.equal(shown.lesson("filter").url, "/learn/ai/empty/filter");
  assert.equal(shown.concept("sobel").home?.id, "filter");

  const hidden = build(draft);
  assert.deepEqual(idsOf(hidden.courses), ["base", "vision", "series"]);
  assert.throws(() => hidden.lesson("filter"));
  assert.equal(hidden.concept("sobel").home, null);
  assert.deepEqual(changed(build(), hidden), []);
  assert.ok(!JSON.stringify([hidden.courses, lessonPaths(hidden)]).includes("filter"));
});

test("a draft in the middle of a course leaves no gap in production", () => {
  const catalogue = build((raw) => {
    raw.lessons.push(lesson("middle", { status: "draft" }));
    raw.files.push(...texts("middle"));
    edit(raw, "courses", "base", { lessons: ["model", "middle", "error", "tree"] });
  });
  assert.equal(catalogue.lesson("model").next?.id, "error");
  assert.equal(catalogue.lesson("error").number, 2);
});

test("adding a lesson changes numbers and neighbours of its course only", () => {
  const after = build((raw) => {
    list(raw, "base/data");
    raw.lessons.push(lesson("data"));
    raw.files.push(...texts("data"), file("data", "notes.txt"));
    edit(raw, "courses", "base", { lessons: ["model", "data", "error", "tree"] });
  });
  assert.deepEqual(changed(build(), after), ["model", "error", "tree"]);
  assert.deepEqual(changed(build(), after, ["number", "previous", "next"]), []);
  assert.deepEqual(after.redirects, []);
});

test("moving a lesson keeps its links and redirects the old address", () => {
  const after = build((raw) => {
    edit(raw, "courses", "vision", { lessons: ["image"], moved: ["cnn"] });
    edit(raw, "courses", "series", { lessons: ["cnn", "smoothing", "series-cnn"] });
    list(raw, "series/cnn");
  });
  assert.deepEqual(after.redirects, [{ from: "/learn/ai/vision/cnn", to: "/learn/ai/series/cnn" }]);
  assert.equal(after.lesson("cnn").course.id, "series");
  assert.equal(after.concept("kernel").home?.url, "/learn/ai/series/cnn");
  assert.deepEqual(idsOf(after.lesson("model").usedBy), ["error", "cnn"]);
  // Outside the two courses only the address in the links to the moved lesson differs.
  assert.deepEqual(changed(build(), after), ["model", "image", "cnn", "smoothing", "series-cnn"]);
  assert.deepEqual(changed(build(), after, ["usedBy"]), ["image", "cnn", "smoothing", "series-cnn"]);
  assert.deepEqual(idsOf(after.lesson("smoothing").evolution.next), ["cnn"]);
});

test("retiring a lesson: one file, links and old address lead to the replacement", () => {
  const after = build((raw) => {
    list(raw, "vision/cnn-2");
    raw.lessons.push(lesson("cnn-2", { needs: ["image"], explains: ["kernel"] }));
    raw.files.push(...texts("cnn-2", undefined, ["kernel"]));
    edit(raw, "courses", "vision", { lessons: ["image", "cnn", "cnn-2"] });
    edit(raw, "lessons", "cnn", { status: "retired", replacedBy: "cnn-2" });
  });
  assert.deepEqual(idsOf(after.courses[1].lessons), ["image", "cnn-2"]);
  assert.equal(after.lesson("cnn-2").number, 2);
  assert.throws(() => after.lesson("cnn"));
  assert.deepEqual(after.redirects, [{ from: "/learn/ai/vision/cnn", to: "/learn/ai/vision/cnn-2" }]);
  assert.equal(after.concept("kernel").home?.id, "cnn-2");
  assert.equal(after.lesson("series-cnn").evolution.previous?.id, "cnn-2");
  assert.deepEqual(idsOf(after.lesson("cnn-2").usedBy), ["series-cnn"]);
  assert.deepEqual(changed(build(), after, ["next", "usedBy", "evolution"]), []);
});

test("a replacement that evolves from what it replaces does not point to itself", () => {
  const after = build((raw) => {
    list(raw, "vision/cnn-2");
    raw.lessons.push(lesson("cnn-2", { evolvesFrom: "cnn", explains: ["kernel"] }));
    raw.files.push(...texts("cnn-2", undefined, ["kernel"]));
    edit(raw, "courses", "vision", { lessons: ["image", "cnn-2", "cnn"] });
    edit(raw, "lessons", "cnn", { status: "retired", replacedBy: "cnn-2" });
  });
  assert.equal(after.lesson("cnn-2").evolution.previous, null);
  assert.deepEqual(idsOf(after.lesson("cnn-2").evolution.next), ["series-cnn"]);
});

test("a lesson moved, then retired, then replaced again redirects in one step", () => {
  const after = build((raw) => {
    raw.lessons.push(lesson("older", { status: "retired", replacedBy: "old" }), lesson("old", { status: "retired", replacedBy: "image" }));
    edit(raw, "courses", "base", { moved: ["older"] });
    edit(raw, "courses", "vision", { lessons: ["older", "old", "image", "cnn"] });
  });
  assert.deepEqual(
    after.redirects.map(({ from, to }) => `${from} ${to}`),
    [
      "/learn/ai/base/older /learn/ai/vision/image",
      "/learn/ai/vision/older /learn/ai/vision/image",
      "/learn/ai/vision/old /learn/ai/vision/image",
    ],
  );
  assert.equal(after.lesson("image").number, 1);
});

test("the pages to build: readable lessons and redirects, nothing for planned ones", () => {
  const paths = lessonPaths(
    build((raw) => {
      edit(raw, "courses", "vision", { lessons: ["image"], moved: ["cnn"] });
      edit(raw, "courses", "series", { lessons: ["cnn", "smoothing", "series-cnn"] });
      list(raw, "series/cnn");
    }),
  );
  assert.equal(paths.length, 7);
  assert.deepEqual(paths[0], { params: { course: "base", lesson: "model" }, props: { id: "model" } });
  assert.deepEqual(paths.at(-1), { params: { course: "vision", lesson: "cnn" }, props: { redirect: "/learn/ai/series/cnn" } });
  assert.ok(!paths.some((path) => path.params.lesson === "tree"));
});

test("a course may open with an introduction: a page of its own, with what each lesson to show is for", () => {
  const introduce = (raw: RawLearn) => edit(raw, "courses", "base", { intro: intro({ model: both("start") }, { tree: both("later"), error: both("then") }) });
  const [base, vision] = build(introduce).courses;
  const link = { id: "intro:base", title: both("intro"), url: "/learn/ai/base" };
  assert.partialDeepStrictEqual(base.intro, link);
  assert.deepEqual(base.intro!.groups.map(({ lessons }) => lessons.map(({ lesson, use }) => [lesson.id, use.it])), [[["model", "start"]], [["error", "then"], ["tree", "later"]]]);
  assert.ok(base.lessons.every((item) => item.course.intro?.url === link.url));
  assert.equal(base.lessons[0].number, 1); // the introduction is the 0
  assert.deepEqual([vision.intro, vision.lessons[0].course.intro], [null, null]);
  // A hidden draft leaves its group, and an empty group goes with it.
  const draft = (raw: RawLearn) => {
    introduce(raw);
    raw.courses.find(({ id }) => id === "base")!.data = { ...course("base", 1, ["model", "error", "tree", "fresh"]).data as object, intro: intro({ model: both("a"), error: both("b") }, { fresh: both("c") }) };
    raw.lessons.push(lesson("fresh", { status: "draft" }));
    raw.files.push(...texts("fresh"));
  };
  assert.equal(build(draft).courses[0].intro!.groups.length, 1);
  assert.equal(build(draft, true).courses[0].intro!.groups.length, 2);
});

test("a course may be divided into parts: each lesson is in one, and a part may be still to come", () => {
  const raw = sample(), base = raw.courses.find(({ id }) => id === "base")!;
  Object.assign(base.data as object, { topics: [{ title: both("first"), from: "model" }, { title: both("later") }, { title: both("last"), from: "tree" }] });
  const { courses, lesson } = buildCatalogue(raw, { drafts: false }), [{ topics }, vision] = courses;
  assert.deepEqual(topics.map(({ title, lessons }) => [title.it, lessons.map(({ id }) => id)]), [["first", ["model", "error"]], ["later", []], ["last", ["tree"]]]);
  assert.equal(lesson("error").topic?.it, "first");
  assert.deepEqual([vision.topics, lesson("image").topic], [[], null]);
});

test("nothing to read, no introduction", () => {
  const { courses } = build((raw) => {
    raw.courses.push(course("later", 4, ["idea"], { intro: intro({ idea: both("a") }) }));
    raw.lessons.push({ ...lesson("idea"), data: { title: both("idea"), summary: both("idea"), status: "planned" } });
  });
  assert.deepEqual([courses[3].id, courses[3].intro], ["later", null]);
});

test("a lesson knows how many exercises it has, each counted once", () => {
  const ask = (id: string) => `<Exercise id="${id}" kind="choice" options={[{ id: "y", text: "yes", right: true }, { id: "n", text: "no" }]}>\nQ\n</Exercise>\n\n`;
  const lessons = all(build((raw) => {
    for (const path of ["it.mdx", "en.mdx"]) setText(raw, "error", path, `## Uno\n\n${ask("a")}${ask("b")}`);
  }));
  assert.deepEqual([lessons.get("error")!.exercises, lessons.get("model")!.exercises], [2, 0]);
});

test("lessons checked over a year ago", () => {
  const catalogue = build((raw) => {
    edit(raw, "lessons", "image", { checked: "2025-12-21" });
    edit(raw, "lessons", "cnn", { checked: new Date("2025-12-22") });
  });
  assert.deepEqual(catalogue.stale("2026-12-22"), ["image"]);
  assert.equal(catalogue.lesson("cnn").checked, "2025-12-22");
});
