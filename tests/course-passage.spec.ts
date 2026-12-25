import { test, expect, type Page, type Route } from "@playwright/test";
import { distance, paintedArea } from "./helpers/pixels";

// Task 7 (spec 2026-12-23-course-navigation-transitions-design): the ways between the home, the course's index and its
// lessons. What is pressed becomes the page that opens; whatever happens, the right page is left whole, in its place.

const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, browserName }) => {
  const messages: string[] = [];
  errors.set(page, messages);
  page.on("pageerror", (error) => messages.push(error.message));
  // What each passage was made of, looked at on every frame: nobody could ask in time.
  await page.addInitScript(() => {
    const seen = { layers: 0, flights: 0, double: 0, none: 0, openings: 0, fronts: [] as number[] };
    Reflect.set(window, "seen", seen);
    new MutationObserver((records) => {
      for (const { addedNodes } of records) for (const node of addedNodes) if (node instanceof Element && node.classList.contains("passage")) {
        seen.layers++;
        if (node.querySelector(".passage__title")) seen.flights++;
      }
    }).observe(document, { childList: true, subtree: true });
    const look = () => {
      const flight = document.querySelector(".passage__title"), id = Reflect.get(window, "flying") as string | undefined;
      if (document.querySelector("[data-harbour-opening]")) seen.openings++;
      if (id) {
        const own = [...document.querySelectorAll(`[data-lesson-title="${id}"] [data-locale]`)].filter((el) => el.getClientRects().length && getComputedStyle(el).opacity !== "0");
        const flying = !!flight && getComputedStyle(flight).opacity !== "0";
        if (own.length + Number(flying) > 1) seen.double++;
        if (own.length + Number(flying) < 1) seen.none++;
      }
      const front = document.querySelector(".passage__paper polygon")?.getAttribute("points")?.split(" ").map((corner) => Number(corner.split(",")[1]));
      if (front?.length) seen.fronts.push(Math.max(...front) - Math.min(...front) && front[0] - front[2]);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  // Playwright's Windows WebKit and native view transitions: see navigation.spec.ts.
  if (browserName === "webkit") await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});
test.afterEach(({ page }) => expect(errors.get(page), "No uncaught browser errors").toEqual([]));

const INDEX = "/learn/ai", FIRST = "/learn/ai/fondamenti/che-cos-e-un-modello", SECOND = "/learn/ai/fondamenti/valutare-un-modello";
const LAYER = ".passage", TOWER = 'a[data-harbour-link][data-id="learn"]';
interface Seen { layers: number; flights: number; double: number; none: number; openings: number; fronts: number[] }
const seen = (page: Page) => page.evaluate(() => Reflect.get(window, "seen") as Seen);
const topOf = (page: Page) => page.locator("[data-page-scroller]").evaluate((el) => el.scrollTop);
const titleAt = (page: Page, url: string) => page.locator(`a[data-lesson-title][href="${url}"]`);

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  if (url === "/home") await expect.poll(() => page.locator("[data-harbour]").evaluate((root) => (root as HTMLElement).harbourProbe?.state().entrance.phase), { timeout: 15_000 }).toMatch(/done|none/);
}
/** The page is there, whole, and nothing is left of the way to it. */
async function on(page: Page, url: string) {
  await expect(page).toHaveURL(new RegExp(`${url}$`));
  if (url === "/home") await expect(page.locator("[data-harbour]")).toHaveCount(1);
  else await expect(page.locator(url === INDEX ? "[data-course-map]" : "[data-lesson]")).toHaveCount(1);
  await expect(page.locator(LAYER)).toHaveCount(0);
  await expect(page.locator("[data-in-flight]")).toHaveCount(0);
  expect(await page.evaluate(() => [(Reflect.get(window, "passageTickers") as number | undefined) ?? 0, Object.hasOwn(document, "startViewTransition")])).toEqual([0, false]);
}
/** Watches that lesson's title on every frame: never two, never none. */
const follow = (page: Page, url: string) => page.evaluate((url) => {
  const link = document.querySelector<HTMLElement>(`a[data-lesson-title][href="${url}"]`) ?? document.querySelector<HTMLElement>("h1[data-lesson-title]")!;
  Reflect.set(window, "flying", link.dataset.lessonTitle);
}, url);
const unfollow = (page: Page) => page.evaluate(() => void Reflect.deleteProperty(window, "flying"));
async function hold(page: Page, url: string) {
  let release!: () => void;
  const held = new Promise<void>((done) => (release = done));
  await page.route(`**${url}`, async (route: Route) => {
    await held;
    await route.continue().catch(() => {});
  });
  return release;
}
async function scrollTo(page: Page, top: number) {
  await page.locator("[data-page-scroller]").evaluate((el, top) => void (el.scrollTop = top), top);
  await page.waitForTimeout(350);
}

// --- The title --------------------------------------------------------------------------------------

for (const how of ["click", "keyboard"] as const) {
  test(`index to lesson by ${how}, and BACK: the title goes there and comes back, one on every frame`, async ({ page }) => {
    await open(page, INDEX);
    const link = titleAt(page, SECOND);
    await link.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(350);
    const before = await topOf(page);
    await follow(page, SECOND);
    if (how === "click") await link.click();
    else {
      await link.focus();
      await page.keyboard.press("Enter");
    }
    await on(page, SECOND);
    await expect(page.locator("#main-content")).toBeFocused();
    expect(await seen(page)).toMatchObject({ layers: 1, flights: 1, double: 0, none: 0 });
    await page.locator("#nav-back").click();
    await on(page, INDEX);
    expect(await seen(page)).toMatchObject({ layers: 2, flights: 2, double: 0, none: 0 });
    expect(Math.abs((await topOf(page)) - before)).toBeLessThan(2);
    await page.goForward();
    await on(page, SECOND);
    expect(await seen(page)).toMatchObject({ layers: 3, flights: 3, double: 0, none: 0 });
  });
}

// (The longest title of today, and one that takes three lines at least at the head of its page.)
const LONG = "Una discesa del gradiente che non finisce sulla prima riga e nemmeno sulla seconda";
for (const [width, lang, name] of [[320, "it"], [320, "en"], [390, "it"], [1280, "en"], [320, "it", LONG], [390, "it", LONG]] as const) {
  test(`it lands on the real one, however it wraps: ${width} px, ${lang}${name ? ", three lines" : ""}`, async ({ page }) => {
    test.slow();
    if (name) await page.route(/\/learn\/ai(\/|$)/, async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()).replaceAll("La discesa del gradiente", name) });
    });
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript((lang) => localStorage.setItem("portfolio-language", lang), lang);
    await page.clock.install({ time: new Date("2026-12-23T10:00:00") });
    await open(page, INDEX);
    const longest = await page.locator("a[data-lesson-title]").evaluateAll((all) => {
      const link = (all as HTMLAnchorElement[]).reduce((a, b) => (b.innerText.length > a.innerText.length ? b : a));
      link.scrollIntoView({ block: "center" });
      return link.pathname;
    });
    await page.waitForTimeout(350);
    await page.clock.pauseAt(new Date("2026-12-23T11:00:00"));
    const last = async () => {
      // To the last frame of the flight: its words are then where they stop.
      let place: string | null = null;
      for (let i = 0; i < 200; i++) {
        const now = await page.evaluate(() => {
          const words = [...document.querySelectorAll<HTMLElement>(".passage__title > span")];
          return words.length ? JSON.stringify(words.filter((el) => Number(el.style.opacity) > 0.99).map((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const { left, top, width } = range.getBoundingClientRect();
            return [left, top, width];
          })) : null;
        });
        if (place && !now) return JSON.parse(place) as number[][];
        place = now ?? place;
        await page.clock.runFor(16);
        await page.waitForTimeout(5);
      }
      throw new Error("the title never landed");
    };
    const real = () => page.evaluate(() => {
      const id = document.querySelector<HTMLElement>("h1[data-lesson-title]")?.dataset.lessonTitle ?? (Reflect.get(window, "left") as string);
      Reflect.set(window, "left", id);
      const text = [...document.querySelectorAll<HTMLElement>(`[data-lesson-title="${id}"] [data-locale]`)].find((el) => el.getClientRects().length)!;
      const node = text.firstChild!, range = document.createRange();
      return [...node.textContent!.matchAll(/[^\s-]+-*|-+/g)].map(({ 0: word, index }) => {
        range.setStart(node, index);
        range.setEnd(node, index + word.length);
        const { left, top, width } = range.getBoundingClientRect();
        return [left, top, width];
      });
    });
    for (const go of [(url: string) => page.evaluate((url) => document.querySelector<HTMLElement>(`a[href="${url}"]`)!.click(), url), () => page.evaluate(() => history.back())]) {
      await go(longest);
      const flown = await last(), there = await real();
      if (name) expect(new Set(there.map(([, top]) => Math.round(top))).size).toBeGreaterThan(1);
      expect(flown).toHaveLength(there.length);
      flown.forEach((word, i) => word.forEach((value, k) => expect(Math.abs(value - there[i][k]), `word ${i}, ${"xyw"[k]}`).toBeLessThan(1)));
      for (let i = 0; i < 40; i++) await page.clock.runFor(16);
    }
  });
}

