// tests/unit/learn-checks.test.ts
// Every mistake that must stop the build, with the message the author reads.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCatalogue, LearnError } from "../../src/contents/learn/catalogue.ts";
import { TEMPLATE } from "../../src/contents/learn/template.ts";
import type { RawLearn } from "../../src/contents/learn/schema.ts";
import { both, concept, course, edit, file, intro, lesson, list, place, sample, setText, texts } from "./learn-helpers.ts";

function problems(change: (raw: RawLearn) => void): string[] {
  const raw = sample();
  change(raw);
  try {
    buildCatalogue(raw, { drafts: false });
  } catch (error) {
    assert.ok(error instanceof LearnError, String(error));
    for (const problem of error.problems) assert.ok(error.message.includes(problem));
    return error.problems;
  }
  return [];
}

const KEPT = "readers may have kept this address, and it would stop working.";
const MISSING = (id: string) => `the text does not say where it explains "${id}": write <Term id="${id}">…</Term> there, or take "${id}" out of lesson.yaml`;
const choice = (id: string, options: string) => `<Exercise id="${id}" kind="choice" options={${options}}>\nQ\n</Exercise>\n\n`;

const cases: [name: string, change: (raw: RawLearn) => void, expected: string[]][] = [
  ["the sample is valid", () => {}, []],

  // Its parts
  [
    "parts in the order of the lessons, one of them still to come",
    (raw) => edit(raw, "courses", "base", { topics: [{ title: both("a"), from: "model" }, { title: both("b") }, { title: both("c"), from: "tree" }] }),
    [],
  ],
  [
    "a part from a lesson of another course, one out of order, and a lesson in none",
    (raw) => edit(raw, "courses", "base", { topics: [{ title: both("a"), from: "tree" }, { title: both("b"), from: "error" }, { title: both("c"), from: "image" }] }),
    [
      'courses/base.yaml · topics · "error" comes before the part above it: put the parts in the order of the lessons',
      'courses/base.yaml · topics · "image" is not a lesson of this course: correct the id',
      'courses/base.yaml · topics · "model" is in no part: start the first one from it',
    ],
  ],

  // The formulas, which the formula sheet takes from both texts
  [
    "formulas with braces and tags in their legends, named or not in both languages",
    (raw) => {
      setText(raw, "model", "it.mdx", '## Uno\n\n<Formula name="Indice di Gini" words="1 > 0" legend={[{ symbol: "G", sign: "{G}", text: "<Demo id=\\"x\\" /> ## no" }]}>\n<math />\n</Formula>\n\n<Formula words="w" legend={[]}><math /></Formula>\n');
      setText(raw, "model", "en.mdx", '## One\n\n<Formula name="Gini index" words="w" legend={[]}><math /></Formula>\n\n<Formula words="w" legend={[]}><math /></Formula>\n');
    },
    [],
  ],
  [
    "a formula in one language only, and one with a name in one language only",
    (raw) => {
      const formula = '<Formula words="w" legend={[]}><math /></Formula>\n';
      setText(raw, "model", "it.mdx", `## Uno\n\n${formula}\n## Due\n\n<Formula name="Media" words="w" legend={[]}><math /></Formula>\n`);
      setText(raw, "model", "en.mdx", `## One\n\n## Two\n\n${formula}`);
    },
    [
      'lessons/model/en.mdx · section 1 "One" · 0 formulas here, 1 in it.mdx "Uno": make them match',
      'lessons/model/en.mdx · section 2 "Two" · a formula has a name in one language and not in the other: give it one in both',
    ],
  ],

  // The pages beside the courses
  [
    "a course with the address of the glossary, and one with that of the formula sheet",
    (raw) => raw.courses.push(course("glossario", 4, []), course("formule", 5, [])),
    [
      "courses/glossario.yaml · id · /learn/ai/glossario is a page of its own: give the course another id",
      "courses/formule.yaml · id · /learn/ai/formule is a page of its own: give the course another id",
    ],
  ],

  // The introduction of a course
  [
    "an introduction that names every published lesson once (a planned one may wait)",
    (raw) => edit(raw, "courses", "base", { intro: intro({ model: both("a") }, { error: both("b") }) }),
    [],
  ],
  [
    "an introduction with a lesson of another course, one named twice and one forgotten",
    (raw) => edit(raw, "courses", "vision", { intro: intro({ image: both("a"), model: both("b") }, { image: both("c") }) }),
    [
      'courses/vision.yaml · intro.groups · "image" is in more than one group: keep one',
      'courses/vision.yaml · intro.groups · "model" is not a lesson of this course: correct the id or remove it',
      'courses/vision.yaml · intro.groups · "cnn" is published and in no group: say there what it is for',
    ],
  ],

  // Fields
  [
    "a missing language in a title",
    (raw) => edit(raw, "lessons", "model", { title: { it: "Modello" } }),
    ["lessons/model/lesson.yaml · title.en · missing: add it"],
  ],
  [
    "an empty language in a concept",
    (raw) => edit(raw, "concepts", "model", { reminder: { it: "Una regola.", en: " " } }),
    ["concepts/model.yaml · reminder.en · empty: write it"],
  ],
  [
    "a misspelt field",
    (raw) => edit(raw, "lessons", "error", { need: ["model"] }),
    ["lessons/error/lesson.yaml · need · unknown field: correct its name or remove it"],
  ],
  [
    "an unknown status",
    (raw) => edit(raw, "lessons", "error", { status: "ready" }),
    ["lessons/error/lesson.yaml · status · write one of: planned, draft, published, retired"],
  ],
  [
    "a source without a real address or date",
    (raw) => edit(raw, "lessons", "error", { sources: [{ title: "CART", url: "www", kind: "book", checked: "2026-13-01" }] }),
    [
      "lessons/error/lesson.yaml · sources.0.url · not a web address: start it with https://",
      "lessons/error/lesson.yaml · sources.0.checked · not a date: write it as 2026-12-31",
    ],
  ],

  // Unknown ids
  [
    "an unknown lesson in a course",
    (raw) => edit(raw, "courses", "vision", { lessons: ["image", "cnn", "ghost"], moved: ["phantom"] }),
    [
      'courses/vision.yaml · lessons · no lesson "ghost": correct the id or create lessons/ghost/lesson.yaml',
      'courses/vision.yaml · moved · no lesson "phantom": correct the id or create lessons/phantom/lesson.yaml',
    ],
  ],
  [
    "unknown ids in a lesson",
    (raw) => edit(raw, "lessons", "error", { needs: ["ghost"], explains: ["spirit"], evolvesFrom: "phantom" }),
    [
      'lessons/error/lesson.yaml · explains · no concept "spirit": correct the id or create concepts/spirit.yaml',
      'lessons/error/lesson.yaml · needs · no lesson "ghost": correct the id or create lessons/ghost/lesson.yaml',
      'lessons/error/lesson.yaml · evolvesFrom · no lesson "phantom": correct the id or create lessons/phantom/lesson.yaml',
    ],
  ],
  [
    "an unknown home",
    (raw) => raw.concepts.push(concept("spirit", "ghost")),
    ['concepts/spirit.yaml · home · no lesson "ghost": correct the id or create lessons/ghost/lesson.yaml'],
  ],
  [
    "an unknown concept in the text",
    (raw) => setText(raw, "series-cnn", "en.mdx", '## One\n\n<Concept id="spirit" />\n'),
    ['lessons/series-cnn/en.mdx · <Concept id="spirit"> · no concept "spirit": correct the id or create concepts/spirit.yaml'],
  ],
  [
    "a tag whose id cannot be read",
    (raw) => setText(raw, "series-cnn", "en.mdx", "## One\n\n<Concept id={name} />\n"),
    ['lessons/series-cnn/en.mdx · <Concept> · write the id as plain text: <Concept id="…">'],
  ],

  // Concepts and their home
  [
    "a concept without a home",
    (raw) => {
      raw.concepts.push(concept("noise", "error"));
      raw.concepts.push({ ...concept("signal", ""), data: { name: { it: "a", en: "b" }, reminder: { it: "a", en: "b" } } });
    },
    [
      "concepts/signal.yaml · home · missing: add it",
      'concepts/noise.yaml · home · "error" does not explain it: add "noise" to explains in lessons/error/lesson.yaml',
    ],
  ],
  [
    "a concept with two homes",
    (raw) => edit(raw, "lessons", "series-cnn", { explains: ["kernel"] }),
    [
      'concepts/kernel.yaml · home · explained by "cnn" and "series-cnn": keep it in the explains of one, and write <Concept id="kernel" /> in the others',
    ],
  ],
  [
    "a concept explained somewhere else than its home",
    (raw) => edit(raw, "concepts", "kernel", { home: "image" }),
    ['concepts/kernel.yaml · home · it is "image", but "cnn" explains it: write home: cnn'],
  ],

  // Prerequisites
  [
    "prerequisites in a circle",
    (raw) => edit(raw, "lessons", "model", { needs: ["cnn"] }),
    ["lessons/model/lesson.yaml · needs · circle: model → cnn → model. Remove one of these prerequisites"],
  ],
  [
    "a lesson that needs itself",
    (raw) => edit(raw, "lessons", "model", { needs: ["model"] }),
    ["lessons/model/lesson.yaml · needs · circle: model → model. Remove one of these prerequisites"],
  ],
  [
    "a published lesson that needs a planned one",
    (raw) => edit(raw, "lessons", "error", { needs: ["tree"] }),
    ['lessons/error/lesson.yaml · needs · "tree" is planned, and a published lesson can only need published ones: publish it first or remove it from needs'],
  ],
  [
    "a published lesson that needs a draft",
    (raw) => edit(raw, "lessons", "model", { status: "draft" }),
    [
      ...["error", "cnn"].map(
        (id) =>
          `lessons/${id}/lesson.yaml · needs · "model" is draft, and a published lesson can only need published ones: publish it first or remove it from needs`,
      ),
      `published.txt · /learn/ai/base/model · ${KEPT} "model" is draft again: write "status: published", or "status: retired" with "replacedBy: <the lesson that takes its place>". If it never went online, delete this line`,
    ],
  ],
  [
    "a lesson that still needs a retired one",
    (raw) => edit(raw, "lessons", "smoothing", { status: "retired", replacedBy: "error" }),
    ['lessons/series-cnn/lesson.yaml · needs · "smoothing" is retired: write "error", which replaces it, or remove it'],
  ],

  // Courses
  [
    "a lesson in no course",
    (raw) => edit(raw, "courses", "vision", { lessons: ["image"] }),
    ["lessons/cnn/lesson.yaml · course · in no course: add it to the lessons of one file in courses/"],
  ],
  [
    "a lesson in two courses",
    (raw) => edit(raw, "courses", "series", { lessons: ["smoothing", "series-cnn", "cnn"] }),
    ['lessons/cnn/lesson.yaml · course · listed 2 times (vision, series): keep one. If it moved, put it under "moved" in the old course'],
  ],
  [
    "a lesson moved to the course it is in",
    (raw) => edit(raw, "courses", "vision", { moved: ["cnn"] }),
    ['courses/vision.yaml · moved · "cnn" is still in this course: remove it from moved or from lessons'],
  ],

  // Retired lessons
  [
    "a retired lesson without a replacement",
    (raw) => edit(raw, "lessons", "error", { status: "retired" }),
    ["lessons/error/lesson.yaml · replacedBy · missing: add it"],
  ],
  [
    "a retired lesson with an unknown replacement",
    (raw) => edit(raw, "lessons", "error", { status: "retired", replacedBy: "ghost" }),
    ['lessons/error/lesson.yaml · replacedBy · no lesson "ghost": correct the id or create lessons/ghost/lesson.yaml'],
  ],
  [
    "a retired lesson replaced by a planned one",
    (raw) => edit(raw, "lessons", "error", { status: "retired", replacedBy: "tree" }),
    ['lessons/error/lesson.yaml · replacedBy · leads to "tree", which is planned: choose a published lesson'],
  ],
  [
    "retired lessons that replace each other",
    (raw) => {
      raw.lessons.push(lesson("old", { status: "retired", replacedBy: "older" }), lesson("older", { status: "retired", replacedBy: "old" }));
      edit(raw, "courses", "base", { lessons: ["model", "error", "tree", "old", "older"] });
    },
    [
      "lessons/old/lesson.yaml · replacedBy · leads back to a retired lesson: choose a published lesson",
      "lessons/older/lesson.yaml · replacedBy · leads back to a retired lesson: choose a published lesson",
    ],
  ],

  // Texts
  [
    "a missing text",
    (raw) => (raw.files = raw.files.filter((item) => item.file !== "lessons/model/en.mdx")),
    ["lessons/model/en.mdx · file · missing: write it, with the same sections as it.mdx"],
  ],
  [
    "a section in one language only",
    (raw) => {
      setText(raw, "model", "it.mdx", "## Prova\n\nTesto.\n\n## La regola\n\n## L'errore\n");
      setText(raw, "model", "en.mdx", "## Try it\n\nText.\n\n## The error\n");
    },
    [
      'lessons/model/en.mdx · sections · 2 here, 3 in it.mdx: make them match. it.mdx: 1 "Prova", 2 "La regola", 3 "L\'errore". en.mdx: 1 "Try it", 2 "The error"',
    ],
  ],
  [
    "a section with another level or other demos",
    (raw) => {
      setText(raw, "cnn", "it.mdx", '## Uno\n\n<Demo id="slide" />\n\n## Due\n\n### Tre\n');
      setText(raw, "cnn", "en.mdx", '## One\n\n## Two\n\n<Demo id="slide" />\n\n## Three\n');
    },
    [
      'lessons/cnn/en.mdx · section 1 "One" · here ## without demos, in it.mdx "Uno" is ## with demo slide: make them match',
      'lessons/cnn/en.mdx · section 2 "Two" · here ## with demo slide, in it.mdx "Due" is ## without demos: make them match',
      'lessons/cnn/en.mdx · section 3 "Three" · here ## without demos, in it.mdx "Tre" is ### without demos: make them match',
    ],
  ],
  [
    "a folder without lesson.yaml",
    (raw) => raw.files.push(...texts("lost")),
    ["lessons/lost/lesson.yaml · file · missing: write it, or remove the folder"],
  ],

  // Demos and data
  [
    "a demo that no text shows",
    (raw) => raw.files.push(file("model", "demos/line/index.ts"), file("model", "demos/line/draw.ts")),
    ['lessons/model/demos/line · demo · no text shows it: write <Demo id="line" title="…" /> in it.mdx and en.mdx, or remove the folder'],
  ],
  [
    "a demo that does not exist",
    (raw) => {
      for (const path of ["it.mdx", "en.mdx"]) setText(raw, "model", path, '## Uno\n\n<Demo id="line" />\n');
    },
    ["it", "en"].map(
      (locale) => `lessons/model/${locale}.mdx · <Demo id="line"> · no demo "line": correct the id or create lessons/model/demos/line/index.ts`,
    ),
  ],
  [
    "a demo that does not exist, in a code panel and in an exercise",
    (raw) => {
      const body = '## Uno\n\n<CodePanel demo="none" title="a" region="fit" />\n\n<Exercise id="best" kind="goal" demo="gone" goal="best">\nQ\n</Exercise>\n';
      for (const path of ["it.mdx", "en.mdx"]) setText(raw, "model", path, body);
    },
    ["it", "en"].flatMap((locale) => [
      `lessons/model/${locale}.mdx · <CodePanel demo="none"> · no demo "none": correct the id or create lessons/model/demos/none/index.ts`,
      `lessons/model/${locale}.mdx · <Exercise demo="gone"> · no demo "gone": correct the id or create lessons/model/demos/gone/index.ts`,
    ]),
  ],
  [
    "a demo written with its lesson",
    (raw) => {
      for (const path of ["it.mdx", "en.mdx"]) setText(raw, "cnn", path, '## Uno\n\n<Demo id="slide" title="a" />\n\n<CodePanel demo="cnn/slide" />\n');
    },
    ["it", "en"].map((locale) => `lessons/cnn/${locale}.mdx · <CodePanel demo="cnn/slide"> · the lesson is added by the page: write <CodePanel demo="slide">`),
  ],
  [
    "attributes the checks cannot read",
    (raw) =>
      setText(raw, "model", "it.mdx", '## Uno\n\n<Demo id={name} />\n<CodePanel title="a" />\n<Exercise kind="number" answer={1}>\nQ\n</Exercise>\n<Exercise id="b" kind="goal" goal="best">\nQ\n</Exercise>\n'),
    [
      ...[["Demo", "id"], ["CodePanel", "demo"], ["Exercise", "id"], ["Exercise", "demo"]].map(
        ([tag, name]) => `lessons/model/it.mdx · <${tag}> · write the ${name} as plain text: <${tag} ${name}="…">`,
      ),
      'lessons/model/en.mdx · section 1 "Uno" · exercises here: none, in it.mdx "Uno": b (goal): make them match',
    ],
  ],
  [
    "exercises that are not the same in the two languages",
    (raw) => {
      const exercise = (id: string, kind: string) => `<Exercise id="${id}" kind="${kind}" answer={1} options={[{ id: "x" }]}>\nQ\n</Exercise>\n\n`;
      setText(raw, "model", "it.mdx", `## Uno\n\n${exercise("a", "number")}${exercise("b", "number")}## Due\n\n${exercise("c", "choice")}## Tre\n\n${exercise("d", "number")}`);
      setText(raw, "model", "en.mdx", `## One\n\n${exercise("b", "number")}${exercise("a", "number")}## Two\n\n${exercise("c", "number")}## Three\n`);
    },
    [
      'lessons/model/en.mdx · section 1 "One" · exercises here: b (number), a (number), in it.mdx "Uno": a (number), b (number): make them match',
      'lessons/model/en.mdx · section 2 "Two" · exercises here: c (number), in it.mdx "Due": c (choice): make them match',
      'lessons/model/en.mdx · section 3 "Three" · exercises here: none, in it.mdx "Tre": d (number): make them match',
    ],
  ],
  [
    "data that nothing imports",
    (raw) => raw.files.push(file("cnn", "data/old.json", '{ "source": "https://example.org", "licence": "CC0" }')),
    ["lessons/cnn/data/old.json · data · nothing in this lesson imports it: import it in a demo, or remove the file"],
  ],
  [
    "data without source and licence",
    (raw) => (raw.files.find((item) => item.path === "data/photo.json")!.body = '{ "rows": [] }'),
    ["lessons/cnn/data/photo.json · source · missing: add it", "lessons/cnn/data/photo.json · licence · missing: add it"],
  ],
  [
    "data that is not JSON",
    (raw) => {
      raw.files.find((item) => item.path === "data/photo.json")!.body = "{";
      raw.files.push(file("cnn", "data/table.csv", "a,b"));
      raw.files.find((item) => item.path === "demos/slide/index.ts")!.body =
        'import a from "../../data/photo.json";\nimport b from "../../data/table.csv?raw";\n';
    },
    ["photo.json", "table.csv"].map(
      (name) => `lessons/cnn/data/${name} · file · not JSON: save the data as JSON, with "source" and "licence" beside them`,
    ),
  ],

  // Fields of the wrong type
  [
    "values of the wrong type",
    (raw) => {
      edit(raw, "lessons", "error", { title: "Errore", version: 1.5, minutes: "dieci", needs: "model", sources: "CART" });
      edit(raw, "lessons", "model", { summary: { it: 1, en: "x" }, version: 0, minutes: 0, sources: ["CART"], evolvesFrom: ["a"] });
      edit(raw, "courses", "vision", { position: "2" });
    },
    [
      "courses/vision.yaml · position · not a number: write digits, without quotes",
      "lessons/model/lesson.yaml · summary.it · not a text: put it between quotes",
      "lessons/model/lesson.yaml · evolvesFrom · not an id: write one name",
      "lessons/model/lesson.yaml · version · must be 1 or more",
      "lessons/model/lesson.yaml · minutes · must be more than 0",
      "lessons/model/lesson.yaml · sources.0 · write title, url, kind and checked for each source",
      'lessons/error/lesson.yaml · title · write it in both languages, as "it:" and "en:"',
      'lessons/error/lesson.yaml · needs · not a list: write [first, second], or one "- id" per line',
      "lessons/error/lesson.yaml · version · not a whole number: write 1, 2, 3…",
      "lessons/error/lesson.yaml · minutes · not a number: write digits, without quotes",
      'lessons/error/lesson.yaml · sources · not a list: write one "- title:" for each source',
    ],
  ],

  // Addresses already published
  [
    "a lesson just published",
    (raw) => {
      raw.lessons.push(lesson("data"));
      raw.files.push(...texts("data"));
      edit(raw, "courses", "base", { lessons: ["model", "data", "error", "tree"] });
    },
    ["published.txt · new address · add this line at the end: /learn/ai/base/data"],
  ],
  [
    "a lesson moved without saying so",
    (raw) => {
      edit(raw, "courses", "vision", { lessons: ["image"] });
      edit(raw, "courses", "series", { lessons: ["cnn", "smoothing", "series-cnn"] });
    },
    [
      "published.txt · new address · add this line at the end: /learn/ai/series/cnn",
      `published.txt · /learn/ai/vision/cnn · ${KEPT} "cnn" is now in the course "series": write "cnn" under moved in courses/vision.yaml`,
    ],
  ],
  [
    "a lesson renamed, or removed",
    (raw) => {
      raw.lessons = raw.lessons.filter(({ id }) => id !== "image").concat(lesson("picture"));
      raw.files = raw.files.filter((item) => item.lesson !== "image").concat(texts("picture"));
      edit(raw, "courses", "vision", { lessons: ["picture", "cnn"] });
      edit(raw, "lessons", "cnn", { needs: ["picture", "model"] });
      list(raw, "vision/picture");
    },
    [
      `published.txt · /learn/ai/vision/image · ${KEPT} The lesson "image" is gone. If it was renamed or removed, bring back lessons/image/lesson.yaml with "status: retired" and "replacedBy: <the lesson that takes its place>", and keep "image" in the lessons of courses/vision.yaml`,
    ],
  ],
  [
    "a course renamed",
    (raw) => {
      raw.courses = raw.courses.filter(({ id }) => id !== "vision").concat(course("images", 2, ["image", "cnn"]));
      list(raw, "images/image", "images/cnn");
    },
    ["image", "cnn"].map(
      (id) =>
        `published.txt · /learn/ai/vision/${id} · ${KEPT} The course "vision" is gone, and "${id}" is now in "images": bring back courses/vision.yaml with "lessons: []", and "${id}" under moved`,
    ),
  ],
  ["no list of addresses", (raw) => delete raw.published, ["published.txt · file · missing: it holds every address ever published. Bring it back, or make an empty one if nothing has been published yet"]],
  [
    "a line that is not an address",
    (raw) => (raw.published!.body += "base/model\n"),
    ['published.txt · line 8 · "base/model" is not an address: write /learn/ai/<course>/<lesson>'],
  ],

  // Evolution
  [
    "a lesson that evolves from itself",
    (raw) => edit(raw, "lessons", "smoothing", { evolvesFrom: "smoothing" }),
    ["lessons/smoothing/lesson.yaml · evolvesFrom · circle: smoothing → smoothing. Take evolvesFrom out of the one that came first"],
  ],
  [
    "evolution in a circle",
    (raw) => edit(raw, "lessons", "smoothing", { evolvesFrom: "series-cnn" }),
    ["lessons/cnn/lesson.yaml · evolvesFrom · circle: cnn → smoothing → series-cnn → cnn. Take evolvesFrom out of the one that came first"],
  ],

  // A home retired
  [
    "a concept whose home is replaced by a lesson that does not explain it",
    (raw) => edit(raw, "lessons", "cnn", { status: "retired", replacedBy: "image" }),
    [
      'concepts/kernel.yaml · home · "cnn" is retired, and "image", which replaces it, does not explain this: add "kernel" to explains in lessons/image/lesson.yaml, or remove this file if no text names the concept',
    ],
  ],

  // Published too early
  [
    "a published lesson without sources, with an empty text",
    (raw) => {
      edit(raw, "lessons", "model", { sources: [] });
      setText(raw, "model", "en.mdx", 'import x from "@/x";\n\n## One\n\n{/* later */}\n', { bare: true });
    },
    [
      "lessons/model/lesson.yaml · sources · empty: a published lesson says where its content comes from",
      "lessons/model/en.mdx · text · empty: write it",
      ...["model", "word"].map((id) => `lessons/model/en.mdx · <Term id="${id}"> · ${MISSING(id)}`),
    ],
  ],
  [
    "a published lesson with the words of the template",
    (raw) => {
      edit(raw, "lessons", "model", { title: TEMPLATE.title, summary: { ...TEMPLATE.summary, en: "A rule." } });
      setText(raw, "model", "it.mdx", `## Uno\n\n${TEMPLATE.text.it}\n`);
    },
    [
      ...["title.en", "title.it", "summary.it"].map((field) => `lessons/model/lesson.yaml · ${field} · still the words of a new lesson: write yours`),
      "lessons/model/it.mdx · text · still the words of a new lesson: write yours",
    ],
  ],

  // The definitions at the end of a lesson
  [
    "a lesson that defines nothing",
    (raw) => {
      edit(raw, "lessons", "image", { terms: {} });
      edit(raw, "lessons", "smoothing", { terms: null, status: "draft" });
      edit(raw, "lessons", "series-cnn", { needs: [] });
      for (const id of ["image", "smoothing"]) for (const path of ["it.mdx", "en.mdx"]) setText(raw, id, path, "## Uno\n\nTesto.\n", { bare: true });
      raw.published!.body = raw.published!.body.replace("/learn/ai/series/smoothing\r\n", "");
    },
    ["image", "smoothing"].map(
      (id) => `lessons/${id}/lesson.yaml · terms · empty: a lesson ends with the words it defines. Write here the ones it explains, or name its concepts in explains`,
    ),
  ],
  [
    "a word whose place is in one language only",
    (raw) => setText(raw, "model", "en.mdx", `## Uno\n\n${place("model")}`),
    [`lessons/model/en.mdx · <Term id="word"> · ${MISSING("word")}`],
  ],
  [
    "a place for a word that is not defined, or is explained elsewhere",
    (raw) => setText(raw, "model", "it.mdx", `## Uno\n\n${["model", "word", "ghost", "kernel"].map(place).join("\n")}`),
    [
      'lessons/model/it.mdx · <Term id="ghost"> · not a word of this lesson: correct the id, or define it in lesson.yaml, under terms',
      'lessons/model/it.mdx · <Term id="kernel"> · the lesson "cnn" explains it: write <Concept id="kernel">',
    ],
  ],
  [
    "a word explained twice, and an id that cannot be read",
    (raw) => setText(raw, "model", "it.mdx", `## Uno\n\n${place("model")}${place("word")}${place("model")}<Term id={x}>x</Term>\n`),
    [
      'lessons/model/it.mdx · <Term> · write the id as plain text: <Term id="…">',
      'lessons/model/it.mdx · <Term id="model"> · written 2 times: keep the one where the word is explained',
    ],
  ],
  [
    "another lesson or its course named by an id that is wrong, or retired",
    (raw) => {
      raw.lessons.push(lesson("old", { status: "retired", replacedBy: "image" }));
      edit(raw, "courses", "base", { lessons: ["model", "error", "tree", "old"] });
      setText(raw, "model", "it.mdx", '## Uno\n\n<LessonTitle id="spirit" /> <LessonTitle id="tree" /> <CourseTitle of="old" /> <CourseTitle of={x} />\n');
    },
    [
      'lessons/model/it.mdx · <CourseTitle> · write the of as plain text: <CourseTitle of="…">',
      'lessons/model/it.mdx · <LessonTitle id="spirit"> · no lesson "spirit": correct the id or create lessons/spirit/lesson.yaml',
      'lessons/model/it.mdx · <CourseTitle of="old"> · it is retired: write "image"',
    ],
  ],
  [
    "words that come in another order in the other language",
    (raw) => setText(raw, "model", "en.mdx", `## Uno\n\n${place("word")}${place("model")}`),
    ["lessons/model/en.mdx · <Term> · the words come as word, model here, as model, word in it.mdx: put them in the same order"],
  ],
  [
    "a word that is also a concept",
    (raw) => {
      edit(raw, "lessons", "image", { terms: { kernel: { name: both("a"), definition: both("b") } } });
      for (const path of ["it.mdx", "en.mdx"]) setText(raw, "image", path, `## Uno\n\n${place("kernel")}`);
    },
    ['lessons/image/lesson.yaml · terms.kernel · it is already a concept: remove it from here, and write <Concept id="kernel"> in the text'],
  ],
  [
    "a definition in one language, or with a wrong field",
    (raw) => edit(raw, "lessons", "image", { terms: { word: { name: { it: "a" }, definition: both("b"), text: "c" } } }),
    [
      "lessons/image/lesson.yaml · terms.word.name.en · missing: add it",
      "lessons/image/lesson.yaml · terms.word.text · unknown field: correct its name or remove it",
    ],
  ],
  [
    "a word in bold that the end of the lesson would miss",
    (raw) => {
      setText(raw, "model", "it.mdx", "## Uno\n\nUna **soglia** è un numero, e __questo__ pure.\n\n- <strong>Dato</strong>: a.\n");
      setText(raw, "model", "en.mdx", "## Uno\n\n`2**3` e `**x**`, 2 ** 3 ** 4, \\*\\*a\\*\\*, *corsivo*, snake__case__name.\n\n```py\na**b**c\n```\n\n{/* **nota** */}\n");
    },
    ["**soglia**", "__questo__", "<strong>Dato</strong>"].map(
      (bold) => `lessons/model/it.mdx · "${bold}" · bold is for a word being defined: write <Term id="…">, and its definition in lesson.yaml, or take the emphasis out`,
    ),
  ],
  [
    "a published lesson with the word of the template",
    (raw) => edit(raw, "lessons", "image", { terms: { word: TEMPLATE.term } }),
    ["definition.en", "definition.it"].map((field) => `lessons/image/lesson.yaml · terms.word.${field} · still the words of a new lesson: write yours`),
  ],

  // Files
  [
    "folders that nothing reads",
    (raw) => raw.files.push(file("model", "demo/line/index.ts"), file("model", "Demos/a.ts"), file("model", "Demos/b.ts"), file("model", "notes.txt")),
    ["demo", "Demos"].map((name) => `lessons/model/${name} · folder · unknown: a lesson has only demos/ and data/. Rename it, or move its files there`),
  ],
  [
    "a lesson that imports from another",
    (raw) => {
      raw.files.push(
        file("cnn", "demos/shared.ts", 'export { fit } from "../../model/demos/line/algorithm";\nimport { plot } from "../../../../../scripts/learn/kit/plot";\n'),
      );
      setText(raw, "image", "en.mdx", 'import source from "@/contents/learn/lessons/cnn/demos/slide/index.ts?raw";\nimport own from "@/contents/learn/lessons/image/x";\n\n## One\n\nText.\n');
    },
    [
      'lessons/image/en.mdx · import "@/contents/learn/lessons/cnn/demos/slide/index.ts" · it belongs to the lesson "cnn": what two lessons share goes in src/scripts/learn/kit/',
      'lessons/cnn/demos/shared.ts · import "../../model/demos/line/algorithm" · it belongs to the lesson "model": what two lessons share goes in src/scripts/learn/kit/',
    ],
  ],
  [
    "data imported only inside a comment",
    (raw) => (raw.files.find((item) => item.path === "demos/slide/index.ts")!.body = '/*\nimport { rows } from "../../data/photo.json";\n*/\n'),
    ["lessons/cnn/data/photo.json · data · nothing in this lesson imports it: import it in a demo, or remove the file"],
  ],

  // Headings and exercises
  [
    "headings in other forms",
    (raw) => setText(raw, "model", "it.mdx", '## Uno\n\nLa `regola`\n---\n\nAltra\n===\n\n> ## Citata\n\n- ### In lista\n\n<h2 id="a">Due</h2>\n'),
    ["La `regola`", "Altra", "> ## Citata", "- ### In lista", '<h2 id="a">Due</h2>'].map(
      (heading) => `lessons/model/it.mdx · "${heading}" · a heading that is not read as one: write it as "## Title", on a line of its own`,
    ),
  ],
  [
    "options that are not the same in the two languages",
    (raw) => {
      const same = '[{ id: "x", text: "a: { id: \'no\' }", right: true }, { text: "b", id: "y" }]';
      setText(raw, "model", "it.mdx", `## Uno\n\n${choice("a", same)}${choice("b", same)}${choice("c", same)}`);
      setText(
        raw,
        "model",
        "en.mdx",
        `## One\n\n${choice("a", '[\n  { id: "y", text: "b", right: false },\n  { id: "x", text: "a", "right": true },\n]')}${choice("b", '[{ id: "x", text: "a" }, { id: "y", text: "b", right: true }]')}${choice("c", '[{ id: "x", text: "a", right: true }, { id: "z", text: "b" }]')}`,
      );
    },
    [
      'lessons/model/en.mdx · exercise "b" · the right option is y here, x in it.mdx: make them match',
      'lessons/model/en.mdx · exercise "c" · the ids of its options are x, z here, x, y in it.mdx: make them match (their order is free)',
    ],
  ],
  [
    "options that cannot be read",
    (raw) => {
      for (const path of ["it.mdx", "en.mdx"]) setText(raw, "model", path, `## Uno\n\n${choice("a", path === "it.mdx" ? "shared" : '[{ text: "a" }]')}`);
    },
    ["it", "en"].map((locale) => `lessons/model/${locale}.mdx · <Exercise> · write the options in the tag itself, each with its id: options={[{ id: "…", text: "…" }]}`),
  ],
];

