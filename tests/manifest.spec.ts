import { test, expect, type Locator, type Page } from "@playwright/test";
import { distance, isPaper, paintedColumn, paintedRow, parseRgb } from "./helpers/pixels";
import { readFileSync, readdirSync } from "node:fs";

/** Chapters written in English for a manifesto, counted the way query.ts does: one .mdx file per chapter. */
const writtenChapters = (id: string) => readdirSync(new URL(`../src/contents/manifest/${id}/en/`, import.meta.url)).filter((file) => file.endsWith(".mdx")).length;

test("read page lists every written chapter in canonical order", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  const numbers = await page.locator("[data-chapter-n]").evaluateAll((els) => els.map((el) => el.getAttribute("data-chapter-n")));
  expect(numbers).toEqual(Array.from({ length: 19 }, (_, i) => String(i + 1)));

  await page.goto("/manifest/wetware/read");
  await expect(page.locator('[data-chapter-n][data-written="true"]')).toHaveCount(writtenChapters("wetware"));
});

test("AI chapters are all written", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  const written = await page.locator("[data-chapter-n]").evaluateAll((els) => els.map((el) => el.hasAttribute("data-written") && el.getAttribute("data-written")));
  expect(written).toEqual(Array.from({ length: 19 }, () => "true"));
});

test("no duplicate ids on read page", async ({ page }) => {
  for (const id of ["ai", "wetware"]) {
    await page.goto(`/manifest/${id}/read`);
    const ids = await page.evaluate(() => Array.from(document.querySelectorAll("[id]"), (el) => el.id));
    expect(new Set(ids).size, `duplicates in ${id}`).toBe(ids.length);
  }
});

test("chapter anchors land on the chapter", async ({ page }) => {
  const source = readFileSync(new URL("../src/contents/manifest/ai/it/10-biotech-and-androids.mdx", import.meta.url), "utf8");
  const title = source.match(/^title:\s*"(.*)"\s*$/m)![1];
  await page.goto("/manifest/ai/read#10");
  await expect(page.locator('[id="10"]')).toBeInViewport();
  await expect(page.locator('section[data-chapter-n="10"] h2[data-locale="it"]')).toHaveText(title);
});

test("read-n alias redirects to the anchor", async ({ page }) => {
  await page.goto("/manifest/ai/read-10");
  await expect(page).toHaveURL(/\/manifest\/ai\/read#10$/);
});

test("only one language visible", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator('[data-locale="it"]:visible')).toHaveCount(0);
  await expect(page.locator('section[data-chapter-n="1"] h2[data-locale="en"]')).toBeVisible();
});

test("two quick language switches leave native scroll anchoring as it was", async ({ page }) => {
  await page.goto("/manifest/ai/read#12");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  const anchoring = () => page.evaluate(() => document.querySelector<HTMLElement>("[data-page-scroller]")!.style.overflowAnchor);
  expect(await anchoring()).toBe("");
  // Both in one task: the second switch starts before the first restores anything.
  await page.evaluate(() => {
    const control = document.querySelector<HTMLElement>(".language-control")!;
    control.click();
    control.click();
  });
  await expect(page.locator("html")).toHaveAttribute("lang", "it");
  await expect.poll(anchoring).toBe("");
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  expect(await anchoring()).toBe("");
});

test("language switch keeps scroll on read page", async ({ page }) => {
  await page.goto("/manifest/ai/read#12");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await expect(page.locator('[id="12"]')).toBeInViewport();
  // The languages differ in length, so scrollY legitimately moves by the height difference of the
  // chapters above; what must hold is that the chapter stays where the reader had it.
  const top = () => page.evaluate(() => document.getElementById("12")!.getBoundingClientRect().top);
  const before = await top();
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(Math.abs((await top()) - before)).toBeLessThan(2);
  await expect(page.locator('[id="12"]')).toBeInViewport();
});

test("no-JS read page shows Italian", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  try {
    await page.goto(`${baseURL}/manifest/ai/read`);
    await expect(page.locator('section[data-chapter-n="1"] h2[data-locale="it"]')).toBeVisible();
    await expect(page.locator('section[data-chapter-n="1"] h2[data-locale="en"]')).toBeHidden();
  } finally {
    await context.close();
  }
});

test("ABOUT from a scrolled read page keeps the navbar right column", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.evaluate(() => document.querySelector("[data-page-scroller]")!.scrollTo(0, 2000));
  const boxes = () =>
    page.evaluate(() =>
      [".contact-control", "#nav-about"].map((s) => {
        const r = document.querySelector(s)!.getBoundingClientRect();
        return { s, x: r.x, w: r.width };
      }),
    );
  const before = await boxes();
  await page.locator("#nav-about").click();
  await expect(page.locator(".about-panel")).toBeVisible();
  await page.waitForTimeout(1200);
  expect(await boxes()).toEqual(before);
});

test("landmark labels are Italian by default", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("nav.toc")).toHaveAttribute("aria-label", "Indice");
  await expect(page.locator("section.references")).toHaveAttribute("aria-label", "Riferimenti");
});

test("content never passes under the navbar", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  for (const where of [0, 0.5, 1]) {
    const m = await page.evaluate((where) => {
      const scroller = document.querySelector("[data-page-scroller]")!;
      scroller.scrollTop = (scroller.scrollHeight - scroller.clientHeight) * where;
      return {
        top: scroller.getBoundingClientRect().top,
        navBottom: document.querySelector(".navbar-grid")!.getBoundingClientRect().bottom,
        docHeight: document.documentElement.scrollHeight,
        inner: innerHeight,
        scrolled: scroller.scrollTop,
      };
    }, where);
    expect(m.top).toBeGreaterThanOrEqual(m.navBottom - 1);
    expect(m.docHeight).toBeLessThanOrEqual(m.inner + 1);
    if (where > 0) expect(m.scrolled).toBeGreaterThan(0);
  }
});

test("keyboard scrolls the reading container", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.keyboard.press("PageDown");
  await expect.poll(() => page.evaluate(() => document.querySelector("[data-page-scroller]")!.scrollTop)).toBeGreaterThan(0);
});

test("reading layout is wide and readable", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.evaluate(() => document.fonts.ready);
  const m = await page.evaluate(() => {
    const grid = document.querySelector(".navbar-grid")!.getBoundingClientRect();
    const scroller = document.querySelector("[data-page-scroller]")!;
    const visible = Array.from(document.querySelectorAll<HTMLElement>('section[data-chapter-n="1"] .body p')).find((el) => el.offsetParent !== null)!;
    const style = getComputedStyle(visible);
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font = `${style.fontSize} ${style.fontFamily}`;
    return {
      columnWidth: scroller.getBoundingClientRect().width,
      gridWidth: grid.width,
      fontSize: parseFloat(style.fontSize),
      paragraphWidth: visible.getBoundingClientRect().width,
      zero: ctx.measureText("0").width,
      overflow: document.documentElement.scrollWidth > innerWidth + 1 || scroller.scrollWidth > scroller.clientWidth + 1,
    };
  });
  expect(m.columnWidth).toBeGreaterThanOrEqual(0.85 * m.gridWidth);
  expect(m.fontSize).toBeGreaterThanOrEqual(17);
  expect(m.overflow).toBe(false);
});

