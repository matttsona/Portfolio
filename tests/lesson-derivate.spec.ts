import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Derivate e gradienti": what the reader does in it. Its numbers: tests/unit/lesson-derivate.test.ts.

const LESSON = "/learn/ai/fondamenti/derivate-e-gradienti";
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
const STEPPED = ["stringi"], MANUAL = ["sentiero", "mappa", "direzione", "catena"];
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
  let demo = await ready(page, "sentiero");
  await expect(say(demo)).toHaveText("Km 1, altezza 1160 m. Pendenza 9%: si sale.");
  await goal("valley", () => slide(demo.getByRole("slider"), 4));
  await expect(say(demo)).toHaveText("Km 4, altezza 1160 m. Pendenza 0%: qui è piano.");
  demo = await ready(page, "stringi");
  await expect(say(demo)).toHaveText("Avanti di 1 km: si sale di 40 m. Pendenza misurata: 40 metri ogni km, cioè il 4%.");
  for (let i = 0; i < 4; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Avanti di 1 m: si sale di 0,09 m. Pendenza misurata: 89,94 metri ogni km, cioè il 8,99%. Il conto esatto dà 90.");
  await page.locator('.body[data-locale="it"] input[data-param="start"]').fill("3");
  await expect(say(demo)).toHaveText("Avanti di 1 m: si scende di 0,03 m. Pendenza misurata: −30 metri ogni km, cioè il −3%. Il conto esatto dà −30.");
  demo = await ready(page, "mappa");
  await expect(say(demo)).toHaveText("Altezza 1330 m. Pendenza verso est −4%, verso nord −6%. Lungo la freccia si sale del 7,2%.");
  await goal("pass", async () => {
    await demo.locator("label", { hasText: "Sella" }).click();
    for (const name of ["Verso est", "Verso nord"]) await slide(demo.getByRole("slider", { name }), 0);
  });
  await expect(say(demo)).toHaveText("Altezza 1200 m. Pendenza verso est 0%, verso nord 0%. Il gradiente è zero: qui è piano in ogni direzione.");
  demo = await ready(page, "direzione");
  await goal("level", () => slide(demo.getByRole("slider"), 135));
  await expect(say(demo)).toHaveText("Direzione 135°: non si sale e non si scende.");
  demo = await ready(page, "catena");
  await goal("warmest", () => slide(demo.getByRole("slider"), 3));
  await expect(demo.locator(".chain dd")).toHaveText(["−30 m", "× (−0,0065) °C", "= 0,195 °C"]);
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["sign", "45", "9"], ["square", "25", "10"], ["rule", "16", "14"], ["north", "6", "-6"], ["gears", "5", "6"], ["many", "2", "1000001"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["shorter", "zero", "near"], ["signs", "up", "down"], ["flat", "best", "still"], ["speed", "time", "speed"]]) {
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
