import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The course's pages (components/learn, scripts/learn). What the real course has not got yet (several courses,
// prerequisites, "used by", evolution, moved and retired lessons) is tried on the fixture course, whose pages are
// the same components served on the next port (tests/fixtures/learn/{course,pages}, playwright.config.ts).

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

const REAL = "/learn/ai/fondamenti/che-cos-e-un-modello", INTRO = "/learn/ai/machine-learning";
const fixture = (path = "") => {
  const url = new URL(test.info().project.use.baseURL!);
  url.port = String(Number(url.port) + 1);
  return `${url.origin}/learn/ai${path}`;
};
const RULE = "/base/regola", KERNEL = "/visione/kernel";

async function open(page: Page, url: string) {
  const response = await page.goto(url);
  expect([200, 304]).toContain(response?.status());
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
}
const scroller = (page: Page) => page.locator("[data-page-scroller]");
const scrollTop = (page: Page) => scroller(page).evaluate((el) => el.scrollTop);
const topOf = async (locator: Locator) => (await locator.boundingBox())!.y;
/** Scrolls so that the element is `below` px under the scroller's top. */
async function bring(page: Page, locator: Locator, below: number) {
  await locator.evaluate((el, d) => {
    const main = document.querySelector("[data-page-scroller]")!;
    main.scrollTop += el.getBoundingClientRect().top - main.getBoundingClientRect().top - d;
  }, below);
  await page.waitForTimeout(250); // at rest, and written in the history entry (scroll-memory.ts)
}
const toEnglish = async (page: Page) => {
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
};
const term = (page: Page, id: string, n = 0) => page.locator(`.concept[popovertarget="concept-${id}"]:visible`).nth(n);
const card = (page: Page, id: string) => page.locator(`#concept-${id}`);
const progress = (page: Page) => page.evaluate(() => localStorage.getItem("portfolio-learn"));

// --- The real course ---------------------------------------------------------------------------------

test("a lesson is listed and opens", async ({ page }) => {
  await open(page, "/learn/ai");
  await expect(page).toHaveTitle("Capire l’AI | Matteo Sonaglioni");
  await expect(page.getByRole("note")).toContainText("Le lezioni sono bozze");
  await page.getByRole("link", { name: "Che cos’è un modello" }).click();
  await expect(page).toHaveURL(new RegExp(`${REAL}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Che cos’è un modello/);
  await expect(page.locator(".facts")).not.toContainText("bozza");
});

test("the house in the harbour opens the course", async ({ page, isMobile }) => {
  await open(page, "/home");
  await expect(page.locator("[data-harbour-live]")).toHaveCount(1);
  const house = page.locator('a[data-harbour-link][data-id="learn"]'), label = house.locator(".label");
  await expect(house).toHaveAccessibleName("Capire l’AI");
  // By keyboard: after the stars, brought into view, with its name.
  await page.locator('a[data-harbour-link][data-id="wetware"]').focus();
  await page.keyboard.press("Tab");
  await expect(house).toBeFocused();
  await expect(house).toHaveAttribute("data-lit", "");
  await expect(label).toHaveCSS("opacity", "1");
  await page.waitForTimeout(1200); // the view has moved to it
  const box = (await label.boundingBox())!, view = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  await house.evaluate((el) => (el as HTMLElement).blur());
  await expect(house).not.toHaveAttribute("data-lit", "");
  if (isMobile) {
    // Its name is there already. The first tap lights it, the second goes, as on a star.
    await expect(label).toHaveCSS("opacity", "1");
    await house.tap();
    await expect(house).toHaveAttribute("data-armed", "");
    await expect(page).toHaveURL(/\/home$/);
    await house.tap();
  } else {
    await house.hover();
    await expect(house).toHaveAttribute("data-lit", "");
    await expect(label).toHaveCSS("opacity", "1");
    await house.click();
  }
  await expect(page).toHaveURL(/\/learn\/ai$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Capire l’AI/);
  // BACK leads home again.
  await page.locator("#nav-back").click();
  await expect(page).toHaveURL(/\/home$/);
});

test("Enter on the house opens the course", async ({ page }) => {
  await open(page, "/home");
  await expect(page.locator("[data-harbour-live]")).toHaveCount(1);
  await page.locator('a[data-harbour-link][data-id="learn"]').focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/learn\/ai$/);
});

// --- The overview ------------------------------------------------------------------------------------

test("every course opens with its lesson 0, not read until the end of its list of lessons", async ({ page }) => {
  await open(page, "/learn/ai");
  const rows = page.locator("li.lesson").filter({ has: page.locator(".n", { hasText: /^0$/ }) }), row = rows.first();
  await expect(rows).toHaveCount(await page.locator("section.course").count());
  await expect(row.getByText("non letta", { exact: true })).toBeVisible();
  await expect(row).not.toContainText("esercizi");
  await row.getByRole("link", { name: "Introduzione ai fondamenti" }).click();
  await expect(page).toHaveURL(/\/learn\/ai\/fondamenti$/);
  await expect(page).toHaveTitle("Introduzione ai fondamenti | Matteo Sonaglioni");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Introduzione ai fondamenti/);
  await expect(page.locator("h2 [data-locale='it']")).toHaveText(["Che cos’è", "Dove si usa", "Che cosa vedremo", "Da dove iniziare"]);
  await expect(page.locator(".group li").first()).toBeVisible();
  expect(await progress(page)).toBeNull();
  await bring(page, page.locator("[data-lesson-end]"), 200);
  await expect.poll(() => progress(page)).toBe('{"intro:fondamenti":1}');
  await page.locator(".place").getByRole("link", { name: "Capire l’AI" }).click();
  await expect(page).toHaveURL(/\/learn\/ai$/);
  await expect(row.getByText("letta", { exact: true })).toBeVisible();
  await expect(row.getByText("non letta", { exact: true })).toBeHidden();
  await expect(rows.nth(1).getByText("non letta", { exact: true })).toBeVisible();
  await toEnglish(page);
  await expect(row.getByText("read", { exact: true })).toBeVisible();
});

test("from the introduction to the first lesson, and back to it from there", async ({ page }) => {
  await open(page, "/learn/ai/fondamenti");
  await toEnglish(page);
  await expect(page.locator("h2 [data-locale='en']")).toHaveText(["What it is", "Where it is used", "What we will see", "Where to start"]);
  await page.getByRole("link", { name: "First lesson: What a model is" }).click();
  await expect(page).toHaveURL(new RegExp(`${REAL}$`));
  await page.locator(".after").getByRole("link", { name: "Introduction to the foundations" }).click();
  await expect(page).toHaveURL(/\/learn\/ai\/fondamenti$/);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${REAL}$`));
  await page.locator(".place").getByRole("link", { name: "Foundations" }).click();
  await expect(page).toHaveURL(/\/learn\/ai\/fondamenti$/);
});