test("read text spans the container", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.startsWith("mobile"), "Desktop widths only");
  for (const width of [1100, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/manifest/ai/read");
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    const m = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const grid = box(".navbar-grid");
      const toc = box("nav.toc");
      const text = box(".reading .text");
      const head = box(".reading .head");
      const para = Array.from(document.querySelectorAll<HTMLElement>('section[data-chapter-n="1"] .body p')).find((el) => el.offsetParent !== null)!;
      const root = getComputedStyle(document.querySelector(".reading")!);
      return {
        gridRight: grid.right,
        gridLeft: grid.left,
        tocLeft: toc.left,
        tocRight: toc.right,
        separator: getComputedStyle(document.querySelector("nav.toc")!).borderRightWidth,
        textLeft: text.left,
        textRight: text.right,
        headRight: head.right,
        paraRight: para.getBoundingClientRect().right,
        paraWidth: para.getBoundingClientRect().width,
        padStart: parseFloat(root.paddingLeft),
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
      };
    });
    const label = `${width}px`;
    expect(m.separator, label).toBe("1px");
    expect(m.tocLeft, label).toBeLessThan(m.textLeft);
    // The text column ends exactly at the container's right padding: the plain padding (3vw, 16-48px),
    // or the lane kept for the back-to-top button (8px off the mouse's 16px rail reach, 12px clear of
    // the text; icon-only 44px below 1600px, labelled 9.5rem from there) and for the rail readout's
    // counter (12px off the rail's edge, 72px, 8px clear), whichever is wider.
    const lane = Math.max(Math.min(48, Math.max(16, 0.03 * width)), 16 + 8 + (width >= 1600 ? 152 : 44) + 12, 12 + 72 + 8);
    expect(Math.abs(m.gridRight - m.textRight - lane), `${label}: text ends ${m.gridRight - m.textRight}px from the grid, lane ${lane}px`).toBeLessThanOrEqual(1);
    expect(Math.abs(m.gridRight - m.headRight - lane), `${label}: head`).toBeLessThanOrEqual(1);
    // Paragraphs fill the column (no 70ch measure).
    expect(m.paraWidth, label).toBeGreaterThanOrEqual(0.95 * (m.textRight - m.textLeft));
    expect(m.overflow, label).toBe(false);
  }
});

test("story links to its read page, which leads back to the harbour, not to the story", async ({ page }) => {
  for (const id of ["ai", "wetware"]) {
    await page.goto(`/manifest/${id}`);
    await expect(page.locator(`a[data-read-cta][href="/manifest/${id}/read"]`)).toHaveCount(1);
  }
  await page.goto("/manifest/ai/read");
  await expect(page.locator('main a[href="/manifest/ai"]')).toHaveCount(0);
  await expect(page.locator('main a.page-button[href="/home"]')).toHaveCount(1);
});

test("story fits inside the container under the navbar", async ({ page }) => {
  await page.goto("/manifest/ai");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  const m = await page.evaluate(() => {
    const s = document.querySelector("[data-page-scroller]")!;
    return { top: s.getBoundingClientRect().top, nav: document.querySelector(".navbar-grid")!.getBoundingClientRect().bottom, doc: document.documentElement.scrollHeight, inner: innerHeight, overflow: s.scrollHeight - s.clientHeight, bg: getComputedStyle(s).backgroundColor };
  });
  expect(m.top).toBeGreaterThanOrEqual(m.nav - 1);
  expect(m.doc).toBeLessThanOrEqual(m.inner + 1);
  expect(m.overflow).toBeLessThanOrEqual(1);
  expect(m.bg).toBe("rgba(0, 0, 0, 0)");
});

test("reading column reuses the grid lines: every edge is exactly one 1px line", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.startsWith("mobile"), "Desktop widths only");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.waitForTimeout(500);
    const m = await page.evaluate(() => {
      const probe = document.createElement("i");
      probe.style.color = "var(--line)";
      document.body.append(probe);
      const line = getComputedStyle(probe).color;
      probe.remove();
      const nav = document.querySelector(".navbar-grid")!.getBoundingClientRect();
      return { line, navBottom: nav.bottom, left: nav.left, right: nav.right, width: innerWidth };
    });
    const line = parseRgb(m.line);
    const isLine = (c: readonly [number, number, number]) => distance(c, line) < 12;
    const lines = (colors: readonly (readonly [number, number, number])[]) => colors.map(isLine);
    // Top edge: under ABOUT, the centre and CONTACT.
    for (const x of [m.left + 80, m.width / 2, m.right - 80].map(Math.round)) {
      // One 1x12 capture instead of twelve 1x1 ones (WebKit screenshots are slow enough to time out).
      const column = lines(await paintedColumn(page, x, m.navBottom - 6, m.navBottom + 6));
      const painted = column.flatMap((on, i) => (on ? [i] : []));
      expect(painted, `${theme} top edge at x=${Math.round(x)}`).toEqual([5]);
    }
    // Left and right edges at mid-height.
    for (const edge of [m.left, m.right - 1].map(Math.floor)) {
      const row = lines(await paintedRow(page, 400, edge - 4, edge + 5));
      expect(row.filter(Boolean).length, `${theme} vertical edge at x=${Math.round(edge)}`).toBe(1);
    }
  }
});

test("TOC scrolls on its own on desktop", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.startsWith("mobile"), "The sticky TOC needs the two-column layout");
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  const m = await page.evaluate(() => {
    const scroller = document.querySelector("[data-page-scroller]")!;
    const toc = document.querySelector<HTMLElement>("nav.toc")!;
    scroller.scrollTop = 600; // the TOC is now stuck to the top of the scroller
    const before = scroller.scrollTop;
    const scrollable = toc.scrollHeight > toc.clientHeight;
    toc.scrollTop = 300;
    return {
      scrollable,
      tocMoved: toc.scrollTop,
      scrollerBefore: before,
      scrollerAfter: scroller.scrollTop,
      tocHeight: toc.clientHeight,
      scrollerHeight: scroller.clientHeight,
      overscroll: getComputedStyle(toc).overscrollBehaviorY,
      scrollbarWidth: getComputedStyle(toc).scrollbarWidth ?? "none",
    };
  });
  expect(m.scrollable).toBe(true);
  expect(m.tocMoved).toBeGreaterThan(0);
  expect(m.scrollerAfter).toBe(m.scrollerBefore);
  expect(m.tocHeight).toBeLessThanOrEqual(m.scrollerHeight);
  expect(m.tocHeight).toBeGreaterThan(m.scrollerHeight - 70);
  if (m.overscroll !== undefined) expect(m.overscroll).toBe("contain"); // not exposed by every WebKit
  expect(m.scrollbarWidth).toBe("none");
});

