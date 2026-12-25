import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Quanto costa un algoritmo": what the reader does in it. Its numbers:
// tests/unit/lesson-quanto-costa-un-algoritmo.test.ts.

const LESSON = "/learn/ai/fondamenti/quanto-costa-un-algoritmo";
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
const STEPPED = ["ordinare"], MANUAL = ["carte", "crescita", "definizione", "memoria", "virgola", "legge"];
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
  const pick = (demo: Locator, name: string) => demo.locator(".demo-choice label", { has: page.getByText(name, { exact: true }) }).click();
  let demo = await ready(page, "carte");
  await expect(say(demo)).toHaveText("Cerca il numero 855. È sotto una di queste 100 carte.");
  const turn = (n: number) => demo.locator(".cards button").nth(n - 1).click();
  await turn(50);
  await expect(say(demo)).toHaveText("Cerca il numero 855. Carte girate: 1. Posti in cui può ancora essere: 49.");
  // (Turned already, a card does not count again.)
  await turn(50);
  await expect(say(demo)).toContainText("Carte girate: 1.");
  await goal("seven", async () => { for (const n of [25, 37, 43, 40, 41, 42]) await turn(n); });
  await expect(say(demo)).toHaveText("Trovato il numero 855. Carte girate: 7. Andando ogni volta a metà ne servono 7, e mai più di 7.");
  await demo.getByRole("button", { name: "Un altro numero" }).click();
  await expect(say(demo)).toHaveText("Cerca il numero 839. È sotto una di queste 100 carte.");
  await demo.locator(".cards button").nth(41).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(demo.getByRole("button", { name: /^Carta 53: / })).toBeFocused();

  demo = await ready(page, "crescita");
  await expect(say(demo)).toHaveText("Con n = 1000: n log₂ n dura 10 µs, n² dura 1 ms, 2ⁿ dura un numero di anni con 285 cifre.");
  await slide(demo.getByRole("slider"), 6);
  await expect(say(demo)).toContainText("2ⁿ dura 37,4 mila anni");
  await goal("wall", () => pick(demo, "1000 volte più veloce"));
  await expect(say(demo)).toContainText("2ⁿ dura 37,4 anni");

  demo = await ready(page, "definizione");
  await expect(say(demo)).toContainText("3 · n² sta sotto il costo per ogni n");
  await slide(demo.getByRole("slider").nth(0), 3);
  await expect(say(demo)).toHaveText("Non ancora. A n = 10 il costo è 600 e 4 · n² vale 400. Il tetto sta sopra da n = 25 in poi.");
  await goal("ceiling", () => slide(demo.getByRole("slider").nth(1), 25));
  await expect(say(demo)).toHaveText("Vale. Da n = 25 in poi il costo non supera mai 4 · n².");
  await pick(demo, "n");
  await slide(demo.getByRole("slider").nth(0), 11);
  await expect(say(demo)).toContainText("200 · n sta sopra solo fino a n = 59. A n = 60 il costo è 12.100, il tetto 12.000");

  demo = await ready(page, "ordinare");
  await expect(say(demo)).toHaveText("Confronto 1. Per inserimento: 3750 e 3800. Per fusione: 3750 e 3800.");
  for (let i = 0; i < 47; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Tutti in ordine. Confronti per inserimento: 47. Per fusione: 32.");
  await goal("fewer", () => pick(demo, "In ordine"));
  await expect(say(demo)).toHaveText("Tutti in ordine. Confronti per inserimento: 11. Per fusione: 24.");
  await page.locator('.body[data-locale="it"] input[data-param="list"]').fill("3, 2, 1");
  await pick(demo, "Com’è");
  await expect(say(demo)).toHaveText("Tutti in ordine. Confronti per inserimento: 3. Per fusione: 2.");

  demo = await ready(page, "memoria");
  await slide(demo.getByRole("slider"), 7);
  await expect(say(demo)).toHaveText("50.000 punti. La tabella dei dati, con 10 colonne: 4 MB. Le distanze: 2.500.000.000 numeri, 20 GB. In 16 GB non ci stanno.");
  await goal("fits", () => pick(demo, "Metà"));
  await expect(say(demo)).toContainText("10 GB. In 16 GB ci stanno.");

  demo = await ready(page, "virgola");
  await expect(say(demo)).toHaveText("0,1 + 0,2 cade una tacca dopo 0,3: il computer risponde 0,30000000000000004.");
  await goal("other", () => slide(demo.getByRole("slider").nth(1), 7));
  await expect(say(demo)).toHaveText("0,1 + 0,7 cade una tacca prima di 0,8: il computer risponde 0,7999999999999999.");
  await pick(demo, "32");
  await expect(say(demo)).toHaveText("0,1 + 0,7 cade proprio sulla tacca di 0,8: qui il conto torna.");

  demo = await ready(page, "legge");
  await expect(say(demo)).toHaveText("Programma A. A ogni raddoppio dei dati il tempo si moltiplica per: 2,0; 2,1; 1,9; 2,0.");
  await pick(demo, "n²");
  await expect(say(demo)).toHaveText("Con n² il tempo dell’ultimo punto sarebbe 256 volte quello del primo. Invece è 16,2 volte.");
  await goal("all", async () => {
    for (const [program, law] of [["A", "n"], ["B", "n²"], ["C", "log₂ n"], ["D", "n log₂ n"]]) {
      await pick(demo, program);
      await pick(demo, law);
      await expect(say(demo)).toContainText(`Sì, ${law}`);
    }
  });
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [answer, verdict] of [["30", "wrong"], ["90", "right"]] as const) {
    await exercise(page, "triple").locator("input[data-answer]").fill(answer);
    await check(exercise(page, "triple"), verdict);
  }
  for (const [id, bad, good] of [["small", "a", "b"], ["loops", "square", "linear"], ["once", "yes", "no"]]) {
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
    expect(await page.locator(`.body[data-locale="${lang}"] table`).evaluateAll((all) => all.map((table) => [table, table.parentElement!]).filter((pair) => pair.some((el) => el.scrollWidth > el.clientWidth + 1)).length), `${lang} tables`).toBe(0);
    // A sign too long for its column would lie over the words beside it.
    const over = await page.locator(`.body[data-locale="${lang}"] .formula .sign`).evaluateAll((signs) => signs.filter((sign) => {
      const range = document.createRange();
      range.selectNodeContents(sign);
      return range.getBoundingClientRect().right > sign.nextElementSibling!.getBoundingClientRect().left;
    }).map((sign) => sign.textContent));
    expect(over, lang).toEqual([]);
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
