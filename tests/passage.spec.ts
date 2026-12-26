import { test, expect, type Page, type Route } from "@playwright/test";
import { distance, paintedArea } from "./helpers/pixels";

// Task 19 (spec 2026-12-21-story-to-text-transition-design): between a manifesto's story and its text the
// symbol's letters become the text; back, the text dithers out. Whatever happens, the right page is left whole.

const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, browserName }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  // Every layer ever added, and what the page looks like without anyone asking.
  await page.addInitScript(() => {
    Reflect.set(window, "__passages", 0);
    new MutationObserver((records) => {
      for (const { addedNodes } of records) for (const node of addedNodes) {
        if (node instanceof Element && node.classList.contains("passage")) Reflect.set(window, "__passages", (Reflect.get(window, "__passages") as number) + 1);
      }
    }).observe(document, { childList: true, subtree: true });
  });
  // Playwright's Windows WebKit and native view transitions: see navigation.spec.ts.
  if (browserName !== "webkit") return;
  await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});
test.afterEach(({ page }) => {
  expect(pageErrors.get(page) ?? [], "No uncaught browser errors").toEqual([]);
});

const LAYER = ".passage", STORY = "[data-story-symbol]", CTA = "[data-read-cta]", SCROLLER = "[data-page-scroller]";
const passages = (page: Page) => page.evaluate(() => Reflect.get(window, "__passages") as number);
const tickers = (page: Page) => page.evaluate(() => (Reflect.get(window, "passageTickers") as number | undefined) ?? 0);
const topOf = (page: Page) => page.locator(SCROLLER).evaluate((el) => el.scrollTop);

async function open(page: Page, path = "/manifest/ai") {
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  if (/^\/manifest\/\w+$/.test(path)) await expect(page.locator(`${STORY}[data-revealed]`)).toHaveCount(1, { timeout: 8000 });
}
/** The text is there to read, with nothing over it and nothing left behind. */
async function onText(page: Page, id = "ai") {
  await expect(page).toHaveURL(new RegExp(`/manifest/${id}/read$`));
  await expect(page.locator("[data-reading]")).toHaveCount(1);
  await expect(page.locator(LAYER)).toHaveCount(0);
  await expect(page.locator("main h1")).toBeVisible();
  expect(await tickers(page)).toBe(0);
}
/** The story, whole: its symbol drawn and moving, the line and the link in sight. */
async function onStory(page: Page, id = "ai") {
  await expect(page).toHaveURL(new RegExp(`/manifest/${id}$`));
  await expect(page.locator(LAYER)).toHaveCount(0);
  await expect(page.locator(`${STORY}[data-revealed]`)).toHaveCount(1);
  await expect(page.locator(STORY)).toHaveAttribute("data-symbol-tickers", "1");
  await expect(page.locator(CTA)).toHaveCSS("opacity", "1");
  expect(await page.locator("pre[data-symbol-image]:visible").evaluate((el) => el.textContent!.replace(/\s/g, "").length)).toBeGreaterThan(150);
  expect(await tickers(page)).toBe(0);
}
/** The text's page is asked for, and does not come until the function returned is called. */
async function hold(page: Page, url = "**/manifest/ai/read") {
  let release!: () => void;
  const held = new Promise<void>((done) => (release = done));
  await page.route(url, async (route: Route) => {
    await held;
    await route.continue().catch(() => {});
  });
  return release;
}
/** Runs in the page, on the first frame at which the new page is under the layer. */
const underLayer = (page: Page) => page.waitForFunction(() => document.querySelector(".passage") && document.querySelector("[data-reading]"), undefined, { polling: "raf" });

for (const id of ["ai", "wetware"] as const) {
  test(`${id}: the letters end in the readable text; focus, title and history as without them`, async ({ page }) => {
    await open(page, `/manifest/${id}`);
    const before = await page.evaluate(() => [history.length, (history.state?.portfolioDepth as number) ?? 0]);
    await page.locator(CTA).click();
    await expect(page.locator(LAYER)).toHaveAttribute("aria-hidden", "true");
    // Outside what the router replaces.
    expect(await page.locator(LAYER).evaluate((el) => el.parentElement === document.documentElement)).toBe(true);
    await onText(page, id);
    expect(await passages(page)).toBe(1);
    await expect(page.locator("#main-content")).toBeFocused();
    await expect(page).toHaveTitle(/\S/);
    const title = await page.title();
    expect(await page.evaluate(() => [history.length, history.state?.portfolioDepth])).toEqual([before[0] + 1, before[1] + 1]);
    expect(await topOf(page)).toBe(0);
    await page.reload();
    expect(await page.title()).toBe(title);
  });
}

