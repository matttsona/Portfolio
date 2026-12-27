import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "XGBoost, LightGBM e CatBoost": what the reader does in it. Its numbers: tests/unit/lesson-xgboost-lightgbm-catboost.test.ts.

const LESSON = "/learn/ai/machine-learning/xgboost-lightgbm-catboost";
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
const DEMOS = ["a-mano", "prezzo", "crescita", "ordine", "fuga", "gara"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const pick = (demo: Locator, text: string) => demo.locator(".demo-choice label", { hasText: new RegExp(`^${text}$`) }).click();
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);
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
async function goal(page: Page, id: string, act: () => Promise<unknown>) {
  await check(exercise(page, id), "wrong");
  await act();
  await check(exercise(page, id), "right");
}

const slider = (demo: Locator, name: string) => demo.locator(".demo-slider", { hasText: name }).locator("input");

test("the twelve flats: six intervals find the cut of all eleven, four do not", async ({ page }) => {
  const demo = await ready(page, "a-mano"), groups = slider(demo, "Intervalli");
  await expect(say(demo)).toHaveText("2 intervalli: 1 taglio da provare, a 71 m². Guadagno 108.");
  await goal(page, "fewest", async () => {
    await groups.fill("4");
    await expect(say(demo)).toHaveText("12 intervalli, uno per casa: 11 tagli, cioè tutti. Il migliore è a 98 m², con guadagno 153,6.");
    await check(exercise(page, "fewest"), "wrong");
    await groups.fill("2");
    await expect(say(demo)).toHaveText("4 intervalli: 3 tagli da provare. Il migliore è a 86 m², con guadagno 113,8.");
    await expect(demo.locator(".count-table tbody tr")).toHaveCount(4);
    await groups.fill("3");
    await expect(say(demo)).toHaveText("6 intervalli: 5 tagli da provare. Il migliore è a 98 m², con guadagno 153,6.");
  });
});

test("the price halves the large leaf at ten", async ({ page }) => {
  const demo = await ready(page, "prezzo"), price = slider(demo, "Prezzo");
  await expect(say(demo)).toHaveText("Prezzo 0. Foglia da 2 case: 16 / (2 + 0) = 8. Foglia da 10 case: −16 / (10 + 0) = −1,6. Il taglio guadagna 153,6.");
  await goal(page, "half", async () => {
    await price.fill("10");
    await expect(say(demo)).toHaveText("Prezzo 10. Foglia da 2 case: 16 / (2 + 10) ≈ 1,33. Foglia da 10 case: −16 / (10 + 10) = −0,8. Il taglio guadagna 34,1.");
  });
});

test("a tree grown in three ways", async ({ page }) => {
  const demo = await ready(page, "crescita"), rows = demo.locator(".count-table tbody tr");
  await expect(say(demo)).toHaveText("Una foglia sola, con 2000 case. Se risponde la media, l’errore è 712 $.");
  for (let i = 0; i < 4; i++) await step(demo, "next").click();
  await expect(say(demo)).toContainText("l’errore scende da 545 a 537 $.");
  await expect(rows).toHaveCount(4);
  await pick(demo, "Foglia");
  for (let i = 0; i < 4; i++) await step(demo, "next").click();
  await expect(say(demo)).toContainText("l’errore scende da 545 a 527 $.");
  await pick(demo, "Uguale");
  for (let i = 0; i < 3; i++) await step(demo, "next").click();
  await expect(step(demo, "next")).toHaveAttribute("aria-disabled", "true");
  await expect(say(demo)).toContainText("a tutto il livello. Le foglie sono 8, l’errore scende da 547 a 525 $.");
});

test("a city becomes a number: from all the rows, or from those before", async ({ page }) => {
  const demo = await ready(page, "ordine"), next = step(demo, "next");
  await expect(say(demo)).toHaveText("Riga 1, Dallas: (11 + 14 + 9 + 12 + 14) / 5 = 12.");
  await next.click();
  await expect(say(demo)).toHaveText("Riga 2, Brooklyn: (30 + 14) / 2 = 22.");
  await pick(demo, "Solo prima");
  await expect(say(demo)).toHaveText("Riga 1, Dallas: prima non c’è nessuna casa di questa città. Resta la media, 14.");
  for (let i = 0; i < 2; i++) await next.click();
  await expect(say(demo)).toHaveText("Riga 3, Dallas: (11 + 14) / 2 = 12,5.");
  for (let i = 0; i < 3; i++) await next.click();
  await expect(demo.locator(".count-table tbody td:last-child")).toHaveText(["14", "14", "12,5", "14", "13", "12"]);
});

