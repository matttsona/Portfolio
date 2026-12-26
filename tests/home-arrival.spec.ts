import { test, expect, type Page } from "@playwright/test";
import { TILE } from "../src/scripts/intro/dots";

// Arriving at the home (spec 2026-12-22, intro, revision b): from anywhere and however, the page being left
// dithers out and the town composes itself; not when the home never left, nor under reduced motion.

test.beforeEach(async ({ page, browserName }) => {
  // (See hub.spec.ts: a crash of Playwright's Windows WebKit.)
  if (browserName === "webkit") await page.addInitScript(() => { delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition; });
  await page.addInitScript(() => {
    const seen: string[] = ((window as { __seen?: string[] }).__seen = []);
    const cells = () => [...document.querySelectorAll(".passage__paper polygon")].some((p) => p.getAttribute("points"));
    // (A preview server has the page in no time: what is laid is looked at on every frame.)
    const look = () => {
      if (cells() && !seen.includes("cover")) seen.push("cover");
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    new MutationObserver((records) => {
      for (const { target } of records) if ((target as Element).hasAttribute("data-harbour-entering") && !seen.includes("entrance")) seen.push("entrance");
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-harbour-entering"] });
  });
});

const HARBOUR = "[data-harbour]";
const phase = (page: Page) => page.locator(HARBOUR).evaluate((root) => (root as HTMLElement).harbourProbe?.state().entrance.phase);
const seen = (page: Page) => page.evaluate(() => (window as { __seen?: string[] }).__seen!);
const forget = (page: Page) => page.evaluate(() => void ((window as { __seen?: string[] }).__seen!.length = 0));
const live = (page: Page) => expect(page.locator(`${HARBOUR}[data-harbour-live]`)).toHaveCount(1, { timeout: 15_000 });
async function arrived(page: Page) {
  await expect(page).toHaveURL(/\/home$/);
  await live(page);
  await expect.poll(() => phase(page)).toMatch(/^(done|none)$/);
  await expect(page.locator(".passage")).toHaveCount(0);
}
async function openHome(page: Page) {
  await page.goto("/home");
  await arrived(page);
}
async function toStory(page: Page) {
  await page.locator('a[data-harbour-link][data-id="ai"]').evaluate((link) => (link as HTMLElement).click());
  await expect(page).toHaveURL(/\/manifest\/ai$/);
  await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
  await page.waitForTimeout(300);
}
const toText = async (page: Page) => {
  await page.locator("[data-read-cta]").evaluate((link) => (link as HTMLElement).click());
  await expect(page.locator("[data-reading]")).toHaveCount(1);
  await expect(page.locator(".passage")).toHaveCount(0);
};

const WAYS: [string, (page: Page) => Promise<void>][] = [
  ["HOME, from a story", async (page) => {
    await openHome(page);
    await toStory(page);
    await forget(page);
    await page.locator(".nav-home").click();
  }],
  ["BACK, from a story", async (page) => {
    await openHome(page);
    await toStory(page);
    await forget(page);
    await page.locator("#nav-back").click();
  }],
  ["the browser's Back, from a story", async (page) => {
    await openHome(page);
    await toStory(page);
    await forget(page);
    await page.evaluate(() => history.back());
  }],
  ["HOME, from a text", async (page) => {
    await openHome(page);
    await toStory(page);
    await toText(page);
    await forget(page);
    await page.locator(".nav-home").click();
  }],
  ["the browser's history, from a text", async (page) => {
    await openHome(page);
    await toStory(page);
    await toText(page);
    await forget(page);
    await page.evaluate(() => history.go(-2));
  }],
  ["the browser's Forward", async (page) => {
    await page.goto("/manifest/ai");
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    await page.locator(".nav-home").click();
    await arrived(page);
    await page.evaluate(() => history.back());
    await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
    await page.waitForTimeout(300);
    await forget(page);
    await page.evaluate(() => history.forward());
  }],
  ["HOME, from a page opened directly", async (page) => {
    await page.goto("/manifest/wetware/read");
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    await forget(page);
    await page.locator(".nav-home").click();
  }],
  ["the way back from a page that is not there", async (page) => {
    await page.goto("/404");
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    await forget(page);
    await page.locator('main a[href="/home"]').first().click();
  }],
];
for (const [name, go] of WAYS) {
  test(`the page dithers out and the town composes itself: ${name}`, async ({ page }) => {
    test.setTimeout(60_000);
    await go(page);
    await arrived(page);
    expect(await seen(page)).toEqual(["cover", "entrance"]);
    expect(await phase(page)).toBe("done");
  });
}

test("a home that takes its size late still composes itself", async ({ page }) => {
  await page.goto("/manifest/ai");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  // As when its stylesheet comes after the scene: narrow as it mounts, its own size a moment later.
  await page.evaluate(() => document.addEventListener("astro:after-swap", () => {
    const stage = document.querySelector<HTMLElement>("[data-harbour-stage]")!;
    stage.style.width = "200px";
    new MutationObserver((_, watch) => {
      if (!document.querySelector("[data-harbour-live]")) return;
      watch.disconnect();
      stage.style.width = "";
    }).observe(document.querySelector("[data-harbour]")!, { attributes: true });
  }));
  await forget(page);
  await page.locator(".nav-home").click();
  await arrived(page);
  expect(await seen(page)).toEqual(["cover", "entrance"]);
  expect(await page.locator(HARBOUR).evaluate((root) => (root as HTMLElement).harbourProbe!.state().entrance.ms), "all of it").toBeGreaterThan(900);
});

test("HOME with About open over a text: the text does not show again, and the town composes itself", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.locator("#nav-about").click();
  await expect(page.locator(".about-panel")).not.toHaveAttribute("inert", "");
  await forget(page);
  // On every frame of the way: the text, or the paper over it?
  await page.evaluate(() => {
    const shown: string[] = ((window as { __shown?: string[] }).__shown = []);
    const look = () => {
      if (!document.querySelector("[data-reading]")) return;
      const whole = document.querySelector(".passage__paper polygon")?.getAttribute("points") ?? "";
      shown.push(whole ? "paper" : "text");
      requestAnimationFrame(look);
    };
    document.addEventListener("astro:before-preparation", () => requestAnimationFrame(look), { once: true });
  });
  await page.locator(".nav-home").click();
  await arrived(page);
  expect(new Set(await page.evaluate(() => (window as { __shown?: string[] }).__shown))).toEqual(new Set(["paper"]));
  expect(await seen(page)).toEqual(["cover", "entrance"]);
});

/** The browser never idles: the town is not made ready ahead, and all its work is still there on the way to the home. */
const neverIdle = (page: Page) => page.addInitScript(() => {
  window.requestIdleCallback = () => 0;
});

test("with About open too, the page waits for the town", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a small screen a page to read has no ABOUT in its bar");
  await neverIdle(page);
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.locator("#nav-about").click();
  await expect(page.locator(".about-panel")).not.toHaveAttribute("inert", "");
  // As on a slow device: between two slices of the work, a long breath. It has 1.2 s, then the page comes anyway.
  await page.evaluate(() => {
    const timer = window.setTimeout;
    window.setTimeout = ((run: () => void, ms?: number, ...rest: unknown[]) => timer(run, ms ?? 100, ...rest)) as typeof setTimeout;
    let left = 0;
    document.addEventListener("astro:before-preparation", () => (left = performance.now()), { once: true });
    document.addEventListener("astro:before-swap", () => ((window as { __waited?: number }).__waited = performance.now() - left), { once: true });
  });
  await page.locator(".nav-home").click();
  await arrived(page);
  expect(await page.evaluate(() => (window as { __waited?: number }).__waited)).toBeGreaterThan(1100);
  expect(await seen(page)).toContain("entrance");
});

test("a town that cannot be made ready does not keep the page, nor goes unanswered", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await neverIdle(page);
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  // It fails before the page is there, however slow the machine; the scene, which comes after, finds a canvas that works.
  await page.route("**/home", async (route) => {
    await page.waitForFunction(() => (window as { __failed?: boolean }).__failed, null, { timeout: 5000 }).catch(() => {});
    await route.continue();
  });
  await page.evaluate(() => {
    const own = CanvasRenderingContext2D.prototype.createImageData;
    CanvasRenderingContext2D.prototype.createImageData = () => {
      (window as { __failed?: boolean }).__failed = true;
      throw new Error("no canvas today");
    };
    document.addEventListener("astro:after-swap", () => (CanvasRenderingContext2D.prototype.createImageData = own), { once: true });
  });
  await forget(page);
  await page.locator(".nav-home").click();
  await arrived(page);
  expect(await page.evaluate(() => (window as { __failed?: boolean }).__failed)).toBe(true);
  expect(errors).toEqual([]);
  expect(await seen(page)).toEqual(["cover", "entrance"]);
});

