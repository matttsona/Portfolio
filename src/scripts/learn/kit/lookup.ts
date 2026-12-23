// Where a demo's module is: the only place that knows. "<lesson>/<name>" → its loader. Each demo is a file of
// its own, fetched when a reader comes near it.
import type { AnyDemo } from "./demo";

type Loaders = Record<string, () => Promise<AnyDemo>>;

const lessons = import.meta.glob("/src/contents/learn/lessons/*/demos/*/index.ts", { import: "default" }) as Loaders;
// The kit's own sample page (test builds only, playwright.config.ts): a plain build drops these with the condition.
const samples: Loaders =
  import.meta.env.MODE === "test" ? (import.meta.glob("/tests/fixtures/learn-kit/lessons/*/demos/*/index.ts", { import: "default" }) as Loaders) : {};

export async function loadDemo(id: string): Promise<AnyDemo> {
  const [lesson, name] = id.split("/");
  const end = `/lessons/${lesson}/demos/${name}/index.ts`;
  const all = { ...lessons, ...samples };
  const path = Object.keys(all).find((key) => key.endsWith(end));
  if (!path) throw new Error(`No demo "${id}": expected …${end}`);
  return all[path]();
}