// ---------------------------------------------------------------------------
// The reading reveal (inside the page scroller): its own tests are in reading-reveal.spec.ts.
// ---------------------------------------------------------------------------

const opacityOf = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).opacity);

/** Scrolls so the block's top sits half a scroller height below the visible area (approaching, not in view). */
async function bringBelowView(locator: Locator): Promise<void> {
  await locator.evaluate((el) => {
    const scroller = document.querySelector<HTMLElement>("[data-page-scroller]")!;
    const box = scroller.getBoundingClientRect();
    scroller.scrollTop += el.getBoundingClientRect().top - box.bottom - box.height / 2;
  });
}

/** The reveal blocks of the reading page, as reading-reveal.ts lists them. */
const READ_BLOCKS = [
  "[data-chapter-n] > :not(.body, h2)",
  "[data-chapter-n] > .body > :not(h3, h4)",
  ".references li",
  ".about > :not(h2, h3)",
].join(", ");
/** Below this share of the scroller's height, from its bottom edge, a block may still be coming in (reading-reveal.ts). */
const REVEAL_BAND = 0.2;
/** toc-tracker.ts READ_LINE: a chapter is current once its top crosses this share of the scroller's height. */
const READ_LINE = 0.25;

/**
 * At the top of the reading page, is chapter 1 still below the read line? With no button above the
 * title (Task 16), a wide screen shows chapter 1 already past the line: it is the current chapter.
 */
const firstChapterBelowLine = (page: Page) =>
  page.evaluate((line) => {
    const view = document.querySelector("[data-page-scroller]")!.getBoundingClientRect();
    return document.getElementById("1")!.getBoundingClientRect().top - view.top > view.height * line;
  }, READ_LINE);

/** Puts the block's top `share` of the scroller's height above the scroller's bottom edge. */
async function placeAboveBottom(locator: Locator, share: number): Promise<void> {
  await locator.evaluate((el, share) => {
    const scroller = document.querySelector<HTMLElement>("[data-page-scroller]")!;
    const box = scroller.getBoundingClientRect();
    scroller.scrollTop += el.getBoundingClientRect().top - (box.bottom - box.height * share);
  }, share);
}

/** Two animation frames: what follows the scroll position is up to date, without any time-based wait. */
const nextFrames = (page: Page) =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

test("leaving a scrolled read page swaps cleanly", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.evaluate(() => {
    const s = document.querySelector("[data-page-scroller]")!;
    s.scrollTop = (s.scrollHeight - s.clientHeight) / 2;
  });
  await page.waitForTimeout(700);
  await page.locator(".nav-home").click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator("[data-reading]")).toHaveCount(0);
  await expect(page.locator(".navbar")).toBeVisible();
  expect(errors).toEqual([]);
});

test("anchored read load shows target", async ({ page }) => {
  for (const url of ["/manifest/ai/read#10", "/manifest/ai/read-10"]) {
    await page.goto(url);
    await expect(page).toHaveURL(/\/manifest\/ai\/read#10$/);
    const heading = page.locator('section[data-chapter-n="10"] h2[data-locale="it"]');
    const firstParagraph = page.locator('section[data-chapter-n="10"] .body[data-locale="it"] > p').first();
    await expect(heading).toHaveCSS("opacity", "1", { timeout: 600 });
    await expect(heading).toBeInViewport();
    // Still visible once the reveal has classified the page: nothing hides the landing point later.
    await page.waitForTimeout(700);
    expect(await opacityOf(heading)).toBe("1");
    // The first paragraph is full unless it sits in the reveal band at the bottom edge (narrow screens),
    // where it is as far revealed as its position says, never hidden; or below the view altogether (a
    // phone, where the heading and the summary fill the view), still to come like any later block.
    const paragraph = await firstParagraph.evaluate((el, band) => {
      const box = document.querySelector("[data-page-scroller]")!.getBoundingClientRect();
      const top = el.getBoundingClientRect().top;
      return { below: top >= box.bottom - 1, inBand: top > box.bottom - box.height * band, opacity: getComputedStyle(el).opacity };
    }, REVEAL_BAND);
    if (paragraph.below) continue;
    if (paragraph.inBand) expect(parseFloat(paragraph.opacity)).toBeGreaterThan(0);
    else expect(paragraph.opacity).toBe("1");
  }
});

test("reduced motion read page fully visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.waitForTimeout(300);
  const hidden = await page.evaluate(
    () => Array.from(document.querySelectorAll("[data-reading] *")).filter((el) => getComputedStyle(el).opacity !== "1").length,
  );
  expect(hidden).toBe(0);
});

test("read reveal keeps the newly shown language visible after a switch", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  // (A paragraph: the titles have their own reveal, smooth-scroll.spec.ts.)
  const far = page.locator('section[data-chapter-n="15"] .body[data-locale="en"] > p').first();
  await page.locator('section[data-chapter-n="5"]').evaluate((el) => el.scrollIntoView());
  /** Blocks in view, above the reveal band at the bottom edge, that are not fully visible. */
  const hiddenInView = () =>
    page.evaluate((band) => {
      const box = document.querySelector("[data-page-scroller]")!.getBoundingClientRect();
      return Array.from(document.querySelectorAll("[data-chapter-n] > *, [data-chapter-n] > .body > *")).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.height > 0 && r.bottom > box.top && r.top < box.bottom - box.height * band && (getComputedStyle(el).opacity !== "1" || getComputedStyle(el).clipPath !== "none");
      }).length;
    }, REVEAL_BAND);
  // Scrolled in normally: everything above the reveal band has revealed.
  await expect.poll(hiddenInView).toBe(0);
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  // Switched: the newly shown language is visible everywhere above the band, at once.
  await expect.poll(hiddenInView, { timeout: 300 }).toBe(0);
  // Further down, the English text still reveals on enter.
  await bringBelowView(far);
  await expect.poll(async () => parseFloat(await opacityOf(far))).toBeLessThan(1);
  await placeAboveBottom(far, REVEAL_BAND + 0.05);
  await expect.poll(() => opacityOf(far)).toBe("1");
  await expect(far).toHaveCSS("clip-path", "none");
});

// ---------------------------------------------------------------------------
// Custom scrollbar (scroll-rail.ts) and current-chapter TOC (toc-tracker.ts).
// ---------------------------------------------------------------------------

const thumbOf = (page: Page) => page.locator("[data-scroll-rail] .scroll-rail__thumb");
const scrollTopOf = (page: Page) => page.evaluate(() => document.querySelector("[data-page-scroller]")!.scrollTop);
const thumbBox = async (page: Page) => (await thumbOf(page).boundingBox())!;
/** Puts chapter n's top at the scroller's top edge. */
const scrollToChapter = (page: Page, n: number) =>
  page.evaluate((id) => {
    const s = document.querySelector("[data-page-scroller]")!;
    s.scrollTop += document.getElementById(id)!.getBoundingClientRect().top - s.getBoundingClientRect().top;
  }, String(n));

