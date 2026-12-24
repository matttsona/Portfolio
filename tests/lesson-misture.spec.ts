import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Gruppi sfumati: misture di gaussiane ed EM": what the reader does in it. Its numbers: tests/unit/lesson-misture.test.ts.

const LESSON = "/learn/ai/machine-learning/misture-gaussiane";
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
const STEPPED = ["em", "codice"], MANUAL = ["campane", "chi", "forme", "quanti"];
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
  let demo = await ready(page, "campane");
  await expect(say(demo)).toContainText("Verosimiglianza media: −4,58.");
  await goal("good", async () => {
    await slide(demo.getByRole("slider", { name: "Media della prima" }), 191);
    await slide(demo.getByRole("slider", { name: "Media della seconda" }), 216);
    await slide(demo.getByRole("slider", { name: "Larghezza" }), 7);
  });
  demo = await ready(page, "chi");
  await goal("half", () => slide(demo.getByRole("slider"), 204));
  await expect(say(demo)).toContainText("prima campana (linea intera) 46%, seconda (tratteggiata) 54%");
  demo = await ready(page, "em");
  for (const [start, end] of [["Lontane", "Giro 13: non cambia quasi più niente. 60% dei pinguini, media 190,9"], ["Vicine", "Giro 43: non cambia quasi più niente. 60% dei pinguini, media 190,9"]]) {
    await demo.locator("label", { hasText: start }).click();
    while (await step(demo, "next").getAttribute("aria-disabled") !== "true") await step(demo, "next").click();
    await expect(say(demo)).toContainText(end);
  }
  demo = await ready(page, "forme");
  await demo.locator("label", { hasText: "Due campane" }).click();
  await expect(say(demo)).toHaveText("Nel gruppo giusto: 160 punti su 160.");
  await goal("fails", () => demo.locator("label", { hasText: "Anello" }).click());
  demo = await ready(page, "quanti");
  await goal("lowest", () => slide(demo.getByRole("slider"), 3));
  await expect(say(demo)).toContainText("BIC 1622,1. Nella specie più presente della loro campana: 325 pinguini su 342. Sicuri meno del 90%: 39.");
  demo = await ready(page, "codice");
  await page.locator('.body[data-locale="it"] input[data-param="rounds"]').fill("2");
  for (let i = 0; i < 3; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Giro 2, sposta. Peso 0,56, media 3,71, larghezza 1,46. Peso 0,44, media 9,9, larghezza 1,02.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["share", "50", "87,5"], ["numbers", "24", "23"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["drop", "normal", "bug"], ["local", "more", "starts"], ["soft", "kmeans", "mixture"], ["truth", "yes", "no"], ["outlier", "half", "sure"]]) {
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
