import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The index's search, filters and map (components/learn/{LessonFilters,CourseMap}.astro, scripts/learn/{index-filters,map}).
// Which lessons are tied, and where they stand, is tried without a browser: tests/unit/learn-{graph,index}.test.ts.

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

const INDEX = "/learn/ai", SEARCH = "/learn/ai/ai-simbolica/ricerca";
async function open(page: Page, map = true) {
  await page.goto(INDEX);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  if (!map) return;
  await page.locator('[data-view="map"]').click();
  await expect(page.locator("[data-stage]")).toBeVisible();
  await expect(page.locator("[data-changing]")).toHaveCount(0);
}
const node = (page: Page, id: string) => page.locator(`[data-node="${id}"]`);
const panel = (page: Page, id: string) => page.locator(`[data-panel-of="${id}"]`);
const word = (page: Page, id: string) => page.locator(`[data-word-of="${id}"]`);
/** The lessons in the list, without the opening of each course. */
const LESSON = 'li.lesson:not([data-row^="intro:"])';
const rows = (page: Page) => page.locator(`${LESSON}:visible`);
const placeOf = (page: Page, id: string) => node(page, id).evaluate((el) => {
  const box = el.getBoundingClientRect(), stage = el.closest("[data-stage]")!.getBoundingClientRect();
  return { x: box.x + box.width / 2 - stage.x, y: box.y + box.height / 2 - stage.y };
});
async function openWords(page: Page, id: string) {
  // (On a lesson already chosen, once more opens them.)
  if ((await node(page, id).getAttribute("aria-pressed")) === "false") {
    await node(page, id).press("Enter");
    await panel(page, id).locator("[data-open]").click();
  } else await node(page, id).press("Enter");
  await expect(page.locator("[data-sphere]")).toBeVisible();
}
/** The sphere has come to rest. */
const atRest = (page: Page, id: string) => expect.poll(async () => {
  const at = () => word(page, id).evaluate((el) => (el.closest("li") as HTMLElement).style.transform), before = await at();
  await page.waitForTimeout(120);
  return before === (await at());
}).toBe(true);

test("every lesson of the list is on the map, with what the reader has done", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("portfolio-learn", JSON.stringify({ "valutare-un-modello": 99 }));
    localStorage.setItem("portfolio-learn-exercises", JSON.stringify({ knn: { version: 99, of: 5, right: ["a"] }, "k-means": { version: 99, of: 1, right: ["a"] } }));
  });
  await open(page, false);
  const listed = await page.locator(LESSON).evaluateAll((all) => all.map((row) => (row as HTMLElement).dataset.row));
  await page.locator('[data-view="map"]').click();
  await expect(page.locator("[data-list]")).toBeHidden();
  await expect(page.locator("[data-node]:visible")).toHaveCount(listed.length);
  expect(await page.locator("[data-node]").evaluateAll((all) => all.map((el) => (el as HTMLElement).dataset.node))).toEqual(listed);
  for (const [id, state, said] of [["valutare-un-modello", "seen", "vista"], ["knn", "started", "iniziata"], ["k-means", "completed", "completata"], ["dbscan", "todo", "da vedere"]]) {
    await expect(node(page, id)).toHaveAttribute("data-state", state);
    await expect(node(page, id)).toHaveAccessibleName(new RegExp(`${said}$`));
  }
  await expect(page.locator('[data-filter="state"][data-value="todo"] [data-count-of]')).toHaveText(String(listed.length - 3));
  await page.locator('[data-view="list"]').click();
  await expect(page.locator("[data-map]")).toBeHidden();
  await expect(rows(page)).toHaveCount(listed.length);
});

