import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The glossary and the formula sheet, and the four ways to see the course (components/learn/{CourseViews,Glossary,
// FormulaList,Lookup}.astro, scripts/learn/lookup.ts). Which words and formulas there are, and in what order, is tried
// without a browser: tests/unit/learn-glossary.test.ts.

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

const INDEX = "/learn/ai", GLOSSARY = "/learn/ai/glossario", FORMULAS = "/learn/ai/formule";
/** The same pages over the fixture course (tests/learn.spec.ts). */
const fixture = (path: string) => {
  const url = new URL(test.info().project.use.baseURL!);
  url.port = String(Number(url.port) + 1);
  return `${url.origin}${path}`;
};
async function open(page: Page, url: string) {
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
}
const toEnglish = async (page: Page) => {
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
};
const ways = (page: Page) => page.locator("[data-views]");
const way = (page: Page, name: string) => ways(page).getByRole("link", { name });
const entries = (page: Page) => page.locator("[data-entry]:visible");
const word = (page: Page, id: string) => page.locator(`#parola-${id}`);
const search = (page: Page) => page.locator("[data-search]");
const topOf = async (locator: Locator) => (await locator.boundingBox())!.y;
const scrollTop = (page: Page) => page.locator("[data-page-scroller]").evaluate((el) => el.scrollTop);
/** No passage is running any more. */
const settled = (page: Page) => expect(page.locator(".passage")).toHaveCount(0);

// --- The five ways ---------------------------------------------------------------------------------------

test("the five ways are on all three pages, in the same place and the same order, and say which one it is", async ({ page }) => {
  let place: unknown;
  for (const [url, current] of [[INDEX, "Elenco"], [GLOSSARY, "Glossario"], [FORMULAS, "Formule"]]) {
    await open(page, url);
    expect(await ways(page).locator("a, button").allInnerTexts()).toEqual(["Elenco", "Percorso", "Mappa", "Glossario", "Formule"]);
    await expect(ways(page).locator("[aria-current], [aria-pressed='true']")).toHaveText([new RegExp(current)]);
    const box = await ways(page).boundingBox();
    expect(place ??= box).toEqual(box);
    for (const one of await ways(page).locator("a, button").all()) expect((await one.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Capire l’AI");
  }
  await expect(page).toHaveTitle("Formule | Capire l’AI | Matteo Sonaglioni");
});

test("from one way to the other the page changes under them, and they stay where they are", async ({ page }) => {
  await open(page, INDEX);
  await page.locator("[data-page-scroller]").evaluate((el) => (el.scrollTop = 60));
  await page.waitForTimeout(250);
  const place = await topOf(ways(page));
  // (Their place in every frame, from the press to the end of the passage.)
  await page.evaluate(() => {
    const tops: number[] = [], look = () => {
      tops.push(document.querySelector("[data-views]")!.getBoundingClientRect().top);
      requestAnimationFrame(look);
    };
    (window as { tops?: number[] }).tops = tops;
    look();
  });
  await way(page, "Glossario").click();
  await expect(page).toHaveURL(new RegExp(`${GLOSSARY}$`));
  await settled(page);
  await expect(ways(page).locator("[aria-current]")).toHaveText(/Glossario/);
  for (const top of await page.evaluate(() => (window as { tops?: number[] }).tops!)) expect(Math.abs(top - place)).toBeLessThan(1.5);
  expect(await scrollTop(page)).toBe(60);
  await way(page, "Formule").click();
  await expect(page).toHaveURL(new RegExp(`${FORMULAS}$`));
  await settled(page);
  expect(Math.abs((await topOf(ways(page))) - place)).toBeLessThan(1.5);
  // And back, twice, as it was.
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${GLOSSARY}$`));
  await page.goBack();
  await expect(page.locator("[data-list]")).toBeVisible();
  await settled(page);
  expect(Math.abs((await topOf(ways(page))) - place)).toBeLessThan(1.5);
});

test("the list and the map open from the other pages, whichever was open before", async ({ page }) => {
  await open(page, GLOSSARY);
  await way(page, "Mappa").click();
  await expect(page.locator("[data-stage]")).toBeInViewport({ ratio: 0.9 });
  await expect(page.locator('[data-view="map"]')).toHaveAttribute("aria-pressed", "true");
  await settled(page);
  await way(page, "Formule").click();
  await expect(page).toHaveURL(new RegExp(`${FORMULAS}$`));
  await way(page, "Elenco").click();
  await expect(page.locator("[data-list]")).toBeVisible();
  await expect(page.locator("[data-map]")).toBeHidden();
});

test("the words a search finds on the index lead to the glossary", async ({ page }) => {
  await open(page, INDEX);
  await search(page).fill("entropia");
  const found = page.locator("[data-found]:visible").getByRole("link", { name: "Entropia", exact: true });
  await found.click();
  await expect(page).toHaveURL(new RegExp(`${GLOSSARY}#parola-entropia$`));
  await expect(word(page, "entropia")).toBeInViewport();
  await expect(word(page, "entropia").locator("[data-tells]")).toBeVisible();
});

// --- The glossary ----------------------------------------------------------------------------------------

test("a word: its name, the English one, its definition, the point that explains it, who else uses it", async ({ page, isMobile }) => {
  await open(page, fixture(GLOSSARY));
  await expect(page.locator("h2:visible")).toHaveText(["K", "P", "S"]);
  await expect(page.locator("[data-entry]:visible h3 span:first-child")).toHaveText(["Kernel", "Parola", "Parola", "Punto di mezzo", "Soglia"]);
  const one = word(page, "soglia");
  await expect(one.locator(".english")).toHaveText("Threshold");
  await expect(word(page, "kernel").locator(".english")).toHaveCount(0);
  // On a phone the definition opens under the name; elsewhere it is there, and the name is no button.
  if (isMobile) {
    await expect(one.locator(".about")).toBeHidden();
    expect((await one.locator("summary").boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await one.locator("summary").click();
  }
  await expect(one.locator("[data-tells]")).toBeVisible();
  expect(await one.locator("a").evaluateAll((links) => links.map((link) => link.getAttribute("href")))).toEqual(["/learn/ai/base/regola#parola-soglia", "/learn/ai/base/errore"]);
  if (isMobile) {
    await one.locator("summary").click();
    await expect(one.locator(".about")).toBeHidden();
    await one.locator("summary").click();
  }
  // The point of the lesson, and back: the page as it was.
  const link = one.getByRole("link", { name: "Una regola con un numero aperto" });
  await link.scrollIntoViewIfNeeded();
  const place = await topOf(one);
  await link.click();
  await expect(page).toHaveURL(/\/base\/regola#parola-soglia$/);
  await expect(page.locator("#parola-soglia")).toBeInViewport();
  await page.goBack();
  await expect(one.locator("[data-tells]")).toBeVisible();
  await expect.poll(async () => Math.abs((await topOf(one)) - place)).toBeLessThan(2);
});

test("two lessons with a word of the same name have an address each", async ({ page }) => {
  await open(page, fixture(GLOSSARY));
  await expect(page.locator('[data-locale="it"] > section [data-entry^="parola"]')).toHaveCount(2);
  expect(await page.locator('.glossary[data-locale="it"] [data-entry^="parola"]').evaluateAll((all) => all.map(({ id }) => id))).toEqual(["parola-parola", "parola-parola-bordi"]);
});

test("the letters lead to their words, in the order of the language on screen", async ({ page }) => {
  await open(page, GLOSSARY);
  const letters = page.locator("[data-jumps]:visible a");
  const italian = await letters.allInnerTexts();
  // What begins with no letter ("2-opt") goes last, under "#".
  const place = (letter: string) => (letter === "#" ? "~" : letter);
  expect(italian).toEqual([...italian].sort((a, b) => (place(a) < place(b) ? -1 : 1)));
  await letters.filter({ hasText: /^S$/ }).click();
  await expect(page).toHaveURL(/#lettera-s$/);
  await expect.poll(async () => (await topOf(page.locator("#lettera-s"))) - (await topOf(page.locator("[data-page-scroller]")))).toBeLessThan(40);
  await toEnglish(page);
  const names = (await page.locator('.glossary[data-locale="en"] h3').allInnerTexts()).map((name) => name.trim());
  const { compare } = new Intl.Collator("en", { numeric: true }), lettered = (name: string) => /^[a-z]/i.test(name.normalize("NFD"));
  expect(names).toEqual([...names].sort((a, b) => Number(lettered(b)) - Number(lettered(a)) || compare(a, b)));
  await expect(letters.filter({ hasText: /^Z$/ })).toHaveAttribute("href", "#letter-z");
});

test("search: the rules of the index, both languages, names first; what it leaves is under the search", async ({ page, isMobile }) => {
  await open(page, GLOSSARY);
  const all = await entries(page).count();
  await search(page).fill("k means");
  await expect(entries(page).locator("h3 span:first-child")).toHaveText(["K-means", "K-means a mini-batch", "K-means++"]);
  await expect(page.locator("[data-remaining]")).toHaveText(new RegExp(`3\\s+parole su\\s+${all}`), { useInnerText: true });
  // So few open by themselves, and are in sight over a phone's keyboard.
  await expect(entries(page).first().locator("[data-tells]")).toBeVisible();
  if (isMobile) await expect.poll(() => topOf(entries(page).first())).toBeLessThan(330);
  // In English on the Italian page, without accents.
  await search(page).fill("decision tree");
  await expect(word(page, "albero-decisionale")).toBeVisible();
  await search(page).fill("probabilita a priori");
  await expect(entries(page)).toHaveCount(1);
  // No name: what is said of them.
  await expect(page.locator("[data-inside]")).toBeHidden();
  await search(page).fill("passeggeri");
  await expect(page.locator("[data-inside], [data-none]").filter({ visible: true })).toHaveCount(1);
  await search(page).fill("zzzz");
  await expect(entries(page)).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Nessuna parola trovata" })).toBeVisible();
  await page.getByRole("button", { name: "Cancella la ricerca" }).click();
  await expect(entries(page)).toHaveCount(all);
  await expect(search(page)).toBeFocused();
});

test("the filter by course, kept on the way to a lesson and back; a letter with nothing left leads nowhere", async ({ page }) => {
  await open(page, GLOSSARY);
  const course = page.locator('[data-filter="course"][data-value="ai-simbolica"]');
  await course.click();
  await expect(entries(page)).toHaveCount(Number(await course.locator("[data-count-of]").textContent()));
  await expect(page.locator("[data-jumps]:visible a:not([href])").first()).toBeVisible();
  await search(page).fill("prolog");
  await entries(page).first().locator(".where a").first().click();
  await expect(page).toHaveURL(/#parola-prolog$/);
  await page.goBack();
  await expect(search(page)).toHaveValue("prolog");
  await expect(entries(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Togli i filtri" }).click();
  await expect(page.locator("[data-jumps]:visible a:not([href])")).toHaveCount(0);
  // From the ways it opens anew.
  await search(page).fill("prolog");
  await way(page, "Formule").click();
  await expect(page).toHaveURL(new RegExp(`${FORMULAS}$`));
  await way(page, "Glossario").click();
  await expect(page).toHaveURL(new RegExp(`${GLOSSARY}$`));
  await expect(search(page)).toHaveValue("");
});

test("a word has an address, which works in the other language too; the language changes and the word stays", async ({ page }) => {
  await open(page, `${GLOSSARY}#word-entropia`);
  await expect(page).toHaveURL(/#parola-entropia$/);
  await expect(word(page, "entropia")).toBeInViewport();
  await expect(word(page, "entropia").locator("[data-tells]")).toBeVisible();
  await page.waitForTimeout(300);
  const place = await topOf(word(page, "entropia"));
  await toEnglish(page);
  const english = page.locator("#word-entropia");
  await expect(english.locator("[data-tells]")).toBeVisible();
  await expect.poll(async () => Math.abs((await topOf(english)) - place)).toBeLessThan(2);
  await expect(page).toHaveURL(/#word-entropia$/);
});

// --- The formula sheet -----------------------------------------------------------------------------------

test("a formula: its name, its signs, what they mean, and the point of the lesson, also inside a closed block", async ({ page, isMobile }) => {
  await open(page, fixture(FORMULAS));
  await expect(page.locator(".sheet h2")).toHaveText(/Visione/);
  await expect(page.locator(".sheet h3")).toHaveText(/Trovare i bordi/);
  // The first has no name of its own: it has that of its section.
  await expect(page.locator(".sheet h4 [data-locale='it']")).toHaveText(["I pesi", "Forza del bordo"]);
  const one = entries(page).nth(1);
  await expect(one.locator("math")).toBeVisible();
  if (isMobile) {
    await expect(one.locator(".means")).toBeHidden();
    await one.locator("summary").click();
  }
  await expect(one.locator(".means")).toContainText("La forza è la radice delle due differenze al quadrato.");
  await expect(one.locator("li")).toHaveCount(3);
  // The signs light up with their meaning.
  await one.locator('li[data-symbol="h"]').click();
  await expect(one.locator('math [data-symbol="h"]')).toHaveAttribute("data-lit", "");
  await expect(one.locator('math [data-symbol="v"]')).not.toHaveAttribute("data-lit");
  await one.getByRole("link", { name: "Vai al punto che la spiega" }).click();
  await expect(page).toHaveURL(/\/visione\/bordi#formula-forza-del-bordo$/);
  await expect(page.locator("#formula-forza-del-bordo")).toBeInViewport();
  // Of the lesson nothing else came to the sheet.
  const own = () => page.evaluate(() => [...document.styleSheets].some((sheet) => [...sheet.cssRules].some((rule) => rule.cssText.includes("lesson-own-table"))));
  expect(await own()).toBe(true);
  await open(page, fixture(FORMULAS));
  expect(await own()).toBe(false);
});

test("a long formula scrolls in its own box, also by keyboard", async ({ page, isMobile }) => {
  test.skip(!isMobile, "There is room for it");
  await open(page, fixture(FORMULAS));
  const [long, short] = [page.locator(".signs").first(), page.locator(".signs").nth(1)];
  await expect(long).toHaveAttribute("tabindex", "0");
  await expect(short).not.toHaveAttribute("tabindex");
});

test("the sheet: its lessons, its search, its filter", async ({ page, isMobile }) => {
  await open(page, FORMULAS);
  const all = await entries(page).count(), contents = page.locator("[data-contents]");
  if (isMobile) await contents.locator("summary").click();
  const lesson = contents.getByRole("link").nth(5), id = (await lesson.getAttribute("href"))!;
  await lesson.click();
  await expect(page).toHaveURL(new RegExp(`${id}$`));
  await expect.poll(async () => (await topOf(page.locator(id))) - (await topOf(page.locator("[data-page-scroller]")))).toBeLessThan(40);
  await search(page).fill("gini");
  await expect(entries(page).first()).toBeVisible();
  expect(await entries(page).count()).toBeLessThan(all / 4);
  await page.getByRole("button", { name: "Togli i filtri" }).click();
  const course = page.locator('[data-filter="course"]').first();
  await course.click();
  await expect(entries(page)).toHaveCount(Number(await course.locator("[data-count-of]").textContent()));
  await expect(page.locator(".sheet h2:visible")).toHaveCount(1);
});

test("printed, the sheet is only the formulas, all of them open, black on white", async ({ page }) => {
  await open(page, FORMULAS);
  await page.emulateMedia({ media: "print" });
  for (const out of [".navbar", "[data-views]", ".tools", ".back-to-top", ".sheet summary"]) for (const one of await page.locator(out).all()) await expect(one).toBeHidden();
  await expect(page.locator("body")).toHaveCSS("color", "rgb(0, 0, 0)");
  for (const nth of [0, -1]) await expect(entries(page).nth(nth).locator(".means li").first()).toBeVisible();
  // It is as tall as all it holds, for the printer to cut into pages.
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(5000);
  await open(page, GLOSSARY);
  await expect(page.locator(".navbar")).toBeVisible();
});

// --- Both ------------------------------------------------------------------------------------------------

test("every link of the two pages leads to a place that is there, and the formulas are those of the lessons", async ({ page, request, isMobile }) => {
  test.skip(isMobile, "The same pages");
  test.setTimeout(90_000);
  const texts = new Map<string, string>();
  const pageAt = async (path: string) => {
    if (!texts.has(path)) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      texts.set(path, await response.text());
    }
    return texts.get(path)!;
  };
  for (const from of [GLOSSARY, FORMULAS]) {
    await open(page, from);
    const links = await page.locator(".lookup a[href*='/learn/']").evaluateAll((all) => [...new Set(all.map((link) => link.getAttribute("href")!))]);
    expect(links.length).toBeGreaterThan(20);
    for (const link of links) {
      const [path, id] = link.split("#"), text = await pageAt(path);
      if (id) expect(text.includes(` id="${id}"`), link).toBe(true);
    }
  }
});

test("without scripts both pages are there, whole, with their letters and the ways", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false }), page = await context.newPage();
  await page.goto(GLOSSARY);
  for (const hidden of ["[data-filters]", "[data-opens='map']"]) await expect(page.locator(hidden)).toBeHidden();
  await page.locator("[data-jumps]:visible a", { hasText: /^S$/ }).click();
  await expect(page.locator("#lettera-s")).toBeInViewport();
  const one = word(page, "soglia"), closed = !(await one.locator("[data-tells]").isVisible());
  if (closed) await one.locator("summary").click();
  await expect(one.locator("[data-tells]")).toBeVisible();
  await page.goto(`${GLOSSARY}#parola-entropia`);
  await expect(word(page, "entropia").locator("[data-tells]")).toBeVisible();
  await way(page, "Formule").click();
  await expect(page.locator("math").first()).toBeVisible();
  await way(page, "Elenco").click();
  await expect(page.locator("[data-list]")).toBeVisible();
  await context.close();
});

for (const path of [INDEX, GLOSSARY, FORMULAS]) for (const theme of ["dark", "light"]) for (const english of [false, true]) {
  test(`accessible, and nothing is cut off: ${path}, ${theme}, ${english ? "English" : "Italian"}`, async ({ page, isMobile }) => {
    await page.addInitScript((theme) => localStorage.setItem("portfolio-theme", theme), theme);
    if (isMobile) await page.setViewportSize({ width: 320, height: 640 });
    await open(page, path);
    if (english) await toEnglish(page);
    // (With something open, as a reader has it.)
    if (path !== INDEX && isMobile) for (const nth of [0, 3, 7]) await entries(page).nth(nth).locator("summary").click();
    const cut = await page.evaluate(() => {
      const main = document.querySelector("[data-page-scroller]")!, edge = main.getBoundingClientRect().right;
      const inside = (el: Element) => !el.closest("math, .signs, .sr-only, [data-back-to-top]") && el.getBoundingClientRect().right > edge + 1 && el.getClientRects().length > 0;
      return { wide: main.scrollWidth > main.clientWidth, over: [...main.querySelectorAll(".course-page > :not([data-map]) *")].filter(inside).slice(0, 5).map((el) => el.outerHTML.slice(0, 120)) };
    });
    expect(cut).toEqual({ wide: false, over: [] });
    const small = await page.locator(".lookup :is(button, summary, [data-jumps] a):visible").evaluateAll((all) => all.filter((el) => el.tabIndex >= 0 && el.getBoundingClientRect().height < 44).map((el) => el.outerHTML.slice(0, 100)));
    if (isMobile) expect(small).toEqual([]);
    const levels = await page.locator("main :is(h1, h2, h3, h4):visible").evaluateAll((all) => all.map((el) => Number(el.localName[1])));
    levels.forEach((level, i) => expect(level - (levels[i - 1] ?? 0)).toBeLessThanOrEqual(1));
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
    expect(violations.map(({ id, nodes }) => [id, nodes.slice(0, 3).map(({ html }) => html.slice(0, 160))])).toEqual([]);
  });
}
