import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// "Report a mistake", at the end of every lesson (components/learn/Report.astro, scripts/learn/report.ts), and its way in
// from the contents (LessonLayout.astro). Nothing is sent from here: what would leave for GitHub is answered by the test,
// and the email's link is only read. The text and the addresses by themselves: tests/unit/learn-report.test.ts.

const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, browserName }) => {
  const messages: string[] = [];
  errors.set(page, messages);
  page.on("pageerror", (error) => messages.push(error.message));
  // Playwright's Windows WebKit and native view transitions: see learn.spec.ts.
  if (browserName === "webkit") await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});
test.afterEach(({ page }) => expect(errors.get(page), "No uncaught browser errors").toEqual([]));

const REAL = "/learn/ai/fondamenti/che-cos-e-un-modello", RULE = "/learn/ai/base/regola";
/** The fixture course (learn.spec.ts), served on the next port. */
const fixture = (path: string) => {
  const url = new URL(path, test.info().project.use.baseURL!);
  url.port = String(Number(url.port) + 1);
  return url.href;
};
/** Longer than it takes to count as reading (report.ts). */
const STAY = 1100;

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
}
const scroller = (page: Page) => page.locator("[data-page-scroller]");
const topOf = async (locator: Locator) => (await locator.boundingBox())!.y;
/** Scrolls so that the element is `below` px under the scroller's top. */
async function bring(page: Page, locator: Locator, below: number) {
  await locator.evaluate((el, d) => {
    const main = document.querySelector("[data-page-scroller]")!;
    main.scrollTop += el.getBoundingClientRect().top - main.getBoundingClientRect().top - d;
  }, below);
  await page.waitForTimeout(250);
}
const inLanguage = async (page: Page, lang: "it" | "en") => {
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
};

