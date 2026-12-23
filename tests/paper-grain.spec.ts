import { test, expect, type Browser, type Page } from "@playwright/test";
import type { HarbourProbe } from "../src/scripts/hub/harbour/scene";
import { decodePng } from "./helpers/pixels";

// The page's paper has one grain, on the same pixels everywhere (spec 2026-12-22): under the harbour town
// where its paper is bare, whatever the view does, and where a star's wipe uncovers it, on to the story.

test.beforeEach(async ({ page, browserName }) => {
  // (See hub.spec.ts: a crash of Playwright's Windows WebKit.)
  if (browserName === "webkit") await page.addInitScript(() => { delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition; });
});

const HARBOUR = "[data-harbour]";
/** Its margin is whole device px at each density: emulated, Chromium lays the canvas on whole CSS px. */
const SIZE = { width: 800, height: 700 };
type Theme = "dark" | "light";
type Picture = ReturnType<typeof decodePng>;
const shot = async (page: Page): Promise<Picture> => decodePng(await page.screenshot());
const probe = <T, A>(page: Page, run: (p: HarbourProbe, arg: A) => T, arg: A): Promise<T> =>
  page.locator(HARBOUR).evaluate((root, [source, a]) => (0, eval)(`(${source})`)((root as HTMLElement).harbourProbe, a), [run.toString(), arg] as const) as Promise<T>;

async function openHome(browser: Browser, theme: Theme, size: { width: number; height: number }, dpr: number) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: dpr, reducedMotion: "no-preference" });
  await context.addInitScript((t) => {
    localStorage.setItem("portfolio-theme", t);
    // (See hub.spec.ts.)
    if (!("chrome" in window)) delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  }, theme);
  const page = await context.newPage();
  await page.goto("/home");
  await expect(page.locator(`${HARBOUR}[data-harbour-live]`)).toHaveCount(1);
  await expect.poll(() => probe(page, (p) => p.state().entrance.phase, null)).toMatch(/^(done|none)$/);
  if (await page.evaluate(() => document.documentElement.dataset.theme) !== theme) await page.locator("#theme-toggle").click();
  await expect.poll(() => probe(page, (p) => p.state().recolouring, null)).toBe(false);
  return page;
}

/** The scene still, and where its canvas is empty: a flag for every art pixel. */
async function bareOf(page: Page) {
  return page.locator("[data-harbour-canvas]").evaluate((element) => {
    const canvas = element as HTMLCanvasElement, box = canvas.getBoundingClientRect(), stage = canvas.parentElement!.getBoundingClientRect();
    const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
    let flags = "";
    for (let i = 3; i < data.length; i += 4) flags += data[i] ? "1" : "0";
    return { flags, cols: canvas.width, unit: box.width / canvas.width, left: box.left, top: box.top, stage: { left: stage.left, right: stage.right, top: stage.top, bottom: Math.min(stage.bottom, innerHeight) } };
  });
}

/** Only the paper of the page: everything on it hidden (nothing is laid out again). */
async function paperOnly(page: Page): Promise<Picture> {
  const style = await page.addStyleTag({ content: "main *, .passage { visibility: hidden !important; }" });
  const picture = await shot(page);
  await style.evaluate((element) => (element as Element).remove());
  return picture;
}

