import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Distribuzioni, media e varianza": what the reader does in it. Its numbers:
// tests/unit/lesson-distribuzioni.test.ts.

const LESSON = "/learn/ai/fondamenti/distribuzioni";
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
const STEPPED = ["medie"], MANUAL = ["prezzi", "forme", "codice", "campana"];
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
  let demo = await ready(page, "prezzi");
  await expect(say(demo)).toHaveText("Sotto 50 sterline ci sono 1066 passeggeri, sopra 240. Le distanze dalla linea, sommate: 36867 sotto, 15017 sopra.");
  await goal("half", () => slide(demo.getByRole("slider"), 14));
  await goal("balance", () => slide(demo.getByRole("slider"), 33));
  demo = await ready(page, "forme");
  await expect(say(demo)).toHaveText("52 colonne larghe 10 sterline. Nella più alta cadono 491 valori su 1308, il 38%.");
  await demo.locator("label", { hasText: "Pinne" }).click();
  await slide(demo.getByRole("slider"), 1);
  await expect(say(demo)).toHaveText("42 colonne larghe 1 mm. Nella più alta cadono 19 valori su 151, il 13%.");
  await demo.locator("label", { hasText: "Dado" }).click();
  await expect(demo.locator(".demo-slider")).toBeHidden();
  await expect(say(demo)).toHaveText("600 lanci di un dado, uno per colonna ogni faccia. La più alta ne ha 114, la più bassa 89.");
  demo = await ready(page, "codice");
  await goal("wider", () => page.locator('.body[data-locale="it"] input[data-param="values"]').fill("0, 0, 10, 10"));
  await expect(say(demo)).toHaveText("Media 5, mediana 5. Varianza 25, deviazione standard 5.");
  demo = await ready(page, "campana");
  await goal("most", () => slide(demo.getByRole("slider"), 2));
  await expect(say(demo)).toHaveText("Da 176,9 a 203: 95,4% dei valori veri. La campana ne prevede 95,4%.");
  await slide(demo.getByRole("slider"), 1);
  await demo.locator("label", { hasText: "Prezzi" }).click();
  await expect(say(demo)).toHaveText("Da −18,4 a 85: 92,4% dei valori veri. La campana ne prevede 68,3%.");
  demo = await ready(page, "medie");
  await expect(say(demo)).toContainText("Un gruppo di 16: prezzo medio");
  for (let i = 0; i < 8; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("2000 gruppi di 16. Le loro medie hanno deviazione standard 12,7; la regola dice 12,9.");
  await goal("narrow", () => slide(demo.getByRole("slider"), 4));
  await expect(say(demo)).toHaveText("2000 gruppi di 256. Le loro medie hanno deviazione standard 3,2; la regola dice 3,2.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["middle", "5", "4"], ["z", "13", "2"], ["accuracy", "3", "1,5"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["answer", "mean", "median"], ["peaks", "one", "groups"], ["better", "yes", "unsure"], ["wait", "mean", "median"], ["bigger", "bell", "shape"]]) {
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
