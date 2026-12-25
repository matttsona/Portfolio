import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Nessun metodo vince sempre": what the reader does in it. Its numbers:
// tests/unit/lesson-nessun-metodo-vince-sempre.test.ts.

const LESSON = "/learn/ai/fondamenti/nessun-metodo-vince-sempre";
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
const STEPPED = ["a-mano", "metodi"], MANUAL = ["pesi", "pinguini", "quadri", "gira", "codice"];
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
  let demo = await ready(page, "a-mano");
  for (let i = 0; i < 8; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("I mondi sono finiti: 0 giuste in uno, 1 in tre, 2 in tre, 3 in uno. In media 1,5.");
  await demo.locator("label", { hasText: "velenoso" }).nth(1).click();
  await expect(say(demo)).toContainText("In media 1,5.");
  demo = await ready(page, "metodi");
  for (let i = 0; i < 4; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Mondo 4 di 8. Totale finora: il più simile 9, una soglia 7, la più comune 7, al contrario 3.");
  for (let i = 0; i < 4; i++) await step(demo, "next").click();
  await expect(say(demo)).toContainText("tutti a 12 su 24");
  demo = await ready(page, "pesi");
  await expect(say(demo)).toContainText("ogni metodo ne indovina in media 1,5");
  await slide(demo.getByRole("slider"), 1);
  await expect(say(demo)).toContainText("In testa: il più simile, 2,34 su 3.");
  await goal("reverse", () => slide(demo.getByRole("slider"), -1));
  await expect(say(demo)).toContainText("In testa: il contrario, 2,6 su 3.");
  demo = await ready(page, "pinguini");
  await expect(say(demo)).toContainText("il più simile ne indovina 99,6, una soglia 98,6");
  await goal("lose", () => slide(demo.getByRole("slider"), 5));
  await expect(say(demo)).toContainText("La moneta decide per 5 pinguini su 100.");
  demo = await ready(page, "quadri");
  await expect(say(demo)).toHaveText("Su 100 punti nuovi vince la logistica, con 99,3 giusti. La validazione incrociata, che vede solo i 200 punti, sceglie la logistica.");
  await goal("bells", () => demo.locator("label", { hasText: "Due nuvole" }).click());
  await expect(say(demo)).toContainText("vince il Naive Bayes, con 85,1 giusti");
  demo = await ready(page, "gira");
  await goal("overtake", () => slide(demo.getByRole("slider"), 10));
  await expect(say(demo)).toHaveText("Dati girati di 10°. Su 100 punti nuovi l’albero ne indovina 88,1, i vicini 89,2.");
  demo = await ready(page, "codice");
  await expect(say(demo)).toHaveText("3 casi mai visti, 8 mondi possibili. In media ne indovini 1,5.");
  await goal("four", () => page.locator('.body[data-locale="it"] input[data-param="answers"]').fill("1, 0, 0, 1, 1, 0, 1, 0"));
  await expect(say(demo)).toHaveText("8 casi mai visti, 256 mondi possibili. In media ne indovini 4.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["weights", "15", "1,5"], ["questions", "24", "12"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["friend", "me", "same"], ["oven", "more", "cut"], ["colleague", "around", "one"], ["house", "raw", "few"]]) {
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
