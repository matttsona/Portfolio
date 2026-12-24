import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Probabilità di cui fidarsi: la calibrazione": what the reader does in it. Its numbers:
// tests/unit/lesson-calibrazione.test.ts.

const LESSON = "/learn/ai/fondamenti/calibrazione";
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
const STEPPED = ["affidabilita", "gradini"], MANUAL = ["fiducia", "platt", "prova"];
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
  let demo = await ready(page, "fiducia");
  await check(exercise(page, "cautious"), "right");
  await demo.locator("label", { hasText: "Oltre 99%" }).click();
  await expect(say(demo)).toHaveText("1560 messaggi. Il filtro promette 0,9 errori, e ne fa 11.");
  await expect(demo.locator(".made i")).toHaveCount(11);
  await check(exercise(page, "cautious"), "wrong");
  demo = await ready(page, "affidabilita");
  for (let i = 0; i < 4; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Totale intorno a −4,2: 8 spam su 75, cioè 10,7%. Il filtro dice 1,54%.");
  demo = await ready(page, "platt");
  await expect(say(demo)).toHaveText("Con a = 1 e b = 0 la perdita è 0,092. Con la curva del filtro era 0,092.");
  await goal("fits", async () => {
    await slide(demo.getByRole("slider", { name: "Pendenza" }), 0.6);
    await slide(demo.getByRole("slider", { name: "Spostamento" }), -0.1);
  });
  demo = await ready(page, "gradini");
  for (let i = 0; i < 12; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Gradini: 0%; 0%; 33%; 50%; 100%; 100%; 100%. Finito: ogni gradino è più alto del precedente, o uguale.");
  await goal("flat", () => page.locator('.body[data-locale="it"] input[data-param="spam"]').fill("1, 0, 0"));
  demo = await ready(page, "prova");
  await expect(say(demo)).toHaveText("1695 messaggi mai visti. Errori promessi 12, errori fatti 28.");
  await demo.locator("label", { hasText: "Con Platt" }).click();
  await expect(say(demo)).toHaveText("1695 messaggi mai visti. Errori promessi 33,2, errori fatti 29.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["promise", "24", "6"], ["brier", "0,7", "0,49"], ["threshold", "50", "75"], ["days", "80", "60"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["why", "few", "twice"], ["which", "test", "middle"], ["better", "errors", "honest"], ["useless", "good", "no"], ["weather", "wrong", "cannot"], ["shift", "keep", "redo"]]) {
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