test("the swap at the end cannot be seen", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "pixel by pixel, on Chromium");
  await page.clock.install({ time: new Date("2026-12-23T10:00:00") });
  await open(page, INDEX);
  await page.clock.pauseAt(new Date("2026-12-23T11:00:00"));
  await page.evaluate((url) => document.querySelector<HTMLElement>(`a[href="${url}"]`)!.click(), FIRST);
  const box = async () => page.locator("h1[data-lesson-title]").evaluate((el) => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    return { left, top, right, bottom };
  });
  let before: Awaited<ReturnType<typeof paintedArea>> | null = null;
  for (let i = 0; i < 200; i++) {
    await page.clock.runFor(16);
    await page.waitForTimeout(5);
    const state = await page.evaluate(() => [!!document.querySelector(".passage__title"), !!document.querySelector("h1[data-lesson-title]")]);
    if (!state[0] && before) break;
    if (state[1]) before = await paintedArea(page, await box());
  }
  const after = await paintedArea(page, await box());
  const off = after.filter((pixel, i) => distance(pixel, before![i]) > 200).length;
  const ink = after.filter((pixel) => distance(pixel, after[0]) > 200).length;
  expect(ink).toBeGreaterThan(200);
  expect(off).toBeLessThan(ink * 0.1);
});

