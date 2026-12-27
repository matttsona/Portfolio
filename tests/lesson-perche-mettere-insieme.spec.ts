import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Perché mettere insieme i modelli funziona": what the reader does in it. Its numbers: tests/unit/lesson-perche-mettere-insieme.test.ts.

const LESSON = "/learn/ai/machine-learning/perche-mettere-insieme";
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
const DEMOS = ["a-mano", "errori", "somiglianza", "coppie", "due-modi", "voti", "pesi", "codice"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);
const slide = (demo: Locator, value: number, at = 0) => demo.getByRole("slider").nth(at).evaluate((el: HTMLInputElement, v) => {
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

test("three answers: one beats the average, then nothing to gain", async ({ page }) => {
  const demo = await ready(page, "a-mano");
  await expect(say(demo)).toHaveText("Media: 23. Il suo errore al quadrato: 1. In media, quello dei tre: 5,67. Disaccordo: 4,67.");
  await goal(page, "beaten", () => slide(demo, 24));
  await expect(say(demo)).toHaveText("Media: 23,67. Il suo errore al quadrato: 0,11. In media, quello dei tre: 4,33. Disaccordo: 4,22.");
  await goal(page, "agreed", async () => {
    for (const at of [0, 1, 2]) await slide(demo, 22, at);
  });
  await expect(say(demo)).toHaveText("Media: 22. Il suo errore al quadrato: 4. In media, quello dei tre: 4. Disaccordo: 0.");
  await expect(demo.locator("tbody tr")).toHaveText(["retta−24", "vicini−24", "albero−24", "media−24"]);
  // Three right answers have nothing to gain either, but there the average is not wrong.
  for (const at of [0, 1, 2]) await slide(demo, 24, at);
  await check(exercise(page, "agreed"), "wrong");
});

test("two models: the errors day by day, the floor, the pairs", async ({ page }) => {
  const errors = await ready(page, "errori");
  await expect(say(errors)).toHaveText("Errori dalla stessa parte in 88 giorni su 152. Somiglianza: 0,32. Errore tipico, retta: 4,19; albero: 3,64; media dei due: 3,16.");
  await choose(errors, "foresta + boosting");
  await expect(say(errors)).toHaveText("Errori dalla stessa parte in 135 giorni su 152. Somiglianza: 0,88. Errore tipico, foresta: 2,54; boosting: 2,3; media dei due: 2,34.");
  const floor = await ready(page, "somiglianza");
  await expect(say(floor)).toHaveText("Parte comune: 0,5 × 4 = 2. Il resto: 0,5 × 4 / 5 = 0,4. Errore al quadrato della media: 2,4.");
  await slide(floor, 50, 1);
  await slide(floor, 0.1);
  await goal(page, "low", () => slide(floor, 10, 1));
  await slide(floor, 0.2);
  await check(exercise(page, "low"), "wrong");
  const pairs = await ready(page, "coppie");
  await expect(say(pairs)).toHaveText("Retta + albero. Somiglianza 0,33. Errore tolto: 18,5%; 8 volte su 10 fra 14,9% e 22,7%.");
  await slide(pairs, 3);
  await goal(page, "loses", () => choose(pairs, "Al migliore dei due"));
  await expect(say(pairs)).toHaveText("Retta + boosting. Somiglianza 0,42. Errore tolto: −18,7%, la media fa peggio; 8 volte su 10 fra −30,1% e −7%.");
  // With the keyboard, to the last pair.
  await pairs.getByRole("slider").focus();
  await page.keyboard.press("End");
  await expect(say(pairs)).toContainText("Due copie: retta. Somiglianza 0,97.");
});

test("fifty models in a row and in parallel", async ({ page }) => {
  const demo = await ready(page, "due-modi");
  if (await step(demo, "restart").getAttribute("aria-disabled") !== "true") await step(demo, "restart").click();
  await expect(say(demo)).toHaveText("1 modello: bias² 11,98 + varianza 0,21 ≈ 12,19. Uno da solo: 5,69 + 1,3 ≈ 6,99.");
  await step(demo, "next").click();
  await expect(say(demo)).toContainText("2 modelli:");
  await step(demo, "back").click();
  await expect(say(demo)).toContainText("1 modello:");
  // (The button is read and pressed in the page: between the two it could be put out.)
  const toEnd = () => expect(async () => {
    await step(demo, "next").evaluate((button: HTMLElement) => button.getAttribute("aria-disabled") !== "true" && button.click());
    await expect(say(demo)).toContainText("50 modelli:", { timeout: 50 });
  }).toPass({ intervals: [10] });
  await toEnd();
  await expect(say(demo)).toHaveText("50 modelli: bias² 0,075 + varianza 1,06 ≈ 1,14. Uno da solo: 5,69 + 1,3 ≈ 6,99.");
  await choose(demo, "In parallelo");
  await choose(demo, "Albero intero");
  await toEnd();
  await expect(say(demo)).toContainText("50 modelli: bias² 0,031 + varianza 1,9 ≈");
});

test("the votes: each right three times, the majority twice", async ({ page }) => {
  const demo = await ready(page, "voti"), cell = (name: string) => demo.getByRole("button", { name });
  await expect(say(demo)).toHaveText("Giuste su 5: 3 per A, 3 per B, 3 per C. Il voto: 4. Meglio di ciascuno.");
  await expect(demo.getByRole("button")).toHaveCount(15);
  // A 1 2 3, B 1 2 4, C 1 2 5.
  await goal(page, "worse", async () => {
    for (const name of ["Modello B, domanda 2", "Modello B, domanda 5", "Modello C, domanda 1", "Modello C, domanda 3", "Modello C, domanda 4", "Modello C, domanda 5"]) await cell(name).click();
  });
  await expect(say(demo)).toHaveText("Giuste su 5: 3 per A, 3 per B, 3 per C. Il voto: 2. Peggio di ciascuno.");
  await cell("Modello C, domanda 5").focus();
  await page.keyboard.press("Space");
  await expect(cell("Modello C, domanda 5")).toHaveAccessibleName("Modello C, domanda 5: sbagliata");
  await check(exercise(page, "worse"), "wrong");
});

test("the weight of the tree, and the code with other weights", async ({ page }) => {
  const demo = await ready(page, "pesi");
  await expect(say(demo)).toHaveText("Albero 0,5, retta 0,5. Errore sui giorni già visti: 2,4; quando erano messi da parte: 3,57; sui nuovi: 3,16.");
  await slide(demo, 1);
  await check(exercise(page, "chosen"), "wrong");
  await goal(page, "chosen", () => slide(demo, 0.55));
  // The next step reads the same to two decimals, so it counts too; the one after does not.
  for (const [share, verdict] of [[0.6, "right"], [0.65, "wrong"], [0.5, "wrong"]] as const) {
    await slide(demo, share);
    await check(exercise(page, "chosen"), verdict);
  }
  const code = await ready(page, "codice"), field = (name: string) => page.locator(`.body[data-locale="it"] input[data-param="${name}"]`);
  await expect(say(code)).toHaveText("Media pesata 23. Errori al quadrato, in media: 5,67. Disaccordo: 4,67. Errore della media: 5,67 − 4,67 = 1.");
  await goal(page, "single", () => field("weights").fill("0, 1, 0"));
  await expect(say(code)).toHaveText("Media pesata 26. Errori al quadrato, in media: 4. Disaccordo: 0. Errore della media: 4 − 0 = 4.");
  await field("answers").fill("1, 2");
  await expect(page.locator('.body[data-locale="it"]').getByText("In answers servono tre numeri fra −100 e 100, separati da virgole.")).toBeVisible();
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["floor", "0.6", "5.4"], ["planes", "192", "42"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, ...options] of [["side", "all", "worst", "three"], ["strong", "lowest", "alike", "no"], ["lines", "same", "few", "back"], ["proba", "both-no", "both-yes", "differ"], ["weights", "always", "none", "small"], ["which", "twin", "weak", "other"]]) {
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
    await expect(tables).toHaveCount(3);
    expect(await tables.evaluateAll((all) => all.map((table) => Math.max(0, table.scrollWidth - table.clientWidth, Math.ceil(table.getBoundingClientRect().right) - innerWidth))), lang).toEqual([0, 0, 0]);
    // The formulas: whole too, without scrolling.
    const formulas = page.locator(`.body[data-locale="${lang}"] math[display="block"]`);
    await expect(formulas).toHaveCount(2);
    expect(await formulas.evaluateAll((all) => all.map((math) => Math.max(0, ...[...math.querySelectorAll("*")].map((part) => Math.ceil(part.getBoundingClientRect().right))) <= innerWidth - 16)), lang).toEqual([true, true]);
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