test("going on to a lesson from the list, from anywhere in an introduction, counts as having read it", async ({ page }) => {
  await open(page, "/learn/ai/machine-learning");
  await bring(page, page.locator(".group li").first(), 100);
  expect(await progress(page)).toBeNull();
  await page.locator(".group a").first().click();
  await expect(page).toHaveURL(/\/machine-learning\/regressione-lineare$/);
  expect(await progress(page)).toBe('{"intro:machine-learning":1}');
});

test("a jump past the end, in a low window, counts as having reached it", async ({ page }) => {
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 320 });
  for (const [url, kept] of [[INTRO, "intro:machine-learning"], [REAL, "che-cos-e-un-modello"]]) {
    await open(page, url);
    await page.waitForTimeout(300);
    expect(await progress(page) ?? "").not.toContain(kept);
    await scroller(page).evaluate((el) => (el.scrollTop = el.scrollHeight));
    await expect.poll(() => progress(page)).toContain(`"${kept}":1`);
  }
});

test("each introduction links every lesson of its course; the index knows how many exercises each has", async ({ page, request }) => {
  await open(page, "/learn/ai");
  const courses = await page.locator("section.course").evaluateAll((all) => all.map((course) => ({
    intro: course.querySelector<HTMLAnchorElement>('a[data-lesson-title^="intro:"]')!.pathname,
    lessons: [...course.querySelectorAll<HTMLElement>("li.lesson:has([data-solved])")].map((row) => ({ url: row.querySelector("a")!.pathname, count: row.querySelector("[data-count]")!.textContent })),
  })));
  expect(courses.flatMap(({ lessons }) => lessons).length).toBeGreaterThanOrEqual(15);
  for (const { intro, lessons } of courses) {
    const text = await (await request.get(intro)).text();
    for (const { url, count } of lessons) {
      expect(text, intro).toContain(`href="${url}"`);
      const ids = [...(await (await request.get(url)).text()).matchAll(/data-exercise="([^"]+)"/g)].map(([, id]) => id);
      expect(count, url).toBe(`0/${new Set(ids).size}`);
    }
  }
});