test("custom rail replaces native scrollbar", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await expect(page.locator("[data-scroll-rail]")).toBeVisible();
  await expect(page.locator("[data-scroll-rail]")).toHaveAttribute("aria-hidden", "true");
  const m = await page.evaluate(() => {
    const s = document.querySelector<HTMLElement>("[data-page-scroller]")!;
    return { width: getComputedStyle(s).scrollbarWidth, offset: s.offsetWidth - s.clientWidth };
  });
  expect(m.width).toBe("none");
  expect(m.offset).toBe(0);
  // One rail per scroller, also after a client navigation back and forth.
  // The reading page links to the story no more: follow a link to it as the harbour's star would.
  await page.evaluate(() => {
    const link = Object.assign(document.createElement("a"), { href: "/manifest/ai" });
    document.body.append(link);
    link.click();
    link.remove();
  });
  await expect(page).toHaveURL(/\/manifest\/ai$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/read$/);
  await expect(page.locator("[data-scroll-rail]")).toHaveCount(1);
});

test("rail thumb follows scroll", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("[data-scroll-rail]")).toBeVisible();
  const rail = (await page.locator("[data-scroll-rail]").boundingBox())!;
  const top = await thumbBox(page);
  expect(top.height).toBeGreaterThanOrEqual(47.5);
  expect(top.y).toBeLessThan(rail.y + 2);
  await page.evaluate(() => {
    const s = document.querySelector("[data-page-scroller]")!;
    s.scrollTop = s.scrollHeight;
  });
  await expect
    .poll(async () => {
      const box = await thumbBox(page);
      return Math.abs(box.y + box.height - (rail.y + rail.height));
    })
    .toBeLessThan(2);
  expect((await thumbBox(page)).y).toBeGreaterThan(top.y);
});

test("drag thumb scrolls content", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.startsWith("mobile"), "Mouse drag");
  await page.goto("/manifest/ai/read");
  await expect(page.locator("[data-scroll-rail]")).toBeVisible();
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  const box = await thumbBox(page);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 200, { steps: 8 });
  await expect(page.locator("[data-scroll-rail]")).toHaveAttribute("data-dragging", "");
  await page.mouse.up();
  await expect(page.locator("[data-scroll-rail]")).not.toHaveAttribute("data-dragging", "");
  expect(await scrollTopOf(page)).toBeGreaterThan(1000);
  // A drag is a jump: the text now in view (above the reveal band) must be visible, not waiting for a reveal.
  await expect
    .poll(() =>
      page.evaluate((band) => {
        const view = document.querySelector("[data-page-scroller]")!.getBoundingClientRect();
        const blocks = Array.from(document.querySelectorAll<HTMLElement>("[data-chapter-n] > .body > *")).filter((el) => {
          const r = el.getBoundingClientRect();
          return r.height > 0 && r.bottom > view.top && r.top < view.bottom - view.height * band;
        });
        return blocks.length > 0 ? blocks.filter((el) => getComputedStyle(el).opacity !== "1" || getComputedStyle(el).clipPath !== "none").length : -1;
      }, REVEAL_BAND),
    )
    .toBe(0);
});

test("click track pages", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.startsWith("mobile"), "Mouse click");
  await page.goto("/manifest/ai/read");
  await expect(page.locator("[data-scroll-rail]")).toBeVisible();
  const rail = (await page.locator("[data-scroll-rail]").boundingBox())!;
  const x = rail.x + rail.width - 2;
  await page.mouse.click(x, rail.y + rail.height - 20);
  await expect.poll(() => scrollTopOf(page)).toBeGreaterThan(300);
  // Above the thumb (once it has left the top) the track pages back up.
  await page.evaluate(() => {
    const s = document.querySelector("[data-page-scroller]")!;
    s.scrollTop = s.scrollHeight / 2;
  });
  const middle = await scrollTopOf(page);
  await page.mouse.click(x, rail.y + 10);
  await expect.poll(() => scrollTopOf(page)).toBeLessThan(middle);
});

test("rail hidden without overflow", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  const rail = page.locator("[data-scroll-rail]");
  await expect(rail).toBeVisible();
  const setChildren = (display: string) =>
    page.evaluate((value) => {
      for (const child of document.querySelector<HTMLElement>("[data-page-scroller]")!.children) (child as HTMLElement).style.display = value;
    }, display);
  await setChildren("none");
  await expect(rail).toBeHidden();
  await setChildren("");
  await expect(rail).toBeVisible();
});

test("story page needs no rail", async ({ page }) => {
  // One screen: nothing to scroll, so the rail stays hidden.
  await page.goto("/manifest/ai");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await expect(page.locator("[data-scroll-rail]")).toBeHidden();
});

test("rail hides under the open About panel", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await expect(page.locator("[data-scroll-rail]")).toBeVisible();
  await page.locator('[aria-controls="about-panel"]').click();
  await expect(page.locator("[data-scroll-rail]")).toBeHidden();
});

test("rail track sits on the right grid line", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("[data-scroll-rail]")).toBeVisible();
  const m = await page.evaluate(() => {
    const track = document.querySelector(".scroll-rail__track")!.getBoundingClientRect();
    const nav = document.querySelector(".navbar-grid")!.getBoundingClientRect();
    return { right: track.right, width: track.width, navRight: nav.right };
  });
  expect(m.width).toBe(1);
  expect(Math.abs(m.right - m.navRight)).toBeLessThanOrEqual(1);
});

test("toc marks current chapter", async ({ page }, testInfo) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.evaluate(() => document.fonts.ready);
  // Before the first chapter nothing is current; where chapter 1 already starts above the line, it is.
  if (await firstChapterBelowLine(page)) await expect(page.locator('nav.toc [aria-current="true"]')).toHaveCount(0);
  else await expect(page.locator('nav.toc [aria-current="true"]')).toHaveAttribute("href", "#1");
  await scrollToChapter(page, 12);
  const link = page.locator('nav.toc a[href="#12"]');
  await expect(link).toHaveAttribute("aria-current", "true");
  await expect(page.locator('nav.toc [aria-current="true"]')).toHaveCount(1);
  if (!testInfo.project.name.startsWith("mobile")) {
    const inside = await link.evaluate((el) => {
      const toc = el.closest("nav.toc")!.getBoundingClientRect(), item = el.getBoundingClientRect();
      return item.top >= toc.top && item.bottom <= toc.bottom;
    });
    expect(inside).toBe(true);
  }
  await scrollToChapter(page, 13);
  await expect(page.locator('nav.toc a[href="#13"]')).toHaveAttribute("aria-current", "true");
  await expect(link).not.toHaveAttribute("aria-current", "true");
});