for (const [name, change, expected] of cases) {
  test(name, () => assert.deepEqual(problems(change), expected));
}

test("every mistake is listed at once", () => {
  const found = problems((raw) => {
    edit(raw, "lessons", "model", { title: {} });
    edit(raw, "courses", "vision", { lessons: ["image"] });
    raw.courses.push(course("empty", 4, ["ghost"]));
  });
  assert.equal(found.length, 4, found.join("\n"));
});

test("a demo shown by a code panel or an exercise alone is used", () => {
  for (const tag of ['<CodePanel demo="slide" region="fit" />', '<Exercise id="a" kind="goal" demo="slide" goal="best">\nQ\n</Exercise>']) {
    assert.deepEqual(problems((raw) => { for (const path of ["it.mdx", "en.mdx"]) setText(raw, "cnn", path, `## Uno\n\n${tag}\n`); }), []);
  }
});

test("the other attributes of a tag may hold anything", () => {
  for (const other of [
    'title="t > 200"',
    `title="a id='x' b"`,
    "title='say \"id\" > here'",
    'accepts={(state) => state.t > 200 && "}" !== state.id}',
    `options={[{ text: "a > b", why: 'id="x"' }, { text: "l'altra", right: true }]}`,
    'data-id="x"',
    'params={[\n  { name: "t", label: "id" },\n]}\n ',
  ]) {
    assert.deepEqual(problems((raw) => setText(raw, "cnn", "it.mdx", `## Uno\n\n<Demo ${other} id="slide" />\n`)), [], other);
  }
});

