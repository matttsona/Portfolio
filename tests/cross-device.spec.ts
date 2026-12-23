import { test, expect, type Page } from "@playwright/test";

// Cross-device checks (Task 7a, story assertions since Task 10, text visibility since Task 7b): nothing
// widens the page at any size, from load (the story's entrance included) to the end of the page; once
// the webfont is in, no box that clips cuts its text; the story is one screen from 640px tall, and on a
// landscape phone scrolls at most its line and link; its entrance never changes the story's scroll height.

declare global {
  interface Window {
    overflowProbe: { frames: number; doc: number; scroller: number };
  }
}

const SIZES = [
  [320, 568],
  [390, 844],
  [844, 390],
  [768, 1024],
  [1280, 800],
  [1920, 1080],
] as const;
const ROUTES = ["/home", "/manifest/ai", "/manifest/wetware", "/manifest/wetware/read", "/404"];
/** The story's entrance (the symbol composing, then the line and the link) is over well within this page time (ms). */
const INTRO_WINDOW = 3000;

/** Records, every frame from the first one, the widest the document and the page scroller have been past their boxes. */
function recordOverflow(page: Page) {
  return page.addInitScript(() => {
    window.overflowProbe = { frames: 0, doc: 0, scroller: 0 };
    const tick = () => {
      const probe = window.overflowProbe;
      probe.frames++;
      probe.doc = Math.max(probe.doc, document.documentElement.scrollWidth - innerWidth);
      const scroller = document.querySelector<HTMLElement>("[data-page-scroller]");
      if (scroller) probe.scroller = Math.max(probe.scroller, scroller.scrollWidth - scroller.clientWidth);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/**
 * Text cut by a box that clips it (overflow hidden or clip), once the webfont is in: the line boxes of
 * every visible run of letters (Range.getClientRects) must lie inside the client box of each clipping
 * ancestor, on the axis it clips. (Not scrollHeight against clientHeight: that also counts a canvas a
 * pixel larger than its stage, which is art, not text.) Visually hidden labels (in .sr-only, or in a
 * box 1px or less) and hidden runs are left out; scroll containers (auto, scroll) do not clip, they scroll.
 */
function cutText(page: Page) {
  return page.evaluate(() => {
    const cut = new Set<string>();
    const name = (el: Element) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${[...el.classList].map((c) => `.${c}`).join("")}`;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!/\p{L}/u.test(node.textContent ?? "")) continue;
      const parent = node.parentElement;
      if (!parent || !parent.getClientRects().length || getComputedStyle(parent).visibility === "hidden" || parent.closest(".sr-only")) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const lines = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
      if (!lines.length) continue;
      for (let box: Element | null = parent; box && box !== document.documentElement; box = box.parentElement) {
        const rect = box.getBoundingClientRect();
        if (rect.width <= 1 || rect.height <= 1) break; // a visually hidden label
        const style = getComputedStyle(box);
        const clipsX = style.overflowX === "hidden" || style.overflowX === "clip";
        const clipsY = style.overflowY === "hidden" || style.overflowY === "clip";
        if (!clipsX && !clipsY) continue;
        const left = rect.left + box.clientLeft, top = rect.top + box.clientTop;
        const right = left + box.clientWidth, bottom = top + box.clientHeight;
        for (const line of lines) {
          if (clipsX && (line.left < left - 0.5 || line.right > right + 0.5)) cut.add(`${name(box)} cuts "${node.textContent!.trim().slice(0, 24)}" across`);
          if (clipsY && (line.top < top - 0.5 || line.bottom > bottom + 0.5)) cut.add(`${name(box)} cuts "${node.textContent!.trim().slice(0, 24)}" down`);
        }
      }
    }
    return [...cut];
  });
}

for (const [width, height] of SIZES) {
  test(`no horizontal overflow and no cut text at ${width}x${height}, during the intro and down the page`, async ({ page }) => {
    test.slow(); // four routes, each watched through its opening and scrolled to its end
    await page.setViewportSize({ width, height });
    await recordOverflow(page);
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.locator("#theme-toggle")).toBeEnabled();
      await page.evaluate(() => document.fonts.ready);
      // Every frame of the opening, not only the settled page.
      await expect.poll(() => page.evaluate(() => performance.now()), { timeout: 10_000 }).toBeGreaterThan(INTRO_WINDOW);
      // Down the page: the journey's scenes and the cramped reveals transform as they pass.
      await page.evaluate(async () => {
        const scroller = document.querySelector<HTMLElement>("[data-page-scroller]");
        if (!scroller) return;
        const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const max = scroller.scrollHeight - scroller.clientHeight;
        for (const share of [0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1]) {
          scroller.scrollTop = max * share;
          await frame();
        }
      });
      const probe = await page.evaluate(() => window.overflowProbe);
      expect(probe.frames, `${route}: frames watched`).toBeGreaterThan(10);
      expect(probe.doc, `${route} ${width}x${height}: document wider than the viewport`).toBeLessThanOrEqual(0);
      expect(probe.scroller, `${route} ${width}x${height}: scroller wider than its box`).toBeLessThanOrEqual(0);
      // The final text, in the webfont, fully visible wherever a box clips.
      expect(await cutText(page), `${route} ${width}x${height}: text cut by a clipping box`).toEqual([]);
    }
  });
}

test("story scrolls at most its line and link on a landscape phone", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  for (const id of ["ai", "wetware"]) {
    await page.goto(`/manifest/${id}`);
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => {
      const scroller = document.querySelector<HTMLElement>("[data-page-scroller]")!;
      const area = document.querySelector("[data-symbol-area]")!.getBoundingClientRect();
      return { overflow: scroller.scrollHeight - scroller.clientHeight, foot: document.querySelector("[data-story-foot]")!.getBoundingClientRect().height, area: area.height };
    });
    // The symbol keeps ~160px (spec: short screens scroll a little); no pin, no stage.
    expect(m.area, id).toBeGreaterThanOrEqual(159);
    expect(m.overflow, id).toBeLessThanOrEqual(m.foot);
    await expect(page.locator(".pin-spacer"), id).toHaveCount(0);
  }
});

test("the story's entrance never changes its scroll height", async ({ page }) => {
  // The symbol composes and the line and the link rise in: none of it may resize the page meanwhile.
  for (const [width, height] of [[390, 844], [844, 390]] as const) {
    await page.setViewportSize({ width, height });
    for (const id of ["ai", "wetware"]) {
      await page.goto(`/manifest/${id}`);
      await page.evaluate(() => document.fonts.ready);
      const heights = await page.evaluate(async () => {
        const scroller = document.querySelector<HTMLElement>("[data-page-scroller]")!;
        const seen = new Set([scroller.scrollHeight]);
        const end = performance.now() + 3000;
        while (performance.now() < end) {
          await new Promise((done) => requestAnimationFrame(done));
          seen.add(scroller.scrollHeight);
        }
        return [...seen];
      });
      expect(heights, `${id} ${width}x${height}: scroll heights seen during the entrance`).toHaveLength(1);
    }
  }
});