test("the letters come to rest on the real text", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-22T10:00:00") });
  await open(page);
  await page.clock.pauseAt(new Date("2026-12-22T11:00:00"));
  await page.evaluate((cta) => document.querySelector<HTMLElement>(cta)!.click(), CTA);
  const frames = async (n: number) => {
    for (let i = 0; i < n; i++) await page.clock.runFor(16);
  };
  await expect.poll(async () => {
    await frames(1);
    return page.locator("[data-reading]").count();
  }, { intervals: [30] }).toBe(1);
  // (paintedArea() runs every finite animation to its end: the layer's fail-safe among them.)
  await page.addStyleTag({ content: ".passage, .passage__paper { animation: none !important; }" });
  // The title's own characters, and those of the first lines under it: what is painted there now, and in the end.
  const { title, lines, view } = await page.evaluate(() => {
    const plain = (el: Element) => {
      const { left, top, right, bottom } = el.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    const view = plain(document.querySelector("main")!), column = plain(document.querySelector("main h1")!);
    const first = Array.from(document.querySelectorAll("main p, main li")).find((el) => {
      const box = plain(el);
      return el.textContent!.trim().length > 25 && box.left >= column.left - 1 && box.top > column.bottom && box.bottom > box.top;
    })!;
    return { title: column, lines: plain(first), view: { top: view.top, bottom: innerHeight } };
  });
  expect(lines.bottom, "in sight").toBeLessThan(view.top + (view.bottom - view.top) * 0.78);
  const early = { title: await paintedArea(page, title), lines: await paintedArea(page, lines) };
  /** The solid paper has gone down past `y`. */
  const openTo = (y: number) => expect.poll(async () => {
    await frames(1);
    return page.evaluate((y) => Number(document.querySelector(".passage__paper polygon")?.getAttribute("points")?.split(" ")[0]?.split(",")[1]) > y, y);
  }, { intervals: [15], timeout: 15_000 }).toBe(true);
  // The paper has just begun to open: every letter of the title has landed.
  await openTo(view.top + 1);
  const landedTitle = await paintedArea(page, title);
  // Those further down land a little later, and still before the paper has gone from there.
  await openTo(view.top + 0.72 * (lines.bottom - view.top));
  const landedLines = await paintedArea(page, lines);
  await page.clock.resume();
  await onText(page);
  for (const [box, before, landed] of [[title, early.title, landedTitle], [lines, early.lines, landedLines]] as const) {
    const real = await paintedArea(page, box), width = Math.floor(box.right) - Math.ceil(box.left);
    // A letter lands on a whole pixel of the screen, the text may stand between two (in WebKit up to one px
    // off): what counts is what one shows and the other has nowhere within a px.
    const alone = (these: typeof real, those: typeof real) => these.filter((pixel, i) =>
      ![-1, 0, 1].some((y) => [-1, 0, 1].some((x) => those[i + y * width + x] && distance(pixel, those[i + y * width + x]) <= 200))).length;
    const off = (pixels: typeof real) => alone(pixels, real) + alone(real, pixels);
    expect(off(before), "no text yet, just after the swap").toBeGreaterThan(100);
    expect(off(landed)).toBeLessThan(off(before) * 0.3);
  }
});

test("BACK dithers the text out, and the symbol composes itself faster", async ({ page }) => {
  await open(page);
  await page.locator(CTA).click();
  await onText(page);
  await page.locator("#nav-back").click();
  await expect(page.locator(STORY)).toHaveAttribute("data-arrival", "back");
  await onStory(page);
  expect(await passages(page)).toBe(2);
  // Another arrival, from elsewhere, takes its time.
  await page.locator(".nav-home").click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goBack();
  await expect(page.locator(STORY)).toHaveCount(1);
  await expect(page.locator(STORY)).not.toHaveAttribute("data-arrival", /./);
});