test("a slow lesson: the title never stands still while it waits, and its chapters are all there at the end", async ({ page }) => {
  await open(page, INDEX);
  await titleAt(page, SECOND).evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(350);
  const release = await hold(page, SECOND);
  // (A browser just started may draw nothing for a second: it is to be drawing.)
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await titleAt(page, SECOND).evaluate((el: HTMLElement) => el.click());
  const top = () => page.locator(".passage__title > span").first().evaluate((el) => el.getBoundingClientRect().top);
  await page.waitForTimeout(400);
  for (let i = 0, last = await top(); i < 4; i++) {
    await page.waitForTimeout(300);
    const now = await top();
    expect(Math.abs(now - last), `after ${i + 1} waits`).toBeGreaterThan(1);
    last = now;
  }
  release();
  await on(page, SECOND);
  await expect(page.locator("[data-folded]")).toHaveCount(0);
});

test("the language switched in between: the other words come back", async ({ page }) => {
  await open(page, INDEX);
  await titleAt(page, SECOND).click();
  await on(page, SECOND);
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await follow(page, SECOND);
  await page.goBack();
  await on(page, INDEX);
  expect(await seen(page)).toMatchObject({ flights: 2, double: 0, none: 0 });
});

test("from the foot of a lesson the title does not fly: its row is in sight, and marked", async ({ page }) => {
  await open(page, INDEX);
  const last = await page.locator("a[data-lesson-title]").last().getAttribute("href");
  await open(page, last!);
  await scrollTo(page, 1e6);
  await page.locator("nav.after li:last-child a").click();
  await on(page, INDEX);
  expect(await seen(page)).toMatchObject({ layers: 1, flights: 0 });
  const row = page.locator("li[data-left]");
  await expect(row).toHaveCount(1);
  await expect(row.locator("a")).toHaveAttribute("href", last!);
  await expect(row).toBeInViewport({ ratio: 0.9 });
});

// --- Lesson to lesson -------------------------------------------------------------------------------