test("the leak: the four trials, here in the browser", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "fuga"), cells = demo.locator(".count-table tbody td");
  const learned = () => expect(say(demo)).toHaveText(/^Dopo 150 alberi/, { timeout: 60_000 });
  await learned();
  await pick(demo, "Solo prima");
  await learned();
  await pick(demo, "Rimescolate");
  await learned();
  await pick(demo, "Tutte");
  await learned();
  await expect(cells).toHaveText(["325", "409", "221", "428", "347", "427", "315", "445"]);
});

test("the race: the draws one by one, and a draw won by another", async ({ page }) => {
  const demo = await ready(page, "gara"), draw = slider(demo, "Sorteggio");
  await expect(say(demo)).toHaveText(/^Tutti i sorteggi\. /);
  await expect(demo.locator(".count-table tbody tr")).toHaveCount(5);
  await goal(page, "upset", async () => {
    await draw.fill("4");
    await expect(say(demo)).toHaveText(/^Sorteggio 4: CatBoost 379, /);
  });
  await pick(demo, "Centrale");
  await pick(demo, "Scelte");
  await draw.fill("0");
  await expect(say(demo)).toHaveText("Tutti i sorteggi. Mediane: CatBoost 3,19, poi il nostro 3,23. Nei sorteggi CatBoost batte il nostro 17 volte su 20.");
  await expect(demo.locator(".count-table tbody tr").nth(4)).toHaveText(/3,23.*2,88 – 3,53/);
});

test("the other exercises, wrong and right", async ({ page }) => {
  test.slow();
  // (A demo takes its height when it opens: a click on what is below it could miss.)
  for (const name of DEMOS) await ready(page, name);
  for (const [id, bad, good] of [["subtract", "210", "30"], ["deep", "3", "7"], ["weight", "4", "8"], ["seventh", "12", "13"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["side", "left", "right"], ["which", "library", "write"]]) {
    for (const [option, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator(`label:has(input[value="${option}"])`).click();
      await check(exercise(page, id), verdict);
    }
  }
});

test("on a phone the drawing, the controls and the sentence fit in the screen together", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const fits = async (demo: Locator, name: string) => {
    const tall = await demo.evaluate((el) => {
      const say = el.querySelector("[data-demo-say]")!, words = document.createRange();
      words.selectNodeContents(say);
      return Math.round(words.getBoundingClientRect().bottom - el.querySelector("[data-demo-stage]")!.getBoundingClientRect().top + (el.querySelector<HTMLElement>("[data-step-bar]")?.offsetHeight ?? 0));
    });
    expect(tall, name).toBeLessThanOrEqual(612);
  };
  for (const name of DEMOS) await fits(await ready(page, name), name);
  const tables = page.locator('.body[data-locale="it"] table:not(.demo *)');
  expect(await tables.evaluateAll((all) => all.map((table) => table.scrollWidth - table.clientWidth))).toEqual(Array(9).fill(0));
  // With their longest sentences.
  const grown = await ready(page, "crescita");
  await pick(grown, "Foglia");
  for (let i = 0; i < 7; i++) await step(grown, "next").click();
  await fits(grown, "crescita, Per foglia");
  const race = await ready(page, "gara");
  await slider(race, "Sorteggio").fill("12");
  await fits(race, "gara, 12");
});

test("both languages, nothing cut at 320 px, and no accessibility faults", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 640 });
  for (const lang of ["it", "en"] as const) {
    if (lang === "en") await page.evaluate(() => document.querySelector<HTMLElement>(".language-control")!.click());
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    for (const name of DEMOS) {
      const demo = await ready(page, name, lang);
      const out = await demo.evaluate((el) => {
        const edge = el.querySelector(".stage")!.getBoundingClientRect().right;
        return [...el.querySelectorAll<HTMLElement>("*")].filter((inner) => !inner.closest(".sr-only, svg") && inner.getBoundingClientRect().width && inner.getBoundingClientRect().right > edge + 1).map((inner) => inner.className || inner.tagName);
      });
      expect(out, `${lang} ${name}`).toEqual([]);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // The tables of the text are whole too: nobody has to guess that they scroll.
    const tables = page.locator(`.body[data-locale="${lang}"] table:not(.demo *)`);
    expect(await tables.evaluateAll((all) => all.map((table) => table.scrollWidth - table.clientWidth)), lang).toEqual(Array(9).fill(0));
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
