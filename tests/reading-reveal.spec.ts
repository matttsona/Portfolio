import { test, expect, type Locator, type Page } from "@playwright/test";

// The text of a manifesto being printed as it is read (spec 2026-12-21, revision of 2026-12-22, d):
// seen, each time it comes back from under the screen, and never at the cost of text that stays hidden.

test.beforeEach(async ({ page, browserName }) => {
  // (See hub.spec.ts: a crash of Playwright's Windows WebKit.)
  if (browserName === "webkit") await page.addInitScript(() => { delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition; });
});

const READ = "/manifest/ai/read";
const TEXT = "[data-chapter-n] > :not(.body), [data-chapter-n] > .body > *, .references li, .references h2, .references h3, .about > *";

async function open(page: Page, url = READ) {
  await page.goto(url);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
}

/** Puts an element's top this share of the view above the scroller's bottom edge. */
const place = (locator: Locator, share: number) => locator.evaluate((el, share) => {
  const s = document.querySelector("[data-page-scroller]")!, view = s.getBoundingClientRect();
  s.scrollTop += el.getBoundingClientRect().top - (view.bottom - view.height * share);
}, share);

/** What of the text on screen (all of it that shows by more than a few px) is not whole. */
const missing = (page: Page) => page.evaluate((text) => {
  const scroller = document.querySelector("[data-page-scroller]");
  if (!scroller) return [];
  const view = scroller.getBoundingClientRect();
  return Array.from(document.querySelectorAll<HTMLElement>(text)).filter((el) => {
    const r = el.getBoundingClientRect();
    if (!r.height || r.bottom < view.top + 4 || r.top > view.bottom - 4) return false;
    const style = getComputedStyle(el);
    return style.opacity !== "1" || style.clipPath !== "none";
  }).map((el) => `${el.tagName} ${el.textContent!.trim().slice(0, 30)}`);
}, TEXT);

