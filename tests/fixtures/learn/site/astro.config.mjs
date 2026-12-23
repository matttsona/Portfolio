// A bare site around the real collections and the real query.ts. It has its own root, so that building a
// fixture never touches the .astro folder of the real site, which a running dev server is using.
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";

// ("@" as in the real site: a lesson's text may show the code of the kit.)
const src = fileURLToPath(new URL("../../../../src", import.meta.url));
export default defineConfig({ integrations: [mdx()], vite: { resolve: { alias: { "@": src } } } });