test("overview: courses in order, planned lessons without a link, each with what the reader has done", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("portfolio-learn", JSON.stringify({ regola: 2, errore: 0, scomparsa: 4 })));
  await open(page, fixture());
  await expect(page.locator("[data-list] h2 [data-locale='it']")).toHaveText(["Basi", "Visione"]);
  const lessons = page.locator("li.lesson");
  await expect(lessons).toHaveCount(5);
  const planned = lessons.filter({ hasText: "L'albero decisionale" });
  await expect(planned).toContainText("in arrivo");
  await expect(planned.locator("a")).toHaveCount(0);
  await expect(lessons.filter({ hasText: "Una regola" }).getByText("vista")).toBeVisible();
  // An older version, or none: still to see.
  await expect(lessons.getByText("vista", { exact: true }).locator("visible=true")).toHaveCount(1);
  await expect(lessons.getByText("da vedere", { exact: true }).locator("visible=true")).toHaveCount(3);
  // The retired lesson is not listed.
  await expect(page.locator('a[href$="/vecchia"]')).toHaveCount(0);
  await toEnglish(page);
  await expect(planned).toContainText("coming soon");
  await expect(page).toHaveTitle("Understanding AI | Matteo Sonaglioni");
});

// --- A lesson ----------------------------------------------------------------------------------------

test("a lesson shows what it needs, where it is used, its evolution and its neighbours", async ({ page }) => {
  await open(page, fixture(KERNEL));
  const links = (id: string) => page.locator(`[aria-labelledby="${id}"] a`).evaluateAll((all) => all.map((a) => a.getAttribute("href")));
  expect(await links("lesson-needs")).toEqual(["/learn/ai/base/regola", "/learn/ai/base/errore"]);
  expect(await links("lesson-used-by")).toEqual(["/learn/ai/base/regola", "/learn/ai/visione/bordi"]);
  expect(await links("lesson-evolution")).toEqual(["/learn/ai/visione/bordi"]);
  expect(await links("lesson-course")).toEqual(["/learn/ai/visione/bordi", "/learn/ai"]);

  await open(page, fixture("/base/errore"));
  // The next one is only planned: named, not linked.
  const course = page.locator('[aria-labelledby="lesson-course"]');
  await expect(course).toContainText("L'albero decisionale");
  expect(await links("lesson-course")).toEqual(["/learn/ai/base/regola", "/learn/ai"]);
  await expect(page.locator('[aria-labelledby="lesson-evolution"]')).toHaveCount(0);

  await open(page, fixture(RULE));
  // The next method, and its course when it is another one. The next lesson says that it is a lesson.
  await expect(page.locator('[aria-labelledby="lesson-evolution"]')).toContainText(/Come si evolve il metodo.*Si evolve in.*in arrivo/s, { useInnerText: true });
  await expect(page.locator("#lesson-course")).toHaveText(/Continua a leggere.*: Basi/, { useInnerText: true });
  await expect(page.locator('[aria-labelledby="lesson-course"] .next')).toContainText(/Prossima lezione/, { useInnerText: true });
  await expect(page.locator('[aria-labelledby="lesson-sources"] li').first()).toContainText("articolo, verificata il 22 dicembre 2026", { useInnerText: true });
  await expect(page.locator(".practice").first()).toContainText("Verificato il 22 dicembre 2026", { useInnerText: true });
});

test("old addresses lead to the lesson that is there now", async ({ page }) => {
  await page.goto(fixture("/base/kernel"));
  await expect(page).toHaveURL(new RegExp(`${KERNEL}$`));
  await page.goto(fixture("/base/vecchia"));
  await expect(page).toHaveURL(new RegExp(`${RULE}$`));
});

test("one id for each section, for both languages; a link to it keeps its place in either", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const url of [fixture(RULE), fixture(KERNEL), REAL]) {
    await open(page, url);
    const ids = await page.locator("[id]").evaluateAll((all) => all.map((el) => el.id));
    expect(ids.filter((id, i) => ids.indexOf(id) !== i), url).toEqual([]);
  }
  await open(page, `${fixture(RULE)}#nota`);
  const section = page.locator("#nota"), edge = await topOf(scroller(page));
  await expect.poll(async () => Math.abs((await topOf(section)) - edge)).toBeLessThan(2);
  await toEnglish(page);
  expect(Math.abs((await topOf(section)) - edge)).toBeLessThan(2);
  // From the English contents, to the same address.
  await scroller(page).evaluate((el) => (el.scrollTop = 0));
  await page.locator("nav.toc a", { hasText: "Why a number is needed" }).click();
  await expect(page).toHaveURL(/#perche-serve-un-numero$/);
  await expect.poll(async () => Math.abs((await topOf(page.locator("#perche-serve-un-numero"))) - edge)).toBeLessThan(2);
  await expect(page.locator('nav.toc a[aria-current="true"]')).toHaveAttribute("href", "#perche-serve-un-numero");
});

