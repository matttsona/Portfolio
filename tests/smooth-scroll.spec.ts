import { test, expect, type Page } from "@playwright/test";

// Task 18 (spec 2026-12-21 §2–5): Lenis on the scrollers that scroll, titles that come together, animated
// jumps, and the position kept in the history. Direct manipulation and exact landings come first.

const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, browserName }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  // Playwright's Windows WebKit and native view transitions: see navigation.spec.ts.
  if (browserName !== "webkit") return;
  await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});
test.afterEach(({ page }) => {
  expect(pageErrors.get(page) ?? [], "No uncaught browser errors").toEqual([]);
});

const READ = "/manifest/ai/read";
const SCROLLER = "[data-page-scroller]";

async function open(page: Page, path = READ) {
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
}
const topOf = (page: Page, selector = SCROLLER) => page.locator(selector).evaluate((el) => el.scrollTop);
const setTop = (page: Page, top: number) => page.locator(SCROLLER).evaluate((el, top) => void (el.scrollTop = top), top);
const lenisOn = (page: Page, selector = SCROLLER) => expect(page.locator(selector)).toHaveClass(/(^| )lenis( |$)/);
const isMobile = (project: string) => project.startsWith("mobile");
/** The page and its rail are at rest, nothing of a jump left. */
async function atRest(page: Page) {
  await expect(page.locator(".jump-cover")).toHaveCount(0);
  await expect.poll(() => page.locator(SCROLLER).evaluate(async (el) => {
    const top = el.scrollTop;
    await new Promise((done) => setTimeout(done, 120));
    return el.scrollTop === top;
  })).toBe(true);
}
/** How far chapter `n` is from the top of the scroller, px. */
const chapterOff = (page: Page, n: number) =>
  page.evaluate((n) => Math.abs(document.getElementById(String(n))!.getBoundingClientRect().top - document.querySelector("[data-page-scroller]")!.getBoundingClientRect().top), n);
const landedOn = (page: Page, n: number) => expect.poll(() => chapterOff(page, n), { message: `chapter ${n} at the top` }).toBeLessThan(1);

interface Trace { t: number; top: number; cover: boolean; current: string | null; thumb: number }
/** Runs `act` (in the page) and records every frame until `ms` have passed. */
const record = (page: Page, act: string, ms = 1300) =>
  page.evaluate(async ({ act, ms }) => {
    const scroller = document.querySelector("[data-page-scroller]")!, thumb = document.querySelector(".scroll-rail__thumb")!;
    const frames: { t: number; top: number; cover: boolean; current: string | null; thumb: number }[] = [];
    (document.querySelector(act) as HTMLElement).click();
    const start = performance.now();
    while (performance.now() - start < ms) {
      frames.push({
        t: performance.now() - start, top: scroller.scrollTop, cover: !!document.querySelector(".jump-cover"),
        current: document.querySelector('nav.toc a[aria-current="true"]')?.getAttribute("href") ?? null,
        thumb: thumb.getBoundingClientRect().top,
      });
      await new Promise((done) => requestAnimationFrame(done));
    }
    return frames;
  }, { act, ms }) as Promise<Trace[]>;
/** When the scroll reached where it ended (within a pixel). */
const settledAt = (frames: Trace[]) => {
  const end = frames.at(-1)!.top;
  return frames[frames.findLastIndex((frame) => Math.abs(frame.top - end) > 1) + 1]?.t ?? 0;
};

// ---- Lenis ----