/** Moves the block across the line, and what is seen of its coming in, frame by frame. */
const comeIn = (block: Locator, share: number) => block.evaluate(async (el, share) => {
  const s = document.querySelector("[data-page-scroller]")!, view = s.getBoundingClientRect(), before = getComputedStyle(el).opacity;
  s.scrollTop += el.getBoundingClientRect().top - (view.bottom - view.height * share);
  // The share of the block's own box that is printed: the area of the clip, a staircase of its lines.
  const printed = (clip: string) => {
    const box = el.getBoundingClientRect(), points = [...clip.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => [Math.max(0, Math.min(box.width, +m[1])), Math.max(0, Math.min(box.height, +m[2]))]);
    return Math.abs(points.reduce((sum, [x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return sum + x * v - u * y; }, 0)) / 2 / (box.width * box.height);
  };
  /** Dots of ink on the canvases laid over the block: the signs at the front. */
  const signs = () => Array.from(document.querySelectorAll<HTMLCanvasElement>("canvas.print")).some((canvas) => {
    const a = canvas.getBoundingClientRect(), b = el.getBoundingClientRect();
    return Math.abs(a.top - b.top) < 1 && Math.abs(a.left - b.left) < 1 && canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data.some((v, i) => i % 4 === 3 && v > 128);
  });
  const seen: number[] = [], start = performance.now();
  let took = 0, signed = 0;
  while (performance.now() - start < 1800) {
    await new Promise((done) => requestAnimationFrame(done));
    const { opacity, clipPath } = getComputedStyle(el), whole = opacity === "1" && clipPath === "none";
    seen.push(whole ? 1 : opacity === "1" ? printed(clipPath) : 0);
    if (!whole && signs()) signed++;
    if (whole) { took = performance.now() - start; break; }
  }
  return { before, took, signed, first: seen[0], partly: seen.filter((share) => share > 0.02 && share < 0.98).length, back: seen.some((share, i) => i > 0 && share < seen[i - 1] - 0.001) };
}, share);

const block = (page: Page) => page.locator('section[data-chapter-n="6"] .body[data-locale="it"] > p').nth(1);

test("a block is printed in well under a second, and again each time it comes back from under the screen", async ({ page }, info) => {
  const quick = info.project.name.endsWith("chromium");
  await open(page);
  for (const time of ["first", "again", "once more"]) {
    await place(block(page), -0.3);
    await expect(block(page), "put away below the screen").toHaveCSS("opacity", "0");
    const seen = await comeIn(block(page), 0.3);
    expect(seen.before).toBe("0");
    expect(seen.first, `${time}: from blank paper`).toBeLessThan(0.1);
    expect(seen.partly, `${time}: frames half printed`).toBeGreaterThan(quick ? 8 : 3);
    expect(seen.back, `${time}: only ever more of it`).toBe(false);
    expect(seen.signed, `${time}: signs ahead of the text`).toBeGreaterThan(quick ? 8 : 3);
    expect(seen.took, `${time}: long enough to be seen`).toBeGreaterThan(550);
    expect(seen.took).toBeLessThan(quick ? 1100 : 1400);
    expect(await block(page).getAttribute("style") || "", "nothing left on it").toBe("");
    await expect(page.locator("canvas.print"), "nor over it").toHaveCount(0);
  }
});

test("a block takes 0.6 to 0.8 s, one line or many", async ({ page }) => {
  await open(page);
  const words = "Una riga come le altre, e poi ancora. ";
  for (const [what, text, lines] of [["one line", "Una riga.", 1], ["two lines", "Una riga.\nE un'altra.", 2], ["many lines", words.repeat(16), 6]] as const) {
    await place(block(page), -0.3);
    await block(page).evaluate((el, text) => {
      el.style.whiteSpace = "pre-line";
      el.textContent = text;
    }, text);
    await place(block(page), -0.3);
    await expect(block(page)).toHaveCSS("opacity", "0");
    const height = await block(page).evaluate((el) => {
      (window as { printTimes?: unknown[] }).printTimes = [];
      return el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight);
    });
    if (lines < 3) expect(Math.round(height), what).toBe(lines);
    else expect(height, what).toBeGreaterThanOrEqual(lines);
    await place(block(page), 0.3);
    // By the print's own clock, which slow frames do not run ahead.
    const print = () => block(page).evaluate((el) => {
      const own = (window as { printTimes?: { el: Element; time: number; frame: number; rate: number }[] }).printTimes!.find((p) => p.el === el);
      return own && { time: own.time, before: own.time - own.frame, rate: own.rate };
    });
    await expect.poll(print, what).toBeTruthy();
    const { time, before, rate } = (await print())!;
    expect(rate, `${what}: at its own pace`).toBe(1);
    expect(time, `${what}: no less than 0.6 s`).toBeGreaterThanOrEqual(0.599);
    expect(before, `${what}: over by 0.8 s`).toBeLessThan(0.8);
  }
});

test("a print that fails leaves the text there", async ({ page }) => {
  await open(page);
  const title = page.locator('section[data-chapter-n="5"] h2[data-locale="it"]');
  for (const what of [block(page), title]) {
    await place(what, -0.3);
    await expect(what).toHaveCSS("opacity", "0");
    await page.evaluate(() => { CanvasRenderingContext2D.prototype.drawImage = () => { throw new Error("no canvas today"); }; });
    await place(what, 0.3);
    await expect.poll(() => missing(page), { timeout: 3000 }).toEqual([]);
    await expect(page.locator("canvas.print")).toHaveCount(0);
  }
});

test("a title does the same", async ({ page }) => {
  await open(page);
  const title = page.locator('section[data-chapter-n="5"] h2[data-locale="it"]');
  for (let i = 0; i < 3; i++) {
    await place(title, -0.3);
    await expect(title, "put away").toHaveCSS("opacity", "0");
    await place(title, 0.3);
    await expect(title).toHaveCSS("opacity", "1");
  }
});

test("text that comes back from above is whole", async ({ page }) => {
  await open(page);
  await place(block(page), 0.3);
  await page.waitForTimeout(900);
  await place(block(page), 1.6);
  await page.waitForTimeout(300);
  const seen = await comeIn(block(page), 0.95);
  expect(seen).toMatchObject({ before: "1", first: 1, partly: 0, signed: 0 });
});