test("toc scroll does not move content", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.startsWith("mobile"), "The sticky TOC needs the two-column layout");
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await scrollToChapter(page, 17);
  await expect(page.locator('nav.toc a[href="#17"]')).toHaveAttribute("aria-current", "true");
  const top = await scrollTopOf(page);
  await page.waitForTimeout(300);
  expect(await scrollTopOf(page)).toBe(top);
  expect(await page.locator("nav.toc").evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
});

/** Touch gesture through CDP (Chromium only): one finger from (x, y0) to (x, y1). */
async function touchDrag(page: Page, x: number, y0: number, y1: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", y: number) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  await send("touchStart", y0);
  for (let i = 1; i <= 10; i++) await send("touchMove", y0 + ((y1 - y0) * i) / 10);
  await send("touchEnd", y1);
  await cdp.detach();
}

test("touch: the strip beside the thumb never captures the page", async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("mobile"), "Touch devices");
  await page.goto("/manifest/ai/read");
  await expect(page.locator("[data-scroll-rail]")).toBeVisible();
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  const m = await page.evaluate(() => {
    const scroller = document.querySelector("[data-page-scroller]")!.getBoundingClientRect();
    const rail = document.querySelector("[data-scroll-rail]")!;
    const thumb = document.querySelector(".scroll-rail__thumb")!.getBoundingClientRect();
    const x = scroller.right - 10;
    // Sample well below the thumb (at the top of a long page it is a small block).
    const y = Math.min(scroller.bottom - 20, thumb.bottom + 150);
    const hit = document.elementFromPoint(x, y);
    return { x, y, onRail: !!hit && (hit === rail || rail.contains(hit)) };
  });
  expect(m.onRail).toBe(false);
  expect(await page.locator(".scroll-rail__thumb").evaluate((el) => getComputedStyle(el).touchAction)).toBe("none");
  expect(await page.locator("[data-scroll-rail]").evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
});

test("touch: swipe from the right edge scrolls the page", async ({ page, browserName }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("mobile") || browserName !== "chromium", "CDP touch, Chromium only");
  await page.goto("/manifest/ai/read");
  await expect(page.locator("[data-scroll-rail]")).toBeVisible();
  const right = await page.evaluate(() => document.querySelector("[data-page-scroller]")!.getBoundingClientRect().right);
  const before = await scrollTopOf(page);
  await touchDrag(page, right - 10, 600, 250);
  await expect.poll(() => scrollTopOf(page)).toBeGreaterThan(before + 100);
});

test("touch: tapping a TOC row near the right edge opens that chapter", async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("mobile"), "Touch devices");
  await page.goto("/manifest/ai/read");
  await expect(page.locator("[data-scroll-rail]")).toBeVisible();
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  const link = page.locator('nav.toc a[href="#3"]');
  await link.evaluate((el) => {
    const s = document.querySelector("[data-page-scroller]")!;
    s.scrollTop += el.getBoundingClientRect().top - s.getBoundingClientRect().top - 120;
  });
  const box = (await link.boundingBox())!;
  const rail = (await page.locator("[data-scroll-rail]").boundingBox())!;
  await page.touchscreen.tap(rail.x + rail.width - 10, box.y + box.height / 2);
  await expect(page).toHaveURL(/#3$/);
});

test("touch: every TOC row is a 44px target, in both layouts", async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("mobile"), "Touch devices");
  // The phone's own one-column TOC, and the two-column one a touch tablet in landscape gets from 1100px.
  for (const size of [page.viewportSize()!, { width: 1180, height: 820 }]) {
    await page.setViewportSize(size);
    await page.goto("/manifest/ai/read");
    await page.evaluate(() => document.fonts.ready);
    const heights = await page.locator("nav.toc li a, nav.toc li .pending").evaluateAll((els) =>
      els.filter((el) => el.getClientRects().length > 0).map((el) => el.getBoundingClientRect().height),
    );
    expect(heights.length, `${size.width}px rows`).toBeGreaterThan(10);
    expect(Math.min(...heights), `${size.width}px shortest row`).toBeGreaterThanOrEqual(44 - 0.5);
  }
});

test("touch: dragging the thumb scrolls the content", async ({ page, browserName }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("mobile") || browserName !== "chromium", "CDP touch, Chromium only");
  await page.goto("/manifest/ai/read");
  await expect(page.locator("[data-scroll-rail]")).toBeVisible();
  const thumb = await thumbBox(page);
  // Grab the invisible hit area, well inside the 4px visible bar.
  await touchDrag(page, thumb.x + thumb.width - 20, thumb.y + thumb.height / 2, thumb.y + thumb.height / 2 + 150);
  await expect.poll(() => scrollTopOf(page)).toBeGreaterThan(1000);
});

// ---------------------------------------------------------------------------
// Reading polish: jumps land on full text, rail ticks and readout, TOC/text separator, page buttons.
// ---------------------------------------------------------------------------

const ticksOf = (page: Page) => page.locator("[data-scroll-rail] .scroll-rail__tick");
const readoutOf = (page: Page) => page.locator("[data-scroll-rail] .scroll-rail__readout");
const backToTopOf = (page: Page) => page.locator("[data-back-to-top]");
/** A portrait phone (global.css --read-dock): the back-to-top button sits in a band under the scroller. */
const dockedOf = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--read-dock").trim() !== "0px");
const scrollToShare = (page: Page, share: number) =>
  page.evaluate((share) => {
    const s = document.querySelector("[data-page-scroller]")!;
    s.scrollTop = (s.scrollHeight - s.clientHeight) * share;
  }, share);

/** Reveal blocks intersecting the middle 80% of the scroller, and how many of them are not fully shown. */
const readingZone = (page: Page) =>
  page.evaluate((blocks) => {
    const box = document.querySelector("[data-page-scroller]")!.getBoundingClientRect();
    const top = box.top + box.height * 0.1, bottom = box.bottom - box.height * 0.1;
    const inZone = Array.from(document.querySelectorAll(blocks)).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.height > 0 && r.bottom > top && r.top < bottom;
    });
    // (Being printed, a block is clipped to what is already there.)
    return { blocks: inZone.length, dim: inZone.filter((el) => getComputedStyle(el).opacity !== "1" || getComputedStyle(el).clipPath !== "none").length };
  }, READ_BLOCKS);

/** Waits at most 100ms (two frames) after a landing, then reads the reading zone once. */
async function expectFullReadingZone(page: Page, what: string, mustHoldText = true): Promise<void> {
  await nextFrames(page);
  const zone = await readingZone(page);
  if (mustHoldText) expect(zone.blocks, `${what}: blocks in the reading zone`).toBeGreaterThan(0);
  expect(zone.dim, `${what}: blocks not yet full`).toBe(0);
}