test("a wheel step is smoothed and comes to rest within about half a second", async ({ page }, info) => {
  test.skip(isMobile(info.project.name), "Mouse wheel");
  await open(page);
  await lenisOn(page);
  const box = (await page.locator(SCROLLER).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
  const trace = page.evaluate(() => new Promise<[number, number][]>((done) => {
    const s = document.querySelector("[data-page-scroller]")!, frames: [number, number][] = [];
    window.addEventListener("wheel", () => {
      const start = performance.now();
      const step = () => {
        frames.push([performance.now() - start, s.scrollTop]);
        if (performance.now() - start < 1200) requestAnimationFrame(step);
        else done(frames);
      };
      requestAnimationFrame(step);
    }, { once: true, capture: true });
  }));
  await page.waitForTimeout(50);
  await page.mouse.wheel(0, 300);
  const frames = await trace, end = frames.at(-1)![1];
  expect(Math.abs(end - 300), "it goes as far as the wheel asked").toBeLessThanOrEqual(1);
  const between = new Set(frames.map(([, top]) => Math.round(top)).filter((top) => top > 0 && top < 299));
  expect(between.size, "frames on the way").toBeGreaterThan(4);
  expect(frames.find(([, top]) => top > 0)![0], "it starts at once").toBeLessThan(info.project.name === "desktop-chromium" ? 60 : 150);
  // (Emulated WebKit draws a frame every 30–90 ms here.)
  const rest = frames.find(([, top]) => Math.abs(top - end) <= 2)![0];
  expect(rest, "it comes to rest").toBeLessThan(info.project.name === "desktop-chromium" ? 600 : 900);
});

test("the contents column keeps the wheel to itself", async ({ page }, info) => {
  test.skip(isMobile(info.project.name), "Mouse wheel over the sticky contents");
  await page.setViewportSize({ width: 1280, height: 600 });
  await open(page);
  await lenisOn(page);
  await page.locator("nav.toc").hover();
  await page.mouse.wheel(0, 120);
  await expect.poll(() => topOf(page, "nav.toc")).toBeGreaterThan(60);
  expect(await topOf(page)).toBe(0);
});

test("whoever else moves the scroll wins at once: rail, keyboard, a script", async ({ page }, info) => {
  test.skip(isMobile(info.project.name), "Mouse and keyboard");
  await open(page);
  await lenisOn(page);
  const box = (await page.locator(SCROLLER).boundingBox())!;
  const wheel = async () => {
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(60);
  };
  // A position set mid-glide stays: the glide does not pull it back.
  await wheel();
  await setTop(page, 20_000);
  await page.waitForTimeout(700);
  expect(await topOf(page)).toBe(20_000);
  // And the next wheel step starts from there.
  await page.mouse.wheel(0, 100);
  await expect.poll(() => topOf(page)).toBeGreaterThan(20_090);
  expect(await topOf(page)).toBeLessThanOrEqual(20_101);
  // Dragging the thumb follows the pointer, on the frame.
  await atRest(page);
  await wheel();
  const thumb = (await page.locator(".scroll-rail__thumb").boundingBox())!;
  const x = thumb.x + thumb.width - 2, y = thumb.y + thumb.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 100, { steps: 4 });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const dragged = await topOf(page);
  expect(dragged).toBeGreaterThan(30_000);
  await page.waitForTimeout(500);
  expect(await topOf(page), "no drift after the pointer").toBe(dragged);
  await page.mouse.up();
  // Keyboard paging is the browser's own, and goes where it always went.
  await page.locator(SCROLLER).focus();
  await page.keyboard.press("Home");
  await expect.poll(() => topOf(page)).toBe(0);
  await page.keyboard.press("PageDown");
  await atRest(page);
  const paged = await topOf(page);
  expect(paged).toBeGreaterThan(box.height * 0.7);
  expect(paged).toBeLessThan(box.height + 1);
  await page.keyboard.press("End");
  await expect.poll(() => page.locator(SCROLLER).evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(2);
});

test("a scrolling key pressed while the wheel still glides goes exactly where it always goes", async ({ page }, info) => {
  test.skip(isMobile(info.project.name), "Mouse and keyboard");
  await open(page);
  await lenisOn(page);
  const box = (await page.locator(SCROLLER).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
  await page.locator(SCROLLER).focus();
  // (Several times: a step of the glide has to fall between the key and the browser's own scroll.)
  for (const wait of [60, 60, 60, 100, 150]) {
    await setTop(page, 2000);
    await page.waitForTimeout(100);
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(wait);
    await page.keyboard.press("Home");
    await atRest(page);
    expect(await topOf(page), `Home, ${wait} ms after the wheel`).toBe(0);
  }
  const toEnd = () => page.locator(SCROLLER).evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
  await setTop(page, 1e9);
  await page.waitForTimeout(100);
  await page.mouse.wheel(0, -600);
  await page.waitForTimeout(60);
  await page.keyboard.press("End");
  await atRest(page);
  expect(await toEnd(), "End, after an upward wheel").toBeLessThan(1);
});

test("a key that does not scroll the page leaves the wheel's glide alone", async ({ page }, info) => {
  test.skip(isMobile(info.project.name), "Mouse and keyboard");
  await page.setViewportSize({ width: 1280, height: 600 });
  await open(page);
  await lenisOn(page);
  await page.evaluate(() => {
    const field = Object.assign(document.createElement("input"), { id: "field", value: "text" });
    field.style.cssText = "position:fixed;top:300px;left:600px;z-index:9";
    document.querySelector("[data-reading]")!.append(field);
  });
  const box = (await page.locator(SCROLLER).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height - 40);
  // A letter on the page, Home in a field, Space on a button, an arrow in the contents (they scroll alone).
  for (const [key, focus] of [["a", SCROLLER], ["Home", "#field"], [" ", "#theme-toggle"], ["ArrowDown", "nav.toc a"]] as const) {
    await setTop(page, 3000);
    await page.waitForTimeout(100);
    await page.locator(focus).first().evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(60);
    await page.keyboard.press(key);
    await expect.poll(() => topOf(page), { message: `"${key}" in ${focus}` }).toBeGreaterThan(3598);
    expect(await topOf(page)).toBeLessThanOrEqual(3601);
  }
});

test("a key meant for the contents, clicked last, leaves the wheel's glide alone", async ({ page }, info) => {
  test.skip(isMobile(info.project.name), "Mouse and keyboard");
  await page.setViewportSize({ width: 1280, height: 600 });
  await open(page);
  await lenisOn(page);
  await page.locator('nav.toc a[href="#2"]').click();
  await landedOn(page, 2);
  await atRest(page);
  const box = (await page.locator(SCROLLER).boundingBox())!, from = await topOf(page);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(60);
  await page.keyboard.press("PageDown");
  await atRest(page);
  // (Where the browser scrolls the page with it, WebKit, the page goes at least as far.)
  expect(await topOf(page) - from, "all of the wheel's step").toBeGreaterThan(597);
  expect(await topOf(page, "nav.toc"), "the contents took the key").toBeGreaterThan(0);
});

test("a wheel step in the middle of a keyboard scroll is not lost", async ({ page }, info) => {
  test.skip(isMobile(info.project.name), "Mouse and keyboard");
  await open(page);
  await lenisOn(page);
  const box = (await page.locator(SCROLLER).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
  await page.locator(SCROLLER).focus();
  const paged = async (wheel: number) => {
    await setTop(page, 2000);
    await page.waitForTimeout(150);
    await page.keyboard.press("PageDown");
    if (wheel) {
      await page.waitForTimeout(50);
      await page.mouse.wheel(0, wheel);
    }
    await atRest(page);
    return (await topOf(page)) - 2000;
  };
  const alone = await paged(0);
  expect(alone).toBeGreaterThan(box.height * 0.7);
  for (let i = 0; i < 3; i++) {
    const both = await paged(300);
    expect(both - alone, "the page and the step").toBeGreaterThan(280);
    expect(both - alone).toBeLessThan(310);
  }
});

test("a drag of the rail right after a key and a wheel step has the page to itself", async ({ page }, info) => {
  test.skip(isMobile(info.project.name), "Mouse and keyboard");
  await open(page);
  await lenisOn(page);
  const box = (await page.locator(SCROLLER).boundingBox())!;
  await page.locator(SCROLLER).focus();
  // Where the hand has put the page: what the rail wrote at its last move.
  await page.evaluate((selector) => {
    const scroller = document.querySelector(selector)!;
    window.addEventListener("pointermove", (event) => event.buttons && Reflect.set(window, "__held", { top: scroller.scrollTop, at: performance.now() }));
    window.addEventListener("keydown", () => Reflect.set(window, "__keyed", performance.now()));
  }, SCROLLER);
  await setTop(page, 3000);
  await page.waitForTimeout(150);
  const thumb = (await page.locator(".scroll-rail__thumb").boundingBox())!;
  const x = thumb.x + thumb.width - 2, y = thumb.y + thumb.height / 2;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
  await page.keyboard.press("PageDown");
  await page.waitForTimeout(50);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(40);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 40);
  await page.waitForTimeout(500);
  const { held, after, soon } = await page.evaluate((selector) => {
    const { top, at } = Reflect.get(window, "__held") as { top: number; at: number };
    return { held: top, after: document.querySelector(selector)!.scrollTop, soon: at - (Reflect.get(window, "__keyed") as number) };
  }, SCROLLER);
  await page.mouse.up();
  expect(soon, "the key was fresh").toBeLessThan(700);
  expect(Math.abs(after - held), "the page stays where the hand left it").toBeLessThanOrEqual(1);
});

test("Lenis is only where a mouse scrolls a page that scrolls", async ({ page }, info) => {
  const loaded = () => page.evaluate(() => performance.getEntriesByType("resource").filter((entry) => /lenis/i.test(entry.name)).length);
  await open(page, "/home");
  await page.waitForTimeout(500);
  await expect(page.locator(".lenis")).toHaveCount(0);
  expect(await loaded(), "not fetched on /home").toBe(0);
  await open(page);
  if (isMobile(info.project.name)) {
    // Touch: the browser's own scroll, untouched.
    await page.waitForTimeout(500);
    await expect(page.locator(".lenis")).toHaveCount(0);
    expect(await loaded(), "not fetched for touch").toBe(0);
    return;
  }
  await lenisOn(page);
  // Reduced motion, asked for while it runs, and taken back.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".lenis")).toHaveCount(0);
  const box = (await page.locator(SCROLLER).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => topOf(page), "the browser's wheel is back").toBeGreaterThan(100);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await lenisOn(page);
  // Leaving takes it away.
  await page.locator(".nav-home").click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator("[data-reading]")).toHaveCount(0);
  await expect(page.locator(".lenis")).toHaveCount(0);
});

test("the page under About stands still, and About has its own smooth scroll", async ({ page }, info) => {
  test.skip(isMobile(info.project.name), "On a small screen a page to read has no ABOUT in its bar");
  await open(page);
  await setTop(page, 9000);
  await page.locator("#nav-about").click();
  await expect.poll(() => page.locator(".about-panel").evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  await page.waitForTimeout(900);
  if (!isMobile(info.project.name)) {
    // Shorter, so that About's content overflows.
    await page.setViewportSize({ width: 1280, height: 420 });
    await lenisOn(page, ".about-scroll");
    const under = await topOf(page);
    const about = (await page.locator(".about-scroll").boundingBox())!;
    await page.mouse.move(about.x + about.width / 2, about.y + about.height / 2);
    await page.mouse.wheel(0, 100);
    await expect.poll(() => topOf(page, ".about-scroll")).toBeGreaterThan(50);
    // Beyond its end, and beside the panel.
    for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 800);
    await page.mouse.move(1270, 400);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(600);
    expect(await topOf(page)).toBe(under);
  } else {
    expect(await topOf(page)).toBe(9000);
  }
  await page.locator("#nav-about").click();
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator(".about-scroll.lenis")).toHaveCount(0);
});

