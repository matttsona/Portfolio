import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Logica proposizionale e tavole di verità": what the reader does in it. Its numbers:
// tests/unit/lesson-logica.test.ts.

const LESSON = "/learn/ai/ai-simbolica/logica-proposizionale";
const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, browserName }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && message.text().startsWith("Demo ") && errors.push(message.text()));
  if (browserName === "webkit") await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
  await page.goto(LESSON);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
});
test.afterEach(({ page }) => expect(pageErrors.get(page), "No browser errors").toEqual([]));

type Lang = "it" | "en";
const STEPPED = ["tavola", "ragionamento", "risolutore"], MANUAL = ["isola", "interruttori", "carte", "casuali"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);
const pick = (demo: Locator, value: string) => demo.locator(`label:has(input[value="${value}"])`).click();
async function ready(page: Page, name: string, lang: Lang = "it"): Promise<Locator> {
  const demo = page.locator(`.body[data-locale="${lang}"] [data-demo$="/${name}"]`);
  await expect(async () => {
    await demo.scrollIntoViewIfNeeded();
    await expect(demo).toHaveAttribute("data-ready", "", { timeout: 1000 });
  }).toPass();
  return demo;
}
async function check(form: Locator, verdict: "right" | "wrong") {
  await form.getByRole("button", { name: /Controlla|Check/ }).click();
  await expect(form.locator(`[data-verdict="${verdict}"]`)).toBeVisible();
  await expect(form.locator("[data-explain]")).toBeVisible();
}
/** Wrong before, right after. */
async function goal(page: Page, id: string, act: () => Promise<unknown>) {
  await check(exercise(page, id), "wrong");
  await act();
  await check(exercise(page, id), "right");
}
/** Forward to the last step. */
async function toEnd(demo: Locator) {
  while (await step(demo, "next").getAttribute("aria-disabled") !== "true") await step(demo, "next").click();
}

test("every demo with steps goes forward and back", async ({ page }) => {
  test.slow();
  for (const name of STEPPED) {
    const demo = await ready(page, name);
    if (await step(demo, "restart").getAttribute("aria-disabled") !== "true") await step(demo, "restart").click();
    const first = await say(demo).innerText();
    await step(demo, "next").click();
    await expect(say(demo), name).not.toHaveText(first);
    await step(demo, "back").click();
    await expect(say(demo), name).toHaveText(first);
  }
});

test("the island, the switches and the cards", async ({ page }) => {
  test.slow();
  let demo = await ready(page, "isola");
  await expect(say(demo)).toHaveText("Le frasi di A, B e C non tornano. Questo è 1 caso su 8.");
  await goal(page, "fits", () => demo.locator(".islander").first().locator('label:has(input[value="false"])').click());
  await expect(say(demo)).toHaveText("Tornano tutte e tre le frasi. È uno degli 8 casi possibili.");
  await expect(demo.locator("[data-clash]")).toHaveCount(0);

  demo = await ready(page, "interruttori");
  const switches = demo.locator(".switch");
  for (const one of await switches.all()) if (await one.getAttribute("aria-pressed") !== "true") await one.click();
  await goal(page, "stairs", () => pick(demo, "one"));
  await expect(say(demo)).toContainText("la lampada è spenta");
  await switches.first().click();
  await expect(say(demo)).toHaveText("P è falsa, Q è vera. Come sulle scale, serve che uno solo sia premuto: la lampada è accesa.");
  await expect(demo.locator(".truth tr[data-now]")).toHaveText("FVV");

  demo = await ready(page, "carte");
  const card = (name: string) => demo.locator(".card").filter({ hasText: name });
  await card("D").click();
  await card("3").click();
  await expect(say(demo)).toContainText("Negli esperimenti hanno risposto così 59 persone su 128.");
  await goal(page, "turn", async () => {
    await card("3").click();
    await card("7").click();
  });
  await expect(say(demo)).toContainText("Negli esperimenti hanno risposto così 5 persone su 128.");
  await pick(demo, "open");
  await expect(demo.locator(".card .broken")).toHaveCount(2);
  await pick(demo, "journeys");
  await expect(demo.locator(".card").first()).toContainText("Manchester");
});