test("tags and headings inside code and comments do not count", () => {
  const code = '## Uno\n\n```mdx\n## Due\n<Concept id="spirit" />\n```\n\n`<Demo id="none" />` {/* <Concept id="spirit" /> */}\n';
  assert.deepEqual(problems((raw) => setText(raw, "model", "it.mdx", code)), []);
});

test("an unclosed backtick does not hide the tags after it", () => {
  const body = '## Uno\n\nun ` solo\n\n<Concept id="spirit" /> e un altro `\n';
  assert.equal(problems((raw) => setText(raw, "model", "it.mdx", body)).length, 1);
});

test("headings and tags that only look like others", () => {
  const body =
    '```a``` e poi\n\n## Uno\n\nTesto\n\n---\n\n| a |\n| --- |\n\n- uno\n---\n\n<Demo id="slide" />\n---\n\n\\<Concept id="spirit" /> costa \\` poco\n\n';
  assert.deepEqual(problems((raw) => setText(raw, "cnn", "it.mdx", body)), []);
  // What follows them is still read.
  assert.equal(problems((raw) => setText(raw, "cnn", "it.mdx", body + '<Concept id="spirit" /> e \\`\n')).length, 1);
});

test("an empty field is the same as none", () => {
  const empty = { explains: null, needs: null, evolvesFrom: null };
  assert.deepEqual(problems((raw) => (edit(raw, "lessons", "image", empty), edit(raw, "courses", "vision", { moved: null }))), []);
  assert.deepEqual(problems((raw) => edit(raw, "lessons", "image", { minutes: null })), ["lessons/image/lesson.yaml · minutes · missing: add it"]);
});