test("a language switch in the middle of a long section keeps the demo where it was", async ({ page }) => {
  await open(page, fixture(RULE));
  const demo = page.locator("[data-demo]:visible");
  await bring(page, demo, 60);
  const before = await topOf(demo);
  await toEnglish(page);
  expect(Math.abs((await topOf(demo)) - before)).toBeLessThan(2);
  await page.waitForTimeout(150); // and no second correction comes after
  expect(Math.abs((await topOf(demo)) - before)).toBeLessThan(2);
});

test("the kit's demo runs in the lesson, and a language switch keeps its state and its place", async ({ page }) => {
  const kit: string[] = [];
  page.on("request", (request) => /\/demo\.[^/]*\.js$/.test(request.url()) && kit.push(request.url()));
  await open(page, fixture(KERNEL));
  await page.waitForTimeout(300);
  expect(kit, "no demo, no kit").toEqual([]);
  await open(page, fixture(RULE));
  const demo = page.locator('[data-demo="regola/soglia"]:visible');
  await bring(page, demo, 20);
  await expect(demo).toHaveAttribute("data-ready", "");
  const slider = demo.getByRole("slider");
  await slider.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("190");
  const before = await topOf(demo);
  await toEnglish(page);
  await expect(demo).toHaveAttribute("data-ready", "");
  await expect(demo.getByRole("slider")).toHaveValue("190");
  await expect(demo.locator("[data-demo-say]")).toContainText("With the threshold at 190 mm");
  expect(Math.abs((await topOf(demo)) - before)).toBeLessThan(2);
});

test("a kit that is not delivered leaves the descriptions and the rest of the lesson", async ({ page }) => {
  await page.route(/\/demo\.[^/]*\.js$/, (route) => route.abort());
  await open(page, fixture(RULE));
  const demo = page.locator('[data-demo="regola/soglia"]:visible');
  await expect(demo).toHaveAttribute("data-failed", "");
  await expect(demo).toContainText("Trascina la linea");
  await expect(demo.locator("[data-demo-problem]")).toBeVisible();
  await term(page, "kernel").click();
  await expect(card(page, "kernel")).toBeVisible();
});

test("the text of a lesson stands still: no print effect", async ({ page }) => {
  await open(page, fixture(RULE));
  await expect(page.locator("[data-reading]")).toHaveCount(0);
  await bring(page, page.locator("#il-codice"), 100);
  await expect(page.locator(".print")).toHaveCount(0);
});

test("Go deeper opens in both languages", async ({ page }) => {
  await open(page, fixture(RULE));
  const blocks = page.locator("details[data-deepen]:visible");
  await blocks.nth(1).locator("summary").click();
  await toEnglish(page);
  await expect(blocks.nth(1)).toHaveAttribute("open", "");
  await expect(blocks.nth(0)).not.toHaveAttribute("open", "");
  await blocks.nth(1).locator("summary").click();
  await page.locator(".language-control").click();
  await expect(page.locator("details[data-deepen][open]")).toHaveCount(0);
});

// --- The concept card --------------------------------------------------------------------------------

test("concept card: opens beside its term, closes on Escape and outside, gives the focus back", async ({ page }) => {
  await open(page, fixture(RULE));
  const kernel = term(page, "kernel");
  await bring(page, kernel, 120);
  await kernel.click();
  await expect(card(page, "kernel")).toBeVisible();
  await expect(card(page, "kernel")).toContainText("Una piccola griglia di pesi");
  await expect(card(page, "kernel").getByRole("link")).toHaveAttribute("href", "/learn/ai/visione/kernel");
  const [a, b] = [(await kernel.boundingBox())!, (await card(page, "kernel").boundingBox())!];
  expect(b.y - (a.y + a.height), "just under the term").toBeLessThan(16);
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.keyboard.press("Escape");
  await expect(card(page, "kernel")).toBeHidden();
  await expect(kernel).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(card(page, "kernel")).toBeVisible();
  await page.locator("#nota > h2:visible").click();
  await expect(card(page, "kernel")).toBeHidden();
  await expect(kernel).toBeFocused();

  // A concept whose lesson is only planned: the reminder, and no link.
  await term(page, "foresta").click();
  await expect(card(page, "foresta")).toContainText("in arrivo");
  await expect(card(page, "foresta").getByRole("link")).toHaveCount(0);
  await card(page, "foresta").getByRole("button", { name: "Chiudi" }).click();
  await expect(card(page, "foresta")).toBeHidden();
  await expect(term(page, "foresta")).toBeFocused();

  // It follows its term, and goes when the term does.
  await term(page, "kernel").click();
  await scroller(page).evaluate((el) => (el.scrollTop += 40));
  await expect.poll(async () => Math.round((await card(page, "kernel").boundingBox())!.y - (await kernel.boundingBox())!.y - a.height)).toBeLessThan(16);
  await scroller(page).evaluate((el) => (el.scrollTop += 900));
  await expect(card(page, "kernel")).toBeHidden();
});