// ---- Titles ----

const TITLES = "[data-chapter-n] > h2, [data-chapter-n] > .body > h3, .references h2, .references h3, .about h2, .about h3";
/** Titles on screen (the bottom tenth aside) of which something is hidden or cut. */
const brokenTitles = (page: Page) =>
  page.evaluate((titles) => {
    const view = document.querySelector("[data-page-scroller]")!.getBoundingClientRect();
    return Array.from(document.querySelectorAll<HTMLElement>(titles)).filter((el) => {
      const r = el.getBoundingClientRect();
      if (!r.height || r.bottom < view.top || r.top > view.bottom - view.height * 0.1) return false;
      return getComputedStyle(el).opacity !== "1";
    }).length;
  }, TITLES);

test("a title's letters come together as it comes in, and it is its own markup all along", async ({ page }, info) => {
  await open(page);
  const title = page.locator('section[data-chapter-n="2"] h2[data-locale="it"]');
  const markup = () => title.evaluate((el) => el.outerHTML.replace(/ style="[^"]*"/, ""));
  const before = await markup(), name = (await title.textContent())!.replace(/\s+/g, " ").trim();
  const place = (share: number) => title.evaluate((el, share) => {
    const s = document.querySelector("[data-page-scroller]")!, view = s.getBoundingClientRect();
    s.scrollTop += el.getBoundingClientRect().top - (view.bottom - view.height * share);
  }, share);
  // A little below the view: transparent, and the same heading to whoever cannot see it.
  await expect(async () => {
    await place(-0.2);
    await expect(title).toHaveCSS("opacity", "0", { timeout: 1000 });
  }).toPass();
  await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(1);
  expect(await markup()).toBe(before);
  // Its letters, scattered, take their places: the ink on the canvas closes in on the title's own box.
  const seen = await title.evaluate(async (el) => {
    const s = document.querySelector("[data-page-scroller]")!, start = performance.now(), column = el.getBoundingClientRect();
    s.scrollTop += s.clientHeight * 0.32;
    const outside: number[] = [];
    let took = 0, astray = 0;
    while (performance.now() - start < 2500) {
      await new Promise((done) => requestAnimationFrame(done));
      if (getComputedStyle(el).opacity === "1") { took = performance.now() - start; break; }
      const box = el.getBoundingClientRect();
      for (const canvas of document.querySelectorAll<HTMLCanvasElement>("canvas.print")) {
        const at = canvas.getBoundingClientRect(), scale = canvas.width / at.width;
        if (at.top > box.top || at.bottom < box.bottom) continue; // a block's
        const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
        let ink = 0, out = 0;
        for (let i = 3; i < data.length; i += 4) {
          if (data[i] < 128) continue;
          const y = at.top + Math.floor((i >> 2) / canvas.width) / scale;
          ink++;
          if (y < box.top - 2 || y > box.bottom + 2) out++;
        }
        if (at.left < column.left - 9 || at.right > column.right + 9) astray++;
        if (ink) outside.push(out / ink);
      }
    }
    return { outside, took, astray };
  });
  expect(seen.outside.length, "frames of it").toBeGreaterThan(3);
  expect(Math.max(...seen.outside), "scattered about").toBeGreaterThan(0.15);
  expect(seen.outside.at(-1), "each in its place").toBeLessThan(0.05);
  expect(seen.astray, "never over the index beside the text").toBe(0);
  expect(seen.took, "about 0.7 s").toBeGreaterThan(450);
  expect(seen.took).toBeLessThan(info.project.name.endsWith("chromium") ? 1200 : 1800);
  expect(await title.evaluate((el) => el.outerHTML)).toBe(before);
  // Up out of the view and back, it is simply there. (Out of the bottom and back it comes together again: reading-reveal.spec.ts.)
  await place(1.5);
  await place(0.5);
  await page.waitForTimeout(200);
  expect(await brokenTitles(page)).toBe(0);
});

test("titles on screen are whole on load, on an anchor and after a language switch", async ({ page }) => {
  for (const url of [READ, `${READ}#7`, "/manifest/ai/read-12"]) {
    await page.goto(url);
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    for (let i = 0; i < 8; i++) {
      expect(await brokenTitles(page), url).toBe(0);
      await page.waitForTimeout(80);
    }
  }
  for (const lang of ["en", "it"]) {
    await page.locator(".language-control").click();
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    for (let i = 0; i < 5; i++) {
      expect(await brokenTitles(page), lang).toBe(0);
      await page.waitForTimeout(80);
    }
  }
  // A flick far down does not leave the reader in front of rising titles.
  await setTop(page, 60_000);
  await page.waitForTimeout(700);
  expect(await brokenTitles(page)).toBe(0);
});

// ---- Jumps ----

test("each way to jump takes visible time and lands exactly", async ({ page }, info) => {
  await open(page);
  const quick = info.project.name.endsWith("chromium");
  // The contents, down.
  const down = await record(page, 'nav.toc a[href="#7"]');
  expect(await chapterOff(page, 7)).toBeLessThan(1);
  expect(settledAt(down), "it can be seen").toBeGreaterThan(450);
  if (quick) expect(settledAt(down), "it is short").toBeLessThan(1000);
  expect(down.some((frame) => frame.cover), "the text dissolves").toBe(true);
  expect(down.at(-1)!.cover).toBe(false);
  // The contents mark the destination at once and never another on the way.
  expect([...new Set(down.slice(2).map((frame) => frame.current))]).toEqual(["#7"]);
  // The page itself moves no more than its drift while the text shows; the rail's thumb slides all the way.
  const slides = (frames: Trace[]) => new Set(frames.map((frame) => Math.round(frame.thumb))).size;
  expect(slides(down), "thumb positions").toBeGreaterThan(8);
  const monotonic = (frames: Trace[], sign: 1 | -1) => frames.every((frame, i) => i === 0 || sign * (frame.top - frames[i - 1].top) >= -1);
  expect(monotonic(down, 1), "always the way of the jump").toBe(true);
  expect(page.url()).toMatch(/#7$/);
  // Back to top, up.
  const up = await record(page, "[data-back-to-top]");
  expect(await topOf(page)).toBe(0);
  expect(settledAt(up)).toBeGreaterThan(450);
  if (quick) expect(settledAt(up)).toBeLessThan(1000);
  expect(monotonic(up, -1), "the other way").toBe(true);
  expect(slides(up)).toBeGreaterThan(8);
  await expect(page.locator(".head h1")).toBeFocused();
  // A near one scrolls all the way, with no paper.
  await page.locator(SCROLLER).evaluate((el) => void (el.scrollTop = el.clientHeight * 1.4));
  const near = await record(page, "[data-back-to-top]", 1000);
  expect(await topOf(page)).toBe(0);
  expect(near.some((frame) => frame.cover)).toBe(false);
  expect(settledAt(near)).toBeGreaterThan(250);
  expect(new Set(near.map((frame) => Math.round(frame.top))).size, "frames on the way").toBeGreaterThan(6);
});

test("a click on a tick jumps like the contents do", async ({ page }, info) => {
  test.skip(isMobile(info.project.name), "Mouse");
  await open(page);
  await page.waitForTimeout(300);
  const tick = (await page.locator('.scroll-rail__tick[data-n="9"]').boundingBox())!;
  await page.mouse.move(tick.x - 100, tick.y);
  await page.mouse.move(tick.x + 4, tick.y + 0.5);
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator(".jump-cover")).toHaveCount(1);
  await landedOn(page, 9);
  await atRest(page);
});

test("the reader takes over: wheel, key, touch, another jump", async ({ page }, info) => {
  await open(page);
  const go = (n: number) => page.evaluate((n) => (document.querySelector(`nav.toc a[href="#${n}"]`) as HTMLElement).click(), n);
  const interrupt = async (type: string, init: object = {}) =>
    page.evaluate(async ({ type, init }) => {
      const s = document.querySelector("[data-page-scroller]")!;
      (document.querySelector('nav.toc a[href="#15"]') as HTMLElement).click();
      await new Promise((done) => setTimeout(done, 120));
      s.dispatchEvent(type === "keydown" ? new KeyboardEvent(type, { bubbles: true, ...init }) : type === "wheel" ? new WheelEvent(type, { bubbles: true, cancelable: true }) : new Event(type, { bubbles: true }));
      const top = s.scrollTop;
      await new Promise((done) => setTimeout(done, 700));
      return { moved: Math.abs(s.scrollTop - top), top, cover: !!document.querySelector(".jump-cover") };
    }, { type, init });
  for (const [type, init] of [["keydown", { key: "Escape" }], ["touchstart", {}], ["wheel", {}]] as const) {
    await setTop(page, 0);
    await page.waitForTimeout(100);
    const after = await interrupt(type, init);
    expect(after.moved, `${type}: it stays where it was`).toBeLessThanOrEqual(1);
    expect(after.top, `${type}: still near the start`).toBeLessThan(400);
    expect(after.cover, `${type}: nothing left over the text`).toBe(false);
    expect(await brokenTitles(page)).toBe(0);
  }
  // Another jump, on the way: the last one wins, exactly.
  for (const wait of [80, 300, 420, 600]) {
    await setTop(page, 0);
    await go(15);
    await page.waitForTimeout(wait);
    await go(4);
    await landedOn(page, 4);
    await atRest(page);
    expect(await chapterOff(page, 4), `second jump after ${wait} ms`).toBeLessThan(1);
    expect(page.url()).toMatch(/#4$/);
  }
  // A real wheel step mid-jump scrolls from where the page is.
  if (isMobile(info.project.name)) return;
  await setTop(page, 0);
  const box = (await page.locator(SCROLLER).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
  await go(15);
  await page.waitForTimeout(100);
  await page.mouse.wheel(0, 200);
  await atRest(page);
  const top = await topOf(page);
  const chapter = await page.evaluate(() => (document.getElementById("15") as HTMLElement).getBoundingClientRect().top);
  expect(top >= 150 && (top < 800 || Math.abs(chapter) < 1200), `a wheel step from the page's place, at ${top}`).toBe(true);
});

test("a short jump moved by something else ends there", async ({ page }) => {
  await open(page);
  await page.evaluate(() => document.fonts.ready);
  // From a little above chapter 7 to its top; on the way a script moves the page far off.
  await page.evaluate(() => {
    const s = document.querySelector("[data-page-scroller]")!;
    s.scrollTop += document.getElementById("7")!.getBoundingClientRect().top - s.getBoundingClientRect().top - s.clientHeight * 1.5;
  });
  await page.waitForTimeout(200);
  const place = await page.evaluate(async () => {
    const s = document.querySelector("[data-page-scroller]")!;
    (document.querySelector('nav.toc a[href="#7"]') as HTMLElement).click();
    await new Promise((done) => setTimeout(done, 200));
    s.scrollTop += document.getElementById("12")!.getBoundingClientRect().top - s.getBoundingClientRect().top;
    return s.scrollTop;
  });
  const touch = await page.evaluate(() => !matchMedia("(pointer: fine)").matches);
  await page.waitForTimeout(900);
  // (Touch has no Lenis: there the glide is a tween, which wins and lands.)
  if (touch) expect(await chapterOff(page, 7)).toBeLessThan(1);
  else expect(Math.abs((await topOf(page)) - place), "it stays where it was put").toBeLessThanOrEqual(1);
  const current = page.locator('nav.toc a[aria-current="true"]');
  await expect(current).toHaveAttribute("href", touch ? "#7" : "#12");
  await expect(page.locator(".jump-cover")).toHaveCount(0);
  expect(await brokenTitles(page)).toBe(0);
  // Nothing of the jump is left: the contents follow the scroll again.
  await page.evaluate(() => {
    const s = document.querySelector("[data-page-scroller]")!;
    s.scrollTop += document.getElementById("3")!.getBoundingClientRect().top - s.getBoundingClientRect().top;
  });
  await expect(current).toHaveAttribute("href", "#3");
});

test("a language switch or About in the middle of a jump lands it first", async ({ page }) => {
  await open(page);
  await page.evaluate(async () => {
    (document.querySelector('nav.toc a[href="#9"]') as HTMLElement).click();
    await new Promise((done) => setTimeout(done, 100));
    (document.querySelector(".language-control") as HTMLElement).click();
  });
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  // (WebKit scrolls by whole pixels: the switch keeps the place to within one.)
  await expect.poll(() => chapterOff(page, 9)).toBeLessThan(2);
  await page.evaluate(async () => {
    (document.querySelector('nav.toc a[href="#3"]') as HTMLElement).click();
    await new Promise((done) => setTimeout(done, 100));
    (document.querySelector("#nav-about") as HTMLElement).click();
  });
  await expect(page.locator(".jump-cover")).toHaveCount(0);
  await expect.poll(() => page.locator(".about-panel").evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  expect(await chapterOff(page, 3)).toBeLessThan(1);
});

test("no animation on a direct #n, nor under reduced motion", async ({ page }) => {
  await page.addInitScript(() => {
    const seen = new MutationObserver(() => document.querySelector(".jump-cover") && Reflect.set(window, "__cover", true));
    seen.observe(document, { childList: true, subtree: true });
  });
  await open(page, `${READ}#7`);
  expect(await chapterOff(page, 7)).toBeLessThan(1);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => Reflect.get(window, "__cover"))).toBeUndefined();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [selector, n] of [['nav.toc a[href="#12"]', 12], ['nav.toc a[href="#2"]', 2]] as const) {
    const off = await page.evaluate(({ selector, n }) => {
      (document.querySelector(selector) as HTMLElement).click();
      return Math.abs(document.getElementById(String(n))!.getBoundingClientRect().top - document.querySelector("[data-page-scroller]")!.getBoundingClientRect().top);
    }, { selector, n });
    expect(off, "there in the same task").toBeLessThan(1);
  }
  expect(await page.evaluate(() => Reflect.get(window, "__cover"))).toBeUndefined();
});

// ---- The position in the history ----

test("back and forward bring the page back where it was read, at once", async ({ page }) => {
  await open(page, "/manifest/ai");
  await page.locator("[data-read-cta]").click();
  await expect(page).toHaveURL(/\/read$/);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await setTop(page, 23_456);
  await page.waitForTimeout(300);
  const state = await page.evaluate(() => history.state);
  expect(state.index, "the router's fields stay").toEqual(expect.any(Number));
  expect(state.pageScroll[0]).toBe(23_456);
  await page.goBack();
  await expect(page).toHaveURL(/\/manifest\/ai$/);
  await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
  await page.evaluate(() => document.addEventListener("astro:after-swap", () => {
    // The first frame of the page is already in place.
    requestAnimationFrame(() => Reflect.set(window, "__first", document.querySelector("[data-page-scroller]")?.scrollTop));
  }, { once: true }));
  await page.goForward();
  await expect(page).toHaveURL(/\/read$/);
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "__first"))).toBe(23_456);
  await page.waitForTimeout(400);
  expect(await topOf(page)).toBe(23_456);
  // A new visit starts at the top.
  await page.goBack();
  await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
  await page.locator("[data-read-cta]").click();
  await expect(page).toHaveURL(/\/read$/);
  await expect(page.locator("[data-reading]")).toHaveCount(1);
  await page.waitForTimeout(300);
  expect(await topOf(page)).toBe(0);
});

