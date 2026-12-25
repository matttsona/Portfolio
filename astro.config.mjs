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

// In development a page says how long a copy of it is good for: without it Firefox keeps the first one it was given, and
// shows it after the page has changed. (Long enough for the copy taken while the pointer is on a link. What Vite
// serves says its own.)
const freshPages = {
  name: 'fresh-pages',
  /** @param {import('vite').ViteDevServer} server */
  configureServer(server) {
    server.middlewares.use((_request, response, next) => {
      response.setHeader('Cache-Control', 'max-age=10, must-revalidate');
      next();
    });
  },
};

export default defineConfig({
  // Where the site is online. (A report on a lesson carries it when the page has no script to say where it is:
  // components/learn/Report.astro.)
  site: 'https://matttsona.vercel.app',
  devToolbar: { enabled: false },
  trailingSlash: 'ignore',
  redirects: { '/': '/home', '/en': '/home', '/curriculum': '/about' },
  vite: {
    plugins: [tailwindcss(), learnDemos(), freshPages],
    // What tests/unit/learn-build.test.ts makes and removes: it would restart the development server, or load the page
    // being read again.
    server: { watch: { ignored: ['**/tests/fixtures/learn/*-with-draft/**', '**/tests/fixtures/learn/*/dist/**'] } },
    // Small files go inside the styles, but for the old .woff: the browsers of today take the .woff2 beside
    // it, and it would only make every page's styles twice as heavy.
    build: { assetsInlineLimit: (file) => (file.endsWith('.woff') ? false : undefined) },
  },
  integrations: [mdx(), learnKitSample]
});