test("code shared by the demos of a lesson is not a demo", () => {
  const shared = (raw: RawLearn) => raw.files.push(file("cnn", "demos/shared.ts"), file("cnn", "demos/maths/sum.ts"));
  assert.deepEqual(problems(shared), []);
});

test("a retired home is fine when the replacement explains the concept", () => {
  const change = (raw: RawLearn) => {
    edit(raw, "lessons", "cnn", { status: "retired", replacedBy: "image" });
    edit(raw, "lessons", "image", { explains: ["kernel"] });
    for (const path of ["it.mdx", "en.mdx"]) setText(raw, "image", path, `## Uno\n\n${place("kernel")}${place("word")}`);
  };
  assert.deepEqual(problems(change), []);
});

test("following the advice on addresses satisfies the build", () => {
  // The course "vision" renamed, and "image" renamed inside it.
  const change = (raw: RawLearn) => {
    raw.courses = raw.courses.filter(({ id }) => id !== "vision").concat(course("images", 2, ["picture", "image", "cnn"]), course("vision", 9, [], { moved: ["image", "cnn"] }));
    raw.lessons.push(lesson("picture"));
    raw.files.push(...texts("picture"));
    edit(raw, "lessons", "image", { status: "retired", replacedBy: "picture" });
    edit(raw, "lessons", "cnn", { needs: ["picture", "model"] });
    list(raw, "images/picture", "images/cnn");
  };
  assert.deepEqual(problems(change), []);
});