for (const [when, broken] of [
  ["as it begins", "drawImage"], ["as its grains are made", "getImageData"], ["as it is drawn", "putImageData"],
] as const) {
  test(`an entrance that fails ${when} leaves the town there, whole`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/manifest/ai");
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    await page.evaluate(([broken, tile]) => {
      const pen = CanvasRenderingContext2D.prototype, { drawImage, getImageData, putImageData } = pen;
      // Only the entrance's own: the scene's canvas made smaller, its small copies read, its veil laid.
      let small: HTMLCanvasElement | null = null;
      const fail = () => {
        (window as { __failed?: number }).__failed = ((window as { __failed?: number }).__failed ?? 0) + 1;
        throw new Error("no canvas today");
      };
      pen.drawImage = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
        if (args[0] instanceof HTMLCanvasElement && args[0].matches("[data-harbour-canvas]") && !this.canvas.isConnected) {
          if (broken === "drawImage") fail();
          small = this.canvas;
        }
        (drawImage as (...a: unknown[]) => void).apply(this, args);
      } as typeof pen.drawImage;
      pen.getImageData = function (...args: Parameters<typeof getImageData>) {
        return this.canvas === small && broken === "getImageData" ? fail() : getImageData.apply(this, args);
      };
      pen.putImageData = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
        // (Its veil has one pixel for many of the scene's; a house's light, painted with it, is no part of it.)
        const scene = document.querySelector<HTMLCanvasElement>("[data-harbour-canvas]");
        if (small && broken === "putImageData" && scene && this.canvas.width === Math.ceil(scene.width / tile)) fail();
        (putImageData as (...a: unknown[]) => void).apply(this, args);
      } as typeof pen.putImageData;
    }, [broken, TILE] as const);
    await page.locator(".nav-home").click();
    await arrived(page);
    expect(await page.evaluate(() => (window as { __failed?: number }).__failed), "it failed, once").toBe(1);
    expect(errors, "and it was caught").toEqual([]);
    const lit = await page.locator("[data-harbour-canvas]").evaluate((element) => {
      const canvas = element as HTMLCanvasElement, { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
      let inked = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i]) inked++;
      return inked / (data.length / 4);
    });
    expect(lit, "island, sea and sky").toBeGreaterThan(0.1);
    await page.locator('a[data-harbour-link][data-id="ai"]').evaluate((link) => (link as HTMLElement).click());
    await expect(page).toHaveURL(/\/manifest\/ai$/);
  });
}