test("Forward lands in the middle of the text, where it was read", async ({ page }) => {
  await open(page);
  await page.locator(CTA).click();
  await onText(page);
  await page.locator(SCROLLER).evaluate((el) => void (el.scrollTop = 9000));
  await page.waitForTimeout(400);
  const place = await topOf(page);
  expect(place).toBeGreaterThan(8000);
  await page.goBack();
  await onStory(page);
  await page.goForward();
  await expect(page.locator(LAYER)).toHaveCount(1);
  await onText(page);
  expect(await passages(page)).toBe(3);
  expect(Math.abs((await topOf(page)) - place)).toBeLessThan(2);
});

const INTERRUPTIONS = {
  key: () => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })),
  wheel: () => void document.querySelector("main")!.dispatchEvent(new WheelEvent("wheel", { deltaY: 10, bubbles: true })),
  click: () => void document.querySelector("main")!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })),
  finger: () => void document.querySelector("main")!.dispatchEvent(new Event("touchmove", { bubbles: true })),
};
for (const [name, act] of Object.entries(INTERRUPTIONS)) {
  test(`interrupted by a ${name}: at once, before the page comes and after`, async ({ page }) => {
    await open(page);
    const release = await hold(page);
    await page.locator(CTA).click();
    await expect(page.locator(LAYER)).toHaveCount(1);
    await page.waitForTimeout(350);
    await page.evaluate(act);
    expect(await page.locator(LAYER).count()).toBe(0);
    await onStory(page);
    release();
    await onText(page);
    expect(await passages(page)).toBe(1);

    await page.unroute("**/manifest/ai/read");
    await page.goBack();
    await onStory(page);
    await page.locator(CTA).click();
    await underLayer(page);
    await page.evaluate(act);
    expect(await page.locator(LAYER).count()).toBe(0);
    await onText(page);
  });
}

test("another navigation takes over: HOME, and BACK in the middle", async ({ page }) => {
  await open(page, "/home");
  await page.evaluate(() => {
    const link = Object.assign(document.createElement("a"), { href: "/manifest/ai" });
    document.body.append(link);
    link.click();
    link.remove();
  });
  await expect(page.locator(`${STORY}[data-revealed]`)).toHaveCount(1, { timeout: 8000 });
  // BACK while the page is on its way: the story is left for what was before it.
  const release = await hold(page);
  await page.locator(CTA).click();
  await expect(page.locator(LAYER)).toHaveCount(1);
  await page.locator("#nav-back").click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator("[data-harbour]")).toHaveCount(1);
  await expect(page.locator(LAYER)).toHaveCount(0);
  release();
  await page.unroute("**/manifest/ai/read");
  await page.goForward();
  await expect(page.locator(`${STORY}[data-revealed]`)).toHaveCount(1, { timeout: 8000 });
  // The browser's back, with the letters over the new page.
  await page.locator(CTA).click();
  await underLayer(page);
  await page.evaluate(() => history.back());
  await onStory(page);
  // HOME.
  await page.locator(CTA).click();
  await underLayer(page);
  await page.locator(".nav-home").click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator(LAYER)).toHaveCount(0);
  expect(await tickers(page)).toBe(0);
});

test("a double click on the link is one step, and does not cut the letters", async ({ page }) => {
  await open(page);
  const length = await page.evaluate(() => history.length);
  await page.locator(CTA).dblclick();
  await expect(page.locator(LAYER)).toHaveCount(1);
  await onText(page);
  expect(await page.evaluate(() => history.length)).toBe(length + 1);
  expect(await passages(page)).toBe(1);
});

/**
 * Presses a contents link of the text in the page itself, on the first frame at which the paper over it is
 * still whole or, with `opening`, has opened at its top: earlier and surer than any pointer. `detail` 0: from the keyboard.
 * `finger`: the touch events that come before the click.
 */
