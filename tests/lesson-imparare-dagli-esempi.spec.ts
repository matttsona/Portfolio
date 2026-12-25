import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Perché si può imparare dagli esempi": what the reader does in it. Its numbers:
// tests/unit/lesson-imparare-dagli-esempi.test.ts.

const LESSON = "/learn/ai/fondamenti/imparare-dagli-esempi";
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
const STEPPED = ["barattolo", "folla"], MANUAL = ["rari", "codice", "prezzo", "pinguini", "giorni"];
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
  const code = (name: string) => page.locator(`.body[data-locale="it"] input[data-param="${name}"]`);
  let demo = await ready(page, "barattolo");
  await expect(say(demo)).toHaveText("Manciata 1: 1 piena su 10, 10%.");
  await demo.locator("label", { hasText: "1000" }).click();
  for (let i = 0; i < 7; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Manciata 100: 351 piene su 1000, 35,1%. Le 100 manciate vanno da 30,6% a 37,1%.");
  demo = await ready(page, "rari");
  await expect(say(demo)).toHaveText("Campioni di 100 esempi che ingannano di più di 10 punti: 3,52%. La formula promette: al massimo 27,07%.");
  await slide(demo.getByRole("slider").nth(2), 5);
  await expect(say(demo)).toContainText("La formula promette: al massimo 27,07%.");
  await goal("sure", () => slide(demo.getByRole("slider").nth(0), 190));
  await slide(demo.getByRole("slider").nth(0), 10);
  await expect(say(demo)).toContainText("non promette niente");
  demo = await ready(page, "codice");
  await expect(say(demo)).toHaveText("Errore visto: 10%. Margine: 30,4 punti. L’errore vero sta fra 0% e 40,4%, per almeno 95 campioni su 100.");
  await code("rules").fill("1000");
  await expect(say(demo)).toContainText("Margine: 51,5 punti. L’errore vero sta fra 0% e 61,5%");
  // More wrong than there are: refused, and the reader is told.
  await code("wrong").fill("21");
  await expect(code("wrong")).toHaveAttribute("aria-invalid", "true");
  await expect(say(demo)).toContainText("Errore visto: 10%.");
  demo = await ready(page, "folla");
  await expect(say(demo)).toHaveText("1000 persone hanno scritto dieci previsioni ciascuna. La moneta non è ancora partita.");
  for (let i = 0; i < 10; i++) await step(demo, "next").click();
  await expect(say(demo)).toContainText("In testa resta una persona sola, con 10 lanci indovinati su 10.");
  await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Il migliore ne aveva indovinati 10 su 10. Dei 100 lanci nuovi ne indovina 47.");
  demo = await ready(page, "prezzo");
  await expect(say(demo)).toHaveText("Con una regola sola servono 738 esempi.");
  await slide(demo.getByRole("slider").nth(0), 3);
  await expect(say(demo)).toHaveText("Con 1000 regole servono 2120 esempi. Con una sola ne bastavano 738.");
  await goal("budget", () => slide(demo.getByRole("slider").nth(0), 4));
  demo = await ready(page, "pinguini");
  await expect(say(demo)).toContainText("Vince la soglia 204 mm: errore visto 1%, errore vero 1,5%.");
  await goal("fooled", async () => {
    await slide(demo.getByRole("slider").nth(0), 0);
    await slide(demo.getByRole("slider").nth(1), 6);
  });
  await slide(demo.getByRole("slider").nth(0), 6);
  await demo.locator("label", { hasText: "Torgersen" }).click();
  await expect(say(demo)).toContainText("errore visto 0%, errore vero 8,8%");
  await expect(say(demo)).toContainText("La promessa: non più di 6,3. Non è mantenuta.");
  demo = await ready(page, "giorni");
  await expect(say(demo)).toHaveText("Primo giorno 1° dicembre, ultimo 30 dicembre. Giorni sbagliati: 30 su 30, 100%. In tutto l’anno 33%.");
  await goal("perfect", () => slide(demo.getByRole("slider").first(), 170));
  await demo.locator("label", { hasText: "a sorte" }).click();
  await expect(say(demo)).toHaveText("Trenta giorni presi a sorte. Giorni sbagliati: 10 su 30, 33%. In tutto l’anno 33%.");
});

test("what is drawn can be dragged: the edge of the misleading samples, the thirty days", async ({ page, isMobile }) => {
  test.skip(isMobile, "With the mouse; the sliders do the same on a phone.");
  const drag = async (canvas: Locator, from: [number, number], to: [number, number]) => {
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + from[0], box.y + from[1]);
    await page.mouse.down();
    await page.mouse.move(box.x + to[0], box.y + to[1], { steps: 6 });
    await page.mouse.up();
  };
  let demo = await ready(page, "rari"), canvas = demo.locator("canvas").first();
  await canvas.scrollIntoViewIfNeeded();
  // (The axis goes from −5 to 105 between two sides of 10 px.)
  const at = async (percent: number) => 10 + ((percent + 5) / 110) * ((await canvas.boundingBox())!.width - 20);
  await drag(canvas, [await at(60), 60], [await at(70), 60]);
  await expect(say(demo)).toContainText("ingannano di più di 20 punti");
  demo = await ready(page, "giorni");
  canvas = demo.locator("canvas").first();
  await canvas.scrollIntoViewIfNeeded();
  // The band starts on the first day of the first row: six rows down it is in June.
  await drag(canvas, [45, 10], [45, 100]);
  await expect(say(demo)).toContainText("Primo giorno 1° giugno");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["hidden", "50", "34"], ["twenty", "92", "47"], ["next", "10", "5"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["town", "share", "same"], ["meaning", "rule", "samples"], ["boast", "second", "first"], ["wood", "more", "elsewhere"]]) {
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
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