test("an entrance that fails half way through a drawing leaves nothing of it to the next one", async ({ page }) => {
  await page.goto("/manifest/ai");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.evaluate(() => {
    const pen = CanvasRenderingContext2D.prototype, { drawImage } = pen;
    const seen = ((window as { __modes?: string[] }).__modes = []) as string[];
    let failed = false;
    pen.drawImage = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
      if (this.canvas.matches("[data-harbour-canvas]")) {
        // What has not come yet is being taken off: the one drawing of a frame that erases.
        if (!failed && this.globalCompositeOperation === "destination-out") {
          failed = true;
          throw new Error("no canvas today");
        }
        if (failed) seen.push(this.globalCompositeOperation);
      }
      (drawImage as (...a: unknown[]) => void).apply(this, args);
    } as typeof pen.drawImage;
  });
  await page.locator(".nav-home").click();
  await arrived(page);
  const modes = await page.evaluate(() => (window as { __modes?: string[] }).__modes!);
  expect(modes.length, "it failed, and the town was drawn again").toBeGreaterThan(0);
  expect(modes[0]).toBe("source-over");
});

test("the town is read before it goes off the canvas, however late the clock", async ({ page }) => {
  await page.goto("/manifest/ai");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.evaluate(() => {
    // A clock that moves a ms each time it is looked at: no time is left for a loop that looks first.
    const now = performance.now.bind(performance);
    let looks = 0;
    performance.now = () => now() + ++looks;
    const pen = CanvasRenderingContext2D.prototype, { drawImage } = pen;
    pen.drawImage = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
      const [canvas] = args;
      if (canvas instanceof HTMLCanvasElement && canvas.matches("[data-harbour-canvas]") && !this.canvas.isConnected) {
        const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
        ((window as { __read?: boolean[] }).__read ??= []).push(data.some((v, i) => i % 4 === 3 && v > 0));
      }
      (drawImage as (...a: unknown[]) => void).apply(this, args);
    } as typeof pen.drawImage;
  });
  await page.locator(".nav-home").click();
  await arrived(page);
  expect(await page.evaluate(() => (window as { __read?: boolean[] }).__read)).toEqual([true]);
});

