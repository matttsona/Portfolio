import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Frenare un modello: ridge e lasso": what the reader does in it. Its numbers: tests/unit/lesson-ridge-e-lasso.test.ts.

const LESSON = "/learn/ai/machine-learning/ridge-e-lasso";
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
const DEMOS = ["a-mano", "prezzo", "manopola", "zero", "cerchio", "codice", "sentieri", "scelte"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);
const slide = (demo: Locator, value: number) => demo.getByRole("slider").evaluate((el: HTMLInputElement, v) => {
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

test("more columns, then a brake on all nine", async ({ page }) => {
  const columns = await ready(page, "a-mano");
  await expect(say(columns)).toHaveText("Errore sui 10 giorni visti: 3,08. Sui 229 nuovi: 6,08. Peso più grande, senza segno: 10,6.");
  await slide(columns, 9);
  await expect(say(columns)).toHaveText("Errore sui 10 giorni visti: 0. Sui 229 nuovi: 5831. Peso più grande, senza segno: 483.355.");
  await expect(columns.locator(".weights")).toContainText("483.355");
  await goal(page, "least", () => slide(columns, 4));
  const knob = await ready(page, "manopola");
  await expect(say(knob)).toContainText("Freno 0.");
  await goal(page, "low", () => slide(knob, 9));
  await expect(say(knob)).toHaveText("Freno 2. Errore sui giorni visti: 3,55. Sui nuovi: 4,34. Peso più grande, senza segno: 6,46.");
});

test("one weight: the bottom moves, and with the absolute values it gets to zero", async ({ page }) => {
  const price = await ready(page, "prezzo");
  await expect(say(price)).toHaveText("Peso 8. Residui 33,2 più prezzo 5,2 × 8² = 332,8. Totale: 366.");
  await goal(page, "bottom", () => slide(price, 4));
  await expect(say(price)).toHaveText("Peso 4. Residui 116,4 più prezzo 5,2 × 4² = 83,2. Totale: 199,6.");
  await choose(price, "10,4");
  await check(exercise(page, "bottom"), "wrong");
  const zero = await ready(page, "zero");
  await slide(zero, 8);
  await expect(say(zero)).toHaveText("Freno 83,2. Il fondo è a w = 41,6 / (5,2 + 83,2) ≈ 0,47.");
  await goal(page, "zero", () => choose(zero, "Valori assoluti"));
  await expect(say(zero)).toHaveText("Freno 83,2, metà 41,6. La spinta è 41,6 e non supera 41,6: il fondo è a w = 0.");
  // With the keyboard, one notch back.
  await zero.getByRole("slider").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(say(zero)).toHaveText("Freno 72,8. Il fondo è a w = (41,6 − 36,4) / 5,2 = 1.");
});

test("the circle and the square", async ({ page }) => {
  const demo = await ready(page, "cerchio");
  await expect(say(demo)).toHaveText("Peso della temperatura: 3,7. Delle ore di pioggia: −1,52. Errore sui giorni visti: 6,36.");
  await goal(page, "out", () => choose(demo, "Valori assoluti"));
  await expect(say(demo)).toHaveText("Peso della temperatura: 4. Delle ore di pioggia: 0, la colonna è fuori. Errore sui giorni visti: 6,77.");
  await slide(demo, 5);
  await check(exercise(page, "out"), "wrong");
  await slide(demo, 0);
  await expect(say(demo)).toContainText("Peso della temperatura: 0.");
});

test("the code: forward, back, to the end, and with other brakes", async ({ page }) => {
  const demo = await ready(page, "codice"), field = (name: string) => page.locator(`.body[data-locale="it"] input[data-param="${name}"]`);
  const toEnd = async () => { for (let i = 0; i < 20 && await step(demo, "next").getAttribute("aria-disabled") !== "true"; i++) await step(demo, "next").click(); };
  if (await step(demo, "restart").getAttribute("aria-disabled") !== "true") await step(demo, "restart").click();
  const first = "Giro 1, temperatura massima. Spinta 244,49, metà del freno 50: peso 194,49 / 30 ≈ 6,48.";
  await expect(say(demo)).toHaveText(first);
  await step(demo, "next").click();
  await expect(say(demo)).toContainText("Giro 1, umidità.");
  await step(demo, "back").click();
  await expect(say(demo)).toHaveText(first);
  await toEnd();
  await expect(say(demo)).toHaveText("Giro 3, ore di pioggia. Spinta −81,54, metà del freno 50: peso −31,54 / 30 ≈ −1,05.");
  await goal(page, "alone", () => field("absolute").fill("450"));
  await toEnd();
  await expect(say(demo)).toContainText("la spinta non la supera, il peso è 0.");
  await field("absolute").fill("700");
  await expect(page.locator('.body[data-locale="it"]').getByText("In absolute serve un numero fra 0 e 600.")).toBeVisible();
});

test("fourteen weights: the lasso and its brake", async ({ page }) => {
  const demo = await ready(page, "sentieri");
  await expect(demo.locator("tr[data-zero]")).toHaveCount(1);
  await slide(demo, 7);
  await expect(say(demo)).toContainText("Freno 10. Colonne con un peso diverso da zero: 13 su 14.");
  await goal(page, "lasso", () => choose(demo, "Lasso"));
  await expect(say(demo)).toHaveText("Freno 10. Colonne con un peso diverso da zero: 8 su 14. Errore sui giorni visti: 3,04; su quelli messi da parte: 3,98.");
  await expect(demo.locator("tr[data-zero]")).toHaveCount(6);
  await slide(demo, 13);
  await expect(say(demo)).toContainText("diverso da zero: 0 su 14");
});

test("twenty draws of the lasso", async ({ page }) => {
  const demo = await ready(page, "scelte");
  await expect(say(demo)).toHaveText("Insiemi di colonne diversi in 20 estrazioni: 20. Colonne tenute tutte e 20 le volte: nessuna.");
  await choose(demo, "200");
  await expect(say(demo)).toHaveText("Insiemi di colonne diversi in 20 estrazioni: 10. Colonne tenute tutte e 20 le volte: temperatura massima, sole, ore di pioggia.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["brake", "20", "5"], ["threshold", "1", "-1"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, ...options] of [["units", "half", "more", "none"], ["winner", "ridge", "never", "no"], ["meaning", "useless", "cause", "enough"]]) {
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
    // The tables of the errors: whole, the last column too.
    const tables = page.locator(`.body[data-locale="${lang}"] table:not(.sheet *, .demo *)`);
    await expect(tables).toHaveCount(2);
    expect(await tables.evaluateAll((all) => all.map((table) => Math.max(0, table.scrollWidth - table.clientWidth, Math.ceil(table.getBoundingClientRect().right) - innerWidth))), lang).toEqual([0, 0]);
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
