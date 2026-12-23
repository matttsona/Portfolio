import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { parseRgb } from "./helpers/pixels";

// "Fuori rotta" (spec 2026-12-22, the page that is not there): the open sea with 404 afloat, behind a heading
// and a link that are there without it.

const ROOT = "[data-adrift]", CANVAS = "[data-adrift-canvas]", LOST = "/questa/pagina-non-esiste";
const HEADING = "#error-title", LINK = `${ROOT} a[href="/home"]`, PAUSE = `${ROOT} [data-harbour-pause]`;

/** The share of the digits' box that is ink, at least, when they are written. (WebKit's letters are a little thinner.) */
const WRITTEN = 0.15;

test.beforeEach(async ({ page, browserName }) => {
  // (See hub.spec.ts: a crash of Playwright's Windows WebKit.)
  if (browserName === "webkit") await page.addInitScript(() => { delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition; });
});

const state = (page: Page) => page.locator(ROOT).evaluate((root) => (root as HTMLElement).adriftProbe!.state());
const live = (page: Page) => expect(page.locator(`${ROOT}[data-adrift-live]`)).toHaveCount(1, { timeout: 15_000 });
/** The scene, whole. */
async function there(page: Page) {
  await live(page);
  await expect.poll(async () => (await state(page)).arrival).toBe("done");
}
const picture = (page: Page) => page.locator(CANVAS).evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());
const tickers = (page: Page) => page.evaluate(() => (window as { adriftTickers?: number }).adriftTickers ?? 0);
/** What the canvas shows: the share of it that is inked, and in the digits' box; the coloured pixels' box; the ink. */
const look = (page: Page) => page.locator(CANVAS).evaluate((element) => {
  const canvas = element as HTMLCanvasElement, { width, height } = canvas;
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height);
  const { digits, place } = (canvas.closest("[data-adrift]") as HTMLElement).adriftProbe!.state();
  const colour = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity }, inks = new Map<string, number>();
  let inked = 0, half = 0, digitInk = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4, alpha = data[i + 3];
    if (!alpha) continue;
    inked++;
    if (x >= digits.left && x < digits.right && y >= digits.top && y < digits.bottom) digitInk++;
    // (The slanting edges of what is filled are soft, as in the town.)
    if (alpha < 255) {
      half++;
      continue;
    }
    if (Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]) > 40) {
      Object.assign(colour, { left: Math.min(colour.left, x), right: Math.max(colour.right, x), top: Math.min(colour.top, y), bottom: Math.max(colour.bottom, y) });
    } else {
      const ink = `${data[i]},${data[i + 1]},${data[i + 2]}`;
      inks.set(ink, (inks.get(ink) ?? 0) + 1);
    }
  }
  const [ink, most] = [...inks].sort((a, b) => b[1] - a[1])[0];
  return { inked: inked / (width * height), half: half / inked, digits: digitInk / ((digits.right - digits.left) * (digits.bottom - digits.top)), colour, ink, pure: most / [...inks.values()].reduce((a, b) => a + b), tower: place.tower.x, horizon: place.horizon, unit: place.unit };
});

/**
 * A clock of the test's own, a step at each frame, so that a screen or a device of any speed is the same on every
 * machine: `run` goes on for so many seconds and says how often the scene was drawn, and how far it moved.
 */
async function clocked(page: Page) {
  await page.addInitScript(() => {
    const real = performance.now.bind(performance), pen = CanvasRenderingContext2D.prototype, clear = pen.clearRect;
    let ahead = 0, now: number | null = null, draws = 0;
    performance.now = () => now ?? real() + ahead;
    pen.clearRect = function (...args) {
      // (A frame starts by clearing all of it.)
      const canvas = this.canvas as HTMLCanvasElement;
      if (canvas.isConnected && canvas.matches("[data-adrift-canvas]") && args[2] === canvas.width) draws++;
      return clear.apply(this, args);
    };
    (window as { __run?: unknown }).__run = (step: number, seconds: number) => new Promise((resolve) => {
      const time = () => document.querySelector<HTMLElement>("[data-adrift]")!.adriftProbe!.state().time;
      const began = (now = performance.now()), from = time();
      let frames = Math.round((seconds * 1000) / step);
      draws = 0;
      const next = () => {
        if (frames-- > 0) {
          now! += step;
          return void requestAnimationFrame(next);
        }
        const lasted = (now! - began) / 1000, found = { rate: draws / lasted, speed: (time() - from) / lasted };
        ahead = now! - real();
        now = null;
        resolve(found);
      };
      requestAnimationFrame(next);
    });
  });
  return (step: number, seconds: number) => page.evaluate(
    ([step, seconds]) => (window as unknown as { __run: (step: number, seconds: number) => Promise<{ rate: number; speed: number }> }).__run(step, seconds), [step, seconds]);
}
/** The arrival stops at its first frame, until the test lets it go on. */
const holdArrival = (page: Page) => page.addInitScript(() => {
  const wait = setInterval(() => {
    const probe = document.querySelector<HTMLElement>("[data-adrift]")?.adriftProbe;
    if (!probe) return;
    probe.hold(0);
    clearInterval(wait);
  }, 1);
});
const hold = (page: Page, seconds: number | null) => page.locator(ROOT).evaluate((root, seconds) => (root as HTMLElement).adriftProbe!.hold(seconds), seconds);