test("the town is made ready ahead only while the reader does not scroll, and all of it", async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    const runs: number[] = ((window as { __runs?: number[] }).__runs = []);
    window.requestIdleCallback = (run) => window.setTimeout(() => {
      const start = performance.now();
      runs.push(start);
      run({ didTimeout: false, timeRemaining: () => Math.max(0, 8 - (performance.now() - start)) });
    }, 10);
  });
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  const runs = () => page.evaluate(() => (window as { __runs?: number[] }).__runs!.length);
  await expect.poll(runs, "begun").toBeGreaterThan(1);
  const while_ = await page.evaluate(async () => {
    const runs = (window as { __runs?: number[] }).__runs!, scroller = document.querySelector("[data-page-scroller]")!;
    const start = performance.now();
    while (performance.now() - start < 1500) {
      scroller.scrollTop += 3;
      await new Promise((done) => requestAnimationFrame(done));
    }
    return { during: runs.filter((at) => at > start + 150).length, before: runs.length };
  });
  expect(while_.during, "nothing while it scrolls").toBe(0);
  await expect.poll(runs, "on again when it stops").toBeGreaterThan(while_.before + 5);
  // To its end: no more is asked for.
  let last = -1;
  await expect.poll(async () => {
    const now = await runs(), same = now === last;
    last = now;
    return same;
  }, { timeout: 30_000, intervals: [800] }).toBe(true);
  // (All there: on the way to the home no layer is painted.)
  await page.evaluate(() => {
    const pen = CanvasRenderingContext2D.prototype, { createImageData } = pen;
    pen.createImageData = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
      (window as { __painted?: boolean }).__painted = true;
      return (createImageData as (...a: unknown[]) => ImageData).apply(this, args);
    } as typeof pen.createImageData;
  });
  await page.locator(".nav-home").click();
  await arrived(page);
  expect(await page.evaluate(() => (window as { __painted?: boolean }).__painted)).toBeUndefined();
});

test("the town is made ready at its own pace, and more slowly while a scene moves on the page", async ({ page }) => {
  // Where the browser does not say when it is idle. Not timed: the pace is what the work asks for.
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "requestIdleCallback");
    const real = window.setTimeout.bind(window), asked = new Map<unknown, number[]>();
    window.setTimeout = ((run: () => void, ms?: number, ...rest: unknown[]) => {
      asked.set(run, [...(asked.get(run) ?? []), ms ?? 0]);
      return real(run, ms, ...rest);
    }) as typeof window.setTimeout;
    // Whoever asks again and again is the one at work.
    (window as { __paces?: () => number[] }).__paces = () => {
      const paces = [...asked.values()].filter((times) => times.length > 4).flatMap((times) => times.slice(-4)).filter((ms) => ms === 60 || ms === 150);
      asked.clear();
      return [...new Set(paces)];
    };
  });
  const paces = () => page.evaluate(() => (window as { __paces?: () => number[] }).__paces!());
  await page.goto("/404");
  await expect(page.locator("[data-adrift][data-adrift-live]")).toHaveCount(1, { timeout: 15_000 });
  await expect.poll(() => page.locator("[data-adrift]").evaluate((root) => (root as HTMLElement).adriftProbe!.state().arrival), { timeout: 15_000 }).toBe("done");
  await expect.poll(paces, { message: "beside the moving sea", timeout: 15_000 }).toEqual([150]);
  await page.locator("[data-adrift] [data-harbour-pause]").click();
  await expect.poll(() => page.evaluate(() => (window as { adriftTickers?: number }).adriftTickers)).toBe(0);
  await paces();
  await expect.poll(paces, { message: "with the sea still", timeout: 15_000 }).toEqual([60]);
  await page.goto("/manifest/ai/read");
  await expect.poll(paces, { message: "on a page to read", timeout: 15_000 }).toEqual([60]);
});

