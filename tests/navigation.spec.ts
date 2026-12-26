import { test, expect, type Page } from "@playwright/test";

// Task 16 (spec 2026-12-18 §3–4): HOME on /home keeps the page, BACK and the browser's back go to the
// previous page of the site (never to an in-page anchor), with a hierarchical fallback.

const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(({ page }) => {
  expect(pageErrors.get(page) ?? [], "No uncaught browser errors").toEqual([]);
});

// Playwright's Windows WebKit crashes on a client return to /home with a native view transition (see
// hub.spec.ts): on WebKit the router takes its swap fallback. Production is unchanged.
test.beforeEach(async ({ page, browserName }) => {
  if (browserName !== "webkit") return;
  await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});

const PANEL = ".about-panel";
const expectOpen = (page: Page) => expect.poll(() => page.locator(PANEL).evaluate((el) => (el as HTMLElement).inert)).toBe(false);
const expectClosed = (page: Page) => expect(page.locator(PANEL)).toHaveAttribute("aria-hidden", "true");
const historyLength = (page: Page) => page.evaluate(() => history.length);

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
}

/** A same-origin link through the router, like a click on an in-page link. */
async function followRoute(page: Page, path: string) {
  await page.evaluate((href) => {
    const link = document.createElement("a");
    link.href = href;
    document.body.append(link);
    link.click();
    link.remove();
  }, path);
  await expect(page).toHaveURL(new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"));
  await expect(page.locator("#theme-toggle")).toBeEnabled();
}

/** home → story → read, the way a reader gets there (the story's "Read" link). */
async function toReading(page: Page) {
  await open(page, "/home");
  await followRoute(page, "/manifest/ai");
  await page.locator("[data-read-cta]").click();
  await expect(page).toHaveURL(/\/manifest\/ai\/read$/);
  await expect(page.locator("main h1")).toBeVisible();
  // Under the letters the text answers to nobody yet (passage.spec.ts).
  await expect(page.locator(".passage")).toHaveCount(0);
}

/** Counts router preparations and harbour:home events on the live document, and marks it. */
async function watch(page: Page) {
  await page.evaluate(() => {
    const seen = { preparations: 0, home: 0 };
    Reflect.set(window, "__seen", seen);
    Reflect.set(window, "__marker", "kept");
    document.addEventListener("astro:before-preparation", () => seen.preparations++);
    document.addEventListener("harbour:home", () => seen.home++);
  });
}
const seen = (page: Page) => page.evaluate(() => ({ ...(Reflect.get(window, "__seen") as object), marker: Reflect.get(window, "__marker") }));

/** The top of chapter `n` sits at the top of the page scroller. */
const chapterAtTop = (page: Page, n: number) =>
  expect
    .poll(() =>
      page.evaluate((n) => {
        const top = document.getElementById(String(n))!.getBoundingClientRect().top;
        return Math.abs(top - document.querySelector("[data-page-scroller]")!.getBoundingClientRect().top);
      }, n),
    )
    .toBeLessThan(2);

test.describe("HOME on /home", () => {
  test("does not navigate: same document, no request, the harbour is told", async ({ page }) => {
    await open(page, "/home");
    await page.waitForLoadState("networkidle");
    await watch(page);
    const length = await historyLength(page);
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.locator(".nav-home").click();
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/\/home$/);
    expect(await seen(page)).toEqual({ preparations: 0, home: 1, marker: "kept" });
    expect(await historyLength(page)).toBe(length);
    expect(requests.filter((url) => new URL(url).pathname === "/home")).toEqual([]);
    await expect(page.locator("[data-harbour][data-harbour-live]")).toHaveCount(1);
  });

  test("closes an open About exactly like its X", async ({ page }) => {
    await open(page, "/home");
    await watch(page);
    const length = await historyLength(page);
    await page.evaluate(() => Reflect.set(window, "__harbour", document.querySelector("[data-harbour]")));
    await page.locator("#nav-about").click();
    await expect(page).toHaveURL(/\/about$/);
    await expectOpen(page);
    await page.locator(".nav-home").click();
    await expect(page).toHaveURL(/\/home$/);
    await expectClosed(page);
    await expect(page.locator("#nav-about")).toHaveAttribute("aria-expanded", "false");
    // The X pops the overlay entry: the forward entry stays, nothing is stacked.
    expect(await historyLength(page)).toBe(length + 1);
    // The router sees that Back (about-panel.ts holds it), but the home is the same document and node.
    expect(await seen(page)).toMatchObject({ home: 0, marker: "kept" });
    expect(await page.evaluate(() => Reflect.get(window, "__harbour") === document.querySelector("[data-harbour]"))).toBe(true);
  });

  test("a modified click keeps the link's own behaviour", async ({ page }) => {
    await open(page, "/home");
    const prevented = await page.evaluate(() => {
      const results: boolean[] = [];
      // Last in the chain: record what the site did, then stop the browser from opening a tab.
      const record = (event: Event) => {
        results.push(event.defaultPrevented);
        event.preventDefault();
      };
      window.addEventListener("click", record);
      const home = document.querySelector<HTMLElement>(".nav-home")!;
      for (const init of [{ ctrlKey: true }, { shiftKey: true }, { altKey: true }, { metaKey: true }, { button: 1 }, {}]) {
        home.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init }));
      }
      window.removeEventListener("click", record);
      return results;
    });
    expect(prevented).toEqual([false, false, false, false, false, true]);
  });
});