test("lesson to lesson: up towards the next, down towards the previous, and back to the exact place", async ({ page }) => {
  await open(page, FIRST);
  await scrollTo(page, 1e6);
  // (Where the reader sees it: a demo further up, drawn late, makes the page taller.)
  const placeOf = () => page.locator('[data-way="next"]').evaluate((el) => el.getBoundingClientRect().top);
  const place = await placeOf();
  await page.locator('[data-way="next"] a').click();
  await on(page, SECOND);
  expect(await topOf(page)).toBe(0);
  const up = await seen(page);
  expect(up).toMatchObject({ layers: 1, flights: 0 });
  // (The page goes first: the solid strip's first corner is at the end its paper comes from.)
  expect(up.fronts.find(Boolean), "from the bottom").toBeGreaterThan(0);
  await page.goBack();
  await on(page, FIRST);
  await expect.poll(async () => Math.abs((await placeOf()) - place)).toBeLessThan(2);
  await page.goForward();
  await on(page, SECOND);
  await page.evaluate(() => void ((Reflect.get(window, "seen") as Seen).fronts.length = 0));
  await page.locator('[data-way="previous"] a').evaluate((el) => (el as HTMLElement).click());
  await on(page, FIRST);
  expect((await seen(page)).fronts.find(Boolean), "from the top").toBeLessThan(0);
  expect(await topOf(page)).toBe(0);
});

test("back in the middle of a lesson: at the exact place, with no title on the way", async ({ page }) => {
  await open(page, INDEX);
  await titleAt(page, FIRST).click();
  await on(page, FIRST);
  await scrollTo(page, 2500);
  const spot = await page.evaluate(() => [...document.querySelectorAll("[data-lesson] section")].map((el) => el.getBoundingClientRect().top).find((top) => top > 0)!);
  await page.goBack();
  await on(page, INDEX);
  await page.goForward();
  await on(page, FIRST);
  await expect.poll(async () => Math.abs((await page.evaluate(() => [...document.querySelectorAll("[data-lesson] section")].map((el) => el.getBoundingClientRect().top).find((top) => top > 0)!)) - spot)).toBeLessThan(2);
  expect((await seen(page)).flights).toBe(1);
});

// --- From the home ----------------------------------------------------------------------------------

test("the home to the index: the tower's light, by click, keyboard and Forward; and back to the town", async ({ page, isMobile }) => {
  await open(page, "/home");
  const tower = page.locator(TOWER);
  if (isMobile) await tower.tap(); // the first lights it
  await (isMobile ? tower.tap() : tower.click());
  await on(page, INDEX);
  expect((await seen(page)).openings).toBeGreaterThan(5);
  expect((await seen(page)).layers).toBe(1);
  for (const go of [() => page.goForward(), async () => {
    await tower.focus();
    await page.keyboard.press("Enter");
  }]) {
    await page.goBack();
    await on(page, "/home");
    await expect(page.locator("[data-harbour-live]")).toHaveCount(1);
    await page.waitForTimeout(1500);
    const before = (await seen(page)).openings;
    await go();
    await on(page, INDEX);
    expect((await seen(page)).openings).toBeGreaterThan(before);
  }
});

test("a slow index: the light goes on slowly, with the town still there; interrupted, the town is whole, and stays so", async ({ page }) => {
  await open(page, "/home");
  const release = await hold(page, INDEX);
  await page.locator(TOWER).evaluate((el) => (el as HTMLElement).click());
  const spread = () => page.locator("[data-harbour]").evaluate((root) => (root as HTMLElement).harbourProbe!.state().wipe);
  await page.waitForTimeout(1500);
  const half = await spread();
  await page.waitForTimeout(1000);
  const later = await spread();
  expect(half).toBeGreaterThan(0.4);
  expect(later, "it does not stand still").toBeGreaterThan(half + 0.01);
  expect(later, "nor cover the town").toBeLessThan(0.88);
  await expect(page.locator(LAYER)).toHaveCount(1);
  await expect(page.locator("[data-harbour]")).toHaveAttribute("data-harbour-opening", "learn");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(LAYER)).toHaveCount(0);
  await expect(page.locator("[data-harbour]")).not.toHaveAttribute("data-harbour-opening", /./);
  expect(await spread()).toBe(0);
  release();
  await on(page, INDEX);
});

test("with the scene paused the index is there at once", async ({ page }) => {
  await open(page, "/home");
  await page.locator("[data-harbour-pause]").click();
  await page.locator(TOWER).evaluate((el) => (el as HTMLElement).click());
  await on(page, INDEX);
  expect(await seen(page)).toMatchObject({ layers: 0, openings: 0 });
});

// --- Ended, late, failed ----------------------------------------------------------------------------

