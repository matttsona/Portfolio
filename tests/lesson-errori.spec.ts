import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "I tipi di errore": what the reader does in it. Its numbers are checked in tests/unit/lesson-errori.test.ts.

const LESSON = "/learn/ai/fondamenti/tipi-di-errore";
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
const STEPPED = ["caselle", "curva", "costi", "codice"], MANUAL = ["a-mano", "misure", "f1", "rara", "roc"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);
async function ready(page: Page, name: string, lang: Lang = "it"): Promise<Locator> {
  const demo = page.locator(`.body[data-locale="${lang}"] [data-demo$="/${name}"]`);
  if (name === "roc") await demo.evaluate((el) => (el.closest("details")!.open = true));
  await expect(async () => {
    await demo.scrollIntoViewIfNeeded();
    await expect(demo).toHaveAttribute("data-ready", "", { timeout: 1000 });
  }).toPass();
  return demo;
}
/** Sets a slider as a drag of its handle does. */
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
  const demo = await ready(page, "caselle"), cell = (n: number) => demo.locator(".matrix tbody td").nth(n);
  for (let i = 0; i < 11; i++) await step(demo, "next").click();
  for (const [i, n] of [7, 2, 1, 2].entries()) {
    await expect(cell(i).locator("b")).toHaveText(String(n));
    await expect(cell(i).locator(".chip")).toHaveCount(n);
  }
});

test("the demos to try by hand, and the exercises that ask for them", async ({ page }) => {
  test.slow();
  const goal = async (id: string, act: () => Promise<unknown>) => {
    await check(exercise(page, id), "wrong");
    await act();
    await check(exercise(page, id), "right");
  };
  let demo = await ready(page, "a-mano");
  await expect(say(demo)).toHaveText("Risponde no a tutti: 266 risposte giuste su 304 e 38 sbagliate. Gli sfuggono 38 pazienti su 38.");
  await goal("same", async () => {
    await slide(demo.getByRole("slider"), 38);
    await expect(say(demo)).toHaveText("Linea a 38: 27 errori su 304. Donatori a cui risponde sì: 21. Pazienti a cui risponde no: 6 su 38.");
  });
  demo = await ready(page, "caselle");
  await goal("none", () => slide(demo.getByRole("slider"), 35));
  demo = await ready(page, "misure");
  await expect(demo.locator(".fraction")).toHaveText("(23 + 262) / (23 + 262 + 4 + 15) = 285 / 304 = 93,8%");
  await demo.locator("label", { hasText: "Precisione" }).click();
  await expect(demo.locator(".fraction")).toHaveText("23 / (23 + 4) = 23 / 27 = 85,2%");
  await goal("all", () => slide(demo.getByRole("slider"), 16));
  await expect(say(demo)).toContainText("12,9%");
  demo = await ready(page, "curva");
  await demo.locator("label", { hasText: "I due errori" }).click();
  await expect(demo.locator(".people-key").first()).toContainText("falsi allarmi");
  demo = await ready(page, "costi");
  await expect(say(demo)).toHaveText("Finito. Soglia scelta: 31. Sfuggiti 1 × 10 + falsi allarmi 51 × 1 = 61.");
  await expect(demo.locator(".figures")).toContainText("sfuggiti 2 × 10 + falsi allarmi 58 × 1 = 78");
  await goal("high", async () => {
    await slide(demo.getByRole("slider").first(), 1);
    await slide(demo.getByRole("slider").last(), 20);
    await expect(say(demo)).toContainText("Soglia scelta: 61");
  });
  demo = await ready(page, "f1");
  await goal("half", () => slide(demo.getByRole("slider").last(), 34));
  demo = await ready(page, "rara");
  await goal("few", () => slide(demo.getByRole("slider"), 10));
  await expect(say(demo)).toContainText("precisione 9,3%");
  demo = await ready(page, "roc");
  await slide(demo.getByRole("slider"), 31);
  await expect(say(demo)).toContainText("trova 36 pazienti su 38");
  demo = await ready(page, "codice");
  await expect(say(demo)).toContainText("Soglia scelta: 32");
  await page.locator('.body[data-locale="it"] input[data-param="missed"]').fill("1");
  await expect(say(demo)).toContainText("Soglia scelta: 43");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["never", "12,5", "87,5"], ["recall", "80", "40"], ["precision", "60", "75"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["which", "same", "low"], ["name", "fp", "fn"], ["smoke", "fn", "fp"], ["who", "patient", "donor"], ["measure", "accuracy", "precision"], ["raise", "precision", "recall"], ["cost", "b", "a"], ["base", "ninety", "eight"], ["luggage", "accuracy", "recall"], ["claim", "yes", "no"]]) {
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
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