const at = ({ width, channels, data }: Picture, x: number, y: number) => {
  const i = (y * width + x) * channels;
  return (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
};

/** Compares two pictures where the canvas is bare: how many device pixels, how many with a speck of grain, how many differ. */
function compare(shown: Picture, paper: Picture, bare: Awaited<ReturnType<typeof bareOf>>, dpr: number, skip: { x: number; y: number; width: number; height: number }[]) {
  const tones = new Map<number, number>(), { stage } = bare;
  let pixels = 0, differ = 0, all = 0;
  for (let y = Math.ceil(stage.top * dpr) + 2; y < Math.floor(stage.bottom * dpr) - 2; y++) {
    for (let x = Math.ceil(stage.left * dpr) + 2; x < Math.floor(stage.right * dpr) - 2; x++) {
      const cx = (x + 0.5) / dpr, cy = (y + 0.5) / dpr;
      if (skip.some((b) => cx > b.x - 4 && cx < b.x + b.width + 4 && cy > b.y - 4 && cy < b.y + b.height + 4)) continue;
      all++;
      if (bare.flags[Math.floor((cy - bare.top) / bare.unit) * bare.cols + Math.floor((cx - bare.left) / bare.unit)] !== "0") continue;
      const tone = at(paper, x, y);
      pixels++;
      tones.set(tone, (tones.get(tone) ?? 0) + 1);
      if (at(shown, x, y) !== tone) differ++;
    }
  }
  const plain = Math.max(...tones.values());
  return { share: pixels / all, specks: (pixels - plain) / pixels, differ };
}

const overlays = (page: Page) => page.evaluate(() => [...document.querySelectorAll("[data-harbour-link], [data-harbour-pause]")].map((e) => {
  const boxes = [e, ...e.querySelectorAll("*")].map((x) => x.getBoundingClientRect()).filter((b) => b.width);
  if (!boxes.length) return { x: 0, y: 0, width: 0, height: 0 };
  const x = Math.min(...boxes.map((b) => b.left)), y = Math.min(...boxes.map((b) => b.top));
  return { x, y, width: Math.max(...boxes.map((b) => b.right)) - x, height: Math.max(...boxes.map((b) => b.bottom)) - y };
}));

for (const theme of ["dark", "light"] as const) for (const dpr of [1, 1.5, 2]) {
  test(`under the town the bare paper is the page's own, grain and all (${theme}, ${dpr}x)`, async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await openHome(browser, theme, SIZE, dpr);
    await page.locator("[data-harbour-pause]").click();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(700);
    const bare = await bareOf(page), shown = await shot(page), skip = await overlays(page), paper = await paperOnly(page);
    const { share, specks, differ } = compare(shown, paper, bare, dpr, skip);
    expect(share, "much of the sky and the sea is bare").toBeGreaterThan(0.3);
    expect(specks, "there is grain on it").toBeGreaterThan(0.01);
    expect(differ, "and it is the page's, on the same pixels, up to the scene's edges").toBe(0);
    await page.context().close();
  });

  test(`a star's wipe uncovers the story's own paper (${theme}, ${dpr}x)`, async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await openHome(browser, theme, SIZE, dpr);
    const hold = (share: number | null) => probe(page, (p, s) => p.holdOpening(s), share);
    await page.locator("[data-harbour-pause]").click(); // the waves
    await page.locator('a[data-harbour-link][data-id="ai"]').evaluate((link) => (link as HTMLElement).click());
    await hold(0.8);
    await page.waitForTimeout(400);
    const bare = await bareOf(page), midway = await shot(page), skip = await overlays(page);
    // The wipe over and the story not there yet: its page is kept back.
    let come = () => {};
    const held = new Promise<void>((done) => (come = done));
    await page.route("**/manifest/ai", async (route) => {
      await held;
      await route.continue();
    });
    // From the swap on, all that the story puts on its paper is left out: its first frame can be looked at.
    await page.evaluate(() => document.addEventListener("astro:after-swap", () => {
      document.head.append(Object.assign(document.createElement("style"), { textContent: "main *, .passage { visibility: hidden !important; }" }));
      requestAnimationFrame(() => document.documentElement.toggleAttribute("data-swapped", true));
    }, { once: true }));
    await hold(null);
    await expect.poll(() => bareOf(page).then(({ flags }) => flags.includes("1")), "the town is wiped out").toBe(false);
    const before = await shot(page), wiped = await bareOf(page), marks = await overlays(page);
    await expect(page, "still the home").toHaveURL(/\/home$/);
    come();
    await expect(page.locator("html[data-swapped]")).toHaveCount(1);
    const after = await shot(page);
    await expect(page).toHaveURL(/\/manifest\/ai$/);
    await page.waitForTimeout(2500); // at rest
    const paper = await paperOnly(page);
    for (const [when, picture, empty, over] of [
      ["half way", midway, bare, skip], ["with the wipe over", before, wiped, marks], ["at the swap", after, wiped, marks],
    ] as const) {
      const { share, specks, differ } = compare(picture, paper, empty, dpr, over);
      expect(share, when).toBeGreaterThan(0.3);
      expect(specks, when).toBeGreaterThan(0.01);
      expect(differ, `${when}: the grain where the story has it at rest`).toBe(0);
    }
    await page.context().close();
  });
}

test("the grain under the town stands still while the view pans", async ({ browser }) => {
  test.setTimeout(90_000);
  const page = await openHome(browser, "dark", { width: 390, height: 844 }, 2);
  await expect.poll(() => probe(page, (p) => p.state().cameraMoving, null), { timeout: 8000 }).toBe(false);
  const paper = await paperOnly(page);
  const seen: number[] = [];
  for (const dx of [0, -61, -97]) {
    if (dx) {
      const y = 330;
      await page.mouse.move(200, y);
      await page.mouse.down();
      await page.mouse.move(200 + dx / 2, y, { steps: 3 });
      await page.mouse.move(200 + dx, y, { steps: 3 });
      await page.mouse.up();
    }
    await page.mouse.move(5, 5);
    await expect.poll(() => probe(page, (p) => p.state().cameraMoving, null)).toBe(false);
    if (!dx) await page.locator("[data-harbour-pause]").click();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(700);
    seen.push(await probe(page, (p) => p.state().camera.x, null));
    const { share, specks, differ } = compare(await shot(page), paper, await bareOf(page), 2, await overlays(page));
    expect(share).toBeGreaterThan(0.2);
    expect(specks).toBeGreaterThan(0.01);
    expect(differ, `at ${seen.at(-1)}`).toBe(0);
  }
  expect(new Set(seen).size, "the view did move").toBeGreaterThan(1); // (one drag may end at the edge of the world)
  await page.context().close();
});