test("in its own lesson a concept is plain text", async ({ page }) => {
  await open(page, fixture(KERNEL));
  await expect(page.locator(".concept")).toHaveCount(0);
  await expect(page.locator("#la-finestra")).toContainText("Un kernel ha nove pesi.");
});

test("from a card to the concept's lesson, and back to the exact point", async ({ page }) => {
  await open(page, fixture(RULE));
  const second = term(page, "kernel", 1);
  await bring(page, second, 200);
  const y = await topOf(second);
  await second.click();
  await card(page, "kernel").getByRole("link", { name: "Vai alla lezione" }).click();
  await expect(page).toHaveURL(new RegExp(`${KERNEL}$`));
  const back = page.locator("[data-return]");
  await expect(back).toBeVisible();
  await expect(back).toHaveText(/Torna a.*Una regola con un numero aperto/);
  // It is the entry's: a reload keeps it.
  await page.reload();
  await expect(back).toBeVisible();
  await back.click();
  await expect(page).toHaveURL(new RegExp(`${RULE}$`));
  // The term is where it was on screen. (Not the scroll offset: the demo above is not drawn again, and is less tall.)
  await expect.poll(async () => Math.abs((await topOf(term(page, "kernel", 1))) - y)).toBeLessThan(2);
  await expect(term(page, "kernel", 1)).toBeFocused();
  // Reached by any other way, the lesson does not show it.
  await open(page, fixture(KERNEL));
  await expect(back).toBeHidden();
});

for (const how of ["the card", "BACK"]) test(`${how} leads back to a term inside "Go deeper", with the blocks as they were`, async ({ page }) => {
  await open(page, fixture(RULE));
  const blocks = page.locator("details[data-deepen]:visible"), inside = blocks.nth(1).locator(".concept");
  // The one above as well: it holds up what is under it.
  await blocks.nth(0).locator("summary").click();
  await blocks.nth(1).locator("summary").click();
  await bring(page, inside, 200);
  const y = await topOf(inside);
  await inside.click();
  await card(page, "kernel").getByRole("link", { name: "Vai alla lezione" }).click();
  await expect(page).toHaveURL(new RegExp(`${KERNEL}$`));
  await expect(page.locator(".passage")).toHaveCount(0); // under the paper a click opens nothing
  await page.locator(how === "BACK" ? "#nav-back" : "[data-return]").click();
  await expect(page).toHaveURL(new RegExp(`${RULE}$`));
  await expect(blocks.nth(0)).toHaveAttribute("open", "");
  await expect(blocks.nth(1)).toHaveAttribute("open", "");
  await expect.poll(async () => Math.abs((await topOf(inside)) - y)).toBeLessThan(2);
  await expect(inside).toBeFocused();
  // A reload keeps them too; closed again, they stay closed.
  await page.reload();
  await expect(blocks.nth(1)).toHaveAttribute("open", "");
  await blocks.nth(1).locator("summary").click();
  await expect(blocks.nth(1)).not.toHaveAttribute("open", "");
  await page.reload();
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await expect(blocks.nth(0)).toHaveAttribute("open", "");
  await expect(blocks.nth(1)).not.toHaveAttribute("open", "");
});

test("English words and titles on the Italian page say so", async ({ page }) => {
  await open(page, fixture(RULE));
  await expect(page.locator('.body[data-locale="it"] span[lang="en"]')).toHaveText("kernel");
  await open(page, REAL);
  const titles = page.locator('[aria-labelledby="lesson-sources"] a');
  expect(await titles.evaluateAll((all) => all.map((a) => a.getAttribute("lang")))).toEqual(Array(await titles.count()).fill("en"));
  const words = page.locator('.body[data-locale="it"] span[lang="en"]');
  expect(await words.allTextContents()).toEqual(["feature", "label", "threshold", "training set", "test set", "1-rule", "Classification and Regression Trees", "Machine learning"]);
  await expect(page.locator(".library .kind:visible")).toContainText(["Fondativo", "Fondativo", "Oggi"], { useInnerText: true });
});