const INTERRUPTIONS = {
  key: () => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })),
  wheel: () => void document.querySelector("main")!.dispatchEvent(new WheelEvent("wheel", { deltaY: 10, bubbles: true })),
  click: () => void document.querySelector("main")!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })),
};
for (const [name, act] of Object.entries(INTERRUPTIONS)) {
  test(`a ${name} ends it at once, before the page comes and after`, async ({ page }) => {
    await open(page, INDEX);
    const release = await hold(page, SECOND);
    await titleAt(page, SECOND).click();
    await page.waitForTimeout(400);
    // There is always something to see, the title first.
    await expect(page.locator(".passage__title")).toHaveCount(1);
    await page.evaluate(act);
    expect(await page.locator(LAYER).count()).toBe(0);
    await expect(page.locator("[data-in-flight]")).toHaveCount(0);
    release();
    await on(page, SECOND);
    await page.unroute(`**${SECOND}`);
    await page.goBack();
    await on(page, INDEX);
    const ended = page.evaluate((act) => new Promise<number>((done) => {
      const look = () => {
        if (!document.querySelector(".passage") || !document.querySelector("[data-lesson]")) return requestAnimationFrame(look);
        new Function(`(${act})()`)();
        done(document.querySelectorAll(".passage, [data-in-flight]").length);
      };
      requestAnimationFrame(look);
    }), act.toString());
    await titleAt(page, SECOND).click();
    expect(await ended).toBe(0);
    await on(page, SECOND);
  });
}

test("a row that can be seen again answers, with the rest still on its way", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T10:00:00") });
  await open(page, INDEX);
  await titleAt(page, SECOND).click();
  await on(page, SECOND);
  await page.clock.pauseAt(new Date("2026-12-23T11:00:00"));
  await page.evaluate(() => history.back());
  const row = titleAt(page, FIRST);
  await expect.poll(async () => (await page.clock.runFor(16), page.locator("[data-course-map]").count()), { intervals: [10] }).toBe(1);
  // How far the paper has gone back at that height, in shares of its band.
  const past = () => row.evaluate((el) => {
    const strips = [...document.querySelectorAll(".passage__paper polygon")].map((strip) => strip.getAttribute("points")!.split(/[ ,]/).map(Number));
    const box = el.getBoundingClientRect(), y = box.top + box.height / 2;
    return strips.filter((points) => points[1] < y).length;
  });
  await expect.poll(async () => (await page.clock.runFor(16), past()), { intervals: [10] }).toBeLessThan(9);
  await expect(page.locator(LAYER)).toHaveCount(1);
  const box = (await row.boundingBox())!;
  await page.mouse.click(box.x + 20, box.y + box.height / 2);
  await page.clock.resume();
  await on(page, FIRST);
});

test("another navigation takes over", async ({ page }) => {
  await open(page, INDEX);
  const release = await hold(page, SECOND);
  await titleAt(page, SECOND).click();
  await expect(page.locator(LAYER)).toHaveCount(1);
  await page.locator(".nav-home").click();
  await on(page, "/home");
  release();
  await page.waitForTimeout(300);
  await on(page, "/home");
});

test("a page that fails gives the index back, whole, and leaves the rest to the browser", async ({ page }) => {
  await open(page, INDEX);
  let asked = 0, release!: () => void;
  const held = new Promise<void>((done) => (release = done));
  await page.route(`**${SECOND}`, async (route) => {
    if (!asked++) {
      await new Promise((done) => setTimeout(done, 400));
      return route.abort();
    }
    await held;
    await route.continue().catch(() => {});
  });
  // (Playwright cannot ask a page that is being left: it writes down by itself how it was.)
  await page.evaluate((url) => {
    const link = document.querySelector<HTMLElement>(`a[href="${url}"]`)!;
    // (Not frame by frame: WebKit may draw no more of them once the browser's own load has begun.)
    new MutationObserver((_, watch) => {
      if (document.querySelector(".passage")) return sessionStorage.setItem("was", "flying");
      if (sessionStorage.getItem("was") !== "flying") return;
      sessionStorage.setItem("was", `whole ${document.querySelectorAll("[data-in-flight]").length}`);
      watch.disconnect();
    }).observe(document, { childList: true, subtree: true });
    link.click();
  }, SECOND);
  await expect.poll(() => asked).toBe(2);
  await new Promise((done) => setTimeout(done, 300));
  release();
  await on(page, SECOND);
  expect(await page.evaluate(() => sessionStorage.getItem("was"))).toBe("whole 0");
});

