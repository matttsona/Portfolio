// "How this lesson was made": in every published lesson, and true to its text, its program and its history.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { lastChanges, lessonFile } from "../../src/contents/learn/dates.ts";
import type { Made } from "../../src/contents/learn/schema.ts";

const LESSONS = "src/contents/learn/lessons";
const read = (path: string) => readFileSync(path, "utf-8").replace(/\r\n/g, "\n");
const made = new Map(
  readdirSync(LESSONS)
    .filter((id) => existsSync(lessonFile(id)))
    .map((id) => [id, parse(read(lessonFile(id))) as { status: string; made?: Made }] as const)
    .filter(([, lesson]) => lesson.status === "published")
    .map(([id, lesson]) => [id, lesson.made] as const),
);
/** The library behind each name a program imports; those that come with Python have none. */
const LIBRARIES: Record<string, string> = {
  catboost: "CatBoost", chess: "python-chess", clingo: "clingo", clips: "clipspy", faiss: "Faiss", lightgbm: "LightGBM", networkx: "NetworkX", numpy: "NumPy",
  ortools: "OR-Tools", pandas: "pandas", pysat: "PySAT", scipy: "SciPy", sklearn: "scikit-learn", torch: "PyTorch", umap: "umap-learn", xgboost: "XGBoost", z3: "Z3",
};
const WITH_PYTHON = ["collections", "itertools", "math", "random", "time", "timeit", "zlib"];

test("every published lesson says when it last changed, who wrote it and what its program ran on", () => {
  assert.deepEqual([...made].filter(([, its]) => !its).map(([id]) => id), []);
});

test("every library a program imports is named with its version, the same in the list and in both texts", () => {
  for (const [id, its] of made) {
    const names = its!.with.map((name) => name.replace(/ \S+$/, ""));
    for (const locale of ["it", "en"]) {
      const text = read(`${LESSONS}/${id}/${locale}.mdx`), day = new Date(its!.ran);
      const month = day.toLocaleDateString(locale === "it" ? "it-IT" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
      const said = text.split("\n").find((line) => line.includes(month) && line.includes("Python 3.") && its!.with.every((name) => line.includes(name)));
      assert.ok(said, `${id}/${locale}.mdx: no line with ${month} and ${its!.with.join(", ")}`);
      const code = [...text.matchAll(/^```python\n([\s\S]*?)^```/gm)].map(([, body]) => body).join("\n");
      for (const [, module] of code.matchAll(/^\s*(?:from|import) (\w+)/gm)) {
        if (WITH_PYTHON.includes(module)) continue;
        assert.ok(LIBRARIES[module], `${id}: which library is "${module}"? Add it to this test`);
        assert.ok(names.includes(LIBRARIES[module]), `${id}: ${LIBRARIES[module]} has no version in made.with`);
      }
    }
    assert.ok(names.includes("Python"), id);
  }
});

test("the day of the last change is the one git knows", (t) => {
  const changes = lastChanges();
  if (!changes) return t.skip("this copy has only a part of the history");
  const wrong = [...made].filter(([id, its]) => changes.get(id) !== new Date(its!.updated).toISOString().slice(0, 10)).map(([id]) => `${id}: ${changes.get(id)}`);
  assert.deepEqual(wrong, [], "run `npm run learn:dates`");
});
