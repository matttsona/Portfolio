import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The index as a path (components/learn/CoursePath.astro, scripts/learn/path). Where the road bends is tried without a
// browser: tests/unit/learn-path.test.ts.

const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, browserName }) => {
  const messages: string[] = [];
  errors.set(page, messages);
  page.on("pageerror", (error) => messages.push(error.message));
  // Playwright's Windows WebKit crashes on a native view transition (see hub.spec.ts): run without it.
  if (browserName === "webkit") await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});
test.afterEach(({ page }) => expect(errors.get(page), "No uncaught browser errors").toEqual([]));

const INDEX = "/learn/ai";
const stop = (page: Page, id: string) => page.locator(`[data-path] [data-spot="${id}"]`);
const flag = (page: Page) => page.locator("[data-flag]");
async function open(page: Page, done: string[] = []) {
  await page.addInitScript((done) => {
    if (!localStorage.getItem("portfolio-learn")) localStorage.setItem("portfolio-learn", JSON.stringify(Object.fromEntries(done.map((id) => [id, 99]))));
  }, done);
  await page.goto(INDEX);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.locator('[data-view="path"]').click();
  await expect(page.locator("[data-path]")).toBeVisible();
  await expect(page.locator("[data-changing]")).toHaveCount(0);
}
/** Each stop's place, in the order of the page. */
const places = (page: Page) => page.locator("[data-path] ol [data-spot] > .course-mark").evaluateAll((marks) => marks.map((mark) => {
  const box = mark.getBoundingClientRect(), leg = mark.closest<HTMLElement>("[data-leg]")!;
  return { leg: leg.dataset.leg, x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
}));

test("every lesson of the list is a stop, in the same order, and the rows go to and fro", async ({ page }) => {
  await open(page);
  await expect(page.locator("[data-list]")).toBeHidden();
  const listed = await page.locator('li.lesson:not([data-row^="intro:"])').evaluateAll((all) => all.map((row) => (row as HTMLElement).dataset.row));
  expect(await page.locator("[data-path] ol [data-spot]").evaluateAll((all) => all.map((el) => (el as HTMLElement).dataset.spot))).toEqual(listed);
  const all = await places(page);
  for (const leg of new Set(all.map(({ leg }) => leg))) {
    const mine = all.filter((one) => one.leg === leg);
    let way = 1;
    for (let i = 1; i < mine.length; i++) {
      const [before, now] = [mine[i - 1], mine[i]];
      if (Math.abs(now.y - before.y) <= 1) expect(Math.sign(now.x - before.x), `${leg} ${i + 1}`).toBe(way);
      else {
        // A new row begins right under the end of the one before, and goes the other way.
        expect(now.y).toBeGreaterThan(before.y);
        expect(Math.abs(now.x - before.x), `${leg} ${i + 1}`).toBeLessThanOrEqual(1);
        way = -way;
      }
    }
  }
  // One stretch of road between each stop and the next, the gates of the courses included.
  await expect(page.locator("[data-road-lines] .ahead[d]")).toHaveCount((await page.locator("[data-path] [data-spot]").count()) - 1);
});

test("a new reader starts from the first lesson; one who comes back, from the first not seen yet", async ({ page, browser, baseURL }) => {
  await open(page);
  await expect(flag(page)).toHaveText(/Comincia da qui/);
  await expect(stop(page, "che-cos-e-un-modello")).toHaveAttribute("aria-current", "step");
  await expect(page.locator("[data-road-lines] .walked")).toHaveCount(0);

  const context = await browser.newContext({ baseURL }), again = await context.newPage();
  await open(again, ["che-cos-e-un-modello", "valutare-un-modello"]);
  await expect(flag(again)).toHaveText(/Riparti da qui/);
  await expect(stop(again, "tipi-di-errore")).toHaveAttribute("aria-current", "step");
  await expect(stop(again, "tipi-di-errore")).toBeInViewport();
  await expect(stop(again, "valutare-un-modello")).toHaveAccessibleName(/vista/);
  await expect(again.locator('[data-leg="fondamenti"] [data-walked-of]')).toHaveText(/^2\//);
  // The way to the course, and to its first two lessons, less the gate it all starts from.
  await expect(again.locator("[data-road-lines] .walked")).toHaveCount(2);
  await context.close();
});

test("a stop leads to its lesson, and back to the path, on that stop", async ({ page }) => {
  await open(page);
  await stop(page, "dbscan").click();
  await expect(page).toHaveURL(/\/dbscan$/);
  await page.goBack();
  await expect(page.locator('[data-view="path"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-path]")).toBeVisible();
  await expect(page.locator("[data-list]")).toBeHidden();
  await expect(stop(page, "dbscan")).toBeInViewport();
});

test("from the path to the map, to the list and to the path again, also in a hurry", async ({ page }) => {
  await open(page);
  for (const [view, at] of [["map", "[data-map]"], ["path", "[data-path]"], ["list", "[data-list]"]]) {
    await page.locator(`[data-view="${view}"]`).click();
    await expect(page.locator("[data-changing]")).toHaveCount(0);
    for (const one of ["[data-list]", "[data-path]", "[data-map]"]) await expect(page.locator(one)).toBeVisible({ visible: one === at });
  }
  await page.evaluate(() => {
    for (const view of ["path", "map", "path", "list", "map", "path"]) document.querySelector<HTMLElement>(`[data-view="${view}"]`)!.click();
  });
  await expect(page.locator("[data-changing]")).toHaveCount(0);
  await expect(page.locator(".view-cover")).toHaveCount(0);
  for (const one of ["[data-list]", "[data-map]"]) await expect(page.locator(one)).toBeHidden();
  await expect(page.locator("[data-path]")).toBeVisible();
  expect(await page.locator("[data-path]").evaluate((el) => [el.style.position, (el as HTMLElement).inert])).toEqual(["", false]);
});

test("asked for from the glossary, the index opens on the path", async ({ page }) => {
  await page.goto("/learn/ai/glossario");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.locator('[data-opens="path"]').click();
  await expect(page).toHaveURL(/\/learn\/ai$/);
  await expect(page.locator("[data-path]")).toBeVisible();
  await expect(page.locator('[data-view="path"]')).toHaveAttribute("aria-pressed", "true");
});

test("the filters leave the road as it is, and the others step back", async ({ page }) => {
  await open(page);
  const before = await places(page);
  await page.locator('[data-filter="course"][data-value="machine-learning"]').click();
  await expect(stop(page, "ricerca")).toHaveAttribute("data-out", "");
  await expect(stop(page, "knn")).not.toHaveAttribute("data-out", "");
  const moved = await places(page), by = moved[0].y - before[0].y;
  expect(moved).toEqual(before.map((one) => ({ ...one, y: one.y + by })));
});

test("without scripts there is no way to it", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL }), page = await context.newPage();
  await page.goto(INDEX);
  for (const hidden of ['[data-view="path"]', "[data-path]"]) await expect(page.locator(hidden)).toBeHidden();
  await context.close();
});

test("with reduced motion it is there at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, ["che-cos-e-un-modello"]);
  await expect(page.locator(".view-cover")).toHaveCount(0);
  expect(await page.locator("[data-road-lines] .walked").first().evaluate((el) => (el as SVGElement).style.strokeDashoffset)).toBe("");
});