test("Back in the middle of a long movement keeps the place, within half a second", async ({ page }) => {
  await open(page, "/manifest/ai");
  await page.locator("[data-read-cta]").click();
  await expect(page).toHaveURL(/\/read$/);
  await expect(page.locator("[data-reading]")).toHaveCount(1);
  await page.waitForTimeout(300);
  // 1.8 s without a rest, then Back while it still moves. The writes are counted.
  const moved = await page.evaluate(async () => {
    const s = document.querySelector("[data-page-scroller]")!, start = performance.now(), replace = history.replaceState;
    let writes = 0;
    history.replaceState = function (...args) { writes++; return replace.apply(this, args); };
    while (performance.now() - start < 1800) {
      s.scrollTop += 50;
      await new Promise((done) => requestAnimationFrame(done));
    }
    history.replaceState = replace;
    const state = history.state as { index?: number; portfolioDepth?: number; pageScroll?: number[] };
    const at = s.scrollTop, seconds = (performance.now() - start) / 1000;
    history.back();
    return { at, writes, state, speed: at / seconds };
  });
  expect(moved.state.index, "the router's fields stay").toEqual(expect.any(Number));
  expect(moved.state.portfolioDepth, "the site's too").toBe(1);
  expect(moved.writes, "at most one every half second").toBeLessThanOrEqual(5);
  await expect(page).toHaveURL(/\/manifest\/ai$/);
  await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
  await page.goForward();
  await expect(page).toHaveURL(/\/read$/);
  await expect.poll(() => topOf(page)).toBeGreaterThan(moved.at - moved.speed * 0.75);
  expect(await topOf(page)).toBeLessThanOrEqual(moved.at + 60);
});

test("a malformed fragment does not stop the page after Back", async ({ page }) => {
  await open(page, "/manifest/ai");
  await page.locator("[data-read-cta]").click();
  await expect(page).toHaveURL(/\/read$/);
  await expect(page.locator("[data-reading]")).toHaveCount(1);
  await page.evaluate(() => history.replaceState(history.state, "", `${location.pathname}#%`));
  await page.goBack();
  await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
  await page.goForward();
  await expect(page).toHaveURL(/\/read#%$/);
  await expect(page.locator("[data-reading]")).toHaveCount(1);
  await expect(page.locator(".passage")).toHaveCount(0);
  // The page's scripts are up: a jump works. (Errors are checked after each test.)
  await page.locator('nav.toc a[href="#2"]').click();
  await landedOn(page, 2);
});

test("a reload keeps the place", async ({ page }) => {
  await open(page);
  await setTop(page, 23_456);
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await expect.poll(() => topOf(page)).toBe(23_456);
});
