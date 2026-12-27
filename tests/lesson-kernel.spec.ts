import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Il trucco del kernel": what the reader does in it. Its numbers: tests/unit/lesson-kernel.test.ts.

const LESSON = "/learn/ai/machine-learning/kernel";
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
const DEMOS = ["a-mano", "anello", "due-strade", "serie", "condizione", "somma", "manopole"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);
const slide = (demo: Locator, value: number, which = 0) => demo.getByRole("slider").nth(which).evaluate((el: HTMLInputElement, v) => {
  el.value = String(v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}, value);
const choose = (demo: Locator, name: string) => demo.locator(".demo-choice label", { hasText: name }).click();
async function ready(page: Page, name: string, lang: Lang = "it"): Promise<Locator> {
  const demo = page.locator(`.body[data-locale="${lang}"] [data-demo$="/${name}"]`);
  await expect(async () => {
    await demo.scrollIntoViewIfNeeded();
    await expect(demo).toHaveAttribute("data-ready", "", { timeout: 1000 });
  }).toPass();
  return demo;
}
async function check(form: Locator, verdict: "right" | "wrong") {
  await form.getByRole("button", { name: /Controlla|Check/ }).click();
  await expect(form.locator(`[data-verdict="${verdict}"]`)).toBeVisible();
  await expect(form.locator("[data-explain]")).toBeVisible();
}
async function goal(page: Page, id: string, act: () => Promise<unknown>) {
  await check(exercise(page, id), "wrong");
  await act();
  await check(exercise(page, id), "right");
}

test("by hand: a straight line that cuts twice", async ({ page }) => {
  const demo = await ready(page, "a-mano");
  await expect(say(demo)).toHaveText("Un taglio solo, a 3,87 litri. 6 sbagli sulle 12 piante.");
  await goal(page, "apart", async () => {
    await slide(demo, 7.5);
    await slide(demo, -10, 1);
  });
  await expect(say(demo)).toHaveText("Due tagli, a 1,73 e 5,77 litri. Nessuno sbaglio sulle 12 piante.");
  await slide(demo, -20, 1);
  await expect(say(demo)).toContainText("La riga non taglia mai la curva.");
});

test("the ring: a point down here moves up there", async ({ page }) => {
  const demo = await ready(page, "anello");
  await expect(say(demo)).toHaveText("Quaggiù (1,5; −1,8), lassù (2,25; 3,24). I due quadrati insieme fanno 5,49: sopra 2,25, fuori.");
  await goal(page, "land", async () => {
    await slide(demo, -2);
    await slide(demo, 1, 1);
  });
  // By hand, on the drawing: to its centre.
  await demo.locator("canvas").first().click();
  await expect(say(demo)).toContainText("sotto 2,25, dentro");
  await check(exercise(page, "land"), "wrong");
});

test("the two calculations: step by step, and with other cases", async ({ page }) => {
  const demo = await ready(page, "due-strade"), field = (name: string) => page.locator(`.body[data-locale="it"] input[data-param="${name}"]`);
  if (await step(demo, "restart").getAttribute("aria-disabled") !== "true") await step(demo, "restart").click();
  await expect(say(demo)).toHaveText("Lassù, dopo una colonna: 1. Quaggiù: (5 + 1)² = 36.");
  for (let i = 0; i < 5; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Lassù, dopo 6 colonne: 36. Quaggiù: (5 + 1)² = 36. Lo stesso numero.");
  await step(demo, "back").click();
  await expect(say(demo)).toHaveText("Lassù, dopo 5 colonne: 24. Quaggiù: (5 + 1)² = 36.");
  await goal(page, "zero", () => field("z").fill("1, -1"));
  await field("z").fill("9, 1");
  await expect(page.locator('.body[data-locale="it"]').getByText("In z servono due numeri fra −5 e 5, separati da una virgola.")).toBeVisible();
});

test("the bell made of columns, and a likeness that is no kernel", async ({ page }) => {
  const bell = await ready(page, "serie");
  await expect(say(bell)).toHaveText("Con la prima colonna sola lo scarto più grande, nel disegno, è 0,982.");
  // With the keyboard, one column more.
  await bell.getByRole("slider").focus();
  await page.keyboard.press("ArrowRight");
  await expect(say(bell)).toContainText("Con le prime 2 colonne");
  await slide(bell, 13);
  await expect(say(bell)).toContainText("è 0,009.");
  const three = await ready(page, "condizione");
  await expect(say(three)).toHaveText("Lunghezza al quadrato: 7. Può esistere.");
  await goal(page, "below", () => slide(three, -1, 1));
  await expect(say(three)).toHaveText("Lunghezza al quadrato: −1. Sotto zero: non può esistere.");
  await choose(three, "campana");
  await expect(say(three)).toContainText("Può esistere.");
  await check(exercise(page, "below"), "wrong");
});

test("the sum of bells, and the two knobs", async ({ page }) => {
  const sum = await ready(page, "somma");
  await expect(say(sum)).toHaveText("γ = 1: 9 campane, uno sbaglio sulle 13 piante. «Cresciuta» da 2 a 5,5 litri.");
  await slide(sum, 0);
  await expect(say(sum)).toContainText("Risponde «secca» dappertutto.");
  await slide(sum, 8);
  await expect(say(sum)).toContainText("nessuno sbaglio sulle 13 piante. «Cresciuta» in 6 tratti separati.");
  await goal(page, "clean", () => slide(sum, 6));
  const knobs = await ready(page, "manopole");
  await expect(say(knobs)).toHaveText("γ = 0,01, C = 1: la reggono 86 pinguini. Sbagli: 39 sui visti, 40 su quelli messi da parte.");
  await goal(page, "chosen", async () => {
    await choose(knobs, "100");
    await slide(knobs, 3);
  });
  await expect(say(knobs)).toHaveText("γ = 0,3, C = 100: la reggono 35 pinguini. Sbagli: 11 sui visti, 14 su quelli messi da parte.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["columns", "9", "10"], ["width", "0,5", "1"], ["table", "3", "9"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, ...options] of [["winner", "always", "never", "depends"], ["memory", "raise", "price", "lower"], ["many", "svc", "line", "few"]]) {
    for (const option of options) {
      await exercise(page, id).locator(`label:has(input[value="${option}"])`).click();
      await check(exercise(page, id), option === options.at(-1) ? "right" : "wrong");
    }
  }
});

test("on a phone, what changes, its sentence and the controls are seen together", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  for (const name of DEMOS) {
    const demo = await ready(page, name);
    if (name === "a-mano") await slide(demo, 7.5);
    if (name === "somma") await slide(demo, 8);
    const tall = await demo.evaluate((el) => {
      const box = (part: string) => el.querySelector(`[data-demo-${part}]`)!.getBoundingClientRect(), bar = el.querySelector("[data-step-bar]");
      return box("say").bottom - box("stage").top + (bar?.getBoundingClientRect().height ?? 0);
    });
    expect(tall, name).toBeLessThanOrEqual(612);
  }
});

test("both languages, nothing cut at 320 px, and no accessibility faults", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 640 });
  for (const lang of ["it", "en"] as const) {
    if (lang === "en") await page.evaluate(() => document.querySelector<HTMLElement>(".language-control")!.click());
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    for (const name of DEMOS) {
      const demo = await ready(page, name, lang);
      const out = await demo.evaluate((el) => {
        const edge = el.querySelector(".stage")!.getBoundingClientRect().right;
        return [...el.querySelectorAll<HTMLElement>("*")].filter((inner) => !inner.closest(".sr-only, svg") && inner.getBoundingClientRect().width && inner.getBoundingClientRect().right > edge + 1).map((inner) => inner.className || inner.tagName);
      });
      expect(out, `${lang} ${name}`).toEqual([]);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // The three tables: whole, the last column too. The formulas too.
    const tables = page.locator(`.body[data-locale="${lang}"] table:not(.sheet *, .demo *)`);
    await expect(tables).toHaveCount(3);
    expect(await tables.evaluateAll((all) => all.map((table) => Math.max(0, table.scrollWidth - table.clientWidth, Math.ceil(table.getBoundingClientRect().right) - innerWidth))), lang).toEqual([0, 0, 0]);
    const formulas = await page.locator(`.body[data-locale="${lang}"] math[display="block"]`).evaluateAll((all) => all.map((math) => { const parent = math.parentElement!; return parent.scrollWidth - parent.clientWidth; }));
    expect(formulas, lang).toEqual([0, 0, 0]);
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