for (const theme of ["dark", "light"]) for (const english of [false, true]) test(`accessible, no name under the road or cut off: ${theme}, ${english ? "en" : "it"}`, async ({ page }) => {
  await page.addInitScript(([theme, language]) => {
    localStorage.setItem("portfolio-theme", theme);
    localStorage.setItem("portfolio-language", language);
  }, [theme, english ? "en" : "it"]);
  await open(page, ["che-cos-e-un-modello", "valutare-un-modello"]);
  await page.waitForTimeout(1800);
  expect(await page.evaluate(() => {
    const scroller = document.querySelector("[data-page-scroller]")!;
    return scroller.scrollWidth - scroller.clientWidth;
  })).toBeLessThanOrEqual(0);
  const under = await page.evaluate(() => {
    const lines = [...document.querySelectorAll<SVGPathElement>("[data-road-lines] .ahead")], corner = document.querySelector("[data-road]")!.getBoundingClientRect();
    const road = lines.flatMap((line) => Array.from({ length: Math.ceil(line.getTotalLength() / 4) }, (_, i) => line.getPointAtLength(i * 4)));
    const texts = [...document.querySelectorAll<HTMLElement>("[data-path] :is(.name, .topic, .facts, .about h3, .about p, [data-flag])")].flatMap((text) => {
      // (Not the words that are only for who does not see it.)
      const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT, (node) => (node.parentElement!.closest(".sr-only") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)), boxes: { box: DOMRect; text: string }[] = [];
      while (walker.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        boxes.push(...[...range.getClientRects()].filter(({ width }) => width > 1).map((box) => ({ box, text: walker.currentNode.textContent!.trim() })));
      }
      return boxes;
    });
    // (The road is 12 px wide.)
    return [...new Set(texts.filter(({ box }) => road.some(({ x, y }) => x + corner.x > box.left - 6 && x + corner.x < box.right + 6 && y + corner.y > box.top - 2 && y + corner.y < box.bottom + 2)).map(({ text }) => text))];
  });
  expect(under).toEqual([]);
  const { violations } = await new AxeBuilder({ page }).include(".course-page").analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.slice(0, 3).map(({ target, failureSummary }) => `${target} ${failureSummary}`)])).toEqual([]);
});
