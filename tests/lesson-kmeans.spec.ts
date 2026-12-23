import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Trovare i gruppi" (k-means): what the reader does in it. Its numbers are checked in
// tests/unit/lesson-kmeans.test.ts.

const LESSON = "/learn/ai/machine-learning/k-means";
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
const STEPPED = ["passi", "codice", "vero", "partenze", "sorteggi"], MANUAL = ["a-mano", "simboli", "scala", "forme", "lontano", "quanti"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const button = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);
async function ready(page: Page, name: string, lang: Lang = "it"): Promise<Locator> {
  const demo = page.locator(`.body[data-locale="${lang}"] [data-demo$="/${name}"]`);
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
    if (await button(demo, "restart").getAttribute("aria-disabled") !== "true") await button(demo, "restart").click();
    const first = await say(demo).innerText();
    await button(demo, "next").click();
    await expect(say(demo), name).not.toHaveText(first);
    await button(demo, "back").click();
    await expect(say(demo), name).toHaveText(first);
  }
  const demo = await ready(page, "passi");
  await button(demo, "next").click();
  await expect(say(demo)).toHaveText("Pinguino (187; 36). Dal centro 1: (187 − 228)² + (36 − 51)² = 1906. Dal centro 2: (187 − 230)² + (36 − 52)² = 2105. Va nel gruppo 1.");
  for (let i = 0; i < 12; i++) await button(demo, "next").click();
  await expect(say(demo)).toHaveText("Il centro 1 va alla media del suo gruppo. Pinna: 2046 / 10 = 204,6. Becco: 427 / 10 = 42,7. Ora il totale è 2710,5.");
  await demo.locator("label", { hasText: "Lontani" }).click();
  await expect(demo.locator("[data-step-count]")).toContainText("1");
});

test("the exercises that ask for a demo", async ({ page }) => {
  test.slow();
  const goal = async (id: string, act: () => Promise<unknown>) => {
    await check(exercise(page, id), "wrong");
    await act();
    await check(exercise(page, id), "right");
  };
  const sliders = async (name: string, values: number[]) => {
    const demo = await ready(page, name);
    for (const [i, value] of values.entries()) await slide(demo.getByRole("slider").nth(i), value);
  };
  await goal("low", () => sliders("a-mano", [190, 37, 222, 50]));
  await expect(say(await ready(page, "a-mano"))).toHaveText("Il centro 1 ha 5 pinguini, il centro 2 ne ha 7. Il totale dei quadrati è 426.");
  await ready(page, "codice");
  const list = (name: string) => page.locator(`.body[data-locale="it"] input[data-param="${name}"]`);
  await goal("three", async () => {
    await list("startFlipper").fill("228, 230, 187");
    await list("startBill").fill("51, 52, 36");
  });
  await expect(say(await ready(page, "codice"))).toContainText("Totale 145,42");
  await expect(say(await ready(page, "partenze"))).toContainText("Totale 371,83");
  await goal("best", () => sliders("partenze", [187, 36, 217, 46, 230, 52]));
  await goal("alone", () => sliders("lontano", [320]));
  await expect(say(await ready(page, "lontano"))).toContainText("un centro tutto per sé, a (320; 52)");

  let demo = await ready(page, "scala");
  await demo.locator("label", { hasText: "In cm" }).click();
  await expect(say(demo)).toContainText("28 pinguini su 342 cambiano gruppo");
  demo = await ready(page, "vero");
  while (await button(demo, "next").getAttribute("aria-disabled") !== "true") await button(demo, "next").click();
  await expect(say(demo)).toContainText("Totale 157,82");
  await expect(demo.locator("table")).toBeHidden();
  await demo.locator("label", { hasText: "Specie" }).click();
  await expect(demo.locator("table")).toContainText("146");
  demo = await ready(page, "sorteggi");
  await expect(say(demo)).toContainText("Totale 89,77");
  await demo.locator("label", { hasText: "k-means++" }).click();
  await expect(say(demo)).toContainText("Totale 28,64");
  demo = await ready(page, "forme");
  await demo.locator("label", { hasText: "K-means" }).click();
  await expect(say(demo)).toContainText("più basso di 946,62");
  demo = await ready(page, "quanti");
  await expect(say(demo)).toHaveText("Con k = 3 il totale è 157,82, il 23,1% di quello con un gruppo solo. La silhouette media è 0,522.");
  await demo.locator("label", { hasText: "A caso" }).click();
  await expect(say(demo)).toContainText("0,405");
  demo = await ready(page, "simboli");
  await expect(say(demo)).toHaveText("i = 3: p è (195; 36) e g = 1. Il centro c di quel gruppo è (190; 37): ‖p − c‖² = 5² + 1² = 26. In quel gruppo n = 5. T = 426.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["distance", "9", "41"], ["chance", "15", "75"], ["score", "6", "0,75"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["which", "spam", "songs"], ["rise", "normal", "bug"], ["scale", "age", "spend"], ["howmany", "three", "none"], ["bug", "add", "divide"], ["claim", "proof", "asked"]]) {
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