// --- The recap: the lesson's words at its end --------------------------------------------------------

test("the recap: every word in the order of the text, a link to where it is explained, and the way back", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, fixture(RULE));
  const recap = page.locator("#definizioni"), words = recap.locator("dl:not(.signs) dt:visible");
  await expect(words).toHaveText(["Soglia", "Punto di mezzo"]);
  await expect(recap.locator("dd:visible").nth(1)).toHaveText("La metà fra due valori vicini.");
  // The last part of the text, with its line in the contents; the sources come after it.
  await expect(page.locator("nav.toc li").last().locator("a")).toHaveAttribute("href", "#definizioni");
  expect(await recap.evaluate((el) => el.nextElementSibling!.matches("[data-lesson-end]"))).toBe(true);
  const back = page.locator(".to-recap:visible");
  await expect(back).toHaveCount(0);

  const edge = await topOf(scroller(page));
  await words.nth(0).getByRole("link").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#parola-soglia$/);
  await expect.poll(() => topOf(page.locator("#parola-soglia"))).toBeLessThan(edge + 200);
  expect(await topOf(page.locator("#parola-soglia"))).toBeGreaterThanOrEqual(edge);
  await expect(back).toHaveCount(1);
  await back.click();
  await expect(page).toHaveURL(/#definizione-soglia$/);
  await expect(words.nth(0)).toBeInViewport();

  // A word inside a closed "Go deeper" opens it.
  await expect(page.locator("#parola-mezzo")).toBeHidden();
  await words.nth(1).getByRole("link").click();
  await expect(page.locator("#parola-mezzo")).toBeInViewport();
  await back.click();
  await expect(words.nth(1)).toBeInViewport();

  await toEnglish(page);
  await expect(words).toHaveText(["Threshold", "Midpoint"]);
  await words.nth(1).getByRole("link").click();
  await expect(page).toHaveURL(/#word-mezzo$/);
  await expect(page.locator("#word-mezzo")).toBeInViewport();
});

test("the recap without JavaScript: definitions, and links there and back", async ({ browser }) => {
  const { viewport, isMobile, hasTouch } = test.info().project.use;
  const context = await browser.newContext({ javaScriptEnabled: false, viewport, isMobile, hasTouch });
  const page = await context.newPage();
  await page.goto(fixture(RULE));
  await page.locator("#definizione-soglia a").click();
  await expect(page.locator("#parola-soglia")).toBeInViewport();
  await page.locator(".to-recap:visible").click();
  await expect(page.locator("#definizione-soglia")).toBeInViewport();
  await context.close();
});

// --- Progress ----------------------------------------------------------------------------------------

test("a lesson is seen once its end has been reached", async ({ page }) => {
  await open(page, fixture(RULE));
  await page.waitForTimeout(300);
  expect(await progress(page)).toBeNull();
  await bring(page, page.locator("[data-lesson-end]"), 200);
  await expect.poll(() => progress(page)).toBe('{"regola":2}');
  await open(page, fixture(KERNEL));
  await expect(page.locator('.needs [data-seen="regola"]')).toBeVisible();
  await expect(page.locator('.needs [data-seen="errore"]')).toBeHidden();
});

test("a lesson is completed once every exercise has been answered right; until then the index counts them", async ({ page }) => {
  const url = "/learn/ai/fondamenti/che-cos-e-un-modello", row = page.locator(`li.lesson:has(a[href="${url}"])`);
  await open(page, url);
  const ids = await page.locator("[data-exercise]").evaluateAll((all) => [...new Set((all as HTMLElement[]).map(({ dataset }) => dataset.exercise!))]);
  const choice = page.locator('[data-locale="it"] [data-exercise][data-kind="choice"]').first(), last = (await choice.getAttribute("data-exercise"))!;
  // (All the others, on another day.)
  await page.evaluate(([right, of]) => localStorage.setItem("portfolio-learn-exercises", JSON.stringify({ "che-cos-e-un-modello": { version: 1, of, right } })), [ids.filter((id) => id !== last), ids.length] as const);
  await open(page, "/learn/ai");
  await expect(row.getByText("esercizi completati:")).toBeVisible();
  await expect(row.locator("[data-count]")).toHaveText(`${ids.length - 1}/${ids.length}`);
  await expect(row.getByText("iniziata")).toBeVisible();
  await open(page, url);
  await expect(page.locator('[data-locale="it"] [data-solved-before]:not([hidden]) > span')).toHaveCount(ids.length - 1);
  // A wrong answer changes nothing, and the right one may come after it.
  for (const answer of ["wrong", "right"]) {
    await expect(choice.locator("[data-solved-before] > span")).toBeHidden();
    await choice.locator(`label:has([data-answer="${answer}"])`).first().click();
    await choice.getByRole("button", { name: "Controlla" }).click();
    await expect(choice.locator(`[data-verdict="${answer}"]`)).toBeVisible();
  }
  await open(page, "/learn/ai");
  await expect(row.getByText("completata")).toBeVisible();
  for (const word of ["da vedere", "iniziata", "vista"]) await expect(row.getByText(word, { exact: true })).toBeHidden();
  await expect(row.locator("[data-count]")).toHaveText(`${ids.length}/${ids.length}`);
});

