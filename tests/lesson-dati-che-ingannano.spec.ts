import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Dati che ingannano": what the reader does in it. Its numbers:
// tests/unit/lesson-dati-che-ingannano.test.ts.

const LESSON = "/learn/ai/fondamenti/dati-che-ingannano";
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
const STEPPED = ["rumore"], MANUAL = ["sondaggio", "schede", "aerei", "facolta", "colonne"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);
async function ready(page: Page, name: string, lang: Lang = "it"): Promise<Locator> {
  const demo = page.locator(`.body[data-locale="${lang}"] [data-demo$="/${name}"]`);
  await expect(async () => {
    await demo.scrollIntoViewIfNeeded();
    await expect(demo).toHaveAttribute("data-ready", "", { timeout: 1000 });
  }).toPass();
  return demo;
}
const slide = (slider: Locator, value: number) => slider.evaluate((el: HTMLInputElement, v) => {
  el.value = String(v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}, value);
async function check(form: Locator, verdict: "right" | "wrong") {
  await form.getByRole("button", { name: /Controlla|Check/ }).click();
  await expect(form.locator(`[data-verdict="${verdict}"]`)).toBeVisible();
  await expect(form.locator("[data-explain]")).toBeVisible();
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

test("the demos, and the exercises that ask for them", async ({ page }) => {
  test.slow();
  const goal = async (id: string, act: () => Promise<unknown>) => {
    await check(exercise(page, id), "wrong");
    await act();
    await check(exercise(page, id), "right");
  };
  const pick = (demo: Locator, text: string) => demo.locator("label", { has: demo.page().getByText(text, { exact: true }) }).click();
  let demo = await ready(page, "sondaggio");
  await expect(say(demo)).toHaveText("Bias 0 punti, rumore 9,9. L’errore tipico di un sondaggio così è di 9,9 punti.");
  await pick(demo, "Chi ha il telefono");
  await slide(demo.getByRole("slider"), 4);
  await expect(say(demo)).toHaveText("Bias −15 punti, rumore 0,6. L’errore tipico di un sondaggio così è di 15 punti.");
  await pick(demo, "Tutti");
  await goal("least", () => slide(demo.getByRole("slider"), 2));
  demo = await ready(page, "schede");
  await expect(say(demo)).toHaveText("Torna il 24% delle schede, e il 61% è per Roosevelt.");
  await slide(demo.getByRole("slider").nth(0), 41);
  await expect(say(demo)).toContainText("È il risultato della rivista.");
  await slide(demo.getByRole("slider").nth(0), 61);
  for (const [i, value] of [15, 35].entries()) await slide(demo.getByRole("slider").nth(i + 1), value);
  await expect(say(demo)).toContainText("È a un punto dal risultato della rivista.");
  await slide(demo.getByRole("slider").nth(1), 24);
  await goal("answers", async () => {
    for (const [i, value] of [61, 16, 36].entries()) await slide(demo.getByRole("slider").nth(i), value);
  });
  await expect(say(demo)).toHaveText("Torna il 24% delle schede, e il 41% è per Roosevelt. È il risultato della rivista.");
  demo = await ready(page, "aerei");
  await expect(say(demo)).toHaveText("Tornano 137 aerei su 200.");
  await expect(demo.locator("tbody tr").first()).toHaveText(/Motori\s*16%\s*11%\s*\?/);
  await pick(demo, "Di tutti");
  await expect(demo.locator("tbody tr").first()).toHaveText(/Motori\s*16%\s*11%\s*16%/);
  await pick(demo, "Ali");
  await goal("armour", () => pick(demo, "Motori"));
  await expect(say(demo)).toHaveText("Tornano 167 aerei su 200. La corazza ne salva 30.");
  demo = await ready(page, "facolta");
  await expect(say(demo)).toHaveText("In tutto è ammesso il 44,5% degli uomini e il 30,4% delle donne. Le donne sembrano sfavorite.");
  await slide(demo.getByRole("slider"), 66);
  await goal("ahead", () => slide(demo.getByRole("slider"), 67));
  await expect(say(demo)).toContainText("il 44,6% delle donne. Ora sono avanti le donne.");
  demo = await ready(page, "colonne");
  await expect(say(demo)).toHaveText("Le colonne già scritte sono porto, classe e sesso. Insieme danno 1048 risposte giuste su 1309: 80,1%.");
  await pick(demo, "Naufragio");
  await expect(say(demo)).toContainText("1277 risposte giuste su 1309: 97,6%");
  demo = await ready(page, "rumore");
  await expect(say(demo)).toContainText("Errori su 10 righe");
  for (let i = 0; i < 4; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Errori su 50 righe: 3 con le colonne scelte prima, 26 scegliendole dentro ogni giro. Alla fine 6% contro 52%. Con etichette tirate a sorte ci si aspetta il 50%.");
  await goal("same", () => page.locator('.body[data-locale="it"] input[data-param="columns"]').fill("20"));
  await expect(say(demo)).toContainText("24 con le colonne scelte prima, 24 scegliendole");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["five", "7", "5"], ["mean", "50", "35"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["split", "useless", "effect"], ["column", "fever", "drug"], ["app", "many", "left"], ["scans", "rows", "person"], ["power", "cause", "after"]]) {
    for (const [option, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator(`label:has(input[value="${option}"])`).click();
      await check(exercise(page, id), verdict);
    }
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
      const out = await demo.evaluate((el) => [...el.querySelectorAll<HTMLElement>("*")].filter((inner) => !inner.closest(".sr-only, svg") && inner.getBoundingClientRect().width && inner.getBoundingClientRect().right > innerWidth + 1).map((inner) => inner.className || inner.tagName));
      expect(out, `${lang} ${name}`).toEqual([]);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await page.locator(`.body[data-locale="${lang}"] table`).evaluateAll((all) => all.filter((table) => [table, table.parentElement!].some((el) => el.scrollWidth > el.clientWidth + 1)).map((table) => table.querySelector("th")!.textContent)), `${lang}: a table wider than the screen`).toEqual([]);
    // (A button cut by the edge of the view would be measured too small.)
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