test("a draft is never asked for in the list", () => {
  const change = (raw: RawLearn) => {
    raw.lessons.push(lesson("data", { status: "draft", sources: [] }));
    raw.files.push(...texts("data", TEMPLATE.text.it));
    edit(raw, "courses", "base", { lessons: ["model", "data", "error", "tree"] });
  };
  assert.deepEqual(problems(change), []);
});

test("an empty file is reported by name", () => {
  const found = problems((raw) => (raw.concepts.find(({ id }) => id === "kernel")!.data = undefined));
  assert.deepEqual(found, ["name", "reminder", "home"].map((field) => `concepts/kernel.yaml · ${field} · missing: add it`));
});

test("the imports of a code sample are not the lesson's", () => {
  const sample = '## Uno\n\nTesto.\n\n```python\nimport pandas as pd\n\ndf = pd.read_csv("../data/penguins.csv")\n```\n\n```ts\nimport { fit } from "../model/fit";\n```\n';
  assert.deepEqual(problems((raw) => setText(raw, "image", "it.mdx", sample)), []);
  // A sample does not count as using the data either.
  const found = problems((raw) => {
    raw.files.find((item) => item.path === "demos/slide/index.ts")!.body = "";
    setText(raw, "cnn", "it.mdx", '## Uno\n\n<Demo id="slide" />\n\n```ts\nimport a from "./data/photo.json";\n```\n');
  });
  assert.deepEqual(found, ["lessons/cnn/data/photo.json · data · nothing in this lesson imports it: import it in a demo, or remove the file"]);
});

