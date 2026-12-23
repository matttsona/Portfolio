import { expect, test, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "L'albero decisionale", in the browser. Its algorithm and the numbers in its texts are checked in
// tests/unit/lesson-albero.test.ts.

const LESSON = "/learn/ai/machine-learning/albero-decisionale";
const MANUAL = ["a-mano", "gini", "logaritmo", "entropia"], STEPPED = ["domande", "crescita", "discesa", "codice", "profondita", "potatura", "instabile"];
const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, browserName }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && message.text().startsWith("Demo ") && errors.push(message.text()));
  if (browserName === "webkit") await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});
test.afterEach(({ page }) => expect(pageErrors.get(page), "No browser errors").toEqual([]));

type Lang = "it" | "en";
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);

async function open(page: Page) {
  await page.goto(LESSON);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
}
const openDetails = (page: Page) => page.locator("details[data-deepen]:visible").evaluateAll((all) => all.forEach((el) => ((el as HTMLDetailsElement).open = true)));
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
  await form.getByRole("button", { name: "Controlla" }).click();
  await expect(form.locator(`[data-verdict="${verdict}"]`)).toBeVisible();
  await expect(form.locator("[data-explain]")).toBeVisible();
}

test("every demo steps forward and back", async ({ page }) => {
  test.slow();
  await open(page);
  for (const name of STEPPED) {
    const demo = await ready(page, name), [there, back] = name === "codice" ? ["back", "next"] : ["next", "back"];
    const before = await say(demo).innerText();
    await step(demo, there).click();
    await expect(say(demo), name).not.toHaveText(before);
    await step(demo, back).click();
    await expect(say(demo), name).toHaveText(before);
  }
});

test("the exercises done in a demo, wrong and right", async ({ page }) => {
  await open(page);
  const first = await ready(page, "a-mano");
  await check(exercise(page, "best"), "wrong");
  await first.locator("label", { hasText: "donna?" }).click();
  await expect(say(first)).toContainText("= 3 su 12.");
  await check(exercise(page, "best"), "right");
  const pairs = await ready(page, "gini");
  await check(exercise(page, "ten"), "wrong");
  await slide(pairs.getByRole("slider").nth(0), 8);
  await slide(pairs.getByRole("slider").nth(1), 2);
  await expect(say(pairs)).toContainText("0,32");
  await check(exercise(page, "ten"), "right");
  const code = await ready(page, "codice");
  await check(exercise(page, "pure"), "wrong");
  await slide(code.getByRole("slider", { name: "Età" }), 60);
  await check(exercise(page, "pure"), "right");
});

test("the other exercises, wrong and right", async ({ page }) => {
  test.slow();
  await open(page);
  await openDetails(page);
  for (const [id, bad, good] of [["quarter", "0,5", "0,375"], ["gain", "0,375", "0,125"], ["log", "3", "4"]]) {
    const form = exercise(page, id);
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await form.locator("input[data-answer]").fill(answer);
      await check(form, verdict);
    }
  }
  for (const [id, options, right] of [
    ["useful", ["useless", "useful"], "useful"], ["mixed", ["stopped", "gini", "same"], "same"], ["boy", ["two", "three", "one"], "one"],
    ["depth", ["two", "nine", "four"], "four"], ["prune", ["keep", "cut"], "cut"], ["cause", ["cause", "future", "pattern"], "pattern"],
  ] as const) {
    const form = exercise(page, id);
    for (const option of options) {
      await form.locator(`label:has(input[value="${option}"])`).click();
      await check(form, option === right ? "right" : "wrong");
      if (option !== right) await expect(form.locator(`[data-why="${option}"]`)).toBeVisible();
    }
  }
});

test("both languages at 320 px: every demo opens, nothing cut, axe passes", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  for (const lang of ["it", "en"] as const) {
    if (lang === "en") await page.locator(".language-control").click();
    await expect(page.locator(`.chapter .body[data-locale="${lang}"]`).first()).toBeVisible();
    await openDetails(page);
    for (const name of [...MANUAL, ...STEPPED]) await ready(page, name, lang);
    const wide = await page.locator("[data-page-scroller]").evaluate((main) => {
      const edge = main.getBoundingClientRect().right;
      return [...main.querySelectorAll<HTMLElement>("*")].filter((el) => el.getClientRects().length && !el.closest("pre, table, [popover], .back-to-top") && el.getBoundingClientRect().right > edge + 1).map((el) => el.outerHTML.slice(0, 80));
    });
    expect(wide).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
    expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
  }
});