test.describe("BACK and the browser's back", () => {
  test("a chapter anchor adds no entry: BACK leaves the read page in one press", async ({ page }) => {
    await toReading(page);
    const length = await historyLength(page);
    const depth = await page.evaluate(() => history.state?.portfolioDepth);
    await page.locator('nav.toc a[href="#5"]').click();
    await expect(page).toHaveURL(/\/manifest\/ai\/read#5$/);
    await chapterAtTop(page, 5);
    expect(await historyLength(page)).toBe(length);
    // The same anchor again, from elsewhere on the page: still no entry.
    await page.locator("[data-page-scroller]").evaluate((el) => (el.scrollTop = 0));
    await page.locator('nav.toc a[href="#5"]').click();
    await chapterAtTop(page, 5);
    expect(await historyLength(page)).toBe(length);
    // The entry keeps its own state (the router's and the site's).
    expect(await page.evaluate(() => history.state?.portfolioDepth)).toBe(depth);
    // Back to top scrolls and adds nothing either.
    await page.locator("[data-back-to-top]").click();
    await expect.poll(() => page.locator("[data-page-scroller]").evaluate((el) => el.scrollTop)).toBe(0);
    expect(await historyLength(page)).toBe(length);
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/manifest\/ai$/);
    await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/home$/);
  });

  test("browser back and forward cross home → story → read → chapter by pages", async ({ page }) => {
    await toReading(page);
    await page.locator('nav.toc a[href="#7"]').click();
    await expect(page).toHaveURL(/\/manifest\/ai\/read#7$/);
    await chapterAtTop(page, 7);
    await page.goBack();
    await expect(page).toHaveURL(/\/manifest\/ai$/);
    await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
    await page.goBack();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator("[data-harbour][data-harbour-live]")).toHaveCount(1);
    await page.goForward();
    await expect(page).toHaveURL(/\/manifest\/ai$/);
    await page.goForward();
    await expect(page).toHaveURL(/\/manifest\/ai\/read#7$/);
    await expect(page.locator("[data-reading]")).toHaveCount(1);
    // Where it was read: at the chapter.
    await chapterAtTop(page, 7);
    // The depth survives the round trip: BACK still uses history.
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/manifest\/ai$/);
  });

  test("a direct load of the read page goes back to the harbour, also after an anchor", async ({ page }) => {
    await open(page, "/manifest/ai/read");
    await page.locator('nav.toc a[href="#3"]').click();
    await expect(page).toHaveURL(/\/manifest\/ai\/read#3$/);
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator("[data-harbour]")).toHaveCount(1);
    // The story's parent is the harbour too.
    await open(page, "/manifest/wetware");
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/home$/);
  });

  test("after a reload BACK still returns to the previous page, also after an anchor", async ({ page }) => {
    await toReading(page);
    await page.locator('nav.toc a[href="#5"]').click();
    await expect(page).toHaveURL(/#5$/);
    await page.reload();
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/manifest\/ai$/);
  });

  test("About opened and closed in between leaves BACK to the previous page", async ({ page, isMobile }) => {
    test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
    await toReading(page);
    // With its X.
    await page.locator("#nav-about").click();
    await expectOpen(page);
    await page.locator("#nav-about").click();
    await expect(page).toHaveURL(/\/manifest\/ai\/read$/);
    await expectClosed(page);
    await page.locator('nav.toc a[href="#2"]').click();
    await expect(page).toHaveURL(/#2$/);
    // With the browser's back.
    await page.locator("#nav-about").click();
    await expectOpen(page);
    await page.goBack();
    await expect(page).toHaveURL(/\/manifest\/ai\/read#2$/);
    await expectClosed(page);
    await expect(page.locator("#nav-back")).toBeVisible();
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/manifest\/ai$/);
  });

  test("a /read-N redirect lands on the chapter and is not a step back", async ({ page }) => {
    await open(page, "/home");
    await page.goto("/manifest/ai/read-4");
    await expect(page).toHaveURL(/\/manifest\/ai\/read#4$/);
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    await chapterAtTop(page, 4);
    await page.goBack();
    await expect(page).toHaveURL(/\/home$/);
    // BACK, arriving there with no page of the site behind it in this document: the hierarchical parent.
    await page.goto("/manifest/ai/read-4");
    await expect(page).toHaveURL(/\/manifest\/ai\/read#4$/);
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/home$/);
  });

  test("a link with a fragment to another page keeps the fragment", async ({ page }) => {
    await open(page, "/manifest/ai");
    await followRoute(page, "/manifest/ai/read#6");
    await chapterAtTop(page, 6);
    // after-swap records the depth without touching the URL.
    await page.waitForTimeout(200);
    await expect(page).toHaveURL(/\/manifest\/ai\/read#6$/);
    expect(await page.evaluate(() => history.state?.portfolioDepth)).toBe(1);
  });

  test("BACK skips fragment entries the site did not make (the address bar)", async ({ page }) => {
    await toReading(page);
    const length = await historyLength(page);
    // Like editing the fragment in the address bar: the browser pushes stateless entries.
    for (const n of [3, 8]) await page.evaluate((n) => void (location.hash = String(n)), n);
    await expect(page).toHaveURL(/#8$/);
    expect(await historyLength(page)).toBe(length + 2);
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/manifest\/ai$/);
    await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
  });

  test("chapter links work on a fragment entry the site did not make", async ({ page, isMobile }) => {
    test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
    await toReading(page);
    await page.evaluate(() => void (location.hash = "3"));
    await expect(page).toHaveURL(/#3$/);
    expect(await page.evaluate(() => history.state)).toBeNull();
    const length = await historyLength(page);
    await page.locator('nav.toc a[href="#5"]').click();
    await expect(page).toHaveURL(/#5$/);
    await chapterAtTop(page, 5);
    expect(await historyLength(page)).toBe(length);
    // About opened from there keeps what the page's own entry recorded: the router's index, the depth.
    await page.locator("#nav-about").click();
    await expectOpen(page);
    expect(await page.evaluate(() => [typeof history.state?.index, history.state?.portfolioDepth])).toEqual(["number", 2]);
    await page.locator("#nav-about").click();
    await expectClosed(page);
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/manifest\/ai$/);
  });

  for (const [when, gap] of [["while the page is on its way", true], ["at once", false]] as const) {
    test(`a second BACK ${when} never leaves the site`, async ({ page }) => {
      // Arrived from outside: the entry before the story is not the site's.
      await page.goto("about:blank");
      await open(page, "/manifest/ai");
      await page.locator("[data-read-cta]").click();
      await expect(page).toHaveURL(/\/read$/);
      await expect(page.locator("[data-reading]")).toHaveCount(1);
      await page.route("**/manifest/ai", async (route) => {
        await new Promise((done) => setTimeout(done, 1500));
        await route.continue().catch(() => {});
      });
      if (gap) {
        await page.locator("#nav-back").click();
        // The entry is the story's already, its page is still loading.
        await expect(page).toHaveURL(/\/manifest\/ai$/, { timeout: 1000 });
        await page.locator("#nav-back").click();
        await expect(page).toHaveURL(/\/home$/);
        await expect(page.locator("[data-harbour]")).toHaveCount(1);
        expect(await page.evaluate(() => history.state?.portfolioDepth)).toBe(1);
      } else {
        // (Counted too: WebKit makes one step of two asked for at once, whoever asks.)
        const asked = await page.evaluate(() => {
          const back = document.querySelector<HTMLElement>("#nav-back")!, own = history.back.bind(history);
          let count = 0;
          history.back = () => {
            count++;
            own();
          };
          back.click();
          back.click();
          Reflect.deleteProperty(history, "back");
          return count;
        });
        expect(asked, "one step back asked for").toBe(1);
        await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
        await expect(page).toHaveURL(/\/manifest\/ai$/);
      }
    });
  }

  test("BACK lets go by itself of a step back that never lands", async ({ page }) => {
    await toReading(page);
    await page.evaluate(() => {
      history.back = () => void Reflect.set(window, "__asked", (Reflect.get(window, "__asked") as number | undefined ?? 0) + 1);
    });
    await page.locator("#nav-back").click();
    expect(await page.evaluate(() => Reflect.get(window, "__asked"))).toBe(1);
    // The browser's own again. Within the second a press is still the same BACK; then it is a new one.
    await page.evaluate(() => Reflect.deleteProperty(history, "back"));
    await expect(async () => {
      await page.locator("#nav-back").click();
      await expect(page).toHaveURL(/\/manifest\/ai$/, { timeout: 200 });
    }).toPass({ timeout: 4000 });
    await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
  });

  test("a chapter link clicked while About is still closing adds no entry", async ({ page, isMobile }) => {
    test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
    await toReading(page);
    await page.locator("#nav-about").click();
    await expectOpen(page);
    const length = await historyLength(page);
    const closing = await page.evaluate(async () => {
      document.querySelector<HTMLElement>("#nav-about")!.click();
      while (location.pathname === "/about") await new Promise((done) => setTimeout(done, 1));
      const hidden = document.querySelector(".about-panel")!.getAttribute("aria-hidden");
      document.querySelector<HTMLElement>('nav.toc a[href="#4"]')!.click();
      return hidden === "false";
    });
    expect(closing, "the panel was still closing").toBe(true);
    await expect(page).toHaveURL(/#4$/);
    expect(await historyLength(page)).toBe(length);
    expect(await page.evaluate(() => history.state?.portfolioDepth)).toBe(2);
  });

  test("/404 goes back to the page before it, or to the harbour", async ({ page }) => {
    await open(page, "/manifest/ai");
    await followRoute(page, "/404");
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/manifest\/ai$/);
    await open(page, "/404");
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/home$/);
  });
});

test.describe("deferred Task 11 items", () => {
  test("M-6: a page reached with About open counts one more step back", async ({ page, isMobile }) => {
    test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
    await open(page, "/manifest/ai");
    expect(await page.evaluate(() => history.state?.portfolioDepth ?? 0)).toBe(0);
    await page.locator("#nav-about").click();
    await expectOpen(page);
    // The router's last location is still the story: the link pushes a new entry all the same.
    await followRoute(page, "/manifest/ai");
    await expectClosed(page);
    expect(await page.evaluate(() => history.state?.portfolioDepth)).toBe(1);
  });

  test("M-5: back onto an About entry recorded over another page restores that page", async ({ page, isMobile }) => {
    test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
    await open(page, "/manifest/ai");
    await page.locator("#nav-about").click();
    await expectOpen(page);
    await page.locator(".nav-home").click();
    await expect(page).toHaveURL(/\/home$/);
    await expectClosed(page);
    await expect(page.locator("[data-harbour]")).toHaveCount(1);
    await page.goBack();
    await expect(page).toHaveURL(/\/about$/);
    await expectOpen(page);
    await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
    await expect(page.locator("[data-harbour]")).toHaveCount(0);
    await page.locator("#nav-about").click();
    await expect(page).toHaveURL(/\/manifest\/ai$/);
    await expectClosed(page);
    await expect(page.locator("main h1")).toBeVisible();
    // Forward onto the same entry, now recorded over the page that is there: no swap.
    await page.evaluate(() => Reflect.set(window, "__story", document.querySelector("[data-story-symbol]")));
    await page.goForward();
    await expect(page).toHaveURL(/\/about$/);
    await expectOpen(page);
    expect(await page.evaluate(() => Reflect.get(window, "__story") === document.querySelector("[data-story-symbol]"))).toBe(true);
  });

  test("back onto an About entry recorded over a scrolled chapter restores the place under it", async ({ page, isMobile }) => {
    test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
    await open(page, "/manifest/ai/read#5");
    await page.locator("[data-page-scroller]").evaluate((el) => void (el.scrollTop += 700));
    const place = await page.locator("[data-page-scroller]").evaluate((el) => el.scrollTop);
    await page.locator("#nav-about").click();
    await expectOpen(page);
    await page.locator(".nav-home").click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator("[data-harbour]")).toHaveCount(1);
    await page.goBack();
    await expect(page).toHaveURL(/\/about$/);
    await expectOpen(page);
    await expect(page.locator("[data-reading]")).toHaveCount(1);
    const top = () => page.locator("[data-page-scroller]").evaluate((el) => el.scrollTop);
    await expect.poll(top).toBeCloseTo(place, 0);
    await page.locator("#nav-about").click();
    await expect(page).toHaveURL(/\/manifest\/ai\/read#5$/);
    await expectClosed(page);
    expect(Math.abs((await top()) - place)).toBeLessThan(1);
  });

  test("M-3: opening About moves the focus out of the page it covers", async ({ page, isMobile }) => {
    test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
    await open(page, "/manifest/ai");
    await page.locator("#main-content").focus();
    // A mouse click that focuses nothing (Safari): the panel must still take the focus out of main.
    await page.evaluate(() =>
      document.querySelector("#nav-about")!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 })),
    );
    await expectOpen(page);
    await expect(page.locator("#nav-about")).toBeFocused();
  });

  test("M-4: the skip link leads into the open panel, without a history entry", async ({ page }) => {
    await open(page, "/home");
    const skip = page.locator(".skip-link");
    await expect(skip).toHaveAttribute("href", "#main-content");
    await page.locator("#nav-about").click();
    await expectOpen(page);
    await expect(skip).toHaveAttribute("href", "#about-panel");
    const length = await historyLength(page);
    await skip.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".about-scroll")).toBeFocused();
    await expect(page).toHaveURL(/\/about$/);
    expect(await historyLength(page)).toBe(length);
    await page.locator("#nav-about").click();
    await expectClosed(page);
    await expect(skip).toHaveAttribute("href", "#main-content");
    // Closed, it skips to the page again (the URL keeps the fragment, as without JS, but no entry).
    await skip.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
    expect(await historyLength(page)).toBe(length);
  });
});

