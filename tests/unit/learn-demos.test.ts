// tests/unit/learn-demos.test.ts
// Which demos a build takes in (scripts/learn-demos.mjs).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { learnDemos } from "../../scripts/learn-demos.mjs";

const project = resolve(import.meta.dirname, "../..");
const lookup = resolve(project, "src/scripts/learn/kit/lookup.ts");

function globs(command: "build" | "serve", mode: string): string {
  const plugin = learnDemos(resolve(project, "tests/fixtures/learn/valid")) as unknown as {
    configResolved(config: { command: string; mode: string }): void;
    transform(code: string, id: string): { code: string } | undefined;
  };
  plugin.configResolved({ command, mode });
  assert.equal(plugin.transform("x", resolve(project, "src/scripts/app.ts")), undefined);
  assert.throws(() => plugin.transform("changed", lookup), /up to date/);
  return /lessons = import\.meta\.glob\((.*?), \{/.exec(plugin.transform(readFileSync(lookup, "utf-8"), lookup)!.code)![1];
}
/** The end of a build that never met the module of the lookup. */
function end(command: "build" | "serve", mode: string, environment: string, { met = false, error }: { met?: boolean; error?: Error } = {}): void {
  const plugin = learnDemos(resolve(project, "tests/fixtures/learn/valid")) as unknown as {
    configResolved(config: { command: string; mode: string }): void;
    transform(this: unknown, code: string, id: string): unknown;
    buildEnd(this: unknown, error?: Error): void;
  };
  const context = { environment: { name: environment } };
  plugin.configResolved({ command, mode });
  if (met) plugin.transform.call(context, readFileSync(lookup, "utf-8"), lookup);
  plugin.buildEnd.call(context, error);
}
test("a production build for the browser stops if the lookup is not where it was", () => {
  assert.throws(() => end("build", "production", "client"), /lookup\.ts was not in this build.*scripts\/learn-demos\.mjs/s);
  end("build", "production", "client", { met: true });
  // Nothing to keep out, or nothing sent to the browser, or already failing for a reason of its own.
  end("build", "test", "client");
  end("serve", "development", "client");
  end("build", "production", "prerender");
  end("build", "production", "client", { error: new Error("other") });
});
const at = (lesson: string) => `../../../../tests/fixtures/learn/valid/lessons/${lesson}/demos/*/index.ts`;

test("a production build takes the demos of published lessons only", () => {
  // Not "secret" (a draft), "tree" (planned) or "old" (retired).
  assert.equal(globs("build", "production"), JSON.stringify([at("kernel"), at("rule")]));
});

test("development and the test build take all", () => {
  assert.equal(globs("serve", "development"), JSON.stringify([at("*")]));
  assert.equal(globs("build", "test"), JSON.stringify([at("*")]));
});
