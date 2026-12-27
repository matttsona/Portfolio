import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "PCA": what the reader does in it. Its numbers: tests/unit/lesson-pca.test.ts.

const LESSON = "/learn/ai/machine-learning/pca";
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
const DEMOS = ["a-mano", "freccia", "mesi", "quante", "scala", "sesso"];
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

/** Takes the little square from one place of the drawing to another, in shares of its width and height. */
async function drag(page: Page, demo: Locator, from: [number, number], to: [number, number]) {
  const canvas = demo.locator("canvas").first();
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!, at = ([x, y]: [number, number]) => [box.x + x * box.width, box.y + y * box.height] as const;
  await page.mouse.move(...at(from));
  await page.mouse.down();
  await page.mouse.move(...at(to), { steps: 4 });
  await page.mouse.up();
}

test("by hand: the line turns, the shadows widen, the sum stays", async ({ page }) => {
  const demo = await ready(page, "a-mano");
  await expect(say(demo)).toHaveText(/^Retta a 100°\. .*insieme 224,6\.$/);
  await goal(page, "widest", () => slide(demo, 32));
  await expect(say(demo)).toHaveText("Retta a 32°. Varianza delle ombre 210,4, media dei fili al quadrato 14,2: insieme 224,6.");
  await slide(demo, 122);
  await expect(say(demo)).toHaveText("Retta a 122°. Varianza delle ombre 14,2, media dei fili al quadrato 210,4: insieme 224,6.");
  // With the keyboard, one degree more.
  await demo.getByRole("slider").focus();
  await page.keyboard.press("ArrowRight");
  await expect(say(demo)).toContainText("Retta a 123°.");
  await check(exercise(page, "widest"), "wrong");
});

test("by hand: the little square turns the line too", async ({ page, isMobile }) => {
  test.skip(isMobile, "the mouse");
  const demo = await ready(page, "a-mano"), canvas = demo.locator("canvas");
  await slide(demo, 90);
  // At 90° the square is straight above the centre; the axes give the place of the centre.
  const { x, y, up } = await canvas.evaluate((el) => {
    const { width, height } = el.getBoundingClientRect(), left = 30, right = 10, top = 20, bottom = 42;
    return { x: (left + (width - left - right) / 2) / width, y: (top + (height - top - bottom) / 2) / height, up: ((height - top - bottom) / 42) * 17.5 / height };
  });
  await drag(page, demo, [x, y - up], [x + 0.25, y]);
  await expect(say(demo)).toHaveText(/^Retta a (17\d|\d)°/);
});

test("the arrow settles, step by step, and with another start on the other direction", async ({ page }) => {
  const demo = await ready(page, "freccia"), start = page.locator('.body[data-locale="it"] input[data-param="start"]');
  if (await step(demo, "restart").getAttribute("aria-disabled") !== "true") await step(demo, "restart").click();
  await expect(say(demo)).toHaveText("La freccia si allunga 14,58 volte e gira di 31°.");
  await expect(demo.locator(".times")).toHaveText("17668×0,95−0,32=14,233,16");
  for (let i = 0; i < 5; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("La freccia si allunga 20 volte e non gira più.");
  await goal(page, "second", () => start.fill("-1, 2"));
  await expect(say(demo)).toHaveText("La freccia si allunga 5 volte e non gira più.");
  await start.fill("0, 1");
  await check(exercise(page, "second"), "wrong");
  await start.fill("9, 1");
  await expect(page.locator('.body[data-locale="it"]').getByText("start vuole due numeri fra −5 e 5, separati da una virgola.")).toBeVisible();
});

test("two numbers make a year, and more directions make it truer", async ({ page }) => {
  const months = await ready(page, "mesi");
  await expect(say(months)).toHaveText("Punteggi 0 e 0: gennaio 12,3 °C, luglio 22,7 °C. La città più vicina è Los Angeles.");
  await goal(page, "south", () => slide(months, -34, 1));
  await expect(say(months)).toHaveText("Punteggi 0 e −34: gennaio 22,1 °C, luglio 6,8 °C. La città più vicina è Canberra.");
  const count = await ready(page, "quante");
  await expect(say(count)).toHaveText("Nessuna direzione: 0% della varianza. Errore medio: Roma 3,07 °C, tutte le città 7,61 °C.");
  await goal(page, "enough", () => slide(count, 3));
  await slide(count, 1);
  await choose(count, "Canberra");
  await expect(say(count)).toHaveText("Una direzione: 81,3% della varianza. Errore medio: Canberra 8,73 °C, tutte le città 2,84 °C.");
  await slide(count, 4);
  await check(exercise(page, "enough"), "wrong");
});

test("grams, kilos, a common scale; and the direction that tells the sex", async ({ page }) => {
  const scale = await ready(page, "scala");
  await expect(say(scale)).toHaveText("La prima direzione tiene il 99,99% della varianza. Il peso più grande è 1: massa.");
  await expect(scale.locator("tbody tr").last()).toContainText("646.425");
  await choose(scale, "massa in kg");
  await expect(say(scale)).toHaveText("La prima direzione tiene il 91,85% della varianza. Il peso più grande è 0,96: pinna.");
  await choose(scale, "scala comune");
  await expect(say(scale)).toHaveText("La prima direzione tiene il 68,63% della varianza. Il peso più grande è 0,577: pinna.");
  const sex = await ready(page, "sesso");
  await expect(say(sex)).toHaveText("Retta a 135°: tiene il 73,6% della varianza. Con il taglio migliore sbaglia 147 pinguini su 333.");
  await goal(page, "few", () => slide(sex, 45));
  await expect(say(sex)).toHaveText("Retta a 45°: tiene il 26,4% della varianza. Con il taglio migliore sbaglia 31 pinguini su 333.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["score", "17,9", "8,9"], ["tests", "2", "10"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, ...options] of [["regression", "same", "centre", "vertical"], ["meaning", "exact", "each", "sum"], ["units", "flipper", "mass", "none", "bill"], ["signs", "wrong", "opposite", "same"]]) {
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
    if (name === "quante") await slide(demo, 11);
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