test.describe("a page feature that fails", () => {
  /** What console.error said of the failure made for the test. */
  const complaints = (page: Page) => {
    const said: string[] = [];
    page.on("console", (message) => message.type() === "error" && /broken for the test/.test(message.text()) && said.push(message.text()));
    return said;
  };
  // The one that failed leaves an observer behind, on a page that is gone: WebKit may have a word to say on it.
  test.afterEach(({ page }) => {
    pageErrors.set(page, pageErrors.get(page)!.filter((message) => !message.startsWith("ResizeObserver loop")));
  });

  test("to mount costs itself only, and is not tried again on the same page", async ({ page }) => {
    const said = complaints(page);
    // The text's reveal is the first of the page's features to ask for one; the contents' tracker asks later.
    await page.addInitScript(() => {
      const Real = window.IntersectionObserver;
      let first = true;
      Reflect.set(window, "__made", 0);
      window.IntersectionObserver = class extends Real {
        constructor(...args: ConstructorParameters<typeof Real>) {
          super(...args);
          Reflect.set(window, "__made", (Reflect.get(window, "__made") as number) + 1);
          if (location.pathname.endsWith("/read") && first) {
            first = false;
            throw new Error("broken for the test");
          }
        }
      };
    });
    await open(page, "/manifest/ai/read");
    await expect(page.locator(".scroll-rail")).toHaveCount(1);
    await page.locator("[data-page-scroller]").evaluate((el) => void (el.scrollTop = 20_000));
    await expect(page.locator('nav.toc a[aria-current="true"]'), "the contents follow").toHaveCount(1);
    await page.waitForLoadState("load");
    await page.waitForTimeout(300);
    expect(said).toHaveLength(1);
    expect(await page.evaluate(() => Reflect.get(window, "__made")), "the reveal's, and the contents'").toBe(2);
    // And the way out is whole.
    await page.locator(".nav-home").click();
    await expect(page.locator("[data-harbour][data-harbour-live]")).toHaveCount(1);
    await expect(page.locator(".passage")).toHaveCount(0);
  });

  test("to end leaves the next page in the visitor's theme and language, and the others ended", async ({ page }) => {
    const said = complaints(page);
    await open(page, "/manifest/ai/read");
    await page.locator("#theme-toggle").click();
    await page.locator(".language-control").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator(".scroll-rail")).toHaveCount(1);
    await page.evaluate(() => {
      // While the page is changed, and no longer.
      const { disconnect } = ResizeObserver.prototype;
      const fail = () => {
        throw new Error("broken for the test");
      };
      document.addEventListener("astro:before-preparation", (event) => {
        const { loader } = event;
        event.loader = async () => {
          await loader();
          ResizeObserver.prototype.disconnect = fail;
        };
      }, { once: true });
      document.addEventListener("astro:after-swap", () => (ResizeObserver.prototype.disconnect = disconnect), { once: true, capture: true });
    });
    await followRoute(page, "/manifest/wetware");
    await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
    expect(said.length, "the reveal, the smooth scroll and the rail: each was asked to end").toBeGreaterThanOrEqual(3);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator(".contact-control")).toContainText(/contact/i);
    await expect(page).toHaveTitle(/\S/);
    await expect(page.locator(".skip-link")).toHaveText(/skip/i);
  });
});

test("HOME from the keyboard leaves no ring round the whole page", async ({ page }) => {
  await open(page, "/manifest/ai");
  await page.locator(".nav-home").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator("[data-harbour][data-harbour-live]")).toHaveCount(1);
  await expect(page.locator("#main-content")).toBeFocused();
  await expect(page.locator("#main-content")).toHaveCSS("outline-style", "none");
});

test("the styles carry no font inside them", async ({ page }) => {
  await open(page, "/home");
  const found = await page.evaluate(async () => {
    const sheets = Array.from(document.querySelectorAll<HTMLLinkElement>("link[rel='stylesheet']"), (link) => link.href);
    const texts = [...await Promise.all(sheets.map(async (href) => (await fetch(href)).text())), ...Array.from(document.querySelectorAll("style"), (style) => style.textContent ?? "")];
    return { faces: texts.join("").match(/@font-face/g)?.length ?? 0, inside: texts.join("").match(/url\(["']?data:[^,]{0,40}(font|woff)/g) ?? [] };
  });
  expect(found.faces).toBeGreaterThan(0);
  expect(found.inside).toEqual([]);
});