test("an unknown address answers 404 and shows the scene", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const response = await page.goto(LOST);
  expect(response?.status()).toBe(404);
  await expect(page.locator(HEADING)).toHaveText("Pagina non trovata");
  await expect(page.locator(LINK)).toContainText("Torna al porto");
  await there(page);
  await expect(page.locator(PAUSE)).toBeVisible();
  const seen = await look(page);
  expect(seen.digits, "the digits are written").toBeGreaterThan(WRITTEN);
  // 1-bit ink on the page's own paper: bare where there is none, and only the lamp has a colour.
  expect(seen.half, "no half tones").toBeLessThan(0.03);
  expect(seen.inked).toBeLessThan(0.45);
  expect(seen.pure, "one ink").toBeGreaterThan(0.98);
  expect(Math.abs((seen.colour.left + seen.colour.right) / 2 - seen.tower) * seen.unit, "the colour is the lamp's").toBeLessThan(4);
  expect((seen.colour.right - seen.colour.left) * seen.unit).toBeLessThan(40);
  expect(seen.colour.bottom).toBeLessThan(seen.horizon);
  // Nothing of it is there for a screen reader; the site's intro does not play.
  await expect(page.locator("[data-adrift-stage]")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator("main h1, main a, main button:visible")).toHaveCount(3);
  await expect(page.locator(".intro")).toBeHidden();
  expect(errors).toEqual([]);
});

test("the sea composes itself, then the letters come out of the water", async ({ page }) => {
  await holdArrival(page);
  await page.goto(LOST);
  await live(page);
  const at = async (seconds: number) => {
    await hold(page, seconds);
    await page.waitForTimeout(250);
    return look(page);
  };
  await expect.poll(async () => (await state(page)).arrival).toBe("coming");
  const start = await at(0.02), sea = await at(0.3), rising = await at(0.75), formed = await at(1.05);
  expect(start.inked, "almost bare paper").toBeLessThan(0.02);
  expect(sea.inked).toBeGreaterThan(start.inked);
  expect(sea.digits, "no letter yet").toBeLessThan(0.1);
  expect(rising.digits).toBeGreaterThan(sea.digits + 0.03);
  expect(formed.digits).toBeGreaterThan(rising.digits);
  await hold(page, null);
  await there(page);
});

test("the heading and the link are there before the scene, and the link leads to the harbour", async ({ page }) => {
  // The scene never comes: its script hangs.
  let asked = 0;
  await page.route(/\/scene[^/]*\.js/, () => void asked++);
  await page.goto(LOST, { waitUntil: "commit" });
  await expect(page.locator(HEADING)).toBeVisible();
  await expect.poll(() => asked).toBeGreaterThan(0);
  await expect(page.locator(CANVAS)).toBeHidden();
  await page.unroute(/\/scene[^/]*\.js/);
  await page.locator(LINK).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator("[data-harbour]")).toHaveCount(1);
  expect(await tickers(page)).toBe(0);
});

test("to the harbour and back: the scene comes again", async ({ page }) => {
  await page.goto("/404");
  await there(page);
  await page.locator(LINK).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator("[data-harbour][data-harbour-live]")).toHaveCount(1, { timeout: 15_000 });
  await expect(page.locator(".passage")).toHaveCount(0);
  expect(await tickers(page)).toBe(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/404$/);
  await there(page);
  expect(await tickers(page)).toBe(1);
});

test("both languages and both themes, on the spot", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); // (Still: whatever changes is the change's.)
  await page.goto(LOST);
  await there(page);
  const italian = await picture(page);
  const ink = () => page.locator(ROOT).evaluate((root) => getComputedStyle(root).color);
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect.poll(async () => (await look(page)).ink === parseRgb(await ink()).join(","), { message: `${theme}: one ink, the page's` }).toBe(true);
    expect((await look(page)).digits).toBeGreaterThan(WRITTEN);
  }
  await page.locator("#theme-toggle").click();
  await expect.poll(() => picture(page), { message: "there and back is the same picture" }).toBe(italian);
  await page.locator(".language-control").click();
  await expect(page.locator(HEADING)).toHaveText("Page not found");
  await expect(page.locator(LINK)).toContainText("Back to the harbour");
  await expect.poll(() => picture(page), { message: "the digits say it in English" }).not.toBe(italian);
});