test("from list to map and back each mark leaves from the number of its lesson, or goes to it", async ({ page }) => {
  await open(page, false);
  /** How far the first three marks are from their numbers in the list, at every frame of the change: the farthest of them.
      (Each new lesson moves the map, and one mark alone can happen to end beside its number.) */
  const change = (to: "list" | "map") => page.evaluate(async ([to, lesson]) => {
    const stage = document.querySelector("[data-stage]")!, first = [...document.querySelectorAll<HTMLElement>(lesson)].slice(0, 3);
    const middle = (el: Element) => { const box = el.getBoundingClientRect(), base = stage.getBoundingClientRect(); return { x: box.x + box.width / 2 - base.x, y: box.y + box.height / 2 - base.y }; };
    const root = document.querySelector<HTMLElement>("[data-course-map]")!;
    document.querySelector<HTMLElement>(`[data-view="${to}"]`)!.click();
    // (A number under the stage: from the edge of the stage nearest to it.)
    const edge = stage.getBoundingClientRect().height + 24, off: number[] = [];
    const pairs = first.map((row) => ({ node: document.querySelector(`[data-node="${row.dataset.row}"]`)!, home: middle(row.querySelector(".n")!) }));
    for (const { home } of pairs) home.y = Math.min(home.y, edge);
    let covers = 0;
    while (root.dataset.changing) {
      off.push(Math.max(...pairs.map(({ node, home }) => { const at = middle(node); return Math.hypot(at.x - home.x, at.y - home.y); })));
      covers = Math.max(covers, root.querySelectorAll(".view-cover").length);
      await new Promise(requestAnimationFrame);
    }
    return { off, covers };
  }, [to, LESSON]);
  const there = await change("map");
  expect(there.off[0]).toBeLessThan(2);
  expect(there.off.at(-1)).toBeGreaterThan(40);
  expect(there.covers).toBe(1);
  await expect(page.locator("[data-list]")).toBeHidden();
  const back = await change("list");
  expect(back.off[0]).toBeGreaterThan(40);
  expect(back.off.at(-1)).toBeLessThan(6);
  await expect(page.locator("[data-map]")).toBeHidden();
  // Pressed again before it is over: it ends where it was sent last, and nothing is left behind.
  await page.evaluate(async () => {
    for (const to of ["map", "list", "map"]) {
      document.querySelector<HTMLElement>(`[data-view="${to}"]`)!.click();
      await new Promise((go) => setTimeout(go, 90));
    }
  });
  await expect(page.locator("[data-changing], .view-cover")).toHaveCount(0);
  await expect(page.locator("[data-map]")).toBeVisible();
  await expect(page.locator("[data-list]")).toBeHidden();
  expect(await page.locator("[data-map], [data-list]").evaluateAll((all) => all.map((el) => [(el as HTMLElement).style.position, (el as HTMLElement).inert]))).toEqual([["", false], ["", false]]);
});

