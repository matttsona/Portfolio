import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { learnDemos } from "../../scripts/learn-demos.mjs";

const lessons = fileURLToPath(new URL("../../src/contents/learn/lessons", import.meta.url)).replaceAll("\\", "/");
const transform = learnDemos().transform as (code: string, id: string) => { code: string } | undefined;

test("a lesson's view.css holds inside that lesson only", () => {
  assert.equal(transform(".square { color: red }", `${lessons}/tipi-di-errore/view.css`)?.code, ':where([data-lesson="tipi-di-errore"]) {\n.square { color: red }\n}\n');
});

test("other styles are left as they are", () => {
  for (const id of [`${lessons}/fatti-e-regole/tables.css`, `${lessons}/../../../scripts/learn/kit/trees/view.css`, `${lessons}/x/demos/y/view.css`])
    assert.equal(transform(".square {}", id), undefined, id);
});
