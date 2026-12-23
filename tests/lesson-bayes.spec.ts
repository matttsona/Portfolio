import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Probabilità e teorema di Bayes": what the reader does in it. Its numbers: tests/unit/lesson-bayes.test.ts.

const LESSON = "/learn/ai/fondamenti/probabilita-e-bayes";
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
const STEPPED = ["sorteggio", "bayes", "due"], MANUAL = ["parola", "domande", "codice"];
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
  let demo = await ready(page, "parola");
  await goal("idle", () => demo.locator("label", { hasText: /^you$/ }).click());
  await expect(say(demo)).toHaveText("Con «you» ci sono 1591 messaggi: 242 spam e 1349 buoni. Gli spam sono 242 su 1591, il 15,2%.");
  demo = await ready(page, "sorteggio");
  await goal("third", () => slide(demo.getByRole("slider"), 12));
  demo = await ready(page, "domande");
  await expect(demo.locator(".fraction")).toHaveText("174 / 233 = 74,7%");
  await demo.locator("label", { hasText: "È spam: ha la parola?" }).click();
  await expect(demo.locator(".fraction")).toHaveText("174 / 747 = 23,3%");
  demo = await ready(page, "bayes");
  for (let i = 0; i < 3; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Hai letto «free»: restano 4,66 + 11,98 ≈ 16,64 messaggi. Quelli di spam sono 4,66 / 16,64, cioè 28%.");
  await goal("even", () => slide(demo.getByRole("slider"), 5));
  demo = await ready(page, "due");
  for (let i = 0; i < 2; i++) await step(demo, "next").click();
  await expect(demo.locator(".figures")).toHaveText("Contando i messaggi veri con tutte e due le parole: 60 spam su 72, cioè 83,3%.");
  await expect(demo.locator(".bars b").last()).toHaveText("96,6%");
  demo = await ready(page, "codice");
  await goal("still", async () => {
    await page.locator('.body[data-locale="it"] input[data-param="ifGood"]').fill("0.233");
    await expect(say(demo)).toContainText("da 2% a 2%");
  });
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["share", "15", "13,4"], ["half", "20", "50"], ["fresh", "40", "75"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["swap", "same", "no"], ["useless", "up", "same"], ["alarm", "sure", "nine"], ["pair", "rain", "coins"], ["zero", "sure", "no"], ["overlap", "right", "high"]]) {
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