test("the title beside the map goes to the head of its lesson, and comes back to it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page);
  await node(page, "knn").press("Enter");
  // (The flying title is there for less than a second: watched from before.)
  await page.evaluate(() => {
    const seen: string[] = [];
    Reflect.set(window, "flown", seen);
    new MutationObserver(() => {
      const title = document.querySelector(".passage__title:not([data-waiting])")?.textContent;
      if (title && !seen.includes(location.pathname)) seen.push(location.pathname);
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  const flown = () => page.evaluate(() => Reflect.get(window, "flown") as string[]);
  // (Pressed while the panel is still coming in, Playwright tries again with the page scrolled another way: the title
  // is out of sight there, and rightly does not fly.)
  await expect.poll(() => panel(page, "knn").evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  await panel(page, "knn").getByRole("link", { name: "Vai alla lezione" }).click();
  await expect(page).toHaveURL(/\/knn$/);
  await expect.poll(flown).toEqual(["/learn/ai/machine-learning/knn"]);
  await expect(page.locator(".passage__title, [data-in-flight]")).toHaveCount(0);
  await page.goBack();
  await expect.poll(flown).toEqual(["/learn/ai/machine-learning/knn", INDEX]);
  await expect(page.locator(".passage__title, [data-in-flight]")).toHaveCount(0);
  await expect(panel(page, "knn").locator("[data-lesson-title]")).toBeInViewport();
});

test("a filter takes the rows that stay to their new place", async ({ page }) => {
  await open(page, false);
  const moving = () => page.locator("[data-list]").evaluate((list) => list.getAnimations({ subtree: true }).filter(({ id }) => id === "row").length);
  const press = () => page.locator('[data-filter="course"][data-value="ai-simbolica"]').evaluate((chip) => {
    // (The rows on screen are the ones that move.)
    document.querySelector("[data-list]")!.scrollIntoView();
    (chip as HTMLElement).click();
    return document.querySelector("[data-list]")!.getAnimations({ subtree: true }).filter(({ id }) => id === "row").length;
  });
  expect(await press()).toBeGreaterThan(0);
  await expect.poll(moving).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await press()).toBe(0);
});

test("a lesson chosen shows its links and why; another can be reached from there", async ({ page }) => {
  await open(page);
  await node(page, "k-means").click();
  await expect(node(page, "k-means")).toHaveAttribute("aria-pressed", "true");
  await expect(panel(page, "k-means")).toBeVisible();
  const linked = panel(page, "k-means").locator(".linked li"), other = linked.filter({ has: page.locator('[data-go="quattro-clustering"]') });
  await expect(page.locator("[data-link][data-lit]")).toHaveCount(await linked.count());
  await expect(other).toContainText("In comune: K-means, Silhouette", { useInnerText: true });
  await other.getByRole("button").click();
  await expect(node(page, "quattro-clustering")).toHaveAttribute("aria-pressed", "true");
  await expect(node(page, "quattro-clustering")).toBeFocused();
  await expect(panel(page, "quattro-clustering").locator('[data-go="k-means"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-node][aria-pressed="true"]')).toHaveCount(0);
  await expect(panel(page, "")).toBeVisible();
});

test("the map is dragged, brought closer and seen whole again; a drag chooses nothing", async ({ page }) => {
  await open(page);
  const stage = (await page.locator("[data-stage]").boundingBox())!, before = await placeOf(page, "naive-bayes"), far = await placeOf(page, "dbscan");
  await page.locator('[data-by="1.35"]').click();
  await expect.poll(async () => Math.abs((await placeOf(page, "dbscan")).x - (await placeOf(page, "naive-bayes")).x)).toBeGreaterThan(Math.abs(far.x - before.x) * 1.3);
  const from = await placeOf(page, "naive-bayes");
  await page.mouse.move(stage.x + from.x, stage.y + from.y);
  await page.mouse.down();
  await page.mouse.move(stage.x + from.x + 40, stage.y + from.y + 30, { steps: 4 });
  await page.mouse.up();
  const to = await placeOf(page, "naive-bayes");
  expect(Math.abs(to.x - from.x - 40)).toBeLessThan(2);
  expect(Math.abs(to.y - from.y - 30)).toBeLessThan(2);
  await expect(page.locator('[data-node][aria-pressed="true"]')).toHaveCount(0);
  await page.locator('[data-by="0"]').click();
  await expect.poll(async () => Math.abs((await placeOf(page, "naive-bayes")).x - before.x)).toBeLessThan(1);
});

test("the words of a lesson open on a sphere: a definition, who uses it, and back", async ({ page }) => {
  await open(page);
  await openWords(page, "k-means");
  await expect(page.locator("[data-back]")).toBeFocused();
  await expect(page.locator('[data-words="k-means"] li')).toHaveCount(await page.locator('[data-panel-of="words:k-means"] [data-definition]').count());
  await atRest(page, "k-means/silhouette");
  await word(page, "k-means/silhouette").focus();
  await page.keyboard.press("Enter");
  const text = page.locator('[data-definition="k-means/silhouette"]');
  await expect(text).toBeVisible();
  await atRest(page, "k-means/silhouette");
  // It has come in front, in the middle: nothing lies over it.
  expect(await word(page, "k-means/silhouette").evaluate((el) => {
    const box = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  })).toBe(true);
  await text.locator('[data-go="quattro-clustering"]').click();
  await expect(page.locator("[data-sphere]")).toBeHidden();
  await expect(node(page, "quattro-clustering")).toHaveAttribute("aria-pressed", "true");
  await openWords(page, "quattro-clustering");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-sphere]")).toBeHidden();
  await expect(node(page, "quattro-clustering")).toBeFocused();
});

test("the sphere turns under the hand, and a drag chooses no word", async ({ page }) => {
  await open(page);
  await openWords(page, "ricerca");
  await atRest(page, "ricerca/a-star");
  const at = () => word(page, "ricerca/a-star").evaluate((el) => (el.closest("li") as HTMLElement).style.transform), before = await at();
  const box = (await page.locator("[data-sphere]").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 70, box.y + box.height / 2 + 10, { steps: 5 });
  await page.mouse.up();
  expect(await at()).not.toBe(before);
  await expect(page.locator('[data-word-of][aria-pressed="true"]')).toHaveCount(0);
});

for (const how of ["link", "back"]) test(`from the sphere to the point that explains a word, and to the sphere again (${how})`, async ({ page }) => {
  await open(page);
  await openWords(page, "ricerca");
  await word(page, "ricerca/a-star").focus();
  await page.keyboard.press("Enter");
  await page.locator("a[data-point]:visible").click();
  await expect(page).toHaveURL(new RegExp(`${SEARCH}#parola-a-star$`));
  const back = page.locator(".to-recap:visible");
  await expect(back).toContainText("Torna alla sfera", { useInnerText: true });
  await expect(back).toBeInViewport();
  if (how === "link") await back.click();
  else await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${INDEX}$`));
  await expect(word(page, "ricerca/a-star")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-definition="ricerca/a-star"]')).toBeVisible();
  await expect(page.locator("[data-stage]")).toBeInViewport({ ratio: 0.9 });
});

test("the sphere takes the ink of its course, also where a canvas cannot be read back", async ({ page }) => {
  // (Some browsers, or their privacy settings, answer with colours of their own.)
  await page.addInitScript(() => {
    const { getImageData } = CanvasRenderingContext2D.prototype;
    Object.assign(window, { trueRead: getImageData });
    CanvasRenderingContext2D.prototype.getImageData = function (...args) {
      const image = getImageData.apply(this, args as Parameters<typeof getImageData>);
      image.data.fill(17);
      return image;
    };
  });
  const drawn = () => page.locator("[data-ball]").evaluate((element) => {
    const canvas = element as HTMLCanvasElement, pen = canvas.getContext("2d")!;
    const { data } = (window as unknown as { trueRead: typeof pen.getImageData }).trueRead.call(pen, 0, 0, canvas.width, canvas.height), inks = new Set<string>();
    for (let i = 0; i < data.length; i += 4) if (data[i + 3]) inks.add(`#${[...data.slice(i, i + 3)].map((part) => part.toString(16).padStart(2, "0")).join("")}`);
    const { ink } = element.closest("[data-sphere]")!.querySelector<HTMLElement>("[data-words]:not([hidden])")!.dataset;
    return { inks: [...inks], course: getComputedStyle(document.documentElement).getPropertyValue(`--course-${ink}`).trim() };
  });
  await open(page);
  await openWords(page, "k-means");
  for (let theme = 0; theme < 2; theme++) {
    const { inks, course } = await drawn();
    expect(course).toMatch(/^#[0-9a-f]{6}$/);
    expect(inks).toEqual([course]);
    await page.locator("#theme-toggle").click();
    await expect.poll(async () => (await drawn()).course).not.toBe(course);
  }
});

test("from the home the index opens at its beginning, whatever was left open", async ({ page }) => {
  await open(page);
  await openWords(page, "k-means");
  await page.locator("[data-search]").fill("gruppi");
  await page.locator(".nav-home").click();
  await expect(page).toHaveURL(/\/home$/);
  await page.locator('[data-harbour] a[href="/learn/ai"]').first().press("Enter");
  await expect(page).toHaveURL(/\/learn\/ai$/);
  await expect(page.locator('[data-view="list"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-list]")).toBeVisible();
  await expect(page.locator("[data-map]")).toBeHidden();
  await expect(page.locator("[data-search]")).toHaveValue("");
  await expect(page.locator("li.lesson[hidden]")).toHaveCount(0);
  expect(await page.locator("[data-page-scroller]").evaluate((main) => main.scrollTop)).toBe(0);
  // The map too is whole again.
  await page.locator('[data-view="map"]').click();
  await expect(page.locator("[data-sphere]")).toBeHidden();
  await expect(page.locator('[data-node][aria-pressed="true"]')).toHaveCount(0);
});

test("a word reached from the definitions still leads back to them", async ({ page }) => {
  await open(page);
  await openWords(page, "ricerca");
  await word(page, "ricerca/a-star").focus();
  await page.keyboard.press("Enter");
  await page.locator("a[data-point]:visible").click();
  await expect(page.locator(".to-recap:visible")).toContainText("Torna alla sfera", { useInnerText: true });
  await page.locator('#definizione-a-star a[href="#parola-a-star"]').click();
  await expect(page.locator(".to-recap:visible")).toContainText("Torna alle definizioni", { useInnerText: true });
  await page.locator(".to-recap:visible").click();
  await expect(page).toHaveURL(/#definizione-a-star$/);
});

test("search: titles and words, in the list and on the map", async ({ page }) => {
  await open(page, false);
  const all = await rows(page).count(), search = page.getByRole("textbox", { name: "Cerca una lezione o una parola" });
  await search.fill("a*");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).locator("[data-found]")).toHaveText("Fra le sue parole: A*", { useInnerText: true });
  await expect(page.locator("[data-remaining]")).toHaveText(`1 lezione su ${all}`, { useInnerText: true });
  await page.locator('[data-view="map"]').click();
  await expect(page.locator("[data-node]:not([data-out])")).toHaveCount(1);
  // The sphere opens on the word that was searched for.
  await openWords(page, "ricerca");
  await expect(word(page, "ricerca/a-star")).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-back]").click();
  await search.fill("zzz");
  await expect(page.locator("[data-none]")).toBeVisible();
  await page.getByRole("button", { name: "Cancella la ricerca" }).click();
  await expect(search).toBeFocused();
  await expect(page.locator("[data-node][data-out]")).toHaveCount(0);
  await page.locator('[data-view="list"]').click();
  await expect(rows(page)).toHaveCount(all);
});

test("the parts of a course: over their lessons, found by the search, those still to come only in the whole list", async ({ page }) => {
  await open(page, false);
  const topics = page.locator("[data-topic]:has([data-part])"), parts = page.locator(".part:visible"), whole = await parts.count(), empty = topics.filter({ hasNot: page.locator("li.lesson") });
  expect(await empty.count()).toBeGreaterThan(0);
  // "In arrivo" is said once: over a part without lessons, or on each lesson of it.
  for (const topic of await topics.all()) await expect(topic.locator(".part .when")).toHaveCount((await topic.locator("li.lesson").count()) ? 0 : 1);
  const maths = page.locator('[data-course="fondamenti"] [data-topic]').nth(1);
  await page.locator("[data-search]").fill("matematica");
  await expect(parts).toHaveText(["La matematica che serve"], { useInnerText: true });
  await expect(rows(page)).toHaveCount(await maths.locator("li.lesson").count());
  await page.locator("[data-clear]").click();
  await expect(parts).toHaveCount(whole);
});

test("on a wide stage every lesson has its name, clear of the others and of their marks", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a phone there is room for some of them: the others come with the zoom.");
  await page.setViewportSize({ width: 1700, height: 1010 });
  await open(page);
  await expect(page.locator("[data-node][data-quiet]")).toHaveCount(0);
  expect(await page.locator("[data-node]").evaluateAll((all) => {
    const names = all.map((node) => node.querySelector("[data-name]")!.getBoundingClientRect()), marks = all.map((node) => node.querySelector(".course-mark")!.getBoundingClientRect());
    const meet = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    return all.flatMap((node, i) => (names.some((name, j) => j !== i && meet(name, names[i])) || marks.some((mark, j) => j !== i && meet(mark, names[i])) ? [(node as HTMLElement).dataset.node] : []));
  })).toEqual([]);
  // The whole of a title said in short: beside the map, and for who does not see it.
  await expect(node(page, "bias-e-varianza")).toHaveAccessibleName(/^Bias e varianza: da dove viene l’errore/);
});