const pressLink = (page: Page, n: number, { opening = false, detail = 1, finger = [] as string[] } = {}) =>
  page.evaluate(({ n, opening, detail, finger }) => {
    Reflect.deleteProperty(window, "pressed");
    const look = () => {
      const link = document.querySelector<HTMLElement>(`[data-reading] a[href="#${n}"]`);
      // Closed, the paper is drawn from its top; opening, from its bottom, and the third corner is where the front is.
      const [first, , front] = (document.querySelector(".passage__paper polygon")?.getAttribute("points") ?? "").split(" ").map((corner) => Number(corner.split(",")[1]));
      // At the top of the text, the first place where the paper gives way: there it is seen a quarter of the front later (SEEN, BAND).
      const { top = 0, height = 0 } = link?.closest("main")!.getBoundingClientRect() ?? {}, y = opening ? top + 1 : 0;
      if (!link || (opening && document.querySelector(".passage") && !(first > y && front > y + height * 0.7 * 0.25 + 1))) return requestAnimationFrame(look);
      const before = !!document.querySelector(".passage");
      for (const type of finger) link.dispatchEvent(new Event(type, { bubbles: true }));
      link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail, clientY: y }));
      Reflect.set(window, "pressed", { before, after: !!document.querySelector(".passage") });
    };
    requestAnimationFrame(look);
  }, { n, opening, detail, finger });
const pressed = (page: Page) => expect.poll(() => page.evaluate(() => Reflect.get(window, "pressed") as unknown)).toEqual({ before: true, after: false });

test("a tap on a link of the text still covered ends the passage, and opens nothing", async ({ page }) => {
  await open(page);
  await pressLink(page, 3);
  await page.locator(CTA).click();
  await pressed(page);
  await page.waitForTimeout(600);
  await onText(page);
  expect(await topOf(page)).toBe(0);
});

test("nor does a tap that trembles, whose movement ends the passage before its click; the next one does", async ({ page }) => {
  await open(page);
  await pressLink(page, 3, { finger: ["pointerdown", "touchstart", "touchmove", "touchend"] });
  await page.locator(CTA).click();
  await pressed(page);
  await page.waitForTimeout(600);
  await onText(page);
  expect(await topOf(page)).toBe(0);
  // Now it has been seen.
  await page.evaluate(() => {
    const link = document.querySelector('[data-reading] a[href="#3"]')!;
    for (const type of ["pointerdown", "touchstart", "touchend"]) link.dispatchEvent(new Event(type, { bubbles: true }));
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
  });
  await expect(page).toHaveURL(/\/read#3$/);
});

test("a link of the text works from the moment the paper opens, and from the keyboard at any time", async ({ page }) => {
  await open(page);
  await pressLink(page, 3, { opening: true });
  await page.locator(CTA).click();
  await expect(page).toHaveURL(/\/read#3$/);
  await pressed(page);
  await page.locator("#nav-back").click();
  await onStory(page);
  await pressLink(page, 5, { detail: 0 });
  await page.locator(CTA).click();
  await expect(page).toHaveURL(/\/read#5$/);
  await pressed(page);
});

test("in the text being left a link does nothing: the address is already the story's", async ({ page }) => {
  await open(page);
  await page.locator(CTA).click();
  await onText(page);
  await page.evaluate(() => document.addEventListener("astro:before-preparation", () => requestAnimationFrame(() => {
    const before = !!document.querySelector(".passage"), link = document.querySelector("[data-reading] a[href='#5']")!;
    let heard = false;
    link.addEventListener("click", () => (heard = true));
    const taken = !link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    Reflect.set(window, "pressed", { before, taken, heard });
  }), { once: true }));
  await page.locator("#nav-back").click();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "pressed") as unknown), "pressed, and to no effect").toEqual({ before: true, taken: true, heard: false });
  await onStory(page);
});

test("the navbar answers under the letters: language and theme", async ({ page }) => {
  await open(page);
  await page.locator(CTA).click();
  await underLayer(page);
  // In the page: at once, in the same frame.
  const [lang, theme] = await page.evaluate(() => {
    const root = document.documentElement, was = [root.lang, root.dataset.theme];
    document.querySelector(".language-control")!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    document.querySelector("#theme-toggle")!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    return [was[0] !== root.lang, was[1] !== root.dataset.theme];
  });
  expect([lang, theme]).toEqual([true, true]);
  await onText(page);
});