// --- At once ----------------------------------------------------------------------------------------

test("reduced motion: every page simply changes, and the row left is still in sight", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/home");
  await page.locator(TOWER).evaluate((el) => (el as HTMLElement).click());
  await on(page, INDEX);
  const last = page.locator("a[data-lesson-title]").last(), url = (await last.getAttribute("href"))!;
  await last.click();
  await on(page, url);
  await page.locator(`.head .place a[href="${INDEX}"]`).click();
  await on(page, INDEX);
  await expect(titleAt(page, url)).toBeInViewport();
  expect(await seen(page)).toMatchObject({ layers: 0, openings: 0 });
});

test("About open over a lesson, and a click for a new tab, start nothing", async ({ page, isMobile }) => {
  await open(page, INDEX);
  const left = await page.evaluate((url) => {
    let prevented = true;
    window.addEventListener("click", (event) => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    }, { once: true });
    document.querySelector(`a[href="${url}"]`)!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true, metaKey: true }));
    return !prevented;
  }, FIRST);
  expect(left, "the click is the browser's").toBe(true);
  await titleAt(page, FIRST).click();
  await on(page, FIRST);
  // (On a small screen the bar of a page to read has no ABOUT.)
  if (isMobile) return;
  await page.locator("#nav-about").click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "false");
  await page.evaluate(() => history.go(-2));
  await on(page, INDEX);
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "true");
  expect((await seen(page)).layers).toBe(1);
});

test("no second animation where the browser has shown the way back by itself (a swipe)", async ({ page }) => {
  await open(page, INDEX);
  await titleAt(page, FIRST).click();
  await on(page, FIRST);
  await page.evaluate(() => {
    Object.defineProperty(PopStateEvent.prototype, "hasUAVisualTransition", { configurable: true, get: () => true });
    Reflect.set(window, "painted", 0);
    const look = () => {
      if (document.querySelector(".passage, [data-in-flight]")) Reflect.set(window, "painted", 1);
      if (document.querySelector("[data-lesson]")) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    history.back();
  });
  await on(page, INDEX);
  expect(await page.evaluate(() => Reflect.get(window, "painted") as number)).toBe(0);
  await expect(page.locator("[data-left]")).toHaveCount(0);
});

test("ten round trips leave nothing behind", async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => {
    // Listeners alive on the window and the document: added, not removed, their signal not aborted.
    const live = { count: 0 };
    Reflect.set(window, "__listeners", live);
    for (const target of [window, document] as EventTarget[]) {
      const add = target.addEventListener.bind(target), remove = target.removeEventListener.bind(target);
      target.addEventListener = (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
        const settings = typeof options === "object" ? options : {};
        if (!settings.once) {
          live.count++;
          settings.signal?.addEventListener("abort", () => live.count--);
        }
        add(type, listener, options);
      };
      target.removeEventListener = (type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => {
        live.count--;
        remove(type, listener, options);
      };
    }
  });
  await open(page, "/home");
  const trip = async () => {
    await page.locator(TOWER).evaluate((el) => (el as HTMLElement).click());
    await on(page, INDEX);
    await titleAt(page, FIRST).click();
    await on(page, FIRST);
    await page.locator('[data-way="next"] a').evaluate((el) => (el as HTMLElement).click());
    await on(page, SECOND);
    await page.goBack();
    await on(page, FIRST);
    await page.goBack();
    await on(page, INDEX);
    await page.goBack();
    await on(page, "/home");
    await expect(page.locator("[data-harbour-live]")).toHaveCount(1);
  };
  const state = () => page.evaluate(() => ({ listeners: (Reflect.get(window, "__listeners") as { count: number }).count, onRoot: document.documentElement.children.length, tickers: document.querySelector<HTMLElement>("[data-harbour]")!.dataset.harbourTickers }));
  await trip();
  await page.waitForTimeout(500);
  const once = await state();
  for (let i = 0; i < 9; i++) await trip();
  await page.waitForTimeout(500);
  const ten = await state();
  expect(ten.onRoot).toBe(2);
  expect(ten.tickers).toBe("1");
  expect(ten.listeners).toBeLessThanOrEqual(once.listeners);
});
