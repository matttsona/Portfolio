import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Bias e varianza": what the reader does in it. Its numbers: tests/unit/lesson-bias.test.ts.

const LESSON = "/learn/ai/fondamenti/bias-e-varianza";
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
const STEPPED = ["ora", "manopola"], MANUAL = ["giornate", "dati", "codice"];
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
  const last = async (demo: Locator, count: number) => {
    for (let i = 1; i < count; i++) await step(demo, "next").click();
  };
  let demo = await ready(page, "giornate");
  await expect(say(demo)).toHaveText("4 intervalli, giornata 1. In media le risposte sono lontane 1,4 gradi dalla temperatura vera.");
  await slide(demo.getByRole("slider", { name: "Intervalli" }), 0);
  await demo.locator("label", { hasText: "Di tutte e 20" }).click();
  await expect(say(demo)).toHaveText("1 intervallo, giornata 1. In media le risposte sono lontane 3,8 gradi dalla temperatura vera.");
  demo = await ready(page, "ora");
  await last(demo, 20);
  await expect(say(demo)).toContainText("Bias −3,21, varianza 0,1. Bias al quadrato più varianza: 10,3 + 0,1 = 10,4.");
  await goal("least", () => slide(demo.getByRole("slider"), 4));
  demo = await ready(page, "manopola");
  await expect(demo.getByText("errore di addestramento", { exact: true })).toBeHidden();
  await last(demo, 9);
  await demo.locator("label", { hasText: "Anche l’addestramento" }).click();
  await expect(demo.getByText("errore di addestramento", { exact: true })).toBeVisible();
  await expect(say(demo)).toHaveText("48 intervalli. Bias al quadrato 0, varianza 4, rumore 4: in tutto 8. Sulle misure già viste: 0.");
  demo = await ready(page, "dati");
  await goal("moved", () => slide(demo.getByRole("slider"), 2));
  await expect(say(demo)).toHaveText("240 misure, 5 ogni mezz’ora. L’errore più basso è 4,48, con 24 intervalli: bias al quadrato 0,08, varianza 0,4, rumore 4.");
  demo = await ready(page, "codice");
  await goal("scattered", () => page.locator('.body[data-locale="it"] input[data-param="truth"]').fill("18"));
  await expect(say(demo)).toHaveText("Media 18, bias 0. Bias al quadrato 0, varianza 2: insieme 2, come la media dei quadrati degli errori.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["sum", "1", "13"], ["left", "5", "3"], ["four", "2", "0,5"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["which", "luck", "average"], ["bottom", "zero", "sum"], ["symptom", "data", "complex"], ["clock", "variance", "bias"], ["polls", "both", "variance"], ["memory", "good", "noise"]]) {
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