test("the table, the arguments, the solver and the random formulas", async ({ page }) => {
  test.slow();
  let demo = await ready(page, "tavola");
  const type = async (signs: string[]) => {
    for (const sign of signs) await demo.locator(".keys button").filter({ hasText: new RegExp(`^${sign === "(" || sign === ")" ? `\\${sign}` : sign}$`) }).click();
  };
  await goal(page, "arrow", () => type(["✕", "¬", "P", "∨", "Q"]));
  await expect(say(demo)).toHaveText(/^Riga 1 di 4: P = V e Q = V\. La formula è vera\./);
  await toEnd(demo);
  await expect(say(demo)).toHaveText("Riga 4 di 4: P = F e Q = F. La formula è vera. È vera in 3 casi su 4.");
  await type(["✕", "P", "∨", "¬", "P"]);
  await toEnd(demo);
  await expect(say(demo)).toContainText("È vera in tutti i casi.");
  // A sign that cannot come next does nothing.
  await expect(demo.locator(".keys button").filter({ hasText: /^Q$/ })).toHaveAttribute("aria-disabled", "true");
  await type(["∧"]);
  await expect(say(demo)).toContainText("La formula non è finita");

  demo = await ready(page, "ragionamento");
  await toEnd(demo);
  await expect(say(demo)).toHaveText("Nelle righe rimaste la conclusione è vera. Il ragionamento regge.");
  await goal(page, "friend", () => pick(demo, "consequent"));
  await toEnd(demo);
  await expect(say(demo)).toContainText("P = F, Q = V. Il ragionamento non regge.");
  await pick(demo, "nonsense");
  await expect(demo.locator(".premises")).toContainText("Quindi il blip è zurro.");

  demo = await ready(page, "risolutore");
  await toEnd(demo);
  await expect(say(demo)).toContainText("A falsa, B vera e C vera. Strade provate 2, contro 8 righe della tavola.");
  await expect(demo.locator(".roads li")).toHaveCount(2);
  await goal(page, "never", () => page.locator('.body[data-locale="it"] input[data-param="clauses"]').fill("1, 2, 0, 1, -2, 0, -1, 2, 0, -1, -2, 0"));
  await toEnd(demo);
  await expect(say(demo)).toContainText("queste clausole non si possono soddisfare. Strade provate 2, contro 4 righe della tavola.");

  demo = await ready(page, "casuali");
  const slide = (value: number) => demo.getByRole("slider").evaluate((el: HTMLInputElement, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
  await slide(5);
  await goal(page, "hard", async () => {
    await pick(demo, "40");
    await slide(18);
  });
  await expect(say(demo)).toContainText("Con 40 lettere e 184 clausole, formule con una soluzione: 36,8%.");
  const before = await say(demo).innerText();
  await demo.locator(".another").click();
  await expect(say(demo)).not.toHaveText(before);
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [answer, verdict] of [["12", "wrong"], ["64", "right"]] as const) {
    await exercise(page, "rows").locator("input[data-answer]").fill(answer);
    await check(exercise(page, "rows"), verdict);
  }
  for (const [id, bad, good] of [["negation", "both", "either"], ["alarm", "converse", "contrapositive"], ["premise", "logic", "one"], ["means", "false", "follows"]]) {
    for (const [option, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator(`label:has(input[value="${option}"])`).click();
      await check(exercise(page, id), verdict);
    }
  }
});

test("on a phone the rows, the sentence and the buttons of a table fit on one screen", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The phones have the small screen");
  for (const name of ["ragionamento", "tavola"]) {
    const demo = await ready(page, name);
    await toEnd(demo);
    // From the head of the table to the end of the sentence, and the bar of the buttons (64), between the page's own two bars (52 and 64).
    const [high, room] = await demo.evaluate((el) => [el.querySelector("[data-demo-say]")!.getBoundingClientRect().bottom - el.querySelector(".truth")!.getBoundingClientRect().top + 64, innerHeight - 116]);
    expect(high, name).toBeLessThanOrEqual(room);
  }
});

test("both languages, nothing cut at 320 px, and no accessibility faults", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 640 });
  for (const lang of ["it", "en"] as const) {
    if (lang === "en") await page.evaluate(() => document.querySelector<HTMLElement>(".language-control")!.click());
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    for (const name of [...MANUAL, ...STEPPED]) {
      const demo = await ready(page, name, lang);
      // The widest there is: the cards with the journeys and what may be behind them.
      if (name === "carte") for (const value of ["journeys", "open"]) await pick(demo, value);
      const out = await demo.evaluate((el) => [...el.querySelectorAll<HTMLElement>("*")].filter((inner) => !inner.closest(".sr-only, svg") && inner.getBoundingClientRect().width && inner.getBoundingClientRect().right > innerWidth + 1).map((inner) => inner.className || inner.tagName));
      expect(out, `${lang} ${name}`).toEqual([]);
      const tight = await demo.evaluate((el) => [...el.querySelectorAll<HTMLElement>(".card, .switch, .demo-choice label")].filter((inner) => inner.scrollWidth > inner.clientWidth + 1).map((inner) => inner.textContent));
      expect(tight, `${lang} ${name}: wider than its box`).toEqual([]);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const cut = await page.locator(`.body[data-locale="${lang}"] table`).evaluateAll((all) => all.filter((table) => table.scrollWidth > table.clientWidth + 1).map((table) => `${table.scrollWidth - table.clientWidth} px: ${table.querySelector("tr")!.textContent!.replace(/\s+/g, " ")}`));
    expect(cut, `${lang}: tables wider than the page`).toEqual([]);
    // From the top: a button cut by the edge of the view is measured too small.
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