test("the lessons a filter leaves in come closer, each with its name; without filters the map is whole again", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a phone there is room for some of them: the others come with the zoom.");
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page);
  const gap = async () => {
    const [a, b] = [await placeOf(page, "fatti-e-regole"), await placeOf(page, "ricerca")];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const before = await gap(), course = page.locator('[data-filter="course"][data-value="ai-simbolica"]');
  await course.press("Enter");
  await expect.poll(gap).toBeGreaterThan(before * 1.2);
  await expect(page.locator("[data-node][data-quiet]:not([data-out])")).toHaveCount(0);
  const stage = (await page.locator("[data-stage]").boundingBox())!;
  for (const mark of await page.locator("[data-node]:not([data-out]) .course-mark").all()) {
    const box = (await mark.boundingBox())!;
    expect(box.x > stage.x && box.x + box.width < stage.x + stage.width && box.y > stage.y && box.y + box.height < stage.y + stage.height).toBe(true);
  }
  // Farther than that: all of the map, with the others.
  for (let i = 0; i < 6; i++) await page.locator('[data-by="0.74"]').press("Enter");
  await expect.poll(gap).toBeLessThan(before * 1.02);
  await page.locator('[data-by="0"]').press("Enter");
  await expect.poll(gap).toBeGreaterThan(before * 1.2);
  await course.press("Enter");
  await expect.poll(gap).toBeLessThan(before * 1.02);
});

