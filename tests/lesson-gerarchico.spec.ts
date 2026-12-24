import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Il clustering gerarchico": what the reader does in it. Its numbers: tests/unit/lesson-gerarchico.test.ts.

const LESSON = "/learn/ai/machine-learning/clustering-gerarchico";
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
const STEPPED = ["unioni", "codice"], MANUAL = ["taglio", "legami", "pinguini", "lingue"];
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
  let demo = await ready(page, "unioni");
  for (let i = 0; i < 11; i++) await step(demo, "next").click();
  await expect(say(demo)).toContainText("distanza 34,7. Resta un gruppo solo.");
  demo = await ready(page, "taglio");
  await goal("three", () => slide(demo.getByRole("slider"), 10));
  await expect(say(demo)).toHaveText("Taglio a 10. I gruppi sono 3, di 5, 4, 3 pinguini.");
  demo = await ready(page, "legami");
  const rule = demo.getByRole("group", { name: "Distanza fra gruppi" });
  await goal("strips", () => rule.locator("label", { hasText: "Più vicini" }).click());
  await demo.locator("label", { hasText: "Ponte" }).click();
  await expect(say(demo)).toContainText("di 146 e 1 punti");
  demo = await ready(page, "pinguini");
  await goal("species", () => slide(demo.getByRole("slider"), 3));
  await demo.locator("label", { hasText: "Più vicini" }).click();
  await expect(say(demo)).toContainText("Gruppo 3: 0 Adelia, 1 antartici, 0 papua");
  demo = await ready(page, "lingue");
  await goal("families", () => slide(demo.getByRole("slider"), 0.7));
  await expect(say(demo)).toContainText("Da sole: Ungherese.");
  await demo.locator("label", { hasText: "Più lontani" }).click();
  await slide(demo.getByRole("slider"), 0.92);
  await expect(say(demo)).toContainText("I gruppi sono 2.");
  demo = await ready(page, "codice");
  await page.locator('.body[data-locale="it"] input[data-param="values"]').fill("1, 2, 10");
  for (let i = 0; i < 2; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("I due gruppi più vicini sono [10] e [1; 2]. Distanza 8,5.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["average", "4", "5,5"], ["edit", "2", "0,4"], ["pairs", "144", "66"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["read", "order", "bracket"], ["more", "again", "lower"], ["chain", "nearest", "ward"], ["greedy", "move", "stay"], ["two", "yes", "gap"], ["choose", "big", "species"]]) {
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