for (const [name, spoil] of [
  ["blocked", () => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } })],
  ["spoilt", () => localStorage.getItem("portfolio-learn") ?? localStorage.setItem("portfolio-learn", "{oops")],
] as const) {
  test(`a ${name} storage does no harm`, async ({ page }) => {
    await page.addInitScript(spoil);
    await open(page, fixture(RULE));
    await bring(page, page.locator("[data-lesson-end]"), 200);
    await open(page, fixture());
    await expect(page.locator("li.lesson").getByText("vista", { exact: true }).locator("visible=true")).toHaveCount(name === "blocked" ? 0 : 1);
  });
}

// --- Ask the AI --------------------------------------------------------------------------------------

test("ask the AI: the text is on the page, a click copies it and opens the chat, nothing leaves before", async ({ page, context }) => {
  const outside: string[] = [];
  await context.route(/claude\.ai/, (route) => {
    outside.push(route.request().url());
    return route.fulfill({ contentType: "text/html", body: "<title>chat</title>" });
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => void ((window as Window & { copied?: string }).copied = text) } });
  });
  await open(page, fixture(RULE));
  const ask = page.locator("[data-ask]");
  await expect(ask).toContainText("claude.ai, un servizio esterno");
  await toEnglish(page);
  await ask.getByLabel("Your question").fill("  Why the midpoints?  ");
  const text = [
    "I am studying an introductory lesson on artificial intelligence.",
    "Title: A rule with an open number",
    "Topic: From a threshold chosen by hand to one chosen by the data.",
    "Answer in English.",
    "My question: Why the midpoints?",
  ].join("\n");
  expect(await ask.locator("[data-ask-prompt]:visible").textContent()).toBe(text);
  expect(outside).toEqual([]);
  const [chat] = await Promise.all([context.waitForEvent("page"), ask.getByRole("link").click()]);
  await chat.waitForLoadState();
  expect(chat.url()).toBe("https://claude.ai/new");
  expect(await chat.evaluate(() => window.opener)).toBeNull();
  expect(await page.evaluate(() => (window as Window & { copied?: string }).copied)).toBe(text);
  await expect(ask.getByRole("status")).toContainText("Text copied");
});

test("ask the AI: a refused clipboard is said, and the text is still there", async ({ page, context }) => {
  await context.route(/claude\.ai/, (route) => route.fulfill({ contentType: "text/html", body: "" }));
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await open(page, REAL);
  await page.locator("[data-ask-go]").click();
  await expect(page.locator("[data-ask]").getByRole("status")).toContainText("Copia non riuscita");
  await expect(page.locator("[data-ask-prompt]:visible")).toContainText("Titolo: Che cos’è un modello");
});

// --- What the reading page does, here too -------------------------------------------------------------

test("back to top, About and the scroll memory work as on the reading page", async ({ page, isMobile }) => {
  await open(page, fixture(RULE));
  await bring(page, page.locator("#il-codice"), 0);
  const at = await scrollTop(page);
  // (On a small screen the bar of a page to read has no ABOUT.)
  if (!isMobile) {
    await page.locator("#nav-about").click();
    await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "false");
    await page.keyboard.press("Escape");
    await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "true");
    expect(await scrollTop(page)).toBe(at);
  }
  await page.locator('[aria-labelledby="lesson-course"] a[href="/learn/ai"]').click();
  await expect(page).toHaveURL(/\/learn\/ai$/);
  await page.locator("#nav-back").click();
  await expect(page).toHaveURL(new RegExp(`${RULE}$`));
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(at - 2);
  await expect(page.locator(".passage")).toHaveCount(0); // (what is still under the paper does not answer)
  await page.locator("[data-back-to-top]").click();
  await expect.poll(() => scrollTop(page), { timeout: 4000 }).toBe(0);
  await expect(page.locator(".lesson h1")).toBeFocused();
});