test("filters: by course and by progress, kept on the way to a lesson and back", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("portfolio-learn", JSON.stringify({ ricerca: 99 })));
  await open(page, false);
  const all = await rows(page).count(), course = page.locator('[data-filter="course"][data-value="ai-simbolica"]');
  await course.click();
  await expect(course).toHaveAttribute("aria-pressed", "true");
  await expect(rows(page)).toHaveCount(Number(await course.locator("[data-count-of]").textContent()));
  await expect(page.locator("[data-course]:visible")).toHaveCount(1);
  await page.locator('[data-filter="state"][data-value="seen"]').click();
  await expect(rows(page)).toHaveCount(1);
  await rows(page).getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`${SEARCH}$`));
  await page.goBack();
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Togli i filtri" }).click();
  await expect(rows(page)).toHaveCount(all);
});

test("the way back from a lesson opened on the map leads to the map, on that lesson", async ({ page }) => {
  await open(page);
  await node(page, "dbscan").press("Enter");
  await panel(page, "dbscan").getByRole("link", { name: "Vai alla lezione" }).click();
  await expect(page).toHaveURL(/\/dbscan$/);
  await page.goBack();
  await expect(panel(page, "dbscan")).toBeVisible();
  await expect(node(page, "dbscan")).toBeInViewport();
});