test("text in a module is not an import", () => {
  const body = 'export function load(name: string) {\n  return name + "../../model/x.json";\n}\n';
  assert.deepEqual(problems((raw) => raw.files.push(file("cnn", "demos/shared.ts", body))), []);
});

test("a line comment or a string with /* hides no import", () => {
  for (const line of ["// see demos/*", 'const all = "demos/*";']) {
    const change = (raw: RawLearn) =>
      (raw.files.find((item) => item.path === "demos/slide/index.ts")!.body = `${line}\nimport { rows } from "../../data/photo.json";\n/* end */\n`);
    assert.deepEqual(problems(change), [], line);
  }
});

test("a lesson moved, then deleted, is not asked for in two courses", () => {
  const found = problems((raw) => {
    raw.lessons = raw.lessons.filter(({ id }) => id !== "image");
    raw.files = raw.files.filter((item) => item.lesson !== "image");
    edit(raw, "courses", "vision", { lessons: ["cnn"], moved: ["image"] });
    edit(raw, "lessons", "cnn", { needs: ["model"] });
    list(raw, "series/image");
  }).filter((line) => line.startsWith("published.txt"));
  const gone = (where: string) =>
    `${KEPT} The lesson "image" is gone. If it was renamed or removed, bring back lessons/image/lesson.yaml with "status: retired" and "replacedBy: <the lesson that takes its place>", and keep "image" ${where}`;
  assert.deepEqual(found, [
    `published.txt · /learn/ai/vision/image · ${gone("under moved in courses/vision.yaml")}`,
    `published.txt · /learn/ai/series/image · ${gone("in the lessons of courses/series.yaml")}`,
  ]);
});

test("options may hold comments and ids between backticks", () => {
  const written = "[\n  // l'ordine: ] è libero }\n  { id: `x`, text: 'a', right: true }, /* it's } */\n  { id: 'y', text: 'con `codice`' },\n]";
  const wrong = '[{ id: "x", text: "a", right: true }, { id: "z", text: "b" }]';
  const change = (en: string) => (raw: RawLearn) => {
    setText(raw, "model", "it.mdx", `## Uno\n\n${choice("a", written)}`);
    setText(raw, "model", "en.mdx", `## One\n\n${choice("a", en)}`);
  };
  assert.deepEqual(problems(change(written)), []);
  assert.equal(problems(change(wrong)).length, 1);
  assert.equal(problems(change("[{ id: `${x}`, text: 'a' }]")).length, 1);
});

test("a fenced block may open on the line of a list marker", () => {
  const body = '## Uno\n\n- ```md\n  ## Due\n\n  <Concept id="spirit" />\n  ```\n\n1. ~~~py\n   # tre\n\n   # quattro\n   ~~~\n';
  assert.deepEqual(problems((raw) => setText(raw, "model", "it.mdx", body)), []);
});