test("a double tap on the link does not cut the letters, also where each tap counts as one", async ({ page }) => {
  await open(page);
  // WebKit on a phone: two clicks, both with detail 1, the second on what is there by then.
  await page.evaluate((cta) => {
    const link = document.querySelector<HTMLElement>(cta)!, box = link.getBoundingClientRect(), at = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
    const tap = () => (document.elementFromPoint(at.clientX, at.clientY) ?? document.body).dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, ...at }));
    tap();
    setTimeout(() => {
      tap();
      Reflect.set(window, "kept", !!document.querySelector(".passage"));
    }, 200);
  }, CTA);
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "kept") as unknown)).toBe(true);
  await onText(page);
  expect(await passages(page)).toBe(1);
});

test("no passage where the browser has already animated the way back (a swipe)", async ({ page }) => {
  await open(page);
  await page.locator(CTA).click();
  await onText(page);
  await page.evaluate(() => {
    Object.defineProperty(PopStateEvent.prototype, "hasUAVisualTransition", { configurable: true, get: () => true });
    // Any frame with something of a passage in it.
    Reflect.set(window, "painted", 0);
    const look = () => {
      if (document.querySelector(".passage")) Reflect.set(window, "painted", (Reflect.get(window, "painted") as number) + 1);
      if (!document.querySelector("[data-story-symbol]")) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    history.back();
  });
  await onStory(page);
  expect(await page.evaluate(() => Reflect.get(window, "painted") as number)).toBe(0);
  expect(await page.evaluate(() => Object.hasOwn(document, "startViewTransition"))).toBe(false);
  // It was that navigation's business: the next one, a link, has its letters.
  const before = await passages(page);
  await page.locator(CTA).click();
  await onText(page);
  expect(await passages(page)).toBe(before + 1);
});

test("Forward twice, to the text and to About over it: the letters are gone when the panel moves", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
  await open(page);
  await page.locator(CTA).click();
  await onText(page);
  await page.locator("#nav-about").click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "false");
  await page.goBack();
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "true");
  await page.goBack();
  await onStory(page);
  await page.evaluate(() => {
    // After the site's own listener, once the text is there.
    document.addEventListener("astro:page-load", () => {
      document.addEventListener("astro:before-preparation", () => Reflect.set(window, "left", document.querySelectorAll(".passage").length), { once: true });
      Reflect.set(window, "under", document.querySelectorAll(".passage").length);
      history.forward();
    }, { once: true });
    history.forward();
  });
  await expect(page).toHaveURL(/\/about$/);
  expect(await page.evaluate(() => [Reflect.get(window, "under"), Reflect.get(window, "left")])).toEqual([1, 0]);
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "false");
});

for (const [step, target, method] of [["it starts", "HTMLHtmlElement", "append"], ["the page is swapped", "HTMLDivElement", "prepend"]] as const) {
  test(`an error as ${step} costs the letters and nothing else`, async ({ page }) => {
    await open(page);
    await page.locator("#theme-toggle").click();
    const theme = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.evaluate(([target, method]) => {
      const own = (window as unknown as Record<string, { prototype: Record<string, unknown> }>)[target].prototype;
      own[method] = function (this: Element, ...nodes: Node[]) {
        if (this.classList.contains("passage") || nodes.some((node) => node instanceof Element && node.classList.contains("passage"))) throw new Error("broken for the test");
        return (Element.prototype as unknown as Record<string, (...nodes: Node[]) => void>)[method].apply(this, nodes);
      };
    }, [target, method]);
    await page.locator(CTA).click();
    await onText(page);
    expect(await page.evaluate(() => [document.documentElement.dataset.theme, Object.hasOwn(document, "startViewTransition")])).toEqual([theme, false]);
    await page.goBack();
    await onStory(page);
  });
}