test("jump leaves reading zone fully visible", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  // TOC jump, once it has landed.
  await page.locator('nav.toc a[href="#12"]').click();
  await expect(page.locator('[id="12"]')).toBeInViewport();
  await expect(page.locator(".jump-cover")).toHaveCount(0);
  await expectFullReadingZone(page, "TOC jump");
  // End key.
  await page.locator("[data-page-scroller]").focus();
  await page.keyboard.press("End");
  await expect
    .poll(() => page.evaluate(() => { const s = document.querySelector("[data-page-scroller]")!; return s.scrollHeight - s.clientHeight - s.scrollTop; }))
    .toBeLessThan(2);
  await expectFullReadingZone(page, "End");
  // Back to top, from the middle.
  await scrollToShare(page, 0.5);
  await backToTopOf(page).click();
  await expect.poll(() => scrollTopOf(page)).toBe(0);
  await expect(page.locator(".jump-cover")).toHaveCount(0);
  // On narrow screens the top of the page is the head and the inline TOC: no reveal blocks in view.
  await expectFullReadingZone(page, "back to top", page.viewportSize()!.width >= 1100);
});

test("rail has one tick per chapter", async ({ page }) => {
  for (const id of ["ai", "wetware"]) {
    await page.goto(`/manifest/${id}/read`);
    await expect(page.locator("[data-scroll-rail]")).toBeVisible();
    const chapters = await page.locator("section[data-chapter-n]").count();
    const written = await page.locator('section[data-chapter-n][data-written="true"]').count();
    await expect(ticksOf(page)).toHaveCount(chapters);
    // Unwritten chapters (Wetware) still get a tick, marked as pending.
    await expect(ticksOf(page).and(page.locator("[data-pending]"))).toHaveCount(chapters - written);
    const ticks = await ticksOf(page).evaluateAll((els) => els.map((el) => {
      const r = el.getBoundingClientRect();
      return { n: el.getAttribute("data-n"), y: r.top, width: r.width, height: r.height };
    }));
    expect(ticks.map((tick) => tick.n), id).toEqual(Array.from({ length: chapters }, (_, i) => String(i + 1)));
    const ys = ticks.map((tick) => tick.y);
    expect(ys, `${id} ticks ordered by position`).toEqual([...ys].sort((a, b) => a - b));
    expect(ticks.every((tick) => tick.width === 8 && tick.height === 1)).toBe(true);
  }
  expect((await page.locator('section[data-chapter-n][data-written="true"]').count())).toBe(writtenChapters("wetware"));
});

test("rail readout shows current chapter", async ({ page, browserName }) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  const readout = readoutOf(page);
  const total = await page.locator("section[data-chapter-n]").count();
  await expect(readout).toBeHidden();
  if (await dockedOf(page)) {
    // A portrait phone: the text spans the column, so a scroll never shows the readout over it. Dragging
    // the thumb does (the reader is scrubbing); lifting the finger hides it at once.
    await scrollToChapter(page, 12);
    await nextFrames(page);
    expect(await page.locator("[data-scroll-rail]").getAttribute("data-readout"), "shown on scroll").toBeNull();
    await expect(readout).toBeHidden();
    if (browserName !== "chromium") return; // the touch drag goes through CDP
    const thumb = await thumbBox(page);
    const cdp = await page.context().newCDPSession(page);
    const at = { x: thumb.x + thumb.width - 20, y: thumb.y + thumb.height / 2 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
    for (let i = 1; i <= 5; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: at.x, y: at.y + i * 10 }] });
    await expect(readout).toBeVisible();
    await expect(readout).toHaveText(new RegExp(`^\\d\\d / ${total}$`));
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
    await expect(readout).toBeHidden({ timeout: 1000 });
    return;
  }
  // Before the first chapter ("00"), or already in it where chapter 1 starts above the read line.
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => (document.querySelector("[data-page-scroller]")!.scrollTop = 4));
  const first = (await firstChapterBelowLine(page)) ? "00" : "01";
  await expect(readout).toBeVisible();
  await expect(readout).toHaveText(`${first} / ${total}`);
  await scrollToChapter(page, 12);
  await expect(readout).toHaveText(`12 / ${total}`);
  await expect(readout).toBeVisible();
  // Same chapter as the TOC; the ticks up to it are passed.
  await expect(page.locator('nav.toc a[href="#12"]')).toHaveAttribute("aria-current", "true");
  await expect(ticksOf(page).and(page.locator("[data-passed]"))).toHaveCount(12);
  // Attached to the left of the thumb.
  const [label, thumb] = [(await readout.boundingBox())!, await thumbBox(page)];
  expect(label.x + label.width).toBeLessThanOrEqual(thumb.x);
  expect(label.x + label.width).toBeGreaterThan(thumb.x - 16);
  expect(label.y).toBeLessThan(thumb.y + thumb.height);
  expect(label.y + label.height).toBeGreaterThan(thumb.y);
  // At the end of the page the readout stays above the back-to-top button in the corner.
  await scrollToShare(page, 1);
  await expect(readout).toHaveText(`${total} / ${total}`);
  await nextFrames(page);
  const [end, button] = [(await readout.boundingBox())!, (await backToTopOf(page).boundingBox())!];
  expect(end.y + end.height).toBeLessThanOrEqual(button.y);
  // Gone 1.2s after the last scroll.
  await page.waitForTimeout(1500);
  await expect(readout).toBeHidden();
});

test("tick click jumps to chapter", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "Mouse hover on a 1px tick, measured on one engine");
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  const title = (await page.locator('section[data-chapter-n="7"] h2[data-locale="it"]').textContent())!.trim();
  // The ticks are placed once the rail has measured the page (fonts, layout): read the tick's box and
  // point at it again until the readout names it, instead of trusting the first measurement.
  await expect(async () => {
    const tick = (await ticksOf(page).nth(6).boundingBox())!;
    // From off the rail, so every attempt is a fresh pointer arrival.
    await page.mouse.move(tick.x - 200, tick.y + 2);
    await page.mouse.move(tick.x + tick.width / 2, tick.y + 2);
    await expect(readoutOf(page)).toBeVisible({ timeout: 500 });
    await expect(readoutOf(page)).toHaveText(`07 · ${title}`, { timeout: 500 });
  }).toPass({ timeout: 8000 });
  await page.mouse.down();
  await page.mouse.up();
  await expect
    .poll(() => page.evaluate(() => Math.abs(document.getElementById("7")!.getBoundingClientRect().top - document.querySelector("[data-page-scroller]")!.getBoundingClientRect().top)))
    .toBeLessThan(1);
  await expect(page.locator('nav.toc a[href="#7"]')).toHaveAttribute("aria-current", "true");
});