for (const kept of [false, true]) {
  test(`a theme chosen while the page waits for its type, and while it arrives, is the whole scene's${kept ? ", on a page the browser kept" : ""}`, async ({ page }) => {
    // The type comes late, as on a slow connection; the visitor does not wait for it.
    await page.route(/\.woff2/, async (route) => {
      await new Promise((done) => setTimeout(done, 1200));
      await route.continue().catch(() => {});
    });
    await page.addInitScript(() => {
      const wait = setInterval(() => {
        const probe = document.querySelector<HTMLElement>("[data-adrift]")?.adriftProbe, toggle = document.querySelector<HTMLButtonElement>("#theme-toggle");
        if (!probe || !toggle || toggle.disabled) return;
        clearInterval(wait);
        (window as { __early?: boolean }).__early = !document.querySelector("[data-adrift-live]");
        probe.hold(0.3);
        toggle.click();
      }, 1);
    });
    const away = () => page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    const ink = () => page.locator(ROOT).evaluate((root) => getComputedStyle(root).color);
    const inIt = async (theme: string, when: string) => {
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect.poll(async () => { const seen = await look(page); return [seen.ink === parseRgb(await ink()).join(","), seen.pure > 0.98]; }, { message: `${when}: one ink, the page's` }).toEqual([true, true]);
    };
    await page.goto(LOST);
    await live(page);
    expect(await page.evaluate(() => (window as { __early?: boolean }).__early), "chosen before there was a scene").toBe(true);
    if (kept) await away();
    await inIt("light", "chosen before the type was there");
    if (await page.evaluate(() => document.fonts.status) === "loading") await page.evaluate(() => document.fonts.ready.then(() => {}));
    await page.waitForTimeout(300);
    await inIt("light", "and when it has come");
    await page.locator("#theme-toggle").click();
    if (kept) await away();
    await hold(page, null);
    await there(page);
    await inIt("dark", "chosen during the arrival");
    expect((await look(page)).digits).toBeGreaterThan(WRITTEN);
    expect(await tickers(page)).toBe(1);
  });
}