test("a home that is left leaves no canvas of its own behind", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium can be told to collect its garbage");
  await openHome(page);
  await page.evaluate(() => void ((window as { __canvas?: WeakRef<Element> }).__canvas = new WeakRef(document.querySelector("[data-harbour-canvas]")!)));
  await toStory(page);
  await toText(page);
  const session = await page.context().newCDPSession(page);
  await expect.poll(async () => {
    await session.send("HeapProfiler.collectGarbage");
    return page.evaluate(() => (window as { __canvas?: WeakRef<Element> }).__canvas!.deref() === undefined);
  }, { timeout: 10_000 }).toBe(true);
});

test("no entrance where the home has not left: HOME on the home, About closed over it, About's own route closed", async ({ page }) => {
  test.setTimeout(60_000);
  await openHome(page);
  await forget(page);
  await page.locator(".nav-home").click();
  await page.locator("#nav-about").click();
  await expect(page.locator(".about-panel")).not.toHaveAttribute("inert", "");
  await page.locator("#nav-about").click();
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "true");
  await page.goto("/about");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await live(page);
  await expect.poll(() => phase(page)).toMatch(/^(done|none)$/);
  await forget(page);
  await page.locator("#nav-about").click();
  await expect(page).toHaveURL(/\/home$/);
  await live(page);
  await page.waitForTimeout(400);
  expect(await seen(page)).toEqual([]);
  expect(await phase(page)).toBe("none");
});

test("under reduced motion the home is there at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/manifest/ai");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await forget(page);
  await page.locator(".nav-home").click();
  await arrived(page);
  expect(await seen(page)).toEqual([]);
  expect(await phase(page)).toBe("none");
});

for (const [name, act] of [
  ["a key", (page: Page) => page.keyboard.press("Shift+Tab")],
  ["a press", (page: Page) => page.mouse.click(400, 600)],
] as const) {
  test(`${name} completes the town at once, and its links work from the first instant`, async ({ page }) => {
    await page.goto("/manifest/ai");
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    await page.locator(".nav-home").click();
    await live(page);
    // Held at its beginning: the links are there, under nothing.
    await page.locator(HARBOUR).evaluate((root) => (root as HTMLElement).harbourProbe!.holdEntrance(0));
    const star = page.locator('a[data-harbour-link][data-id="ai"]');
    expect(await star.evaluate((link) => {
      const box = link.getBoundingClientRect();
      return link.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
    })).toBe(true);
    await page.locator(HARBOUR).evaluate((root) => {
      (root as HTMLElement).harbourProbe!.holdEntrance(null);
    });
    await act(page);
    expect(await phase(page)).toMatch(/^(done|none)$/);
    await star.evaluate((link) => (link as HTMLElement).click());
    await expect(page).toHaveURL(/\/manifest\/ai$/);
  });
}

test("a home the browser brings back as it was composes itself again, its star closed and ABOUT working", async ({ page }) => {
  await openHome(page);
  await forget(page);
  const inked = () => page.locator("[data-harbour-canvas]").evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    return canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data.some((v, i) => i % 4 === 3 && v > 0);
  });
  // Left with a star half open, as when its page is loaded by the browser.
  await page.locator('a[data-harbour-link][data-id="ai"]').evaluate((link) => {
    (link as HTMLElement).click();
    link.closest<HTMLElement>("[data-harbour]")!.harbourProbe!.holdOpening(0.5);
  });
  await expect(page.locator(`${HARBOUR}[data-harbour-opening="ai"]`)).toHaveCount(1);
  expect(await inked()).toBe(true);
  // (Playwright's browsers keep no page: the two events a kept one gets. Looked at before another frame, which a page that is gone does not draw.)
  const left = await page.locator(HARBOUR).evaluate((root) => {
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    const canvas = root.querySelector<HTMLCanvasElement>("[data-harbour-canvas]")!, { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
    return { open: root.hasAttribute("data-harbour-opening"), inked: data.some((v, i) => i % 4 === 3 && v > 0) };
  });
  expect(left, "the star closed, and the town off the canvas: the browser keeps bare paper").toEqual({ open: false, inked: false });
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect.poll(() => phase(page)).toBe("done");
  expect(await seen(page)).toEqual(["entrance"]);
  expect(await inked()).toBe(true);
  await page.locator("#nav-about").click();
  await expect(page.locator(".about-panel")).not.toHaveAttribute("inert", "");
});
