// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

import mdx from '@astrojs/mdx';
import { learnDemos } from './scripts/learn-demos.mjs';

// The demo kit's sample pages (tests/learn-kit.spec.ts) are routes of the test build only: `--mode test`.
// (Astro gives its integrations no mode.)
const isTest = /--mode[= ]test\b/.test(process.argv.join(' '));
const learnKitSample = {
  name: 'learn-kit-sample',
  hooks: {
    /** @param {{ injectRoute: (route: { pattern: string, entrypoint: string }) => void }} setup */
    'astro:config:setup': ({ injectRoute }) => {
      if (!isTest) return;
      injectRoute({ pattern: '/test/learn-kit', entrypoint: './tests/fixtures/learn-kit/page.astro' });
      injectRoute({ pattern: '/test/learn-kit-edges', entrypoint: './tests/fixtures/learn-kit/edges.astro' });
    },
  },
};

export default defineConfig({
  devToolbar: { enabled: false },
  trailingSlash: 'ignore',
  redirects: { '/': '/home', '/en': '/home', '/curriculum': '/about' },
  vite: {
    plugins: [tailwindcss(), learnDemos()],
    // Small files go inside the styles, but for the old .woff: the browsers of today take the .woff2 beside
    // it, and it would only make every page's styles twice as heavy.
    build: { assetsInlineLimit: (file) => (file.endsWith('.woff') ? false : undefined) },
  },
  integrations: [mdx(), learnKitSample]
});