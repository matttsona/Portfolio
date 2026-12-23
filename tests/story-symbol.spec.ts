import { test, expect, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import type { ChapterView } from "../src/contents/manifest/query";

// The story page /manifest/<id> (Task 10): one screen, a symbol drawn with the manifesto's own text in
// 1-bit Bayer dithering, a lens that shows the text in full, one line and "Leggi".

type Locale = "it" | "en";
type Id = "ai" | "wetware";

/** The chapters of a manifesto as the build sees them (body only), read from the MDX files. */
async function viewsOf(id: Id): Promise<ChapterView[]> {
  const { chapters } = (await import(`../src/contents/manifest/${id}/chapters`)) as { chapters: readonly string[] };
  const views = chapters.map((key, i) => ({ n: i + 1, key, written: false, text: {} }) as ChapterView);
  for (const locale of ["it", "en"] as const) {
    const dir = new URL(`../src/contents/manifest/${id}/${locale}/`, import.meta.url);
    for (const file of readdirSync(dir)) {
      const source = readFileSync(new URL(file, dir), "utf8");
      const key = /^chapter:\s*(\S+)\s*$/m.exec(source)![1];
      const body = source.replace(/^---[\s\S]*?\n---\r?\n/, "");
      const view = views[chapters.indexOf(key)];
      (view.text as Record<string, unknown>)[locale] = { title: "", summary: "", entry: { body } };
    }
  }
  return views;
}

async function plainText(id: Id, locale: Locale): Promise<string> {
  const { chapterPlainText } = await import("../src/contents/manifest/plain-text");
  return chapterPlainText(await viewsOf(id), locale);
}

/** True when every char of `needle` appears in `haystack` in order. */
function isSubsequence(needle: string, haystack: string): boolean {
  let at = 0;
  for (const char of needle) {
    at = haystack.indexOf(char, at);
    if (at < 0) return false;
    at++;
  }
  return true;
}

const nonSpace = (text: string) => text.replace(/\s/g, "");
const ROOT = "[data-story-symbol]";
/** The shown language's pre (an empty lens pre has no box, so not `:visible`). */
const active = (page: Page, role: "image" | "lens") => page.locator(`html[lang="it"] ${ROOT} pre[data-symbol-${role}][data-locale="it"], html[lang="en"] ${ROOT} pre[data-symbol-${role}][data-locale="en"]`);
const image = (page: Page) => active(page, "image");
const lens = (page: Page) => active(page, "lens");
const shown = async (page: Page, which: "image" | "lens") => nonSpace((await (which === "image" ? image(page) : lens(page)).textContent()) ?? "");

async function openStory(page: Page, id: Id = "ai") {
  await page.goto(`/manifest/${id}`);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await expect(page.locator(`${ROOT}[data-symbol-live]`)).toHaveCount(1);
  await page.evaluate(() => document.fonts.ready);
}

async function revealed(page: Page) {
  await expect(page.locator(`${ROOT}[data-revealed]`)).toHaveCount(1, { timeout: 6000 });
}

/** Centre of the drawn symbol (the image pre), in page coordinates. */
async function symbolCentre(page: Page) {
  const box = (await image(page).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Moves the lens to (x, y): the mouse on desktop, a one-finger drag (pointer events) on touch. It
 * returns once a frame has drawn the lens at (x, y). The symbol draws on the next frame after each
 * event, so a frame between the steps (the mouse's earlier steps, the finger's pointerdown 20px
 * up-left) would leave the lens drawn there, and a read before the next frame would see it, ~20px
 * off (seen once on mobile-chromium, reproduced by forcing that frame). The finger's down and move
 * go in one task, and two frames pass before anything reads the lens.
 */
async function lensTo(page: Page, touch: boolean, x: number, y: number) {
  if (!touch) await page.mouse.move(x, y, { steps: 4 });
  else
    await page.locator(`${ROOT} [data-symbol-area]`).evaluate((area, { x, y }) => {
      const init = { pointerType: "touch", pointerId: 7, isPrimary: true, bubbles: true, buttons: 1 };
      area.dispatchEvent(new PointerEvent("pointerdown", { ...init, clientX: x - 20, clientY: y - 20 }));
      area.dispatchEvent(new PointerEvent("pointermove", { ...init, clientX: x, clientY: y }));
    }, { x, y });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

async function lensAway(page: Page, touch: boolean) {
  if (!touch) return page.mouse.move(2, 2, { steps: 4 });
  const area = page.locator(`${ROOT} [data-symbol-area]`);
  const init = { pointerType: "touch", pointerId: 7, isPrimary: true, bubbles: true };
  await area.dispatchEvent("pointerup", init);
  await area.dispatchEvent("pointerleave", init);
}

/** Counts the redraws of the visible image pre over `ms`. */
function redrawsOver(page: Page, ms: number): Promise<number> {
  return page.evaluate((ms) => new Promise<number>((done) => {
    const target = Array.from(document.querySelectorAll<HTMLElement>("[data-story-symbol] pre[data-symbol-image]")).find((el) => el.offsetParent !== null)!;
    let count = 0;
    const observer = new MutationObserver((records) => (count += records.length ? 1 : 0));
    observer.observe(target, { childList: true, characterData: true, subtree: true });
    setTimeout(() => (observer.disconnect(), done(count)), ms);
  }), ms);
}

/**
 * The most writes of the picture (either language's image pre) seen within one animation frame, over
 * `frames` frames. One loop writes at most once a frame; a second loop would write again.
 */
function writesPerFrame(page: Page, frames: number): Promise<number> {
  return page.evaluate((frames) => new Promise<number>((done) => {
    let current = 0, most = 0, left = frames;
    const observer = new MutationObserver((records) => (current += records.filter((record) => record.type === "childList").length));
    for (const pre of document.querySelectorAll("[data-story-symbol] pre[data-symbol-image]")) observer.observe(pre, { childList: true });
    const frame = () => {
      most = Math.max(most, current);
      current = 0;
      if (--left > 0) return requestAnimationFrame(frame);
      observer.disconnect();
      done(most);
    };
    requestAnimationFrame(frame);
  }), frames);
}

/**
 * The lens's centre in page px, from the lens text: each row's lit chord is symmetric about the centre
 * column (chords reaching near the grid's edge are left out: cut there, or ending on a space), the centre row is the middle of the lit rows. A
 * cell's size is the pre's box over its columns and rows (the real advance of the type).
 */
async function lensCentre(page: Page) {
  return lens(page).evaluate((pre) => {
    const rows = pre.textContent!.split("\n");
    const cols = rows[0].length;
    const box = pre.getBoundingClientRect();
    const cell = { w: box.width / cols, h: box.height / rows.length };
    const mids: number[] = [];
    const lit: number[] = [];
    rows.forEach((row, r) => {
      const first = row.search(/\S/);
      if (first < 0) return;
      lit.push(r);
      const last = row.length - 1 - [...row].reverse().join("").search(/\S/);
      if (first > 2 && last < cols - 3 && last - first >= 2) mids.push((first + last) / 2);
    });
    mids.sort((a, b) => a - b);
    const col = mids[Math.floor(mids.length / 2)];
    const row = (lit[0] + lit[lit.length - 1]) / 2;
    return { x: box.left + (col + 0.5) * cell.w, y: box.top + (row + 0.5) * cell.h, cell };
  });
}

/** The drawn picture's extent (first to last lit cell, in px) against its area's box. */
async function picture(page: Page) {
  return image(page).evaluate((pre) => {
    const rows = pre.textContent!.split("\n");
    const cols = rows[0].length;
    const box = pre.getBoundingClientRect();
    const area = pre.closest("[data-symbol-area]")!.getBoundingClientRect();
    let left = cols, right = -1, top = rows.length, bottom = -1;
    rows.forEach((row, r) => {
      const first = row.search(/\S/);
      if (first < 0) return;
      const last = row.length - 1 - [...row].reverse().join("").search(/\S/);
      left = Math.min(left, first), right = Math.max(right, last), top = Math.min(top, r), bottom = r;
    });
    const w = box.width / cols, h = box.height / rows.length;
    return { width: (right - left + 1) * w, height: (bottom - top + 1) * h, area: { width: area.width, height: area.height } };
  });
}

// ---------------------------------------------------------------------------
// Node side: the pure renderer and the plain text.
// ---------------------------------------------------------------------------

test("bayer dither is 1-bit and deterministic", async () => {
  const { renderSymbol, BAYER4 } = await import("../src/scripts/manifest/symbol/render");
  const { SHAPES } = await import("../src/scripts/manifest/symbol/shapes");
  expect(BAYER4).toEqual([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]);
  const text = "Ogni tecnologia porta con sé i valori di chi la costruisce. ";
  const input = { cols: 90, rows: 40, cellAspect: 2, shape: SHAPES.wetware, t: 1.3, text, reveal: 0.6, seed: 3 };
  const first = renderSymbol(input);
  expect(renderSymbol(input)).toEqual(first);
  const rows = first.image.split("\n");
  expect(rows).toHaveLength(40);
  expect(rows.every((row) => row.length === 90)).toBe(true);
  rows.forEach((row, r) => [...row].forEach((char, c) => expect([" ", text[(r * 90 + c) % text.length]]).toContain(char)));
  expect(nonSpace(first.image).length, "a partly revealed symbol draws something").toBeGreaterThan(50);
  expect(nonSpace(first.lens), "no lens, no lens text").toBe("");
  const flat = (value: number) => renderSymbol({ ...input, reveal: 1, shape: () => value }).image;
  expect(nonSpace(flat(0))).toBe("");
  const full = flat(1).split("\n");
  full.forEach((row, r) => expect(row).toBe(Array.from({ length: 90 }, (_, c) => text[(r * 90 + c) % text.length]).join("")));
  // Reveal 0 draws nothing; the reveal only ever adds cells.
  expect(nonSpace(renderSymbol({ ...input, reveal: 0 }).image)).toBe("");
  const more = renderSymbol({ ...input, reveal: 0.9 }).image;
  [...first.image].forEach((char, i) => char !== " " && expect(more[i]).toBe(char));
});

test("lens swaps image for text inside the radius", async () => {
  const { renderSymbol } = await import("../src/scripts/manifest/symbol/render");
  const text = "abcdefghijklmnopqrstuvwxyz0123456789";
  const cols = 40, rows = 20;
  const base = { cols, rows, cellAspect: 2, shape: () => 1, t: 0, text };
  const plain = renderSymbol(base);
  const lensed = renderSymbol({ ...base, lens: { col: 10, row: 5, radius: 3 } });
  const at = (grid: string, col: number, row: number) => grid.split("\n")[row][col];
  expect(at(lensed.image, 10, 5)).toBe(" ");
  expect(at(lensed.lens, 10, 5)).toBe(text[(5 * cols + 10) % text.length]);
  // Rows count cellAspect times: one row up is inside a radius of 3, two rows up is not.
  expect(at(lensed.lens, 10, 4)).not.toBe(" ");
  expect(at(lensed.lens, 10, 3)).toBe(" ");
  // Ten cells away nothing changes.
  expect(at(lensed.image, 20, 5)).toBe(at(plain.image, 20, 5));
  expect(at(lensed.lens, 20, 5)).toBe(" ");
  expect(lensed.lens.split("\n").map((row) => row.length)).toEqual(Array(rows).fill(cols));
});

// Grids the client fits (cols × rows, a cell's height over its width): desktop 1280×800, a phone in
// portrait (390×844 and 320×568), a phone on its side (844×390), a tablet (768×1024), and the build's.
const GRIDS = [[196, 42, 2], [66, 47, 2.02], [59, 25, 2.05], [80, 22, 1.9], [122, 61, 2], [120, 44, 2]] as const;

test("symbols hold together at every grid", async () => {
  // Strokes are at least about 1.5 cells: every part of the picture touches the rest (8-connected
  // lit cells), rather than breaking into dotted lines and loose letters on a small grid.
  const { renderSymbol } = await import("../src/scripts/manifest/symbol/render");
  const { SHAPES } = await import("../src/scripts/manifest/symbol/shapes");
  for (const id of ["ai", "wetware"] as const) {
    for (const [cols, rows, cellAspect] of GRIDS) {
      for (const t of [0, 3.1]) {
        const grid = renderSymbol({ cols, rows, cellAspect, shape: SHAPES[id], t, text: "#" }).image.split("\n");
        const lit = new Set<number>();
        grid.forEach((row, r) => [...row].forEach((char, c) => char === "#" && lit.add(r * cols + c)));
        let largest = 0;
        const seen = new Set<number>();
        for (const start of lit) {
          if (seen.has(start)) continue;
          let size = 0;
          const stack = [start];
          seen.add(start);
          while (stack.length) {
            const at = stack.pop()!;
            size++;
            const [r, c] = [Math.floor(at / cols), at % cols];
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
              const next = (r + dr) * cols + (c + dc);
              if (c + dc < 0 || c + dc >= cols || !lit.has(next) || seen.has(next)) continue;
              seen.add(next);
              stack.push(next);
            }
          }
          largest = Math.max(largest, size);
        }
        const label = `${id} ${cols}×${rows} t=${t}`;
        expect(lit.size, `${label}: drawn`).toBeGreaterThan(80);
        expect(largest / lit.size, `${label}: in one piece`).toBeGreaterThanOrEqual(0.85);
      }
    }
  }
});

test("plain text has no markup", async () => {
  for (const [id, locale] of [["ai", "it"], ["ai", "en"], ["wetware", "it"]] as const) {
    const text = await plainText(id, locale);
    const label = `${id}/${locale}`;
    expect(text.length, label).toBeGreaterThan(5000);
    expect(text.length, label).toBeLessThanOrEqual(20000);
    for (const mark of ["#", "<", "](", "[^", "import ", "**", "  ", "\n"]) expect(text.includes(mark), `${label}: ${JSON.stringify(mark)}`).toBe(false);
    expect(text, label).not.toMatch(/(^|\s)[-*]\s/);
  }
  // Chapter 1's first body paragraph opens it.
  const source = readFileSync(new URL("../src/contents/manifest/ai/it/1-principles.mdx", import.meta.url), "utf8");
  const first = source.replace(/^---[\s\S]*?\n---\r?\n/, "").trim().split(/\r?\n\s*\r?\n/)[0].replace(/\s+/g, " ");
  expect(await plainText("ai", "it")).toMatch(new RegExp(`^${first.slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  // Headings, list markers and emphasis go; the words stay.
  const { chapterPlainText } = await import("../src/contents/manifest/plain-text");
  const body = [
    "---", "title: x", "---", "import X from './x';", "", "## Heading", "", "First *para* with a [link](/a) and a note[^1].", "",
    "- **Bold** item", "1. Numbered", "", "<Aside>Inside</Aside>", "", "[^1]: The note.", "", "Last   line.",
  ].join("\n");
  const fake = [{ n: 1, key: "k", written: true, text: { en: { title: "", summary: "", entry: { body } } } }] as unknown as ChapterView[];
  expect(chapterPlainText(fake, "en")).toBe("First para with a link and a note. Bold item Numbered Inside Last line.");
  expect(chapterPlainText(fake, "en", 20)).toBe("First para with a");
});

// ---------------------------------------------------------------------------
// The page.
// ---------------------------------------------------------------------------

const ONE_SCREEN = [[1280, 800], [1024, 640], [390, 844], [320, 700]] as const;

test("story is one screen", async ({ page }) => {
  for (const id of ["ai", "wetware"] as const) {
    for (const [width, height] of [...ONE_SCREEN, [844, 390] as const]) {
      await page.setViewportSize({ width, height });
      await openStory(page, id);
      const m = await page.evaluate(() => {
        const scroller = document.querySelector<HTMLElement>("[data-page-scroller]")!;
        const foot = document.querySelector("[data-story-foot]")!.getBoundingClientRect();
        return {
          overflow: scroller.scrollHeight - scroller.clientHeight,
          wide: Math.max(document.documentElement.scrollWidth - innerWidth, scroller.scrollWidth - scroller.clientWidth),
          foot: foot.height,
        };
      });
      const label = `${id} ${width}x${height}`;
      expect(m.wide, `${label}: horizontal overflow`).toBeLessThanOrEqual(0);
      if (height >= 640) expect(m.overflow, `${label}: scrolls`).toBeLessThanOrEqual(1);
      else expect(m.overflow, `${label}: scrolls more than the line and the link`).toBeLessThanOrEqual(m.foot);
    }
  }
});

test("story shows only name, line, read", async ({ page }) => {
  const { MANIFESTS } = await import("../src/contents/manifest/registry");
  for (const id of ["ai", "wetware"] as const) {
    await openStory(page, id);
    await revealed(page);
    const texts = await page.evaluate(() => {
      const out: string[] = [];
      const walker = document.createTreeWalker(document.querySelector("[data-page-scroller]")!, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement!;
        if (!node.textContent!.trim() || parent.closest("pre, script, style")) continue;
        if (!parent.getClientRects().length || getComputedStyle(parent).visibility !== "visible") continue;
        out.push(node.textContent!.trim());
      }
      return out;
    });
    const { title, line } = MANIFESTS[id].text.it;
    expect(texts, id).toEqual([title, line, "Leggi", "→"]);
    await expect(page.locator(`${ROOT} h1`)).toHaveAccessibleName(title);
    await expect(page.locator(`${ROOT} p[data-story-line]:visible`)).toHaveText(line);
    const cta = page.locator(`${ROOT} a[data-read-cta]`);
    await expect(cta).toHaveAttribute("href", `/manifest/${id}/read`);
    await expect(cta).toHaveAccessibleName(/^Leggi/);
    const box = (await cta.boundingBox())!;
    expect(box.height, "tap target").toBeGreaterThan(43.99);
  }
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(`${ROOT} p[data-story-line]:visible`)).toHaveText(MANIFESTS.wetware.text.en.line);
  await expect(page.locator(`${ROOT} a[data-read-cta]`)).toHaveAccessibleName(/^Read/);
});

test("symbol is made of the manifesto text", async ({ page }) => {
  for (const id of ["ai", "wetware"] as const) {
    await openStory(page, id);
    await revealed(page);
    const text = await plainText(id, "it");
    // The page carries the same plain text the build made.
    const embedded = await page.locator(`${ROOT} script[data-symbol-text][data-locale="it"]`).textContent();
    expect(JSON.parse(embedded!), id).toBe(text);
    const drawn = await shown(page, "image");
    expect(drawn.length, `${id}: the symbol is drawn`).toBeGreaterThan(150);
    expect(isSubsequence(drawn, text), `${id}: letters in text order`).toBe(true);
    // And each letter sits on its own index of the text.
    const rows = (await image(page).textContent())!.split("\n");
    const source = `${text} `;
    const misplaced = rows.flatMap((row, r) => [...row].filter((char, c) => char !== " " && char !== source[(r * row.length + c) % source.length]));
    expect(misplaced, id).toEqual([]);
  }
});

test("lens follows the pointer", async ({ page }, testInfo) => {
  const touch = testInfo.project.name.startsWith("mobile");
  testInfo.annotations.push({ type: "input", description: touch ? "lens follows a drag" : "lens follows the pointer" });
  await openStory(page, "ai");
  await revealed(page);
  const centre = await symbolCentre(page);
  await lensTo(page, touch, centre.x, centre.y);
  await expect.poll(() => shown(page, "lens")).not.toBe("");
  expect((await shown(page, "lens")).length).toBeGreaterThanOrEqual(200);
  // The lens is a hole in the image: the lens text sits where the image is blank.
  const [imageRows, lensRows] = [(await image(page).textContent())!.split("\n"), (await lens(page).textContent())!.split("\n")];
  const overlap = lensRows.flatMap((row, r) => [...row].filter((char, c) => char !== " " && imageRows[r][c] !== " "));
  expect(overlap).toEqual([]);
  // The lens is drawn in the manifesto's accent.
  expect(await lens(page).evaluate((el) => getComputedStyle(el).color)).toBe(
    await page.evaluate(() => {
      const probe = document.createElement("i");
      probe.style.color = "var(--manifest)";
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    }),
  );
  await lensAway(page, touch);
  await expect.poll(() => shown(page, "lens")).toBe("");
  // The read link takes a tap at once: the symbol's area never covers it.
  const cta = page.locator(`${ROOT} a[data-read-cta]`);
  const box = (await cta.boundingBox())!;
  const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("a[data-read-cta]") !== null, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
  expect(hit).toBe(true);
  expect(await page.locator(`${ROOT} [data-symbol-area]`).evaluate((el) => getComputedStyle(el).touchAction)).toBe("none");
});

test("lens sits under the pointer", async ({ page }, testInfo) => {
  const touch = testInfo.project.name.startsWith("mobile");
  const sizes = touch ? [null] : [[1280, 800], [1920, 1080]] as const;
  for (const size of sizes) {
    if (size) await page.setViewportSize({ width: size[0], height: size[1] });
    for (const id of ["ai", "wetware"] as const) {
      await openStory(page, id);
      await revealed(page);
      const box = (await image(page).boundingBox())!;
      // Near the picture's left and right edges, where a wrong cell width drifts the most (on a phone a
      // little further in, so that the lens is not cut by the grid's edge and its centre can be read).
      for (const share of touch ? [0.3, 0.7] : [0.15, 0.85]) {
        const at = { x: box.x + box.width * share, y: box.y + box.height * 0.5 };
        await lensTo(page, touch, at.x, at.y);
        await expect.poll(() => shown(page, "lens")).not.toBe("");
        const centre = await lensCentre(page);
        const label = `${id} ${size ? size.join("x") : "device"} at ${share}`;
        expect(Math.abs(centre.x - at.x), `${label}: across (cell ${centre.cell.w.toFixed(2)}px)`).toBeLessThanOrEqual(centre.cell.w);
        expect(Math.abs(centre.y - at.y), `${label}: down (line ${centre.cell.h.toFixed(2)}px)`).toBeLessThanOrEqual(centre.cell.h);
        await lensAway(page, touch);
        await expect.poll(() => shown(page, "lens")).toBe("");
      }
    }
  }
});

test("the symbol fills its area", async ({ page }) => {
  // Kept in proportion, the picture spans most of its box one way and well over half the other: no
  // small square in a wide box, no thin band on a tall phone.
  for (const [width, height] of [[1280, 800], [1440, 900], [768, 1024], [390, 844], [320, 568], [844, 390]] as const) {
    await page.setViewportSize({ width, height });
    for (const id of ["ai", "wetware"] as const) {
      await openStory(page, id);
      await revealed(page);
      const p = await picture(page);
      const across = p.width / p.area.width, down = p.height / p.area.height;
      const label = `${id} ${width}x${height}: ${across.toFixed(2)} across, ${down.toFixed(2)} down`;
      expect(Math.max(across, down), label).toBeGreaterThanOrEqual(0.8);
      expect(Math.min(across, down), label).toBeGreaterThanOrEqual(0.5);
    }
  }
});

test("language switch redraws", async ({ page }) => {
  const en = await plainText("ai", "en");
  // Mid-reveal.
  await page.goto("/manifest/ai");
  await expect(page.locator(`${ROOT}[data-symbol-live]`)).toHaveCount(1);
  await expect(page.locator(`${ROOT}[data-revealed]`)).toHaveCount(0);
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(image(page)).toHaveAttribute("data-locale", "en");
  expect(isSubsequence(await shown(page, "image"), en), "mid-reveal").toBe(true);
  await revealed(page);
  expect(isSubsequence(await shown(page, "image"), en), "revealed in English").toBe(true);
  // With the lens on, back to Italian and again to English: one loop, redrawn in the shown language.
  const touch = test.info().project.name.startsWith("mobile");
  const centre = await symbolCentre(page);
  await lensTo(page, touch, centre.x, centre.y);
  await expect.poll(() => shown(page, "lens")).not.toBe("");
  await expect(page.locator(ROOT)).toHaveAttribute("data-symbol-tickers", "1");
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "it");
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  if (touch) await lensTo(page, touch, centre.x, centre.y);
  else await page.mouse.move(centre.x + 1, centre.y + 1);
  await expect(lens(page)).toHaveAttribute("data-locale", "en");
  await expect.poll(() => shown(page, "lens")).not.toBe("");
  expect(isSubsequence(await shown(page, "lens"), en), "lens in English").toBe(true);
  expect(isSubsequence(await shown(page, "image"), en), "image in English").toBe(true);
  // One loop: one ticker callback on the symbol, and never two writes of the picture in one frame.
  // (gsap.ticker keeps a single rAF chain however many callbacks it runs, so frames alone prove nothing.)
  await expect(page.locator(ROOT)).toHaveAttribute("data-symbol-tickers", "1");
  expect(await writesPerFrame(page, 60), "picture writes in one frame").toBeLessThanOrEqual(1);
});

test("resize refits", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openStory(page, "wetware");
  await revealed(page);
  const cols: number[] = [];
  for (const [width, height] of [[1280, 800], [390, 844], [844, 390], [1280, 800]] as const) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => {
      const m = await page.evaluate(() => {
        const scroller = document.querySelector<HTMLElement>("[data-page-scroller]")!;
        const pre = Array.from(document.querySelectorAll<HTMLElement>("[data-story-symbol] pre[data-symbol-image]")).find((el) => el.offsetParent !== null)!;
        const area = document.querySelector("[data-symbol-area]")!.getBoundingClientRect();
        const box = pre.getBoundingClientRect();
        return {
          wide: Math.max(document.documentElement.scrollWidth - innerWidth, scroller.scrollWidth - scroller.clientWidth),
          scrolls: scroller.scrollHeight - scroller.clientHeight,
          inside: box.left >= area.left - 0.5 && box.right <= area.right + 0.5 && box.top >= area.top - 0.5 && box.bottom <= area.bottom + 0.5,
          cols: pre.textContent!.split("\n")[0].length,
        };
      });
      cols.push(m.cols);
      return { wide: m.wide <= 0, oneScreen: height < 640 || m.scrolls <= 1, inside: m.inside };
    }, { message: `${width}x${height}` }).toEqual({ wide: true, oneScreen: true, inside: true });
  }
  expect(new Set(cols).size, "the grid follows the box").toBeGreaterThan(1);
});

test("hidden tab pauses", async ({ page }) => {
  await openStory(page, "wetware");
  await revealed(page);
  expect(await redrawsOver(page, 1000), "redraws while visible").toBeGreaterThan(3);
  const setHidden = (hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (hidden ? "hidden" : "visible") });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  const density = async () => (await shown(page, "image")).length;
  const full = await density();
  await setHidden(true);
  await expect(page.locator(ROOT)).toHaveAttribute("data-symbol-tickers", "0");
  expect(await redrawsOver(page, 500), "no redraws while hidden").toBe(0);
  await setHidden(false);
  await expect(page.locator(ROOT)).toHaveAttribute("data-symbol-tickers", "1");
  expect(await redrawsOver(page, 1000), "redraws again").toBeGreaterThan(3);
  expect(await writesPerFrame(page, 60), "one loop after waking").toBeLessThanOrEqual(1);
  // No reveal replay: still the whole symbol.
  expect(await density()).toBeGreaterThan(full * 0.8);
  await expect(page.locator(`${ROOT}[data-revealed]`)).toHaveCount(1);
});

test("reduced motion is static", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStory(page, "wetware");
  await expect(page.locator(`${ROOT}[data-revealed]`)).toHaveCount(1);
  await expect(page.locator(ROOT)).toHaveAttribute("data-symbol-tickers", "0");
  const first = await image(page).textContent();
  expect(nonSpace(first!).length).toBeGreaterThan(150);
  await page.waitForTimeout(1000);
  expect(await image(page).textContent(), "nothing moves by itself").toBe(first);
  for (const selector of ["p[data-story-line]:visible", "a[data-read-cta]"]) {
    expect(await page.locator(`${ROOT} ${selector}`).evaluate((el) => getComputedStyle(el).opacity), selector).toBe("1");
  }
  // The lens is the user's: it still works.
  const touch = testInfo.project.name.startsWith("mobile");
  const centre = await symbolCentre(page);
  await lensTo(page, touch, centre.x, centre.y);
  await expect.poll(async () => (await shown(page, "lens")).length).toBeGreaterThanOrEqual(200);
  await lensAway(page, touch);
  await expect.poll(() => shown(page, "lens")).toBe("");
});

test("turning on reduced motion mid-reveal shows it all at once", async ({ page }) => {
  await page.goto("/manifest/ai");
  await expect(page.locator(`${ROOT}[data-symbol-live]`)).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(`${ROOT}[data-revealed]`)).toHaveCount(1, { timeout: 500 });
  await expect(page.locator(ROOT)).toHaveAttribute("data-symbol-tickers", "0");
  expect(await page.locator(`${ROOT} a[data-read-cta]`).evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
});

test("no-JS shows the symbol", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  try {
    await page.goto(`${baseURL}/manifest/ai`);
    const it = page.locator(`${ROOT} pre[data-symbol-image][data-locale="it"]`);
    await expect(it).toBeVisible();
    expect(nonSpace((await it.textContent())!).length).toBeGreaterThan(300);
    expect(await it.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    await expect(page.locator(`${ROOT} pre[data-symbol-image][data-locale="en"]`)).toBeHidden();
    // The whole reference grid fits its box.
    const fits = await it.evaluate((el) => {
      const area = el.closest("[data-symbol-area]")!.getBoundingClientRect(), box = el.getBoundingClientRect();
      return box.width <= area.width + 1 && box.height <= area.height + 1;
    });
    expect(fits).toBe(true);
    await expect(page.locator(`${ROOT} p[data-story-line][data-locale="it"]`)).toBeVisible();
    await page.locator(`${ROOT} a[data-read-cta]`).click();
    await expect(page).toHaveURL(/\/manifest\/ai\/read$/);
  } finally {
    await context.close();
  }
});

test("story cleans up on navigation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openStory(page, "ai");
  await page.locator(".nav-home").click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/manifest\/ai$/);
  await expect(page.locator(`${ROOT}[data-symbol-live]`)).toHaveCount(1);
  await revealed(page);
  await page.locator(`${ROOT} a[data-read-cta]`).click();
  await expect(page).toHaveURL(/\/manifest\/ai\/read$/);
  // The reading page has no link to the story any more (spec 2026-12-18 §5): BACK returns to it.
  await page.locator("#nav-back").click();
  await expect(page).toHaveURL(/\/manifest\/ai$/);
  await expect(page.locator(ROOT)).toHaveAttribute("data-symbol-tickers", "1");
  await revealed(page);
  expect(errors).toEqual([]);
});
