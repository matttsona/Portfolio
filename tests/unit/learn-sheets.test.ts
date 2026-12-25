// tests/unit/learn-sheets.test.ts
// "Costi e limiti": every lesson out has it, just before "In pratica", with the same things in the same places in both languages.
// And every formula has a name of its own, for the formula sheet.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readCourse } from "../../scripts/learn-files.mjs";

const WORDS = {
  it: { title: "Costi e limiti", next: "In pratica", time: "Tempo", memory: "Memoria" },
  en: { title: "Costs and limits", next: "In practice", time: "Time", memory: "Memory" },
};
const raw = readCourse();

/** The section of a text: the rows of its table, and how many entries each list has. */
function sheetOf(lesson: string, locale: "it" | "en") {
  const { title, next } = WORDS[locale], where = `${lesson}/${locale}.mdx`, body = raw.files.find((file) => file.lesson === lesson && file.path === `${locale}.mdx`)!.body;
  const sections = body.split(/^## /m).slice(1).map((text) => ({ name: text.slice(0, text.indexOf("\n")).trim(), text })), at = sections.findIndex(({ name }) => name === title);
  assert.ok(at >= 0, `${where}: no section "## ${title}"`);
  assert.equal(sections[at + 1]?.name, next, `${where}: after it`);
  const sheet = sections[at].text.match(/<Sheet>([\s\S]*?)<\/Sheet>/)?.[1] ?? "";
  assert.ok(sheet, `${where}: no <Sheet>`);
  const [head, , ...lines] = sheet.split("\n").filter((line) => line.startsWith("|")), rows = lines.map((line) => line.split("|")[1].trim());
  const entries = Object.fromEntries(["for", "against", "fails"].map((slot) => [slot, (sheet.match(new RegExp(`<Fragment slot="${slot}">([\\s\\S]*?)</Fragment>`))?.[1].match(/^- /gm) ?? []).length]));
  return { head, rows, entries, text: sheet };
}

test("every lesson out says its costs, its limits and when it fails, the same in both languages", () => {
  const out = raw.lessons.filter(({ data }) => (data as { status: string }).status === "published").map(({ id }) => id);
  assert.ok(out.length > 20);
  for (const id of out) {
    const it = sheetOf(id, "it"), en = sheetOf(id, "en");
    for (const [locale, { head, rows, entries, text }] of [["it", it], ["en", en]] as const) {
      const { time, memory } = WORDS[locale];
      // (A comparison has a row for each method, and says both in the second column.)
      assert.ok([time, memory].every((word) => rows.some((name) => name.startsWith(word)) || head.toLowerCase().includes(word.toLowerCase())), `${id}, ${locale}: ${rows.join(", ")}`);
      for (const [slot, count] of Object.entries(entries)) assert.ok(count >= 2, `${id}, ${locale}: ${count} in "${slot}"`);
      if (id !== "quanto-costa-un-algoritmo") assert.ok(text.includes('<Concept id="notazione-o">'), `${id}, ${locale}: the notation is not linked`);
    }
    assert.equal(en.rows.length, it.rows.length, id);
    assert.deepEqual(en.entries, it.entries, id);
  }
});

test("every formula of a lesson out has a name, and no two have the same", () => {
  const out = new Set(raw.lessons.filter(({ data }) => (data as { status: string }).status === "published").map(({ id }) => id));
  for (const locale of ["it", "en"]) {
    const names = new Map<string, string>();
    for (const { lesson, path, body } of raw.files) {
      if (!out.has(lesson) || path !== `${locale}.mdx`) continue;
      for (const [, attributes] of body.matchAll(/^<Formula\n([\s\S]*?)\n>/gm)) {
        const name = attributes.match(/^\s*name="([^"]+)"/m)?.[1];
        assert.ok(name, `${lesson}/${path}: a formula without a name\n${attributes}`);
        assert.equal(names.get(name), undefined, `"${name}" is in ${lesson} and in ${names.get(name)}`);
        names.set(name, lesson);
      }
    }
    assert.ok(names.size > 40, `${locale}: ${names.size}`);
  }
});
