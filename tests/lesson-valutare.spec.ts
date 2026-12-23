import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The second lesson, "Valutare un modello": what the reader does in it. Its algorithm and the numbers in its texts are
// checked in tests/unit/lesson-valutare.test.ts; the kit and the pages have their own specs.

const LESSON = "/learn/ai/fondamenti/valutare-un-modello";
const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, browserName }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && message.text().startsWith("Demo ") && errors.push(message.text()));
  if (browserName === "webkit") await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});
test.afterEach(({ page }) => expect(pageErrors.get(page), "No browser errors").toEqual([]));

type Lang = "it" | "en";
const DEMOS = ["a-mano", "impara", "manopola", "sorteggi", "giri", "scelta", "simboli", "codice", "prova"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const count = (demo: Locator) => demo.locator("[data-step-count]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const exercise = (page: Page, id: string, lang: Lang = "it") => page.locator(`.body[data-locale="${lang}"] [data-exercise="${id}"]`);

async function open(page: Page) {
  await page.goto(LESSON);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
}
async function ready(page: Page, name: string, lang: Lang = "it"): Promise<Locator> {
  const demo = page.locator(`.body[data-locale="${lang}"] [data-demo$="/${name}"]`);
  await expect(async () => {
    await demo.scrollIntoViewIfNeeded();
    await expect(demo).toHaveAttribute("data-ready", "", { timeout: 1000 });
  }).toPass();
  return demo;
}
/** Sets a slider as a drag of its handle does. */
const slide = (slider: Locator, value: number) => slider.evaluate((el: HTMLInputElement, v) => {
  el.value = String(v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}, value);
async function check(form: Locator, verdict: "right" | "wrong") {
  await form.getByRole("button", { name: /Controlla|Check/ }).click();
  await expect(form.locator(`[data-verdict="${verdict}"]`)).toBeVisible();
  await expect(form.locator("[data-explain]")).toBeVisible();
}

test("by hand: cuts with the buttons and on the drawing, zero errors, then the new penguins", async ({ page }) => {
  await open(page);
  const demo = await ready(page, "a-mano"), zero = exercise(page, "zero");
  await expect(say(demo)).toHaveText("Nessun taglio: 6 errori sui 12 pinguini.");
  await check(zero, "wrong");
  for (const cut of ["3200", "3412,5", "3625", "3787,5", "3875"]) await demo.getByRole("checkbox", { name: cut, exact: true }).check({ force: true });
  await expect(say(demo)).toHaveText("5 tagli: nessun errore sui 12 pinguini.");
  await check(zero, "right");
  await demo.getByRole("radio", { name: "40 nuovi" }).check({ force: true });
  await expect(say(demo)).toHaveText("5 tagli: nessun errore sui 12 pinguini che hai guardato, 10 errori sui 40 nuovi.");
  for (const cut of ["3200", "3412,5", "3787,5", "3875"]) await demo.getByRole("checkbox", { name: cut, exact: true }).uncheck({ force: true });
  await expect(say(demo)).toHaveText("1 taglio: 2 errori sui 12 pinguini che hai guardato, 4 errori sui 40 nuovi.");
  // Right on the drawing: the cut at 3625 g goes, where it is drawn (strip.ts: SIDES; the axis from 2800 to 4850).
  const canvas = demo.locator("canvas"), box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: 30 + ((3625 - 2800) / 2050) * (box.width - 42), y: 50 } });
  await expect(say(demo)).toContainText("Nessun taglio");
});