test("separator between toc and text", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  const wide = page.viewportSize()!.width >= 1100;
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.waitForTimeout(500);
    const line = parseRgb(await page.evaluate(() => {
      const probe = document.createElement("i");
      probe.style.color = "var(--line)";
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    }));
    const isLine = (c: readonly [number, number, number]) => distance(c, line) < 12;
    if (wide) {
      // A vertical 1px line from the top of the scroller to its bottom, in the same column at any scroll.
      let column: number | undefined;
      for (const scrollTop of [0, 4000]) {
        const m = await page.evaluate((scrollTop) => {
          const s = document.querySelector<HTMLElement>("[data-page-scroller]")!;
          s.scrollTop = scrollTop;
          const box = s.getBoundingClientRect(), toc = document.querySelector("nav.toc")!.getBoundingClientRect();
          return { top: box.top, bottom: box.bottom, x: toc.right - 1 };
        }, scrollTop);
        const x0 = Math.floor(m.x) - 6;
        const row = await paintedRow(page, Math.round(m.top + 300), x0, x0 + 13);
        const at = row.flatMap((c, i) => (isLine(c) ? [x0 + i] : []));
        expect(at, `${theme} one separator pixel at scrollTop ${scrollTop}`).toHaveLength(1);
        column ??= at[0];
        expect(at[0], `${theme} separator does not move`).toBe(column);
        const painted = await paintedColumn(page, at[0], m.top, m.bottom);
        expect(painted.filter((c) => !isLine(c)).length, `${theme} separator spans the scroller at ${scrollTop}`).toBe(0);
      }
    } else {
      // One horizontal 1px line between the inline TOC and the first chapter. Phones render at DPR 2-3,
      // so a line at a fractional CSS position spreads over two CSS pixels once scaled: measure its ink
      // (each pixel's share of the way from the background to --line), one pixel's worth, in one place.
      const m = await page.evaluate(() => {
        const s = document.querySelector<HTMLElement>("[data-page-scroller]")!;
        const toc = document.querySelector("nav.toc")!;
        s.scrollTop += toc.getBoundingClientRect().bottom - s.getBoundingClientRect().top - s.clientHeight / 2;
        const box = s.getBoundingClientRect();
        return {
          x: box.left + box.width / 2,
          from: toc.getBoundingClientRect().bottom - 8,
          to: document.getElementById("1")!.getBoundingClientRect().top + 9,
          background: getComputedStyle(document.documentElement).backgroundColor,
        };
      });
      const background = parseRgb(m.background);
      const span = distance(line, background);
      const ink = (await paintedColumn(page, m.x, m.from, m.to)).map((c) => isPaper(c, background) ? 0 : Math.max(0, 1 - distance(c, line) / span));
      const inked = ink.flatMap((share, i) => (share > 0.15 ? [i] : []));
      const total = ink.reduce((sum, share) => sum + (share > 0.15 ? share : 0), 0);
      expect(total, `${theme} one horizontal separator`).toBeGreaterThan(0.75);
      expect(total, `${theme} never doubled`).toBeLessThan(1.35);
      expect(inked.length ? inked[inked.length - 1] - inked[0] : -1, `${theme} in one place`).toBeLessThanOrEqual(1);
    }
  }
});

test("back to top always visible", async ({ page }) => {
  for (const [path, heading] of [["/manifest/ai/read", ".head h1"]] as const) {
    await page.goto(path);
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    const button = backToTopOf(page);
    await expect(button).toHaveCount(1);
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      for (const share of [0, 0.5, 1]) {
        await scrollToShare(page, share);
        await nextFrames(page);
        await expect(button, `${path} ${theme} at ${share}`).toBeVisible();
        await expect(button).toBeInViewport({ ratio: 1 });
        await expect(button).toBeEnabled();
        // Nothing covers it.
        const onTop = await button.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return !!hit && el.contains(hit);
        });
        expect(onTop, `${path} ${theme} at ${share}: on top`).toBe(true);
      }
    }
    // Click: back to the top, focus on the page's first heading.
    await scrollToShare(page, 0.5);
    await button.click();
    await expect.poll(() => scrollTopOf(page)).toBe(0);
    await expect(page.locator(heading)).toBeFocused();
    await expect(page.locator(heading)).toHaveAttribute("tabindex", "-1");
    await page.evaluate(() => localStorage.clear());
  }
});

test("back to top keeps clear of the rail", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  const docked = await dockedOf(page);
  for (const share of [0, 0.5, 1]) {
    await scrollToShare(page, share);
    await nextFrames(page);
    const m = await page.evaluate(() => {
      const button = document.querySelector("[data-back-to-top]")!.getBoundingClientRect();
      const grid = document.querySelector(".navbar-grid")!.getBoundingClientRect();
      const coarse = matchMedia("(pointer: coarse)").matches;
      const scroller = document.querySelector("[data-page-scroller]")!.getBoundingClientRect();
      const rail = document.querySelector("[data-scroll-rail]")!.getBoundingClientRect();
      return { inner: innerHeight, right: grid.right - button.right, bottom: innerHeight - button.bottom, top: button.top, scrollerBottom: scroller.bottom, railBottom: rail.bottom, width: button.width, height: button.height, reach: coarse ? 44 : 16 };
    });
    // Rail reach (16px with a mouse, the thumb's 44px touch area) + 8px from the right grid line; 16px
    // from the bottom, or on a portrait phone centred in the 64px band under the scroller and the rail.
    expect(Math.abs(m.right - (m.reach + 8)), `right offset at ${share}`).toBeLessThanOrEqual(1);
    if (docked) {
      expect(Math.abs(m.bottom - 10), `bottom offset at ${share}`).toBeLessThanOrEqual(1);
      expect(Math.abs(m.inner - m.scrollerBottom - 64), "scroller ends 64px above the bottom").toBeLessThanOrEqual(1);
      expect(m.railBottom).toBeLessThanOrEqual(m.scrollerBottom + 0.5);
      expect(m.top, "button below the scroller").toBeGreaterThanOrEqual(m.scrollerBottom);
    } else {
      expect(Math.abs(m.bottom - 16)).toBeLessThanOrEqual(1);
      expect(m.railBottom, "rail to the bottom").toBeGreaterThanOrEqual(m.scrollerBottom - 0.5);
    }
    expect(m.width).toBeGreaterThanOrEqual(44);
    expect(m.height).toBeGreaterThanOrEqual(44);
  }
});

/**
 * Viewports with a mouse the reading page is checked at: tablets (one column, the lane beside the text
 * since Task 7b) and desktops (the TOC column from 1100px; the label of "back to top" from 1600px).
 */
const DESKTOPS = [
  [768, 1024],
  [1024, 768],
  [1100, 800],
  [1280, 800],
  [1440, 900],
  [1600, 900],
  [1920, 1080],
] as const;

