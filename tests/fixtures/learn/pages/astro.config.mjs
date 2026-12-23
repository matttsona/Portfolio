// The course's real pages over a fixture course (../course), for tests/learn.spec.ts: several courses, prerequisites,
// "used by", evolution, moved and retired lessons, without inventing any in the real one. Its own root, so that the
// real site's .astro folder, which a running dev server uses, is not touched.
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";
import { fileURLToPath } from "node:url";
import { learnDemos } from "../../../../scripts/learn-demos.mjs";

// (Or the folder a test names: tests/unit/learn-build.test.ts.)
process.env.LEARN_CONTENT ??= fileURLToPath(new URL("../course", import.meta.url));

export default defineConfig({
  devToolbar: { enabled: false },
  vite: { plugins: [tailwindcss(), learnDemos()] },
  integrations: [mdx()],
});
