import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "I sistemi esperti": what the reader does in it. Its numbers:
// tests/unit/lesson-sistemi-esperti.test.ts.

const LESSON = "/learn/ai/ai-simbolica/sistemi-esperti";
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
const STEPPED = ["avanti", "regole"], MANUAL = ["a-mano", "indietro", "certezza", "doppione", "processo"];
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
  const press = (demo: Locator, ...names: (string | RegExp)[]) => names.reduce((before, name) => before.then(() => demo.getByRole("button", { name }).click()), Promise.resolve());
  let demo = await ready(page, "a-mano");
  await press(demo, /rifai con lievito nuovo/);
  await expect(say(demo)).toHaveText("La regola 3 non si può usare: sul tavolo manca «lievito morto».");
  await goal("over", () => press(demo, /acqua bollente/, /rifai con lievito nuovo/, /aggiungi farina/));
  await expect(say(demo)).toHaveText("Regola 6: c’era tutto. Sul tavolo va «aggiungi farina». Nessun’altra regola si può usare: hai finito, con 3 regole.");
  demo = await ready(page, "avanti");
  await expect(say(demo)).toHaveText("Si possono usare le regole 2 e 6. Il motore prende la prima scritta, la 2: aggiungerà «lievito morto».");
  await demo.locator("label", { hasText: "La bici" }).click();
  await demo.locator("label", { hasText: "Caso 2" }).click();
  await expect(say(demo)).toContainText("Aggiungerà «catena caduta».");
  demo = await ready(page, "indietro");
  await goal("gears", () => press(demo, "No", "Sì", "Sì"));
  await expect(demo.locator(".asking")).toHaveText("Fai regolare il cambio.");
  await press(demo, "Come ci sei arrivato?");
  await expect(demo.locator(".told")).toHaveText("Ho usato la regola 4, poi la regola 5: pedali a vuoto → catena caduta + succede spesso → fai regolare il cambio.");
  await press(demo, "Ricomincia", "Perché me lo chiedi?");
  await expect(demo.locator(".told")).toHaveText("Voglio sapere se la risposta è «metti una toppa». La dà la regola 2. Le serve «camera bucata», che si ricava con la regola 1. Una delle sue condizioni è «ruota a terra».");
  await goal("silent", () => press(demo, "No", "No", "No", "No"));
  await expect(say(demo)).toHaveText("Domande fatte: 4. In avanti, con tutti i fatti chiesti prima di cominciare, ne servivano 8.");
  demo = await ready(page, "certezza");
  await expect(say(demo)).toHaveText("0,6 + 0,5 × (1 − 0,6) = 0,8. Il secondo indizio prende il 50% di quello che mancava a 1.");
  await goal("sure", () => page.locator('.body[data-locale="it"] input[data-param="a"]').fill("0,5"));
  await slide(demo.getByRole("slider").nth(1), -0.5);
  await expect(say(demo)).toHaveText("Uno a favore e uno contro: (0,5 + (−0,5)) : (1 − 0,5) = 0.");
  demo = await ready(page, "doppione");
  await expect(say(demo)).toContainText("insieme 136 volte, e piove 128 volte: il 94,1%.");
  await slide(demo.getByRole("slider"), 100);
  await expect(say(demo)).toContainText("insieme 240 volte, e piove 160 volte: il 66,7%. La regola che somma due indizi dice sempre 94,1%.");
  demo = await ready(page, "processo");
  await press(demo, /^C/);
  await expect(say(demo)).toContainText("La riga C è specialista 1.");
  await goal("program", () => press(demo, /^E/));
  await expect(say(demo)).toContainText("La riga E è MYCIN, il programma. Trovato dopo 2 tentativi.");
  demo = await ready(page, "regole");
  for (let i = 0; i < 6; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("La regola 7 cambia il prezzo di 36 pacchi su 96. Per esempio questo: leggero, per l’estero, con la tessera. Prima 15 €, ora gratis.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["three", "1,25", "0,875"], ["pairs", "380", "190"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["clash", "engine", "rules"], ["copy", "two", "one"], ["before", "read", "old"], ["way", "backward", "forward"], ["outside", "sure", "nothing"]]) {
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