const report = (page: Page) => page.locator("#segnala");
const way = (page: Page) => page.locator("[data-report-way]");
const where = (page: Page) => page.locator("[data-report-where]:visible");
const chosen = (page: Page) => page.locator("[data-report-chosen]:visible");
const typed = (page: Page) => report(page).getByRole("textbox");
const text = (page: Page) => page.locator("[data-report-text]:visible").textContent();
const address = async (page: Page, link: "mail" | "issue") => (await page.locator(`[data-report-${link}]:visible`).getAttribute("href"))!;
/** What whoever receives the email, and whoever opens the issue, reads: its title and its text. */
async function carried(page: Page) {
  const read = async (link: "mail" | "issue", title: string) => {
    const { searchParams } = new URL(await address(page, link));
    return { title: searchParams.get(title), text: searchParams.get("body")!.replaceAll("\r\n", "\n") };
  };
  return { mail: await read("mail", "subject"), issue: await read("issue", "title") };
}
/** The way there is over: the report is at the top of the page. */
async function arrived(page: Page) {
  await expect(page).toHaveURL(/#segnala$/);
  await expect.poll(async () => Math.abs((await topOf(report(page))) - (await topOf(scroller(page))))).toBeLessThan(2);
  await expect(page.locator(".jump-cover")).toHaveCount(0);
}

test("the text on the page is what both links carry, and nothing leaves by itself", async ({ page, context }) => {
  const own = new URL(fixture(RULE)).origin, outside: string[] = [];
  await context.route((url) => url.origin !== own, (route) => {
    outside.push(route.request().url());
    return route.fulfill({ contentType: "text/html", body: "<title>issue</title>" });
  });
  await open(page, fixture(RULE));
  const says = async (section: string, anchor: string, kind: string, own = "") => {
    const whole = [
      "Lezione: Una regola con un numero aperto",
      `Dove: ${section}`,
      `Tipo: ${kind}`,
      `Pagina: ${fixture(RULE)}${anchor}`,
      "Lingua: italiano",
      "Versione della lezione: 2",
    ].join("\n") + (own && `\n\n${own}`);
    expect(await text(page)).toBe(whole);
    const both = { title: `Capire l’AI | Una regola con un numero aperto: ${kind}`, text: whole };
    expect(await carried(page)).toEqual({ mail: both, issue: both });
  };
  await says("Tutta la lezione", "", "un errore");
  await expect(where(page).locator("option")).toHaveText(["Tutta la lezione", "Perché serve un numero", "Nota", "Il codice", "In pratica", "Le definizioni di questa lezione"]);

  await report(page).getByRole("combobox", { name: "Dove" }).selectOption("Nota");
  await expect(chosen(page)).toHaveText("Nota");
  await says("Nota", "#nota", "un errore");
  await report(page).getByRole("radio", { name: "non è chiaro", exact: true }).check();
  await says("Nota", "#nota", "non è chiaro");
  const words = "Perché 7 + 5 = 13 & non 12?\n\n«Così» dice \"l'AI\", 100% <b>#1</b>";
  await typed(page).fill(`  ${words}\n`);
  await says("Nota", "#nota", "non è chiaro", words);
  expect(outside, "nothing has left").toEqual([]);

  // Two ordinary links: the site's own scripts leave the click to the browser. (The email's is not followed.)
  const mail = report(page).getByRole("link", { name: "Scrivi un’email" }), issue = report(page).getByRole("link", { name: "Apri una segnalazione su GitHub" });
  await page.evaluate(() => addEventListener("click", (event) => {
    Reflect.set(window, "stopped", event.defaultPrevented);
    event.preventDefault();
  }, { once: true }));
  await mail.click();
  expect(await page.evaluate(() => Reflect.get(window, "stopped"))).toBe(false);
  const [opened] = await Promise.all([context.waitForEvent("page"), issue.click()]);
  await opened.waitForLoadState();
  expect(outside).toEqual([new URL(await address(page, "issue")).href]);
  expect(await opened.evaluate(() => window.opener)).toBeNull();

  await typed(page).fill("");
  await says("Nota", "#nota", "non è chiaro");
});

test("the way in from the contents: the section one was reading is chosen", async ({ page }) => {
  await open(page, fixture(RULE));
  // On a small screen the contents are above the text: one comes up to them from the last place one stopped at.
  const beside = (await page.locator("nav.toc").evaluate((el) => getComputedStyle(el).position)) === "sticky";
  const read = async (section: string) => {
    await bring(page, page.locator(section), 40);
    if (beside) return;
    await page.waitForTimeout(STAY);
    await bring(page, way(page), 300);
    await page.waitForTimeout(STAY);
  };
  await read("#nota");
  await way(page).click();
  await arrived(page);
  await expect(where(page)).toHaveValue("nota");
  await expect(chosen(page)).toHaveText("Nota");
  expect(await text(page)).toContain(`${fixture(RULE)}#nota\n`);

  await inLanguage(page, "en");
  await read("#il-codice");
  await way(page).click();
  await arrived(page);
  await expect(where(page)).toHaveValue("il-codice");
  await expect(chosen(page)).toHaveText("The code");

  // From the introduction, which is in no section; where the contents are there, it is the last stop again.
  await scroller(page).evaluate((el) => (el.scrollTop = 0));
  await page.waitForTimeout(250);
  await way(page).click();
  await arrived(page);
  await expect(where(page)).toHaveValue(beside ? "" : "il-codice");
});

test("scrolling down to the report leaves the whole lesson, and does not change what one has chosen", async ({ page }) => {
  await open(page, fixture(RULE));
  await bring(page, page.locator("#nota"), 40);
  await page.waitForTimeout(STAY);
  await bring(page, report(page), 20);
  await expect(where(page)).toHaveValue("");
  await expect(chosen(page)).toHaveText("Tutta la lezione");
  await where(page).selectOption("in-pratica");
  await bring(page, page.locator("#il-codice"), 40);
  await page.waitForTimeout(STAY);
  await bring(page, report(page), 20);
  await expect(where(page)).toHaveValue("in-pratica");
  await expect(chosen(page)).toHaveText("In pratica");
});

test("changing language while writing loses nothing", async ({ page }) => {
  await open(page, fixture(RULE));
  const words = "Qui c’è un errore:\n7 + 5 fa 12.";
  await where(page).selectOption("il-codice");
  await report(page).getByRole("radio", { name: "manca qualcosa", exact: true }).check();
  await typed(page).fill(words);
  await inLanguage(page, "en");
  await expect(report(page).getByRole("combobox", { name: "Where" })).toHaveValue("il-codice");
  await expect(chosen(page)).toHaveText("The code");
  await expect(report(page).getByRole("radio", { name: "something is missing", exact: true })).toBeChecked();
  await expect(report(page).getByRole("textbox", { name: "What you noticed" })).toHaveValue(words);
  const whole = [
    "Lesson: A rule with an open number",
    "Where: The code",
    "Kind: something is missing",
    `Page: ${fixture(RULE)}#il-codice`,
    "Language: English",
    "Version of the lesson: 2",
    "",
    words,
  ].join("\n");
  expect(await text(page)).toBe(whole);
  const both = { title: "Understanding AI | A rule with an open number: something is missing", text: whole };
  expect(await carried(page)).toEqual({ mail: both, issue: both });
  // And the other way.
  await where(page).selectOption("nota");
  await inLanguage(page, "it");
  await expect(where(page)).toHaveValue("nota");
  await expect(chosen(page)).toHaveText("Nota");
  await expect(typed(page)).toHaveValue(words);
});

test("a text too long for an address: the link that cannot carry it says so", async ({ page }) => {
  await open(page, fixture(RULE));
  const said = report(page).locator("[data-report-cut]:visible"), long = "È così perché è più là. ".repeat(42).slice(0, 1000).trim();
  await expect(typed(page)).toHaveAttribute("maxlength", "1000");
  await expect(said).toHaveCount(0);
  await typed(page).fill(long);
  await expect(said).toHaveCount(1);
  await expect(report(page).getByRole("listitem").filter({ has: page.getByRole("link", { name: "Scrivi un’email" }) })).toContainText("ne entra solo l’inizio");
  const { mail, issue } = await carried(page);
  expect((await address(page, "mail")).length).toBeLessThanOrEqual(2000);
  expect(mail.text).toMatch(/^Lezione: [^]+\n\nÈ così [^]+ \[…\]$/);
  expect(issue.text).toBe(await text(page));
  expect(issue.text).toContain(long);
  await typed(page).fill("Breve.");
  await expect(said).toHaveCount(0);
});

test("by keyboard: from the contents to the fields, and on to the links", async ({ page }) => {
  await open(page, fixture(RULE));
  await way(page).focus();
  await page.keyboard.press("Enter");
  await arrived(page);
  await page.keyboard.press("Tab");
  await expect(where(page)).toBeFocused();
  // (The list itself is not to be seen: its frame shows the focus.)
  await expect(report(page).locator(".list:visible")).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Tab");
  await expect(report(page).getByRole("radio", { name: "un errore", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(report(page).getByRole("radio", { name: "non è chiaro", exact: true })).toBeChecked();
  expect(await text(page)).toContain("Tipo: non è chiaro\n");
  await page.keyboard.press("Tab");
  await expect(typed(page)).toBeFocused();
  await page.keyboard.type("Perché?");
  expect(await text(page)).toMatch(/\n\nPerché\?$/);
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-report-mail]:visible")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-report-issue]:visible")).toBeFocused();
});

test("after a page elsewhere the report is as new, and works", async ({ page }) => {
  await open(page, fixture(RULE));
  await where(page).selectOption("nota");
  await page.locator('[aria-labelledby="lesson-course"] a[href="/learn/ai"]').click();
  await expect(page).toHaveURL(/\/learn\/ai$/);
  await page.locator("#nav-back").click();
  await expect(page).toHaveURL(new RegExp(`${RULE}$`));
  await expect(page.locator(".passage")).toHaveCount(0);
  await expect(where(page).locator("option")).toHaveCount(6);
  await expect(chosen(page)).toHaveText("Tutta la lezione");
  await where(page).selectOption("il-codice");
  await expect(chosen(page)).toHaveText("Il codice");
  expect(await text(page)).toContain("Dove: Il codice\n");
});

test("without JavaScript both links are there, with the lesson and its address", async ({ browser, baseURL }) => {
  const { viewport, isMobile, hasTouch } = test.info().project.use;
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport, isMobile, hasTouch });
  const page = await context.newPage();
  await page.goto(REAL);
  await way(page).click();
  await expect(page.locator("#lesson-report")).toBeInViewport();
  for (const field of ["select", "input", "textarea"]) await expect(report(page).locator(`${field}:visible`), field).toHaveCount(0);
  await expect(report(page)).toContainText("Aggiungi tu, sotto queste righe");
  const whole = (await text(page))!, title = "Capire l’AI | Che cos’è un modello: un errore";
  expect(whole).toMatch(/^Lezione: Che cos’è un modello\nDove: Tutta la lezione\nTipo: un errore\nPagina: https:\/\/[^/\s]+\/learn\/ai\/fondamenti\/che-cos-e-un-modello\nLingua: italiano\nVersione della lezione: \d+$/);
  expect(await carried(page)).toEqual({ mail: { title, text: whole }, issue: { title, text: whole } });
  await context.close();
});