test("without JavaScript the lesson can be read, and a card still opens", async ({ browser }) => {
  const { viewport, isMobile, hasTouch } = test.info().project.use;
  const context = await browser.newContext({ javaScriptEnabled: false, viewport, isMobile, hasTouch });
  const page = await context.newPage();
  await page.goto(fixture(RULE));
  await expect(page.locator("#nota > h2").first()).toBeVisible();
  await expect(page.locator("[data-return]")).toBeHidden();
  await expect(page.locator("textarea:visible")).toHaveCount(0);
  await expect(page.locator("[data-ask-go]")).toHaveText(/Apri Claude/);
  await expect(page.locator("[data-ask-go] .with-script")).toBeHidden();
  await term(page, "kernel").click();
  await expect(card(page, "kernel")).toBeVisible();
  await context.close();
});

test("at 320 px nothing is cut and nothing scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const url of [fixture(), fixture(RULE), fixture(KERNEL), REAL, "/learn/ai", INTRO]) for (const english of [false, true]) {
    await open(page, url);
    if (english !== ((await page.locator("html").getAttribute("lang")) === "en")) await page.locator(".language-control").click();
    const wide = await scroller(page).evaluate((main) => {
      const edge = main.getBoundingClientRect().right;
      return [...main.querySelectorAll<HTMLElement>("*")].filter((el) => el.getClientRects().length && !el.closest("pre, table, [popover], .back-to-top") && el.getBoundingClientRect().right > edge + 1).map((el) => el.outerHTML.slice(0, 80));
    });
    expect(wide, url).toEqual([]);
  }
  await open(page, fixture(RULE));
  await term(page, "kernel").click();
  const box = (await card(page, "kernel").boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
});

test("axe passes in both themes, with a card open too", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  const check = async (name: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
    expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })), name).toEqual([]);
  };
  for (const theme of ["dark", "light"]) for (const url of [fixture(), fixture(RULE), REAL, "/learn/ai", INTRO]) {
    await page.addInitScript((value) => localStorage.setItem("portfolio-theme", value), theme);
    await open(page, url);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await check(`${url} ${theme}`);
    if (!url.endsWith(RULE)) continue;
    await page.locator("details[data-deepen]:visible summary").first().click();
    await term(page, "kernel").click();
    await expect(card(page, "kernel")).toBeVisible();
    await check(`card ${theme}`);
  }
});

test("a table takes the focus only where it scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, fixture(RULE));
  const table = page.locator('.body[data-locale="it"] > table');
  await expect(table).toHaveAttribute("tabindex", "0");
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(table).not.toHaveAttribute("tabindex", /./);
});

test("nothing is left after many visits", async ({ page }) => {
  await open(page, fixture());
  for (let i = 0; i < 6; i++) {
    await page.locator('li.lesson a[href="/learn/ai/base/regola"]').click();
    await expect(page).toHaveURL(new RegExp(`${RULE}$`));
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/learn\/ai$/);
    // (What is still under the paper does not answer: course-passage.spec.ts.)
    await expect(page.locator(".passage")).toHaveCount(0);
  }
  await expect(page.locator(".scroll-rail")).toHaveCount(1);
  await page.locator('li.lesson a[href="/learn/ai/base/regola"]').click();
  await expect(page).toHaveURL(new RegExp(`${RULE}$`));
  await expect(page.locator(".passage")).toHaveCount(0);
  // One click, one card: a second set of listeners would open and close it.
  await term(page, "kernel").click();
  await expect(card(page, "kernel")).toBeVisible();
});

test("on a small screen the bar is a single band where one reads, and whole on the home", async ({ page }) => {
  const shown = () => page.evaluate(() => {
    const { height } = document.querySelector(".navbar")!.getBoundingClientRect(), main = document.querySelector("main")!.getBoundingClientRect();
    return { height, top: main.top, controls: [...document.querySelectorAll<HTMLElement>(".nav-control")].filter((el) => el.offsetWidth).length };
  });
  for (const [width, height] of [[390, 664], [320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height });
    for (const path of ["/learn/ai", "/learn/ai/machine-learning/k-means"]) {
      await open(page, path);
      expect(await shown(), `${path} ${width}`).toEqual({ height: 52, top: 52, controls: 4 });
    }
  }
  await open(page, "/home");
  expect((await shown()).height).toBe(192);
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "/learn/ai");
  expect(await shown()).toEqual({ height: 192, top: 192, controls: 8 });
});
