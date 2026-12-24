import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Gruppi fitti: DBSCAN e HDBSCAN": what the reader does in it. Its numbers: tests/unit/lesson-dbscan.test.ts.

const LESSON = "/learn/ai/machine-learning/dbscan";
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
const STEPPED = ["cresce", "codice"], MANUAL = ["compagnia", "forme", "terremoti", "raggi"];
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
  let demo = await ready(page, "compagnia");
  await expect(say(demo)).toHaveText("Nel cerchio del punto 3 i punti sono 7, lui compreso. Almeno 4: è un punto centrale.");
  await goal("border", () => slide(demo.getByRole("slider", { name: "Punto" }), 9));
  demo = await ready(page, "cresce");
  for (let i = 0; i < 20; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Finito. I gruppi sono 2, i punti isolati 5.");
  demo = await ready(page, "forme");
  const radius = demo.getByRole("slider", { name: "Raggio" });
  await goal("ring", async () => {
    await demo.locator("label", { hasText: "Anello" }).click();
    await slide(radius, 1.5);
  });
  await goal("noisy", async () => {
    await demo.locator("label", { hasText: "Con disturbo" }).click();
    await slide(radius, 0.9);
  });
  await expect(say(demo)).toHaveText("Gruppi: 2, i più grandi di 84, 83 punti. Isolati: 18.");
  demo = await ready(page, "terremoti");
  await goal("chain", () => slide(demo.getByRole("slider"), 40));
  await demo.locator("label", { hasText: "HDBSCAN" }).click();
  await expect(say(demo)).toContainText("Gruppi: 21. Terremoti isolati: 404 su 1363.");
  demo = await ready(page, "raggi");
  await expect(say(demo)).toContainText("I due gruppi fitti sono uno solo.");
  await goal("apart", () => slide(demo.getByRole("slider"), 0.8));
  await demo.locator("label", { hasText: "HDBSCAN" }).click();
  await expect(say(demo)).toHaveText("I due gruppi fitti sono separati. Quello rado: pezzi 1, punti isolati 5 su 40.");
  demo = await ready(page, "codice");
  await page.locator('.body[data-locale="it"] input[data-param="radius"]').fill("5");
  for (let i = 0; i < 8; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Gruppi: [1; 2; 2,6; 3; 8; 8,5; 9]. Isolati: 20.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["count", "3", "4"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["stop", "k", "border"], ["tune", "bigger", "smaller"], ["degrees", "same", "squash"], ["hdb", "nothing", "size"], ["new", "none", "core"], ["when", "wide", "taxi"]]) {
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
