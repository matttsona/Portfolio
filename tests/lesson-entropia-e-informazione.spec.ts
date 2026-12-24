import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Entropia e informazione": what the reader does in it. Its numbers:
// tests/unit/lesson-entropia-e-informazione.test.ts.

const LESSON = "/learn/ai/fondamenti/entropia-e-informazione";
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
const STEPPED = ["frase"], MANUAL = ["scatole", "codice", "credenza", "indizi"];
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
  let demo = await ready(page, "scatole");
  await expect(say(demo)).toHaveText("Domande per arrivare ad A, B, C e D: 2, 2, 2, 2. In media ne servono 2.");
  await demo.locator("label", { hasText: "Una alla volta" }).click();
  await expect(say(demo)).toContainText("ne servono 2,25");
  await goal("less", () => demo.locator("label", { hasText: "Diverse" }).click());
  await expect(say(demo)).toHaveText("Domande per arrivare ad A, B, C e D: 1, 2, 3, 3. In media ne servono 1,75.");
  demo = await ready(page, "codice");
  await expect(say(demo)).toHaveText("Entropia: 1,75 bit. Con 4 casi tutti alla pari sarebbe 2.");
  await goal("most", () => page.locator('.body[data-locale="it"] input[data-param="counts"]').fill("3, 3, 3, 3"));
  await expect(say(demo)).toContainText("Entropia: 2 bit");
  demo = await ready(page, "frase");
  await expect(say(demo)).toContainText("12 simboli");
  for (let i = 0; i < 11; i++) await step(demo, "next").click();
  await expect(say(demo)).toContainText("La frase occupa 185 bit; con 4 bit per simbolo sarebbero 236.");
  demo = await ready(page, "credenza");
  await expect(say(demo)).toHaveText("Entropia incrociata 1 bit: 0,722 sono inevitabili, 0,278 vengono dalla credenza sbagliata.");
  await goal("none", () => slide(demo.getByRole("slider").nth(1), 20));
  await expect(say(demo)).toContainText("Entropia incrociata 0,722 bit");
  demo = await ready(page, "indizi");
  await goal("tell", () => demo.locator("label", { hasText: "call" }).click());
  await expect(say(demo)).toHaveText("«call» è in 190 spam e 137 messaggi buoni. Con la parola restano 0,981 bit, senza 0,389. In media ne toglie 0,0836.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["rare", "32", "5"], ["words", "3", "8"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["shrink", "long", "random"], ["never", "one", "infinite"], ["claim", "wrong", "absence"], ["code", "keep", "drop"], ["noise", "yes", "useful"]]) {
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
