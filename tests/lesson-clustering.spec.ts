import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Quattro clustering, gli stessi dati": what the reader does in it. Its numbers: tests/unit/lesson-clustering.test.ts.

const LESSON = "/learn/ai/machine-learning/quattro-clustering";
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
const STEPPED = ["codice"], MANUAL = ["punteggio", "griglia", "giudice", "stabilita"];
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
  let demo = await ready(page, "punteggio");
  await expect(say(demo)).toHaveText("Coppie: 45. D’accordo su 33, cioè 73%. Voto corretto: 0,35.");
  await goal("fooled", async () => {
    await slide(demo.getByRole("slider", { name: "Primo taglio" }), 9);
    await slide(demo.getByRole("slider", { name: "Secondo taglio" }), 2);
  });
  demo = await ready(page, "griglia");
  await goal("nobody", () => demo.locator("label", { hasText: "Anello" }).click());
  await expect(say(demo)).toHaveText("Voto corretto. K-means 0, Gerarchico −0,05, HDBSCAN 0,45, Campane −0,06.");
  await expect(demo.locator(".panels b")).toHaveText(["0", "−0,05", "0,45", "−0,06"]);
  demo = await ready(page, "giudice");
  await goal("biased", () => demo.locator("label", { hasText: "Strisce" }).click());
  await expect(say(demo)).toHaveText("Silhouette dei gruppi veri: 0,25. La più alta fra i metodi: K-means, 0,52, con voto corretto 0.");
  demo = await ready(page, "stabilita");
  await goal("stuck", () => demo.locator("label", { hasText: "Niente" }).click());
  await expect(say(demo)).toContainText("K-means 0,92 e 0,");
  demo = await ready(page, "codice");
  await page.locator('.body[data-locale="it"] input[data-param="b"]').fill("5, 5, 5, 7, 7, 7");
  for (let i = 0; i < 15; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Coppie 15: insieme in tutti e due 6, in a 6, in b 6. Per caso ne aspetti 2,4. Voto corretto: 1.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["chance", "3", "1,2"], ["memory", "5", "40"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["names", "zero", "one"], ["table", "mixture", "match"], ["judge", "kmeans", "use"], ["stable", "true", "robust"], ["stars", "kmeans", "hdbscan"], ["tuned", "fair", "leak"], ["scale", "k", "scale"]]) {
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
