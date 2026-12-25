import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Preparare i dati": what the reader does in it. Its numbers:
// tests/unit/lesson-preparare-i-dati.test.ts.

const LESSON = "/learn/ai/fondamenti/preparare-i-dati";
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
const STEPPED = ["codice"], MANUAL = ["a-mano", "spariscono", "riempire", "porti", "scale", "catena"];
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
  const pick = (demo: Locator, value: string) => demo.locator(`label:has(input[value="${value}"])`).click();
  let demo = await ready(page, "a-mano");
  await expect(say(demo)).toHaveText("Il più vicino al passeggero A è B: 4 + 20,25 = 24,25, e la radice è 4,92. Nella somma, il prezzo conta 84 su 100.");
  await pick(demo, "words");
  await expect(say(demo)).toContainText("quanto fa «donna» meno «uomo»?");
  await pick(demo, "ages");
  await expect(say(demo)).toContainText("Il più vicino al passeggero A è F");
  await goal("stuck", () => pick(demo, "E"));
  await expect(say(demo)).toContainText("di E manca l’età");
  demo = await ready(page, "spariscono");
  await pick(demo, "class");
  await slide(demo.getByRole("slider"), 40);
  await expect(say(demo)).toHaveText("Restano 628 età, con media 31,6. Quella vera è 29,9. Corretta con le classi: 29,5.");
  await slide(demo.getByRole("slider"), 30);
  await goal("lost", () => pick(demo, "age"));
  await expect(say(demo)).toContainText("con media 26,5");
  demo = await ready(page, "riempire");
  await pick(demo, "mean");
  await expect(say(demo)).toHaveText("1309 passeggeri. Età media 29,9, deviazione standard 12,9. La colonna più alta, da 28 a 30 anni, ne ha 328.");
  await goal("kept", () => pick(demo, "group"));
  demo = await ready(page, "porti");
  await expect(say(demo)).toContainText("il porto C sta in mezzo");
  await slide(demo.getByRole("slider").first(), 6);
  await expect(say(demo)).toHaveText("Distanze: S-C 4, C-Q 1, S-Q 3. La più lunga è la somma delle altre due: il porto Q sta in mezzo.");
  await goal("equal", () => pick(demo, "hot"));
  await expect(say(demo)).toContainText("S-C 1,41, C-Q 1,41, S-Q 1,41");
  demo = await ready(page, "scale");
  await goal("crushed", () => slide(demo.getByRole("slider"), 5));
  await expect(say(demo)).toContainText("minimo-massimo 0,005");
  demo = await ready(page, "codice");
  await expect(say(demo)).toContainText("6 righe per imparare e 2 nuove");
  await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Le età note in fila: 4; 22; 30; 38; 61. Quella di mezzo è 30, e riempie i buchi.");
  // The new passenger's age moves nothing, as long as they are not learnt from.
  await page.locator('.body[data-locale="it"] input[data-param="newAge"]').fill("90");
  await check(exercise(page, "moved"), "wrong");
  await pick(demo, "all");
  await check(exercise(page, "moved"), "right");
  demo = await ready(page, "catena");
  await expect(say(demo)).toHaveText("La tabella di partenza: 97,1 errori su 309, in media su 20 sorteggi, da 81 a 110.");
  await pick(demo, "hot");
  await goal("good", () => pick(demo, "standard"));
  await expect(say(demo)).toContainText("meno in 20 sorteggi su 20");
  await pick(demo, "tree");
  await expect(say(demo)).toContainText("60,8 errori su 309");
  await pick(demo, "out");
  await pick(demo, "quartiles");
  await expect(say(demo)).toContainText("ne fa meno in 1 sorteggio su 20");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["quarter", "20", "0,25"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["why", "death", "class"], ["sizes", "zip", "size"], ["tree", "bug", "order"], ["answer", "adopt", "impossible"]]) {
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
    const cut = await page.locator(`.body[data-locale="${lang}"] table`).evaluateAll((all) => all.filter((table) => table.scrollWidth > table.clientWidth + 1).map((table) => `${table.scrollWidth - table.clientWidth} px: ${table.querySelector("tr")!.textContent!.replace(/\s+/g, " ")}`));
    expect(cut, `${lang}: tables wider than the page`).toEqual([]);
    // From the top: a button cut by the edge of the view is measured too small.
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
