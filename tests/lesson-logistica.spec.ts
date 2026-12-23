import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "La regressione logistica": what the reader does in it. Its numbers: tests/unit/lesson-logistica.test.ts.

const LESSON = "/learn/ai/machine-learning/regressione-logistica";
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
const STEPPED = ["discesa", "parole", "codice"], MANUAL = ["a-mano", "retta", "costo", "copie", "freno"];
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
  const slider = (demo: Locator, name: string) => demo.getByRole("slider", { name });
  let demo = await ready(page, "a-mano");
  await goal("close", async () => {
    await slide(slider(demo, "Punto a metà"), 5);
    await slide(slider(demo, "Ripidità"), 0.8);
  });
  demo = await ready(page, "retta");
  await goal("over", () => slide(demo.getByRole("slider"), 21));
  await demo.locator("label", { hasText: "curva a S" }).click();
  await check(exercise(page, "over"), "wrong");
  demo = await ready(page, "costo");
  await goal("dear", async () => {
    await demo.locator("label", { hasText: "buono" }).click();
    await slide(demo.getByRole("slider"), 96);
  });
  demo = await ready(page, "discesa");
  await goal("up", () => slide(demo.getByRole("slider"), 25));
  demo = await ready(page, "copie");
  await expect(say(demo)).toContainText("Con una copia Naive Bayes dice 58,1%");
  await goal("sure", () => slide(demo.getByRole("slider"), 3));
  await expect(say(demo)).toContainText("la regressione logistica sempre 58,1%");
  demo = await ready(page, "freno");
  await goal("best", () => slide(demo.getByRole("slider"), 5));
  await expect(say(demo)).toContainText("α = 0,3");
  demo = await ready(page, "codice");
  await step(demo, "next").click();
  const before = await say(demo).innerText();
  await page.locator('.body[data-locale="it"] input[data-param="y"]').fill("0, 0, 0, 0, 1, 1, 1, 1");
  await expect(say(demo)).not.toHaveText(before);
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["halfway", "4", "8"], ["eight", "80", "88,9"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["bold", "a", "b"], ["zero", "good", "over"], ["why", "steps", "info"], ["question", "price", "return"], ["length", "more", "no"], ["threshold", "lower", "raise"]]) {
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