test("back to top never covers the reading text on desktop", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.startsWith("mobile"), "Desktop viewports, set per case");
  test.slow(); // two pages at seven viewports, five scroll positions each
  for (const id of ["ai", "wetware"]) {
    for (const [width, height] of DESKTOPS) {
      await page.setViewportSize({ width, height });
      await page.goto(`/manifest/${id}/read`);
      await expect(page.locator("#theme-toggle")).toBeEnabled();
      await page.evaluate(() => document.fonts.ready);
      // Icon only until the margin beside the text fits the labelled button.
      const buttonWidth = (await backToTopOf(page).boundingBox())!.width;
      expect(buttonWidth > 44, `${id} ${width}: label shown`).toBe(width >= 1600);
      for (const share of [0, 0.25, 0.5, 0.75, 1]) {
        await scrollToShare(page, share);
        await nextFrames(page);
        const covered = await page.evaluate((blocks) => {
          const button = document.querySelector("[data-back-to-top]")!.getBoundingClientRect();
          return Array.from(document.querySelectorAll(`${blocks}, .head > *, .notice > *, .end`))
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.height > 0 && r.right > button.left && r.left < button.right && r.bottom > button.top && r.top < button.bottom;
            })
            .map((el) => `${el.tagName}.${el.className}`);
        }, READ_BLOCKS);
        expect(covered, `${id} ${width}x${height} at ${share}: reading blocks under the button`).toEqual([]);
      }
    }
  }
});

/**
 * The lines of text on screen a box sits over: Range.getClientRects of every visible text node holding a
 * letter (not in .sr-only, not the button's own label), clipped to the scroller's visible box. Elements
 * wholly outside that box (or without one: the other language) are skipped with their subtree, so a long
 * page is not walked end to end.
 */
const linesUnder = (page: Page, selector: string) =>
  page.evaluate((selector) => {
    const scroller = document.querySelector("[data-page-scroller]")!;
    const view = scroller.getBoundingClientRect();
    const box = document.querySelector(selector)!.getBoundingClientRect();
    const covered: string[] = [];
    const walker = document.createTreeWalker(scroller, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT;
        const r = (node as Element).getBoundingClientRect();
        const outside = r.bottom <= view.top || r.top >= view.bottom || (r.width === 0 && r.height === 0);
        // An element outside the view drops its subtree; one inside is only a way down to its text.
        return outside ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
      },
    });
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!/\p{L}/u.test(node.textContent ?? "")) continue;
      const parent = node.parentElement;
      if (!parent || parent.closest(".sr-only, [data-back-to-top]") || !parent.getClientRects().length) continue;
      if (getComputedStyle(parent).visibility === "hidden") continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        const top = Math.max(r.top, view.top), bottom = Math.min(r.bottom, view.bottom);
        const left = Math.max(r.left, view.left), right = Math.min(r.right, view.right);
        if (bottom <= top || right <= left) continue;
        if (right > box.left && left < box.right && bottom > box.top && top < box.bottom) covered.push(node.textContent!.trim().slice(0, 32));
      }
    }
    return covered;
  }, selector);

test("readout and back to top never sit over a line of text", async ({ page }, testInfo) => {
  test.slow(); // two pages at two to four viewports, eight scroll positions each
  // Phones: the device (portrait: the band under the scroller) and landscape (the lane, with touch's
  // 44px rail reach). With a mouse: tablets and desktops, where the lane beside the text takes both.
  const sizes = testInfo.project.name.startsWith("mobile")
    ? [page.viewportSize()!, { width: 844, height: 390 }]
    : [{ width: 768, height: 1024 }, { width: 1024, height: 768 }, { width: 1100, height: 800 }, { width: 1440, height: 900 }];
  for (const size of sizes) {
    await page.setViewportSize(size);
    for (const id of ["ai", "wetware"]) {
      await page.goto(`/manifest/${id}/read`);
      await expect(page.locator("#theme-toggle")).toBeEnabled();
      await page.evaluate(() => document.fonts.ready);
      const docked = await dockedOf(page);
      for (const share of [0.03, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1]) {
        await scrollToShare(page, share);
        await nextFrames(page);
        const label = `${id} ${size.width}x${size.height} at ${share}`;
        // The scroll woke the readout (read first: it fades 1.2s after): beside the text it shows; over a
        // phone's full-width text it stays hidden.
        const shown = (await page.locator("[data-scroll-rail]").getAttribute("data-readout")) !== null;
        expect(shown, `${label}: readout shown on scroll`).toBe(!docked);
        expect(await linesUnder(page, "[data-back-to-top]"), `${label}: text under the button`).toEqual([]);
        if (shown) expect(await linesUnder(page, "[data-scroll-rail] .scroll-rail__readout"), `${label}: text under the readout`).toEqual([]);
      }
    }
  }
});

test("back to top is instant under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await scrollToShare(page, 0.5);
  // Clicked and read back in the same task: no tween in between.
  const after = await backToTopOf(page).evaluate((el) => {
    (el as HTMLElement).click();
    return { top: document.querySelector("[data-page-scroller]")!.scrollTop, focused: document.activeElement?.matches(".head h1") };
  });
  expect(after).toEqual({ top: 0, focused: true });
});

test("back to top works without JS", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  try {
    await page.goto(`${baseURL}/manifest/ai/read`);
    await expect(page.locator("#top")).toHaveCount(1);
    const button = backToTopOf(page);
    await expect(button).toHaveAttribute("href", "#top");
    await scrollToShare(page, 0.5);
    await expect(button).toBeVisible();
    await button.click();
    await expect.poll(() => scrollTopOf(page)).toBeLessThan(2);
  } finally {
    await context.close();
  }
});

test("back to top hidden under ABOUT", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await scrollToShare(page, 0.3);
  await expect(backToTopOf(page)).toBeVisible();
  await page.locator('[aria-controls="about-panel"]').click();
  await expect(backToTopOf(page)).toBeHidden();
});

test("back to the harbour is a button after the about text", async ({ page }) => {
  for (const id of ["ai", "wetware"]) {
    await page.goto(`/manifest/${id}/read`);
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    // The head has no button any more: the title opens the page.
    await expect(page.locator(".head .page-button")).toHaveCount(0);
    const back = page.locator('main a.page-button[href="/home"]');
    await expect(back).toHaveCount(1);
    await expect(back).toHaveText(/Torna al porto/);
    // Only after the about text.
    const order = await back.evaluateAll((els) => {
      const h1 = document.querySelector(".head h1")!, about = document.querySelector("section.about")!;
      return els.map((el) => ({
        beforeTitle: !!(el.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING),
        afterAbout: !!(el.compareDocumentPosition(about) & Node.DOCUMENT_POSITION_PRECEDING),
      }));
    });
    expect(order).toEqual([{ beforeTitle: false, afterAbout: true }]);
    const look = (locator: Locator) =>
      locator.evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          border: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor} ${s.borderRightWidth} ${s.borderBottomWidth} ${s.borderLeftWidth}`,
          radius: s.borderTopLeftRadius,
          padding: `${s.paddingTop} ${s.paddingRight} ${s.paddingBottom} ${s.paddingLeft}`,
          font: `${s.fontFamily} ${s.fontSize} ${s.textTransform} ${s.letterSpacing}`,
          minHeight: parseFloat(s.minHeight),
        };
      });
    const reference = await look(backToTopOf(page));
    expect(await look(back)).toEqual(reference);
    expect(reference.minHeight).toBeGreaterThanOrEqual(44);
    expect(reference.radius).toBe("0px");
    await scrollToShare(page, 1);
    await expect(back).toBeInViewport();
  }
});