test("without scripts the index is the list alone", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL }), page = await context.newPage();
  await page.goto(INDEX);
  await expect(page.locator("li.lesson").first()).toBeVisible();
  for (const hidden of ['[data-view="map"]', "[data-filters]", "[data-map]"]) await expect(page.locator(hidden)).toBeHidden();
  await context.close();
});

test("with reduced motion everything is there at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await openWords(page, "k-means");
  const at = () => page.locator('[data-words="k-means"] li').evaluateAll((all) => all.map((el) => (el as HTMLElement).style.transform)), before = await at();
  await page.waitForTimeout(200);
  expect(await at()).toEqual(before);
  await page.locator("[data-back]").click();
  await expect(page.locator("[data-sphere]")).toBeHidden({ timeout: 300 });
});

for (const theme of ["dark", "light"]) for (const english of [false, true]) test(`accessible, and nothing is cut off: ${theme}, ${english ? "en" : "it"}`, async ({ page }) => {
  await page.addInitScript(([theme, language]) => {
    localStorage.setItem("portfolio-theme", theme);
    localStorage.setItem("portfolio-language", language);
  }, [theme, english ? "en" : "it"]);
  await open(page);
  const check = async (what: string) => {
    expect(await page.evaluate(() => {
      const scroller = document.querySelector("[data-page-scroller]")!;
      return scroller.scrollWidth - scroller.clientWidth;
    }), what).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).include(".course-page").analyze();
    expect(violations.map(({ id, nodes }) => [id, nodes.slice(0, 3).map(({ target, failureSummary }) => `${target} ${failureSummary}`)]), what).toEqual([]);
  };
  await check("map");
  await node(page, "gradient-boosting").press("Enter");
  await expect(page.locator("[data-stage][data-chosen]")).toBeVisible();
  await page.waitForTimeout(400);
  await check("a lesson");
  await panel(page, "gradient-boosting").locator("[data-open]").click();
  await atRest(page, "gradient-boosting/gradient-boosting");
  await page.waitForTimeout(400);
  await check("its words");
});

test("on a touch screen the scrollbar leaves the button that clears the search free", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a mouse has no wide hit area");
  await open(page, false);
  const reach = () => page.evaluate(() => getComputedStyle(document.querySelector(".scroll-rail__thumb")!, "::before").width);
  expect(await reach()).toBe("44px");
  await page.locator("[data-search]").fill("knn");
  await expect.poll(reach).toBe("16px");
  await page.locator("[data-clear]").click();
  await expect.poll(reach).toBe("44px");
});