test("a block already past the middle is whole at once, and at rest all that is on screen is", async ({ page }) => {
  await open(page);
  await place(block(page), -0.3);
  await expect(block(page)).toHaveCSS("opacity", "0");
  const seen = await comeIn(block(page), 0.6);
  expect(seen).toMatchObject({ before: "0", first: 1, partly: 0 });
  // Under the line, where it does not come in while the page moves: as soon as it stops.
  await place(block(page), -0.3);
  await expect(block(page)).toHaveCSS("opacity", "0");
  await place(block(page), 0.06);
  await expect.poll(() => missing(page), { timeout: 3000 }).toEqual([]);
});

test("only a band near the screen is ever put away", async ({ page }) => {
  await open(page);
  for (const share of [0, 0.2, 0.5, 0.8, 0.98]) {
    await page.evaluate((share) => {
      const s = document.querySelector("[data-page-scroller]")!;
      s.scrollTop = (s.scrollHeight - s.clientHeight) * share;
    }, share);
    await page.waitForTimeout(700);
    const away = await page.evaluate(() => {
      const view = document.querySelector("[data-page-scroller]")!.getBoundingClientRect();
      const hidden = Array.from(document.querySelectorAll<HTMLElement>("[data-reading] *")).filter((el) => el.style.opacity === "0");
      return { count: hidden.length, far: hidden.filter((el) => el.getBoundingClientRect().top > view.bottom + view.height * 1.05 || el.getBoundingClientRect().top < view.bottom - 1).length };
    });
    expect(away.count, `at ${share}`).toBeLessThan(80);
    expect(away.far, `at ${share}`).toBe(0);
  }
});

test("focus, printing, the other language and reduced motion each find the text whole", async ({ page }) => {
  await open(page);
  // Focus: a link in a block that waits below the screen (the browser scrolls it in).
  const link = page.locator(".references li a").first();
  await place(page.locator(".references li").first(), -0.2);
  await expect(page.locator(".references li").first()).toHaveCSS("opacity", "0");
  await link.focus();
  await expect(page.locator(".references li").first()).toHaveCSS("opacity", "1", { timeout: 200 });
  await expect.poll(() => missing(page)).toEqual([]);
  // Whole all over, and put away again afterwards.
  const away = () => page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>("[data-reading] *")).filter((el) => el.style.opacity === "0" || el.style.clipPath).length);
  await place(block(page), 0.5);
  await expect.poll(away).toBeGreaterThan(0);
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  expect(await away(), "printed").toBe(0);
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await expect.poll(away).toBeGreaterThan(0);
  await page.emulateMedia({ media: "print" });
  await expect.poll(away, "on paper").toBe(0);
  await page.emulateMedia({ media: "screen" });
  await expect.poll(away).toBeGreaterThan(0);
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(await missing(page), "in the other language").toEqual([]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(away, "without motion").toBe(0);
});

test("text found with the browser's own search is there to be read", async ({ page }) => {
  await open(page);
  await place(block(page), -0.3);
  await expect(block(page)).toHaveCSS("opacity", "0");
  const words = (await block(page).textContent())!.trim().split(/\s+/).slice(2, 7).join(" ");
  expect(await page.evaluate((text) => (window as unknown as { find(t: string): boolean }).find(text), words)).toBe(true);
  // (Called from a script, Chromium selects the words without bringing them on screen, as its search bar does.)
  await page.evaluate(() => getSelection()!.anchorNode!.parentElement!.scrollIntoView({ block: "center" }));
  await expect(block(page)).toBeInViewport();
  await expect.poll(() => missing(page), { timeout: 3000 }).toEqual([]);
});