test("the demos that go by steps: forward, back, and the numbers of the text", async ({ page }) => {
  test.slow();
  await open(page);
  // Name, steps, the first sentence, the second, the last.
  for (const [name, total, first, second, last] of [
    ["impara", 9, "Intervallo 1 di 8, da 2500 a 3000 g: 5 femmine, 0 maschi. Risponde femmina.", "Intervallo 2 di 8", "Finito. Sui 200 pinguini con cui ha imparato, il modello con 8 intervalli fa 48 errori: il 24,0%."],
    ["manopola", 8, "1 intervallo. Addestramento: 98 su 200, 49,0%. Validazione: 35 su 66, 53,0%.", "2 intervalli.", "128 intervalli. Addestramento: 37 su 200, 18,5%. Validazione: 16 su 66, 24,2%."],
    ["sorteggi", 10, "Seme 1: la curva è più bassa proprio con 16 intervalli: 9 su 66, il 13,6%.", "Seme 2:", "Seme 10:"],
    ["giri", 6, "Giro 1. Il modello impara da 212 pinguini e viene giudicato sugli altri 54: 10 su 54, il 18,5%.", "Giro 2.", "Media dei 5 giri: 20,3%. Il giro migliore è al 17,0%, il peggiore al 24,5%."],
    ["scelta", 8, "1 intervallo. I cinque giri: 55,6%; 52,8%; 50,9%; 50,9%; 54,7%. Media 53,0%. È la prima.", "2 intervalli.", "Media 32,7%. La più bassa resta quella di 16 intervalli."],
    ["prova", 67, "Giusto", "", "4050 g: intervallo 7 di 16, il modello risponde maschio. L’etichetta dice maschio. Giusto."],
  ] as const) {
    const demo = await ready(page, name);
    await expect(count(demo)).toHaveText(`Passo 1 / ${total}`);
    if (name !== "prova") await expect(say(demo)).toHaveText(first);
    await step(demo, "next").click();
    await expect(say(demo)).toContainText(second);
    await step(demo, "back").click();
    await expect(count(demo)).toHaveText(`Passo 1 / ${total}`);
    await step(demo, "next").evaluate((button: HTMLElement, n) => { for (let i = 1; i < n; i++) button.click(); }, total);
    await expect(count(demo)).toHaveText(`Passo ${total} / ${total}`);
    await expect(say(demo)).toContainText(last);
  }
  const prova = await ready(page, "prova");
  await expect(prova.locator(".figures")).toHaveText("Modello: 17 su 67, 25,4%Sempre femmina: 35 su 67, 52,2%");
  await expect((await ready(page, "sorteggi")).locator(".figures")).toContainText("dal 13,6% al 28,8%");
  // The knob starts the learning over; played, it gets to the end.
  const impara = await ready(page, "impara");
  await step(impara, "restart").click();
  await slide(impara.getByRole("slider", { name: "Intervalli" }), 0);
  await expect(count(impara)).toHaveText("Passo 1 / 2");
  await impara.getByRole("button", { name: "4×" }).click();
  await step(impara, "play").click();
  await expect(say(impara)).toHaveText("Finito. Con un solo intervallo il modello risponde sempre maschio: 98 errori su 200, il 49,0%.");
});

test("the formulas: numbers for the signs, and a sign lights up in the drawing", async ({ page }) => {
  await open(page);
  const demo = await ready(page, "simboli");
  await expect(say(demo)).toHaveText("Giro 1, pinguino 1: x = 5600 g, y = 1, ŷ = 1. Sono uguali, vale 0. Nel giro gli errori sono 10 su n = 54: e = 0,185. La media dei k = 5 giri è CV(16) = 0,203.");
  await slide(demo.getByRole("slider", { name: "Giro j" }), 3);
  await expect(say(demo)).toContainText("9 su n = 53: e = 0,170.");
  const picture = () => demo.locator("canvas").evaluate((el: HTMLCanvasElement) => el.toDataURL()), plain = await picture();
  const legend = page.locator('.body[data-locale="it"] .legend');
  await legend.locator('button[data-symbol="yhat"]').first().focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect.poll(picture).not.toBe(plain);
  await legend.locator('button[data-symbol="cv"]').first().click();
  await expect(demo.locator('.round[data-symbol="cv"]')).toHaveAttribute("data-lit", "");
});

test("the code: knob, rounds and seed of the reader's, and what it cannot take", async ({ page }) => {
  await open(page);
  const demo = await ready(page, "codice"), luck = exercise(page, "luck");
  await expect(say(demo)).toHaveText("Media dei 5 giri: 20,3%. Il giro migliore è al 17,0%, il peggiore al 24,5%.");
  const field = (name: string) => page.locator(`.body[data-locale="it"] input[data-param="${name}"]`);
  await check(luck, "wrong");
  await field("seed").fill("2");
  await expect(say(demo)).toContainText("Media dei 5 giri: 22,5%.");
  await check(luck, "right");
  await field("k").fill("10");
  await expect(demo.locator(".round")).toHaveCount(11);
  await field("m").fill("0");
  await expect(page.getByText("In m serve un numero intero fra 1 e 200.").first()).toBeVisible();
  await expect(demo.locator(".round")).toHaveCount(11);
});