/** The sky away from the words, down to the digits, and what the moon is made of. */
const surroundings = (page: Page) => page.locator(CANVAS).evaluate((element) => {
  const canvas = element as HTMLCanvasElement, { width, height } = canvas;
  const { place, digits } = (canvas.closest("[data-adrift]") as HTMLElement).adriftProbe!.state(), room = 90 / place.unit;
  const data = new Uint32Array(canvas.getContext("2d")!.getImageData(0, 0, width, height).data.buffer);
  // (Neither language's title is wider than this.)
  const bottom = place.words.bottom + room;
  let hash = 0, ink = 0;
  const moon: Record<string, number> = {};
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const value = data[y * width + x];
    if (place.moon && Math.hypot(x - place.moon.x, y - place.moon.y) < place.moon.r) moon[value] = (moon[value] ?? 0) + 1;
    if ((y < bottom && x < 600 / place.unit) || (y >= digits.top - 4)) continue;
    if (value) ink++;
    hash = (Math.imul(hash, 31) + value) | 0;
  }
  return { pixels: `${ink} ${hash}`, moon };
});

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`another language, or another size and back, changes nothing but the words: ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto(LOST);
    await there(page);
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await page.locator("#theme-toggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.waitForTimeout(400);
      const before = await surroundings(page), { ink } = await look(page);
      const same = async (what: string) => {
        // One ink all over: the moon, the stars and the lighthouse are not left in another one.
        await expect.poll(async () => { const seen = await look(page); return [seen.ink, seen.pure > 0.98]; }, { message: `${theme}, ${what}` }).toEqual([ink, true]);
        const after = await surroundings(page);
        expect(after.moon, `${theme}, ${what}: the moon`).toEqual(before.moon);
        // (In motion the stars twinkle.)
        if (reducedMotion === "reduce") expect(after.pixels, `${theme}, ${what}: the sky`).toBe(before.pixels);
      };
      for (const [language, title] of [["en", "Page not found"], ["it", "Pagina non trovata"]]) {
        const inIt = await picture(page);
        await page.locator(".language-control").click();
        await expect(page.locator(HEADING)).toHaveText(title);
        await expect.poll(() => picture(page)).not.toBe(inIt);
        await page.waitForTimeout(300);
        await same(language);
      }
      const size = page.viewportSize()!;
      await page.setViewportSize({ width: size.width + 60, height: size.height + 40 });
      await page.waitForTimeout(300);
      await page.setViewportSize(size);
      await page.waitForTimeout(500);
      await same("resized");
    }
  });
}

test("the sky goes on behind the words: its stars thin out towards the letters, with no empty box", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(LOST);
  await there(page);
  // Over a few sizes and both languages: the sky has its own thick and thin places.
  const total = { stars: [0, 0, 0, 0], area: [0, 0, 0, 0], frame: 0, gap: 0 };
  const wide = page.viewportSize()!.width > 700;
  for (const width of wide ? [1000, 1280, 1500, 1800] : [320, 350, 390, 430]) {
    await page.setViewportSize({ width, height: wide ? 900 : 800 });
    for (let language = 0; language < 2; language++) {
      await page.locator(".language-control").click();
      await page.waitForTimeout(500);
      const found = await page.locator(CANVAS).evaluate((element) => {
        const canvas = element as HTMLCanvasElement, box = canvas.getBoundingClientRect();
        const { place } = (canvas.closest("[data-adrift]") as HTMLElement).adriftProbe!.state(), { unit, horizon, moon } = place;
        const data = new Uint32Array(canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
        // The letters' boxes, without the empty rows over and under the small ones; and the link's frame.
        const text = document.querySelector("#error-title")!, rects: { l: number; r: number; t: number; b: number }[] = [];
        const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT), range = document.createRange();
        for (let node = walker.nextNode(); node; node = walker.nextNode()) for (let i = 0; i < node.nodeValue!.length; i++) {
          if (!node.nodeValue![i].trim()) continue;
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const r = range.getBoundingClientRect();
          if (r.width) rects.push({ l: r.left, r: r.right, t: r.top + r.height * 0.3, b: r.bottom - r.height * 0.2 });
        }
        const a = document.querySelector("[data-adrift] a")!.getBoundingClientRect(), link = { l: a.left, r: a.right, t: a.top, b: a.bottom };
        const right = Math.max(...rects.map((r) => r.r));
        const stars = [0, 0, 0, 0], area = [0, 0, 0, 0], edges = [12, 26, 44, 70];
        let frame = 0, gap = 0;
        // (Down to where the haze begins.)
        for (let y = 0; y < horizon - 58; y++) for (let x = 0; x < canvas.width; x++) {
          if (moon && Math.hypot(x - moon.x, y - moon.y) < moon.r * 3) continue;
          const px = box.left + (x + 0.5) * unit, py = box.top + (y + 0.5) * unit, ink = data[y * canvas.width + x] !== 0;
          let d = Infinity;
          for (const r of [...rects, link]) d = Math.min(d, Math.hypot(Math.max(r.l - px, 0, px - r.r), Math.max(r.t - py, 0, py - r.b)));
          if (px > link.l && px < link.r && py > link.t && py < link.b) frame += +ink;
          // Beside the link, under the title: inside the box round the two.
          if (px > link.r + 24 && px < right && py > link.t && py < link.b) gap += +ink;
          const band = edges.findIndex((edge) => d < edge);
          if (d <= 0 || band < 0) continue;
          area[band]++;
          stars[band] += +ink;
        }
        return { stars, area, frame, gap };
      });
      found.stars.forEach((n, i) => { total.stars[i] += n; total.area[i] += found.area[i]; });
      total.frame += found.frame;
      total.gap += found.gap;
    }
  }
  const density = total.stars.map((n, i) => n / total.area[i]), all = density[3];
  expect(total.frame, "nothing in the link's frame").toBe(0);
  expect(total.gap, "stars between the lines too").toBeGreaterThan(0);
  expect(density[0] / all, "few by the letters").toBeLessThan(0.5);
  expect(density[1] / all, "more further off: no edge, neither here").toBeGreaterThan(0.2);
  expect(density[1]).toBeGreaterThan(density[0]);
  expect(density[2], "nor here").toBeGreaterThan(density[1]);
  expect(density[2] / all).toBeGreaterThan(0.5);
});

test("a frame is little work", async ({ page }) => {
  // Counted, not timed: the same on a busy machine. (The letters were once copied one by one, over a thousand a frame.)
  await page.addInitScript(() => {
    const frames: { at: number; calls: number; done: boolean }[] = ((window as { __frames?: unknown[] }).__frames = []) as never;
    const pen = CanvasRenderingContext2D.prototype, clear = pen.clearRect;
    pen.clearRect = function (...args) {
      const canvas = this.canvas as HTMLCanvasElement, root = canvas.closest?.("[data-adrift]") as HTMLElement | null;
      // (A frame starts by clearing all of it; the clearing of small places is nearly free, and not counted.)
      if (root?.hasAttribute("data-adrift-live") && args[2] === canvas.width) frames.push({ at: performance.now(), calls: 0, done: root.adriftProbe!.state().arrival === "done" });
      return clear.apply(this, args);
    };
    for (const name of ["drawImage", "fill", "fillRect", "putImageData"] as const) {
      const original = pen[name] as (...args: unknown[]) => unknown;
      (pen as unknown as Record<string, unknown>)[name] = function (this: unknown, ...args: unknown[]) {
        if (frames.length) frames[frames.length - 1].calls++;
        return original.apply(this, args);
      };
    }
  });
  await page.goto(LOST);
  await there(page);
  await page.waitForTimeout(2000);
  const frames = await page.evaluate(() => (window as { __frames?: { at: number; calls: number; done: boolean }[] }).__frames!);
  const coming = frames.filter((frame) => !frame.done), rest = frames.filter((frame) => frame.done).slice(2, -1);
  const typical = (list: typeof frames) => list.map((frame) => frame.calls).sort((a, b) => a - b)[Math.floor(list.length * 0.9)];
  expect(coming.length).toBeGreaterThan(3);
  expect(typical(coming), "calls in a frame of the arrival").toBeLessThan(160);
  // (The stars that twinkle are most of them.)
  expect(typical(rest), "calls in a frame at rest").toBeLessThan(700);
});

test("a screen of any speed gets as many frames as are needed, and the same motion", async ({ page }) => {
  const run = await clocked(page);
  await holdArrival(page);
  await page.goto(LOST);
  await live(page);
  await expect.poll(async () => (await state(page)).arrival).toBe("coming");
  await hold(page, 0.6);
  for (const screen of [60, 144]) {
    const { rate } = await run(1000 / screen, 1.5);
    expect(rate, `a second, with letters on the move, at ${screen} Hz`).toBeGreaterThan(57);
    expect(rate).toBeLessThan(62);
  }
  await hold(page, null);
  await there(page);
  for (const screen of [60, 144]) {
    const { rate, speed } = await run(1000 / screen, 1.5);
    expect(rate, `a second, at rest, at ${screen} Hz`).toBeGreaterThan(28);
    expect(rate).toBeLessThan(32);
    expect(Math.abs(speed - 1), "as fast as the clock").toBeLessThan(0.03);
  }
});

test("a device that stays slow gets half the frames, one that was slow for a moment does not, and it ends", async ({ page }) => {
  test.setTimeout(120_000);
  const run = await clocked(page), strained = async () => (await state(page)).strained;
  await holdArrival(page);
  await page.goto(LOST);
  await live(page);
  const SLOW = 60, FAST = 25;
  // Slow from its very first frame, for longer than it may be later on (3 s): the page has just loaded.
  await hold(page, null);
  await run(SLOW, 6);
  const { arrival, time } = await state(page);
  expect(arrival).toBe("done");
  expect(time, "long enough to tell").toBeGreaterThan(3.4);
  expect(time, "and not too long").toBeLessThan(4.9);
  expect(await strained(), "just loaded").toBe(false);
  await run(FAST, 1.5);
  await run(SLOW, 2);
  expect(await strained(), "a moment").toBe(false);
  await run(FAST, 1);
  await run(SLOW, 4.5);
  expect(await strained(), "it stays slow").toBe(true);
  // (Neither late nor timely: as it was.)
  expect((await run(39, 3)).rate, "half the frames").toBeLessThan(17);
  expect((await look(page)).digits, "and all of the scene").toBeGreaterThan(WRITTEN);
  await run(FAST, 2);
  expect(await strained(), "not at the first good moment").toBe(true);
  await run(FAST, 4);
  expect(await strained(), "timely again").toBe(false);
  expect((await run(FAST, 2)).rate, "all the frames").toBeGreaterThan(26);
  // Slow again: this time it takes longer, not to go back and forth.
  await run(SLOW, 4.5);
  expect(await strained()).toBe(true);
  await run(FAST, 6);
  expect(await strained(), "the second time").toBe(true);
  await run(FAST, 4);
  expect(await strained()).toBe(false);
});

test("a screen held at 30 frames a second is no slow device, and is not left as one", async ({ page }) => {
  test.setTimeout(120_000);
  const run = await clocked(page), strained = async () => (await state(page)).strained;
  await page.goto(LOST);
  await there(page);
  const HELD = 1000 / 30;
  await run(60, 6);
  expect(await strained(), "a slow spell").toBe(true);
  await run(HELD, 5.5);
  expect(await strained(), "over").toBe(false);
  for (let i = 0; i < 4; i++) {
    expect((await run(HELD, 3)).rate, "all of its frames").toBeGreaterThan(27);
    expect(await strained(), "for good").toBe(false);
  }
});

test("the scene is made ready in slices, with room for the rest in between", async ({ page }) => {
  // In shares of the work, not in ms: a busy machine is slower at all of it. (The best of three: one slice may be interrupted.)
  const found: { slices: number; longest: number }[] = [];
  for (let visit = 0; visit < 3; visit++) {
    await page.goto(LOST);
    await there(page);
    const { slices } = await state(page), all = slices.reduce((a, b) => a + b, 0);
    found.push({ slices: slices.length, longest: Math.max(...slices) / all });
  }
  expect(Math.max(...found.map(({ slices }) => slices))).toBeGreaterThan(3);
  expect(Math.min(...found.map(({ longest }) => longest)), "the longest, of all of it").toBeLessThan(0.45);
});

test("nothing moves behind About, and it goes on when About closes", async ({ page }) => {
  const run = await clocked(page);
  await page.goto(LOST);
  await there(page);
  await page.locator("#nav-about").click();
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "false");
  await expect.poll(() => tickers(page)).toBe(0);
  expect(await run(1000 / 60, 0.5)).toEqual({ rate: 0, speed: 0 });
  await page.locator("#nav-about").click();
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "true");
  await expect.poll(() => tickers(page)).toBe(1);
  expect((await run(1000 / 60, 0.5)).rate).toBeGreaterThan(20);
});

/** How many times the town's island has been coloured, ahead of the visit (hub/harbour/warm.ts). It is this wide, and nothing on this page is. */
const ISLAND = 740;
async function coloured(page: Page) {
  await page.addInitScript((ISLAND) => {
    const pen = CanvasRenderingContext2D.prototype, create = pen.createImageData as (...args: unknown[]) => ImageData;
    pen.createImageData = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
      const counted = window as { __coloured?: number };
      if (args[0] === ISLAND) counted.__coloured = (counted.__coloured ?? 0) + 1;
      return create.apply(this, args);
    } as typeof pen.createImageData;
  }, ISLAND);
  return () => page.evaluate(() => (window as { __coloured?: number }).__coloured ?? 0);
}

test("the town is made ready ahead, but not during the arrival", async ({ page }) => {
  const made = await coloured(page);
  // Idle time in plenty, in every browser: held back, or done long before the arrival is let go.
  await page.addInitScript(() => {
    window.requestIdleCallback = (run) => window.setTimeout(() => {
      const start = performance.now();
      run({ didTimeout: false, timeRemaining: () => Math.max(0, 40 - (performance.now() - start)) });
    }, 10);
  });
  await holdArrival(page);
  await page.goto(LOST);
  await live(page);
  await page.waitForTimeout(3500);
  expect(await made(), "while it arrives").toBe(0);
  await hold(page, null);
  await there(page);
  await expect.poll(made, { message: "afterwards", timeout: 20_000 }).toBeGreaterThan(0);
});

for (const [when, prepare] of [
  ["under reduced motion", (page: Page) => page.emulateMedia({ reducedMotion: "reduce" })],
  ["when the scene fails", (page: Page) => page.addInitScript(() => {
    // (The scene's pictures only: the town makes its own in another way.)
    window.ImageData = class { constructor() { throw new Error("no pictures today"); } } as unknown as typeof ImageData;
  })],
  ["when the scene never comes", (page: Page) => page.route(/\/scene[^/]*\.js/, () => {})],
] as [string, (page: Page) => Promise<void>][]) {
  test(`the town is made ready in the end, ${when}`, async ({ page }) => {
    const made = await coloured(page);
    await prepare(page);
    await page.goto(LOST, { waitUntil: "commit" });
    await expect.poll(made, { timeout: 25_000 }).toBeGreaterThan(0);
  });
}

test("two fingers enlarge the page, over its words too", async ({ page }) => {
  await page.goto(LOST);
  const touch = await page.locator(HEADING).evaluate((heading) => {
    const own: string[] = [];
    for (let element: Element | null = heading; element; element = element.parentElement) own.push(getComputedStyle(element).touchAction ?? "auto");
    return own.filter((value) => !/^(auto|manipulation|)$/.test(value) && !value.includes("pinch-zoom"));
  });
  expect(touch).toEqual([]);
});

test("neither the words nor the pause button touch the digits, at any size", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/404");
  await there(page);
  for (const language of ["it", "en"]) {
    if (language === "en") await page.locator(".language-control").click();
    for (const [width, height] of [[1920, 1080], [1440, 900], [1024, 600], [768, 1024], [390, 844], [320, 568], [320, 480], [320, 440], [360, 500], [320, 256], [844, 390], [667, 375], [2560, 1080]]) {
      await page.setViewportSize({ width, height });
      const found = () => page.locator(ROOT).evaluate((root) => {
        const { digits, place } = (root as HTMLElement).adriftProbe!.state(), canvas = root.querySelector("canvas")!.getBoundingClientRect(), stage = root.getBoundingClientRect();
        const box = { left: canvas.left + digits.left * place.unit, right: canvas.left + digits.right * place.unit, top: canvas.top + digits.top * place.unit, bottom: canvas.top + digits.bottom * place.unit };
        const text = document.createRange();
        text.selectNodeContents(root.querySelector("h1")!);
        const touched = place.digits.height > 0 && [text.getBoundingClientRect(), root.querySelector("a")!.getBoundingClientRect()]
          .some((r) => r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top);
        const pause = root.querySelector("[data-harbour-pause]")!.getBoundingClientRect();
        const pressed = place.digits.height > 0 && pause.width > 0 && pause.left < box.right && pause.right > box.left && pause.top < box.bottom && pause.bottom > box.top;
        return {
          touched, pressed, inside: box.left >= stage.left && box.right <= stage.right && box.top >= stage.top && box.bottom <= stage.bottom,
          filled: canvas.right >= stage.right - 0.5 && canvas.bottom >= stage.bottom - 0.5 && canvas.left <= stage.left + 0.5 && canvas.top <= stage.top + 0.5,
          // (Where the link is as good as at the window's edge the page scrolls to it instead.)
          tall: document.documentElement.scrollHeight - innerHeight <= 1 || innerHeight < 400, wide: document.documentElement.scrollWidth <= innerWidth,
        };
      });
      await expect.poll(found, { message: `${width}x${height} ${language}` }).toEqual({ touched: false, pressed: false, inside: true, filled: true, tall: true, wide: true });
    }
  }
});

test("reduced motion: the same scene, whole and still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(LOST);
  await live(page);
  const { arrival, ticking, light } = await state(page);
  expect({ arrival, ticking, lit: light !== null }).toEqual({ arrival: "done", ticking: false, lit: true });
  expect((await look(page)).digits).toBeGreaterThan(WRITTEN);
  await expect(page.locator(PAUSE)).toBeHidden();
  const before = await picture(page), box = (await page.locator(CANVAS).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.7);
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.7, { steps: 8 });
  await page.waitForTimeout(500);
  expect(await picture(page)).toBe(before);
  // The preference can change while the page is open.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator(PAUSE)).toBeVisible();
  await expect.poll(() => picture(page)).not.toBe(before);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(async () => (await state(page)).ticking).toBe(false);
});

test("the pause button stops all of it, and starts it again", async ({ page }) => {
  await page.goto(LOST);
  await there(page);
  const button = page.locator(PAUSE);
  await button.click();
  await expect(button).toHaveAccessibleName(/riprendi|avvia/i);
  await expect.poll(async () => (await state(page)).ticking).toBe(false);
  expect(await tickers(page)).toBe(0);
  const still = await picture(page);
  await page.waitForTimeout(500);
  expect(await picture(page)).toBe(still);
  await button.click();
  await expect.poll(() => picture(page)).not.toBe(still);
  expect(await tickers(page)).toBe(1);
});

test("a passing pointer moves the letters aside, and they come home", async ({ page }) => {
  await page.goto(LOST);
  await there(page);
  const at = await page.locator(CANVAS).evaluate((canvas) => {
    const { digits, place } = (canvas.closest("[data-adrift]") as HTMLElement).adriftProbe!.state(), box = canvas.getBoundingClientRect();
    return { left: box.left + digits.left * place.unit, right: box.left + digits.right * place.unit, y: box.top + (digits.top + (digits.bottom - digits.top) * 0.7) * place.unit };
  });
  expect((await state(page)).astray).toBe(false);
  await page.mouse.move(at.left - 10, at.y);
  await expect.poll(async () => {
    await page.mouse.move(at.left + (at.right - at.left) * Math.random(), at.y, { steps: 6 });
    return (await state(page)).astray;
  }).toBe(true);
  await expect.poll(async () => (await state(page)).astray, { message: "home again" }).toBe(false);
});

test("it stops while the tab is hidden", async ({ page }) => {
  await page.goto(LOST);
  await there(page);
  const hide = (hidden: boolean) => page.evaluate((hidden) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
  await hide(true);
  expect(await tickers(page)).toBe(0);
  await hide(false);
  expect(await tickers(page)).toBe(1);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the heading and the link, well laid out", async ({ page }) => {
    const response = await page.goto(LOST);
    expect(response?.status()).toBe(404);
    await expect(page.locator(HEADING)).toBeVisible();
    await expect(page.locator(CANVAS)).toBeHidden();
    await expect(page.locator(PAUSE)).toBeHidden();
    const heading = (await page.locator(HEADING).boundingBox())!, link = (await page.locator(LINK).boundingBox())!, nav = (await page.locator(".navbar").boundingBox())!;
    expect(heading.y).toBeGreaterThanOrEqual(nav.y + nav.height);
    expect(link.y).toBeGreaterThan(heading.y + heading.height);
    expect(link.y + link.height).toBeLessThan(page.viewportSize()!.height);
    await page.locator(LINK).click();
    await expect(page).toHaveURL(/\/home$/);
  });
});

test("a canvas that gives no 2D context leaves the words alone", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      return this.matches("[data-adrift-canvas]") ? null : (original as (...args: unknown[]) => unknown).apply(this, args);
    } as typeof original;
  });
  await page.goto(LOST);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.waitForTimeout(500);
  await expect(page.locator(HEADING)).toBeVisible();
  await expect(page.locator(CANVAS)).toBeHidden();
  await expect(page.locator(PAUSE)).toBeHidden();
  expect(errors).toEqual([]);
  await page.locator(LINK).click();
  await expect(page).toHaveURL(/\/home$/);
});

/** The errors logged with this message. */
function logged(page: Page, message: string): string[] {
  const errors: string[] = [];
  page.on("console", (entry) => entry.type() === "error" && entry.text().includes(message) && errors.push(entry.text()));
  return errors;
}

test("an arrival that goes wrong is logged once, and the scene is whole", async ({ page }) => {
  const errors = logged(page, "no grains today");
  await page.addInitScript(() => {
    // The grains are read back from a large canvas off the page, and so is the room round the words: neither can be.
    const original = CanvasRenderingContext2D.prototype.getImageData;
    CanvasRenderingContext2D.prototype.getImageData = function (this: CanvasRenderingContext2D, ...args: Parameters<typeof original>) {
      if (!(this.canvas as HTMLCanvasElement).isConnected && this.canvas.height > 60) throw new Error("no grains today");
      return original.apply(this, args);
    };
  });
  await page.goto(LOST);
  await there(page);
  expect((await look(page)).digits).toBeGreaterThan(WRITTEN);
  expect(errors).toHaveLength(1);
  await expect(page.locator(LINK)).toBeVisible();
  // It goes on as if it had arrived.
  await expect(page.locator(PAUSE)).toBeVisible();
  expect(await tickers(page)).toBe(1);
});

test("a scene that cannot be made is logged once, and the words stand alone", async ({ page }) => {
  const errors = logged(page, "no pictures today");
  await page.addInitScript(() => {
    window.ImageData = class { constructor() { throw new Error("no pictures today"); } } as unknown as typeof ImageData;
  });
  await page.goto(LOST);
  await expect.poll(() => errors.length).toBe(1);
  await page.waitForTimeout(300);
  expect(errors).toHaveLength(1);
  await expect(page.locator(CANVAS)).toBeHidden();
  await expect(page.locator(PAUSE)).toBeHidden();
  expect(await tickers(page)).toBe(0);
  await expect(page.locator(HEADING)).toBeVisible();
  await page.locator(LINK).click();
  await expect(page).toHaveURL(/\/home$/);
});

test("a drawing that goes wrong is logged once and stops; the page stays", async ({ page }) => {
  const errors = logged(page, "no ink today");
  await page.goto(LOST);
  await there(page);
  await page.evaluate(() => {
    CanvasRenderingContext2D.prototype.drawImage = () => { throw new Error("no ink today"); };
  });
  await expect.poll(() => tickers(page)).toBe(0);
  await page.waitForTimeout(300);
  expect(errors).toHaveLength(1);
  await expect(page.locator(PAUSE)).toBeHidden();
  await expect(page.locator(HEADING)).toBeVisible();
});

test("ten visits leave nothing behind", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/404");
  const go = (path: string) => page.evaluate((path) => {
    const link = Object.assign(document.createElement("a"), { href: path });
    document.body.append(link);
    link.click();
  }, path);
  for (let visit = 0; visit < 10; visit++) {
    await live(page);
    // (Some are left in the middle of the arrival.)
    if (visit % 2) await there(page);
    expect(await tickers(page), `visit ${visit + 1}`).toBe(1);
    await go("/about");
    await expect(page.locator(ROOT)).toHaveCount(0);
    expect(await tickers(page), `after visit ${visit + 1}`).toBe(0);
    await go("/404");
    await expect(page.locator(ROOT)).toHaveCount(1);
  }
  await there(page);
  expect(await tickers(page)).toBe(1);
  await expect(page.locator(CANVAS)).toHaveCount(1);
});

test("axe passes in both themes", async ({ page }) => {
  await page.goto(LOST);
  await there(page);
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.waitForTimeout(400);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "best-practice"]).analyze();
    expect(results.violations, theme).toEqual([]);
  }
});