test("the text the story's letters land on is never put away", async ({ page }) => {
  test.setTimeout(60_000);
  for (const id of ["ai", "wetware"]) {
    await page.goto(`/manifest/${id}`);
    await expect(page.locator("[data-story-symbol][data-revealed]")).toHaveCount(1, { timeout: 8000 });
    await page.evaluate((text) => {
      const lost: string[] = ((window as { __lost?: string[] }).__lost = []);
      const look = () => {
        const s = document.querySelector("[data-reading]") && document.querySelector("[data-page-scroller]");
        if (s) {
          const { top, bottom } = s.getBoundingClientRect();
          for (const el of document.querySelectorAll<HTMLElement>(text)) {
            const r = el.getBoundingClientRect();
            if (r.height && r.bottom > top && r.top < bottom && (getComputedStyle(el).opacity !== "1" || getComputedStyle(el).clipPath !== "none")) lost.push(el.textContent!.slice(0, 30));
          }
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }, TEXT);
    await page.locator("[data-read-cta]").click();
    await expect(page.locator("[data-reading]")).toHaveCount(1, { timeout: 8000 });
    await expect(page.locator(".passage")).toHaveCount(0, { timeout: 8000 });
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (window as { __lost?: string[] }).__lost)).toEqual([]);
  }
});

/** A small repeatable dice. */
const dice = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};

for (const seed of [1, 2, 3]) {
  test(`whatever the reader does, nothing on screen stays hidden (${seed})`, async ({ page }, info) => {
    test.setTimeout(150_000);
    const roll = dice(seed * 7919), pick = <T,>(list: readonly T[]) => list[Math.floor(roll() * list.length)];
    const size = page.viewportSize()!;
    const scrollBy = (px: number) => page.evaluate((px) => void (document.querySelector("[data-page-scroller]")!.scrollTop += px), px);
    const moves: Record<string, () => Promise<unknown>> = {
      "steps down": async () => { for (let i = 0; i < 12; i++) { await scrollBy(40 + roll() * 90); await page.waitForTimeout(16); } },
      "steps up": async () => { for (let i = 0; i < 12; i++) { await scrollBy(-40 - roll() * 90); await page.waitForTimeout(16); } },
      "a flick": () => scrollBy((roll() - 0.4) * 9000),
      "down and up at once": async () => { await scrollBy(size.height * 0.9); await scrollBy(-size.height * 0.5); },
      "a jump": () => page.locator('nav.toc a[href^="#"]').nth(Math.floor(roll() * 12)).evaluate((a) => (a as HTMLElement).click()),
      "a jump interrupted": async () => {
        await page.locator('nav.toc a[href^="#"]').nth(Math.floor(roll() * 12)).evaluate((a) => (a as HTMLElement).click());
        await page.waitForTimeout(roll() * 700);
        await page.keyboard.press("ArrowDown");
      },
      "a key": () => page.keyboard.press(pick(["PageDown", "PageUp", "End", "Home", "Space", "ArrowDown"])),
      "to the top": () => page.locator("[data-back-to-top]").evaluate((a) => (a as HTMLElement).click()),
      "the language": () => page.locator(".language-control").click(),
      "the theme": () => page.locator("#theme-toggle").click(),
      "another size": () => page.setViewportSize(pick([size, { width: size.width, height: size.height - 160 }, { width: size.width + 90, height: size.height }])),
      "the focus": () => page.locator(".references li a, [data-chapter-n] a").evaluateAll((links, at) => {
        const shown = links.filter((a) => a.getClientRects().length);
        (shown[Math.floor(at * shown.length)] as HTMLElement | undefined)?.focus();
      }, roll()),
      "to the story and back": async () => {
        await page.goBack();
        await expect(page.locator("[data-story-symbol]")).toHaveCount(1);
        await page.waitForTimeout(roll() * 500);
        await page.goForward();
        await expect(page.locator("[data-reading]")).toHaveCount(1);
      },
    };
    await page.goto("/manifest/ai");
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    await page.locator("[data-read-cta]").evaluate((a) => (a as HTMLElement).click());
    await expect(page.locator("[data-reading]")).toHaveCount(1, { timeout: 8000 });
    const done: string[] = [];
    for (let i = 0; i < 30; i++) {
      const name = pick(Object.keys(moves));
      done.push(name);
      await moves[name]();
      if (roll() < 0.35) continue; // the next comes on top of it
      await expect.poll(() => missing(page), { message: done.slice(-6).join(", then "), timeout: info.project.name.endsWith("webkit") ? 5000 : 2500 }).toEqual([]);
    }
    await expect.poll(() => missing(page), { timeout: 5000 }).toEqual([]);
    await expect(page.locator("canvas.print"), "every print has ended").toHaveCount(0);
  });
}