test("at 320 px nothing is cut, and there is room for a thumb", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, fixture(RULE));
  await typed(page).fill("Una frase con una parola lunghissima, precipitevolissimevolmenteprecipitevolissimevolmente. ".repeat(11).slice(0, 1000));
  const LONG = "Quanto ci si può fidare della probabilità di una regola";
  for (const lang of ["it", "en"] as const) {
    if (lang === "en") await inLanguage(page, lang);
    // A title that does not fit in one line, whatever the lessons are called.
    await page.locator("[data-report-where]").evaluateAll((lists, name) => lists.forEach((list) => list.append(new Option(name, "lungo"))), LONG);
    await where(page).selectOption({ label: LONG });
    await expect(chosen(page)).toHaveText(LONG);
    const found = await page.evaluate(() => {
      const shown = [...document.querySelectorAll<HTMLElement>("#segnala, #segnala *, [data-report-way]")].filter((el) => el.getClientRects().length), coarse = matchMedia("(pointer: coarse)").matches;
      const edge = document.querySelector("[data-page-scroller]")!.getBoundingClientRect().right, list = shown.find((el) => el.matches(".list"))!.getBoundingClientRect(), title = shown.find((el) => el.matches("[data-report-chosen]"))!.getBoundingClientRect();
      return {
        out: shown.filter((el) => el.getBoundingClientRect().right > edge || el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== "inline" && !el.matches("select, svg *")).map((el) => el.outerHTML.slice(0, 80)),
        // (The contents make room only for a thumb.)
        low: shown.filter((el) => el.matches(`.list, .kind, textarea, #segnala a${coarse ? ", [data-report-way]" : ""}`) && el.getBoundingClientRect().height < 44).map((el) => el.outerHTML.slice(0, 80)),
        titleInside: title.top >= list.top && title.bottom <= list.bottom && title.right <= list.right,
        lines: Math.round(title.height / Number.parseFloat(getComputedStyle(document.querySelector(".list")!).lineHeight)),
      };
    });
    expect(found.out, lang).toEqual([]);
    expect(found.low, lang).toEqual([]);
    expect(found.titleInside, lang).toBe(true);
    expect(found.lines, lang).toBeGreaterThan(1);
  }
});

