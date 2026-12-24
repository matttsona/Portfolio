import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Quattro classificatori, gli stessi messaggi di spam": what the reader does in it. Its numbers: tests/unit/lesson-classificatori.test.ts.

const LESSON = "/learn/ai/machine-learning/quattro-classificatori";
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
const STEPPED = ["codice"], MANUAL = ["sorteggi", "coppie", "errori", "costo"];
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
  let demo = await ready(page, "sorteggi");
  await expect(say(demo)).toContainText("Meno di tutti: Foresta.");
  await goal("bayes", () => slide(demo.getByRole("slider"), 2));
  await expect(say(demo)).toContainText("Finora in testa, anche alla pari: Naive Bayes 1, Foresta 1.");
  demo = await ready(page, "coppie");
  await expect(say(demo)).toContainText("Logistica fa in media 1,3 errori in più di Naive Bayes.");
  const second = demo.getByRole("group", { name: "Il secondo" });
  await goal("always", () => second.locator("label", { hasText: "KNN" }).click());
  await second.locator("label", { hasText: "Naive Bayes" }).click();
  await expect(say(demo)).toHaveText("È lo stesso metodo: nessuna differenza.");
  demo = await ready(page, "errori");
  await expect(demo.locator(".answers li")).toHaveCount(4);
  await goal("all", () => slide(demo.getByRole("slider"), 35));
  await expect(demo.locator(".message")).toContainText("for your");
  await expect(demo.locator(".answers .wrong")).toHaveCount(4);
  demo = await ready(page, "costo");
  await goal("knn", () => slide(demo.getByRole("slider"), 6));
  await expect(demo.locator("output")).toHaveText("50");
  await expect(say(demo)).toContainText("si blocca da 98% in su. Costa meno KNN, 66,25");
  demo = await ready(page, "codice");
  await page.locator('.body[data-locale="it"] input[data-param="draws"]').fill("5");
  for (let i = 0; i < 6; i++) await step(demo, "next").click();
  await expect(say(demo)).toContainText("La media, 1,6, è più grande.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["mean", "8", "1,6"], ["threshold", "75", "80"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["one", "forest", "little"], ["paired", "fast", "same"], ["fix", "fifth", "columns"], ["sure", "shy", "bold"], ["phone", "knn", "logistic"], ["leak", "fair", "leak"], ["report", "equal", "honest"]]) {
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