const CHANGES = {
  language: (page: Page) => page.evaluate(() => document.querySelector<HTMLElement>(".language-control")!.click()),
  theme: (page: Page) => page.evaluate(() => document.querySelector<HTMLElement>("#theme-toggle")!.click()),
  "size of the window": async (page: Page) => {
    const { width, height } = page.viewportSize()!;
    await page.setViewportSize({ width: width + 40, height: height - 60 });
  },
  "tab, now hidden": (page: Page) => page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  }),
};
for (const [what, change] of Object.entries(CHANGES)) {
  test(`another ${what} half way ends it, on the story and on the text`, async ({ page }) => {
    await open(page);
    const release = await hold(page);
    await page.locator(CTA).click();
    await page.waitForTimeout(350);
    await expect(page.locator(LAYER)).toHaveCount(1);
    await change(page);
    await expect(page.locator(LAYER)).toHaveCount(0, { timeout: 1000 });
    await onStory(page);
    release();
    await onText(page);
    await page.unroute("**/manifest/ai/read");
    await page.goBack();
    await onStory(page);
    await page.locator(CTA).click();
    await underLayer(page);
    await change(page);
    await onText(page);
    expect(await passages(page)).toBe(3);
  });
}

test("the letters are there on every frame until the paper opens, and their canvases are given back", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const seen = { frames: 0, empty: 0, canvases: [] as HTMLCanvasElement[] };
    Reflect.set(window, "seen", seen);
    const small = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const look = () => {
      const layer = document.querySelector(".passage");
      if (!layer && seen.canvases.length) return;
      if (layer && document.querySelector("[data-reading]")) {
        seen.canvases = Array.from(layer.querySelectorAll("canvas"));
        const top = document.querySelector("main")!.getBoundingClientRect().top;
        const open = Number(layer.querySelector(".passage__paper polygon")!.getAttribute("points")!.split(" ")[0].split(",")[1]) > top + 1;
        if (!open) {
          small.clearRect(0, 0, 300, 150);
          for (const canvas of seen.canvases) small.drawImage(canvas, 0, 0, 300, 150);
          seen.frames++;
          if (!small.getImageData(0, 0, 300, 150).data.some((value) => value > 0)) seen.empty++;
        }
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.locator(CTA).click();
  await onText(page);
  const seen = await page.evaluate(() => {
    const { frames, empty, canvases } = Reflect.get(window, "seen") as { frames: number; empty: number; canvases: HTMLCanvasElement[] };
    return { frames, empty, left: canvases.map(({ width, height }) => width * height) };
  });
  expect(seen.frames).toBeGreaterThan(3);
  expect(seen).toMatchObject({ empty: 0, left: [0, 0, 0] });
});

test("a slow page: the letters wait for it", async ({ page }) => {
  await open(page);
  const release = await hold(page);
  await page.locator(CTA).click();
  await page.waitForTimeout(1800);
  await expect(page.locator(LAYER)).toHaveCount(1);
  await expect(page.locator(STORY)).toHaveCount(1);
  release();
  await onText(page);
});

test("a page that never comes: the letters go back into the symbol", async ({ page }) => {
  await open(page);
  const release = await hold(page);
  await page.locator(CTA).click();
  await expect(page.locator(LAYER)).toHaveCount(1);
  await expect(page.locator(LAYER)).toHaveCount(0, { timeout: 9000 });
  await onStory(page);
  release();
  await onText(page);
});

test("a failed load gives the symbol back, and leaves the page to the browser", async ({ page }) => {
  await open(page);
  let asked = 0, release!: () => void;
  const held = new Promise<void>((done) => (release = done));
  await page.route("**/manifest/ai/read", async (route) => {
    if (!asked++) {
      await new Promise((done) => setTimeout(done, 500));
      return route.abort();
    }
    await held;
    await route.continue().catch(() => {});
  });
  // (Playwright cannot ask a page that is being left: it writes down by itself how the letters ended.)
  await page.evaluate((cta) => {
    const watch = () => {
      const layer = document.querySelector(".passage"), link = document.querySelector<HTMLElement>(cta);
      if (layer) sessionStorage.setItem("seen", "letters");
      else if (sessionStorage.getItem("seen") === "letters" && link) {
        return sessionStorage.setItem("seen", `symbol ${getComputedStyle(link).opacity} ${document.querySelector("[data-story-symbol]")!.getAttribute("data-symbol-tickers")}`);
      }
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    document.querySelector<HTMLElement>(cta)!.click();
  }, CTA);
  await expect.poll(() => asked).toBe(2);
  await new Promise((done) => setTimeout(done, 1200));
  release();
  await onText(page);
  expect(await page.evaluate(() => sessionStorage.getItem("seen"))).toBe("symbol 1 1");
});

test("an error page in its place comes without letters", async ({ page, request }) => {
  await open(page);
  const body = await (await request.get("/404")).text();
  await page.route("**/manifest/ai/read", (route) => route.fulfill({ status: 404, contentType: "text/html", body }));
  await page.locator(CTA).click();
  await expect(page.locator(STORY)).toHaveCount(0);
  await expect(page.locator(LAYER)).toHaveCount(0);
  await expect(page.locator("main")).toBeVisible();
});

test("with reduced motion the page simply changes; also when it is turned on half way", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.locator(CTA).click();
  await onText(page);
  await page.goBack();
  await expect(page.locator(STORY)).toHaveCount(1);
  expect(await passages(page)).toBe(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const release = await hold(page);
  await page.locator(CTA).click();
  await expect(page.locator(LAYER)).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(LAYER)).toHaveCount(0);
  release();
  await onText(page);
});

test("a click for a new tab, and any other pair of pages, start nothing", async ({ page }) => {
  await open(page);
  const left = await page.evaluate((cta) => {
    let prevented = true;
    window.addEventListener("click", (event) => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    }, { once: true });
    document.querySelector(cta)!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true, metaKey: true }));
    return !prevented;
  }, CTA);
  expect(left, "the click is the browser's").toBe(true);
  await page.locator(".nav-home").click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goBack();
  await expect(page.locator(STORY)).toHaveCount(1);
  await open(page, "/manifest/ai/read");
  // (HOME leaves under the paper, without letters: home-arrival.spec.ts.)
  const letters = page.waitForFunction(() => document.querySelector(".passage") && { count: document.querySelectorAll(".passage__letters").length }, undefined, { polling: "raf" });
  await page.locator(".nav-home").click();
  expect((await (await letters).jsonValue()) as unknown).toEqual({ count: 0 });
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator(LAYER)).toHaveCount(0);
});