test("beside a long list of contents the way in stays in sight, and so does the section one is in", async ({ page, isMobile }) => {
  test.skip(isMobile, "on a small screen the contents are above the text");
  await page.setViewportSize({ width: 1280, height: 300 });
  await open(page, fixture(RULE));
  const list = page.locator("[data-toc-list]");
  expect(await list.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(40);
  for (const section of ["#perche-serve-un-numero", "#definizioni", "#nota"]) {
    await bring(page, page.locator(section), 40);
    await expect(page.locator('nav.toc a[aria-current="true"]')).toHaveAttribute("href", section);
    await expect(way(page)).toBeInViewport({ ratio: 1 });
    const [frame, entry] = [(await list.boundingBox())!, (await page.locator(`nav.toc a[href="${section}"]`).boundingBox())!];
    expect(entry.y, section).toBeGreaterThanOrEqual(frame.y);
    // (At its lower edge the list fades.)
    expect(entry.y + entry.height, section).toBeLessThanOrEqual(frame.y + frame.height - 24);
  }
});

test("axe passes in both themes, with a long text written", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const theme of ["dark", "light"]) for (const lang of ["it", "en"]) {
    await page.addInitScript(([colours, language]) => {
      localStorage.setItem("portfolio-theme", colours);
      localStorage.setItem("portfolio-language", language);
    }, [theme, lang]);
    await open(page, fixture(RULE));
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await way(page).click();
    await arrived(page);
    await typed(page).fill("È così perché è più là. ".repeat(41));
    await expect(report(page).locator("[data-report-cut]:visible")).toHaveCount(1);
    const { violations } = await new AxeBuilder({ page }).include("#segnala").include("nav.toc").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
    expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })), `${theme} ${lang}`).toEqual([]);
  }
});
