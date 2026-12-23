import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Fatti e regole": what the reader does in it. Its engine is checked in tests/unit/lesson-regole.test.ts.

const LESSON = "/learn/ai/ai-simbolica/fatti-e-regole";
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
const STEPPED = ["domande", "unificazione", "albero", "ordine", "programma", "pinguini"], MANUAL = ["a-mano", "segni"];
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

test("the demos to try by hand, and the exercises that ask for them", async ({ page }) => {
  test.slow();
  const goal = async (id: string, act: () => Promise<unknown>) => {
    await check(exercise(page, id), "wrong");
    await act();
    await check(exercise(page, id), "right");
  };
  let demo = await ready(page, "a-mano");
  const sentence = (n: number) => demo.locator(".sentences button").nth(n - 1);
  await goal("into", async () => {
    for (const n of [3, 4]) await sentence(n).click();
  });
  await expect(say(demo)).toHaveText("Hai scelto 2 frasi: 3, 4.");
  await goal("sea", async () => {
    await demo.locator("label", { hasText: "L’acqua del Brembo" }).click();
    for (const n of [4, 1, 5]) await sentence(n).click();
  });
  demo = await ready(page, "ordine");
  await goal("silent", async () => {
    await demo.locator("label", { hasText: "Ricorsiva" }).click();
    await demo.locator("label", { hasText: "arriva" }).click();
  });
  demo = await ready(page, "segni");
  await goal("to-sea", async () => {
    for (const [i, place] of ["ticino", "po", "adriatico"].entries()) await demo.locator("select").nth(i).selectOption(place);
  });
  await expect(say(demo)).toContainText("la regola conclude arriva(ticino, adriatico)");

  demo = await ready(page, "programma");
  const program = demo.locator("textarea"), question = demo.locator("input"), result = demo.locator(".result");
  await expect(result).toHaveText("Risposte: X = po; X = brembo; X = serio; X = adda; X = ticino");
  const start = await program.inputValue();
  await goal("oglio", () => program.fill(`${start}\nsfocia(oglio, po).`));
  await question.fill("arriva(oglio, adriatico)");
  await step(demo, "restart").click();
  for (let i = 0; i < 40 && !/true/.test(await result.innerText()); i++) await step(demo, "next").click();
  await expect(result).toHaveText("Risposte: true");
  // What cannot be read is told with its line, and the last good program stays.
  await program.fill(`${start}\nsfocia(oglio, po)`);
  await expect(demo.locator(".rule-problem")).toHaveText("Riga 9: manca il punto alla fine.");
  await expect(result).toHaveText("Risposte: true");
  await goal("meets", () => program.fill(`${start}\nincontra(X, Y) :- sfocia(X, Z), sfocia(Y, Z), X \\= Y.`));
  await expect(demo.locator(".rule-problem")).toBeEmpty();
});

test("the other exercises, wrong and right", async ({ page }) => {
  test.slow();
  for (const [id, bad, good] of [["how-many", "3", "2"], ["closed", "2", "4"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["write", "capital", "good"], ["ask", "from", "to"], ["clash", "both", "same"], ["itself", "all", "none"], ["aloud", "chain", "same"], ["two-steps", "one", "two"], ["swap", "nothing", "order"], ["advice", "far", "near"], ["false", "world", "proof"], ["ostrich", "no", "yes"], ["silence", "false", "nothing"], ["both", "adelie", "both"], ["job", "hand", "discount"]]) {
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
