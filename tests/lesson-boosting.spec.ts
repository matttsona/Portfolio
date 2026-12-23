import { expect, test, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Gradient boosting", in the browser. Its algorithm and the numbers in its texts are checked in
// tests/unit/lesson-boosting.test.ts.

const LESSON = "/learn/ai/machine-learning/gradient-boosting";
const MANUAL = ["a-mano", "prova"], STEPPED = ["giri", "vera", "quota", "codice", "colonne"], ENDED = ["codice", "colonne"];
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
const pick = (demo: Locator, group: string, text: string) => demo.getByRole("group", { name: group }).locator("label", { hasText: new RegExp(`^${text}$`) }).click();
async function check(form: Locator, verdict: "right" | "wrong") {
  await form.getByRole("button", { name: "Controlla" }).click();
  await expect(form.locator(`[data-verdict="${verdict}"]`)).toBeVisible();
  await expect(form.locator("[data-explain]")).toBeVisible();
}

test("every demo steps forward and back", async ({ page }) => {
  test.slow();
  await open(page);
  for (const name of STEPPED) {
    const demo = await ready(page, name), [there, back] = ENDED.includes(name) ? ["back", "next"] : ["next", "back"];
    if (name === "colonne") await expect(say(demo)).toContainText("Da 50 alberi non scende più");
    const before = await say(demo).innerText();
    await step(demo, there).click();
    await expect(say(demo), name).not.toHaveText(before);
    await step(demo, back).click();
    await expect(say(demo), name).toHaveText(before);
  }
  const last = await ready(page, "prova");
  await expect(say(last)).toContainText("Retta: MAE 3,43, RMSE 4,18");
  await pick(last, "Modello", "Boosting");
  await expect(say(last)).toContainText("Boosting: MAE 1,65, RMSE 2,32");
});

test("the exercises done in a demo, wrong and right", async ({ page }) => {
  test.slow();
  await open(page);
  const hand = await ready(page, "a-mano");
  await check(exercise(page, "first"), "wrong");
  await pick(hand, "Taglio, in gradi", "1");
  await expect(say(hand)).toContainText("una somma dei quadrati di 110");
  await check(exercise(page, "first"), "right");
  const code = await ready(page, "codice");
  await expect(say(code)).toHaveText("Alberi: 3. Somma dei quadrati sui sei giorni: 74.");
  await check(exercise(page, "memory"), "wrong");
  await slide(code.getByRole("slider", { name: "Alberi" }), 10);
  await slide(code.getByRole("slider", { name: "Domande in fila" }), 2);
  await check(exercise(page, "memory"), "right");
  const columns = await ready(page, "colonne");
  await check(exercise(page, "settings"), "wrong");
  await pick(columns, "Domande in fila", "4");
  await pick(columns, "Quota", "0,1");
  await expect(say(columns)).toContainText("Il più basso finora è 2,14, con 94 alberi");
  await expect(columns.locator("td[data-now]")).toHaveText("2,14");
  await check(exercise(page, "settings"), "right");
});

test("the other exercises, wrong and right", async ({ page }) => {
  test.slow();
  await open(page);
  for (const [id, bad, good] of [["target", "27", "3,5"], ["add", "14", "18,2"], ["patience", "8", "4"]]) {
    const form = exercise(page, id);
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await form.locator("input[data-answer]").fill(answer);
      await check(form, verdict);
    }
  }
  for (const [id, options, right] of [
    ["forest", ["same", "stop", "learn"], "learn"], ["sign", ["same", "slower", "away"], "away"],
    ["beyond", ["grows", "zero", "same"], "same"], ["tool", ["photos", "rule", "clients"], "clients"],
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
    // The table of the rounds at its fullest. (The two languages share the steps.)
    const rounds = await ready(page, "giri", lang);
    if (lang === "it") for (let i = 0; i < 9; i++) await step(rounds, "next").click();
    await expect(step(rounds, "next")).toBeDisabled();
    expect(await page.locator(`.body[data-locale="${lang}"] table`).evaluateAll((all) => all.map((table) => [table, table.parentElement!]).filter((pair) => pair.some((el) => el.scrollWidth > el.clientWidth + 1)).map(([table]) => table.textContent!.slice(0, 60)))).toEqual([]);
    const wide = await page.locator("[data-page-scroller]").evaluate((main) => {
      const edge = main.getBoundingClientRect().right;
      return [...main.querySelectorAll<HTMLElement>("*")].filter((el) => el.getClientRects().length && !el.closest("pre, table, [popover], .back-to-top") && el.getBoundingClientRect().right > edge + 1).map((el) => el.outerHTML.slice(0, 80));
    });
    expect(wide).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
    expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
  }
});
