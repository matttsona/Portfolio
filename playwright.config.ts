import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testIgnore: "unit/**", // run by `npm run test:unit`
  fullyParallel: true,
  workers: 2,
  timeout: 45_000,
  expect: { timeout: 5_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:4322",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // The tests run on their own build: --mode test keeps the home harbour's probe and fixture hook
  // (scene.ts, marks.ts), which a plain `npm run build` drops. It goes to dist-test/ (git-ignored) and is
  // previewed from there, so dist/ only ever holds the production build.
  webServer: [{
    command: "npm run build -- --mode test --outDir dist-test && npm run preview -- --outDir dist-test --host 127.0.0.1 --port 4322 --ignore-lock",
    timeout: 240_000,
    url: "http://127.0.0.1:4322",
    reuseExistingServer: false,
  }, {
    // The course's pages over a fixture course (tests/learn.spec.ts), on the next port.
    command: "npm run astro -- build --root tests/fixtures/learn/pages --mode test && npm run astro -- preview --root tests/fixtures/learn/pages --host 127.0.0.1 --port 4323 --ignore-lock",
    timeout: 240_000,
    url: "http://127.0.0.1:4323/learn/ai",
    reuseExistingServer: false,
  }],
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile-chromium", use: { ...devices["Pixel 5"], viewport: { width: 320, height: 700 } } },
    // WebKit only: Playwright's Windows (WinCairo) WebKit build sometimes crashes the page when the hub
    // repaints just after a native view transition swap (load /home, go to /about, come back). Seen only in
    // Playwright on Windows; real Safari is still to be checked. Retries keep the suite usable until then.
    { name: "desktop-webkit", retries: 2, use: { ...devices["Desktop Safari"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile-webkit", retries: 2, use: { ...devices["iPhone 13"], viewport: { width: 390, height: 844 } } },
  ],
});