test("the other exercises, wrong and right", async ({ page }) => {
  test.slow();
  await open(page);
  for (const [id, bad, good] of [["inside", "19", "5"], ["mean", "17", "21"], ["share", "12", "15"]]) {
    const form = exercise(page, id);
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await form.locator("input[data-answer]").fill(answer);
      await check(form, verdict);
    }
  }
  for (const [id, options, right] of [
    ["detail", ["few", "odd", "chance"], "chance"], ["pair", ["under", "good", "over"], "over"], ["whose", ["test", "training", "validation"], "validation"],
    ["base", ["good", "unknown", "bad"], "bad"], ["bug", ["judged", "learn", "error", "seen"], "seen"], ["leak", ["same", "lower", "higher"], "higher"],
  ] as const) {
    const form = exercise(page, id);
    for (const option of options) {
      await form.locator(`label:has(input[value="${option}"])`).click();
      await check(form, option === right ? "right" : "wrong");
      // A wrong choice is told why.
      if (option !== right) await expect(form.locator(`[data-why="${option}"]`)).toBeVisible();
    }
  }
});

test("the recap at the end, and what to read next", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  for (const [lang, names] of [
    ["it", ["Iperparametro", "Dati di validazione", "Underfitting", "Overfitting", "Generalizzazione", "Seme", "Validazione incrociata", "Modello di riferimento", "Valutazione", "Fuga di dati"]],
    ["en", ["Hyperparameter", "Validation set", "Underfitting", "Overfitting", "Generalisation", "Seed", "Cross-validation", "Baseline", "Evaluation", "Data leakage"]],
  ] as const) {
    if (lang === "en") await page.locator(".language-control").click();
    const recap = page.locator(`#definizioni .body[data-locale="${lang}"]`);
    await expect(recap.locator("dl:not(.signs) dt")).toHaveText(names);
    const lost = await recap.locator("dt a").evaluateAll((all, at) => all.map((a) => a.getAttribute("href")!).filter((href) => !document.getElementById(href.slice(1))?.closest(`.body[data-locale="${at}"]`)), lang);
    expect(lost).toEqual([]);
    // There, even inside a closed "Go deeper", and back.
    await recap.getByRole("link", { name: names[9], exact: true }).click();
    await expect(page.locator(`#${lang === "it" ? "parola" : "word"}-fuga-di-dati`)).toBeInViewport();
    await page.locator(`#${lang === "it" ? "parola" : "word"}-fuga-di-dati`).locator("xpath=ancestor::*[self::p or self::li][1]").locator(".to-recap").click();
    await expect(recap.locator("dt", { hasText: names[9] })).toBeInViewport();
  }
  const end = page.locator("#da-dove-viene-dove-porta .body:visible");
  await expect(end.getByRole("heading", { name: "What to read now" })).toBeVisible();
  await expect(end.getByText("Kinds of error").filter({ visible: true })).toBeVisible();
  await expect(end.getByRole("link", { name: "Kinds of error" }).filter({ visible: true }).first()).toBeVisible();
  await expect(end.getByRole("heading", { name: "How the method evolves" })).toBeVisible();
});

test("a change of language half way keeps the step and the numbers", async ({ page }) => {
  await open(page);
  let demo = await ready(page, "giri");
  await slide(demo.getByRole("slider", { name: "Intervalli" }), 3);
  await step(demo, "next").click();
  await expect(say(demo)).toContainText("Giro 2.");
  await page.locator(".language-control").click();
  demo = await ready(page, "giri", "en");
  await expect(count(demo)).toHaveText("Step 2 / 6");
  await expect(say(demo)).toHaveText("Round 2. The model learns from 213 penguins and is judged on the other 53: 13 out of 53 wrong, 24.5%.");
  await expect(demo.locator("output")).toHaveText("8");
});

for (const theme of ["dark", "light"] as const) {
  test(`every demo opens in both languages, ${theme}, reduced motion, 320 px: nothing cut, axe passes`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 320, height: 640 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((value) => localStorage.setItem("portfolio-theme", value), theme);
    await open(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    for (const lang of ["it", "en"] as const) {
      if (lang === "en") await page.locator(".language-control").click();
      for (const name of DEMOS) {
        const demo = await ready(page, name, lang);
        // (Not where there are no steps, or on the last one.)
        const next = demo.locator('[data-step="next"]:not([aria-disabled="true"])');
        if (await next.count()) await next.click();
      }
      await page.locator("details[data-deepen]:visible").evaluateAll((all) => all.forEach((el) => ((el as HTMLDetailsElement).open = true)));
      const wide = await page.locator("[data-page-scroller]").evaluate((main) => {
        const edge = main.getBoundingClientRect().right;
        return [...main.querySelectorAll<HTMLElement>("*")].filter((el) => el.getClientRects().length && !el.closest("pre, table, [popover], .back-to-top") && el.getBoundingClientRect().right > edge + 1).map((el) => el.outerHTML.slice(0, 80));
      });
      expect(wide).toEqual([]);
      const cut = await page.locator(".formula .signs:visible, .round:visible").evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent));
      expect(cut).toEqual([]);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
    }
  });
}