test("About: opened half way, and open over the text when going back", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
  await open(page);
  await page.locator(CTA).click();
  await expect(page.locator(LAYER)).toHaveCount(1);
  await page.locator("#nav-about").click();
  expect(await page.locator(LAYER).count()).toBe(0);
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "false");
  await expect(page.locator("[data-reading]")).toHaveCount(1);
  // Two steps back at once: from the panel over the text to the story.
  await page.evaluate(() => history.go(-2));
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "true");
  await onStory(page);
  expect(await passages(page)).toBe(1);
});

test("a page put away half way comes back whole", async ({ page }) => {
  await open(page);
  const release = await hold(page);
  await page.locator(CTA).click();
  await page.waitForTimeout(300);
  await page.evaluate(() => void window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
  expect(await page.locator(LAYER).count()).toBe(0);
  await onStory(page);
  release();
  await onText(page);
});

test("ten round trips leave nothing behind", async ({ page }) => {
  test.setTimeout(120_000);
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
  await open(page);
  const trip = async () => {
    await page.locator(CTA).click();
    await onText(page);
    await page.evaluate(() => history.back());
    await onStory(page);
  };
  const state = () => page.evaluate(() => ({
    listeners: (Reflect.get(window, "__listeners") as { count: number }).count,
    onRoot: document.documentElement.children.length,
    own: Object.hasOwn(document, "startViewTransition"),
  }));
  await trip();
  await page.waitForTimeout(500);
  const once = await state();
  for (let i = 0; i < 9; i++) await trip();
  await page.waitForTimeout(500);
  const ten = await state();
  expect(ten.onRoot).toBe(2);
  expect(ten.own).toBe(false);
  expect(ten.listeners).toBeLessThanOrEqual(once.listeners);
  expect(await tickers(page)).toBe(0);
  expect(await passages(page)).toBe(20);
});
