import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "La massima verosimiglianza": what the reader does in it. Its numbers:
// tests/unit/lesson-massima-verosimiglianza.test.ts.

const LESSON = "/learn/ai/fondamenti/massima-verosimiglianza";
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
const STEPPED = ["prodotto"], MANUAL = ["manopola", "codice", "cima", "campana", "pochi"];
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
  let demo = await ready(page, "manopola");
  await expect(say(demo)).toHaveText("Con 50% questi dieci lanci, in quest’ordine, uscirebbero 9,8 volte su 10 000.");
  await goal("top", () => slide(demo.getByRole("slider"), 70));
  await expect(say(demo)).toContainText("22,2 volte");
  demo = await ready(page, "prodotto");
  await expect(say(demo)).toHaveText("2 lanci. Prodotto: 0,49. Somma dei logaritmi: −0,71.");
  for (let i = 0; i < 4; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("1000 lanci. Prodotto: zero virgola, 265 zeri, poi la prima cifra. Somma dei logaritmi: −611.");
  for (let i = 0; i < 2; i++) await step(demo, "next").click();
  await expect(say(demo)).toContainText("il computer non riesce più a scriverlo");
  demo = await ready(page, "codice");
  await expect(say(demo)).toHaveText("7 volte su, in 10 lanci. La cima è a 70%, con log-verosimiglianza −6,11.");
  const field = page.locator('.body[data-locale="it"] input[data-param="tosses"]');
  await field.fill("1, 0.5, 0");
  await expect(say(demo)).toContainText("in 10 lanci");
  await goal("quarter", () => field.fill("1, 0, 0, 0"));
  demo = await ready(page, "cima");
  await expect(say(demo)).toHaveText("7 volte su, in 10 lanci. Sono plausibili i valori da 39% a 92%: 52 punti.");
  await goal("narrow", () => slide(demo.getByRole("slider"), 3));
  await expect(say(demo)).toContainText("da 66% a 73%: 7 punti");
  demo = await ready(page, "campana");
  await goal("bell", async () => {
    await slide(demo.getByRole("slider").nth(0), 190);
    await slide(demo.getByRole("slider").nth(1), 6.5);
  });
  await expect(say(demo)).toHaveText("Campana con centro 190 e larghezza 6,5. Log-verosimiglianza media: −3,294.");
  demo = await ready(page, "pochi");
  await goal("less", () => slide(demo.getByRole("slider"), 3));
  await expect(say(demo)).toHaveText("3 volte su, in 3 lanci veri: da soli dicono 100%. Con 3 su e 3 giù immaginari: 66,7%.");
  await demo.locator("label", { hasText: "300" }).click();
  await expect(say(demo)).toContainText("69,6%");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["half", "-6,11", "-6,93"], ["word", "0", "4,5"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["meaning", "chance", "tosses"], ["squares", "zero", "bell"], ["compare", "b", "test"], ["family", "true", "least"], ["copies", "same", "sure"]]) {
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
