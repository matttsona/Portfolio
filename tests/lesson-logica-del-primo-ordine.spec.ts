import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Logica del primo ordine e risoluzione": what the reader does in it. Its numbers:
// tests/unit/lesson-logica-del-primo-ordine.test.ts.

const LESSON = "/learn/ai/ai-simbolica/logica-del-primo-ordine";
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
const STEPPED = ["clausole", "macchina", "senza-fine"], MANUAL = ["mondo", "tranello", "ordine", "prova"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);
const pick = (demo: Locator, value: string) => demo.locator(`label:has(input[value="${value}"])`).click();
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
/** Wrong before, right after. */
async function goal(page: Page, id: string, act: () => Promise<unknown>) {
  await check(exercise(page, id), "wrong");
  await act();
  await check(exercise(page, id), "right");
}
/** Forward to the last step. (Pressed from the page: a real click waits for ever if the button goes off just before it.) */
async function toEnd(demo: Locator) {
  while (await step(demo, "next").getAttribute("aria-disabled") !== "true") await step(demo, "next").evaluate((el: HTMLElement) => el.click());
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

test("the grid, the four formulas and who sees whom", async ({ page }) => {
  test.slow();
  let demo = await ready(page, "mondo");
  await expect(say(demo)).toHaveText("Frasi vere: 0 su 3. Tocca una figura per prenderla.");
  const square = (row: number, column: number) => demo.locator(".square").nth((row - 1) * 4 + column - 1);
  const move = async (from: [number, number], to: [number, number]) => {
    await square(...from).click();
    await square(...to).click();
  };
  await square(1, 1).click();
  await expect(say(demo)).toContainText("Hai preso c: tocca una casella vuota.");
  await square(1, 1).click();
  // Squares in the first two columns, circles in the third, the triangle in the fourth.
  await goal(page, "all", async () => {
    await move([1, 1], [4, 4]);
    await move([2, 2], [1, 1]);
    await move([3, 4], [4, 2]);
    await move([3, 2], [3, 3]);
  });
  await expect(say(demo)).toContainText("Le tre frasi sono vere tutte insieme.");
  await expect(demo.locator("[data-broken]")).toHaveCount(0);

  demo = await ready(page, "tranello");
  await expect(say(demo)).toHaveText("Dice: «Ogni cerchio è pieno.» Qui è falsa: basta una F, quella di b.");
  await goal(page, "trap", async () => {
    await pick(demo, "some");
    await demo.locator(".fill").first().click();
  });
  await expect(say(demo)).toHaveText("Dice: «C’è una figura che, se è un cerchio, è piena.» Qui è vera: basta una V, quella di c.");
  await pick(demo, "and");
  await expect(demo.locator(".written")).toHaveText("∃x (Cerchio(x) ∧ Pieno(x))");
  await expect(say(demo)).toHaveText("Dice: «Qualche cerchio è pieno.» Qui è falsa: nessuna figura dà V.");

  demo = await ready(page, "ordine");
  const pair = (name: string) => demo.getByRole("button", { name, exact: true });
  await goal(page, "order", () => pair("c vede d").click());
  await expect(say(demo)).toHaveText("In ogni riga c’è almeno una casella piena. Nessuna colonna è tutta piena.");
  for (const name of ["c vede b", "d vede b"]) await pair(name).click();
  await expect(say(demo)).toContainText("Tutta piena: la colonna di b.");
  await expect(demo.locator("[data-broken]")).toHaveCount(0);
});

test("the clauses, and the proof done by hand", async ({ page }) => {
  test.slow();
  let demo = await ready(page, "clausole");
  await toEnd(demo);
  await expect(demo.locator(".stages li[data-now] code")).toHaveText(["¬Quadrato(x) ∨ Cerchio(f(x))", "¬Quadrato(x) ∨ ADestra(f(x), x)"]);
  await pick(demo, "if");
  await toEnd(demo);
  await expect(demo.locator(".stages li[data-now] code")).toHaveText(["¬Pieno(k) ∨ Cerchio(m)"]);

  demo = await ready(page, "prova");
  const line = (n: number) => demo.locator(".pick button").nth(n - 1), pairUp = async (a: number, b: number) => {
    await line(a).click();
    await line(b).click();
  };
  await pairUp(1, 2);
  await expect(say(demo)).toHaveText("¬Uomo(x) e Uomo(socrate) combaciano con x = socrate. Tolti quei due, resta la 4.");
  await pairUp(3, 4);
  await expect(say(demo)).toContainText("è la clausola vuota. Hai finito in 2 passi: la conclusione segue.");
  await pick(demo, "filled");
  await pairUp(1, 6);
  await expect(say(demo)).toHaveText("La 1 e la 6 non hanno un predicato che compaia in una con ¬ e nell’altra senza, e che combaci.");
  await pairUp(1, 2);
  await expect(demo.locator(".pick button")).toHaveCount(7);
  await demo.locator(".another").click();
  await expect(demo.locator(".pick button")).toHaveCount(6);
  await goal(page, "empty", async () => {
    for (const [a, b] of [[2, 6], [3, 6], [1, 7], [9, 8], [4, 7], [10, 11]]) await pairUp(a, b);
  });
  await expect(say(demo)).toContainText("Hai finito in 6 passi");
  // Going back to Socrates, his proof is still there.
  await pick(demo, "socrates");
  await expect(demo.locator(".pick button")).toHaveCount(5);
});

test("the machine on its own, and the search that never ends", async ({ page }) => {
  test.slow();
  let demo = await ready(page, "macchina");
  await toEnd(demo);
  await expect(say(demo)).toHaveText("Clausola vuota al giro 11: la conclusione segue. Clausole fatte: 18. Alla dimostrazione ne servono 6, sprecate 12.");
  await expect(demo.locator('.births li[data-state="wasted"]')).not.toHaveCount(0);
  await goal(page, "limit", () => page.locator('.body[data-locale="it"] input[data-param="most"]').fill("10"));
  await toEnd(demo);
  await expect(say(demo)).toContainText("Il limite è 10: si ferma senza risposta.");
  await page.locator('.body[data-locale="it"] input[data-param="most"]').fill("100");
  await pick(demo, "kangaroo");
  await pick(demo, "old");
  await toEnd(demo);
  await expect(say(demo)).toContainText("Clausole fatte: 66. Alla dimostrazione ne servono 11, sprecate 55.");

  demo = await ready(page, "senza-fine");
  await toEnd(demo);
  await expect(say(demo)).toContainText("Giro 22. Clausole fatte: 17. In attesa: 0. Non c’è più niente da provare");
  await pick(demo, "row");
  await toEnd(demo);
  await expect(say(demo)).toHaveText("Giro 60. Clausole fatte: 656. In attesa: 599. Qui la fermiamo noi. Lei andrebbe avanti.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [answer, verdict] of [["64", "wrong"], ["512", "right"]] as const) {
    await exercise(page, "worlds").locator("input[data-answer]").fill(answer);
    await check(exercise(page, "worlds"), verdict);
  }
  for (const [id, bad, good] of [["late", "all", "one"], ["row", "large", "endless"], ["skolem", "constant", "function"], ["horn", "right", "shapes"], ["hour", "no", "nothing"], ["none", "and", "arrow"], ["big", "yes", "no"]]) {
    for (const [option, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator(`label:has(input[value="${option}"])`).click();
      await check(exercise(page, id), verdict);
    }
  }
});

test("on a phone what changes, the sentence and the buttons fit on one screen", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The phones have the small screen");
  test.slow();
  /** What changes in each demo, and the choice with the most to show. */
  const tallest: [string, string, string[]][] = [["mondo", ".grid", []], ["tranello", ".truth", []], ["ordine", ".sees", []], ["prova", ".pick", ["filled"]], ["clausole", ".stages", ["square", "if"]], ["macchina", ".now", ["filled", "kangaroo", "old"]], ["senza-fine", ".now", ["lacking", "row"]]];
  for (const [name, from, choices] of tallest) {
    const demo = await ready(page, name), bar = STEPPED.includes(name) ? 64 : 0;
    for (const choice of choices.length ? choices : [""]) {
      if (choice) await pick(demo, choice);
      if (bar) await toEnd(demo);
      // Between the page's own two bars (52 and 64).
      const [high, room] = await demo.evaluate((el, from) => [el.querySelector("[data-demo-say]")!.getBoundingClientRect().bottom - el.querySelector(from)!.getBoundingClientRect().top, innerHeight - 116], from);
      expect(high + bar, `${name} ${choice}`).toBeLessThanOrEqual(room);
    }
  }
});

test("both languages, nothing cut at 320 px, and no accessibility faults", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 640 });
  for (const lang of ["it", "en"] as const) {
    if (lang === "en") await page.evaluate(() => document.querySelector<HTMLElement>(".language-control")!.click());
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    // The widest there is in each: the filled figure's clauses, the kangaroo's, the row's.
    const widest: Record<string, string> = { prova: "filled", macchina: "kangaroo", "senza-fine": "row" };
    for (const name of [...MANUAL, ...STEPPED]) {
      const demo = await ready(page, name, lang);
      if (widest[name]) await pick(demo, widest[name]);
      if (STEPPED.includes(name)) await toEnd(demo);
      const out = await demo.evaluate((el) => [...el.querySelectorAll<HTMLElement>("*")].filter((inner) => !inner.closest(".sr-only, svg") && inner.getBoundingClientRect().width && inner.getBoundingClientRect().right > innerWidth + 1).map((inner) => inner.className || inner.tagName));
      expect(out, `${lang} ${name}`).toEqual([]);
      const tight = await demo.evaluate((el) => [...el.querySelectorAll<HTMLElement>(".line, .now dd, .stages code, .written, .demo-choice label")].filter((inner) => inner.scrollWidth > inner.clientWidth + 1).map((inner) => inner.textContent));
      expect(tight, `${lang} ${name}: wider than its box`).toEqual([]);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // None of the formulas in the text goes past the edge of its paragraph.
    const long = await page.locator(`.body[data-locale="${lang}"] code`).evaluateAll((all) => all.filter((code) => !code.closest("pre, .demo, .sheet") && code.getBoundingClientRect().right > code.parentElement!.getBoundingClientRect().right + 1).map((code) => code.textContent));
    expect(long, `${lang}: formulas wider than the page`).toEqual([]);
    const cut = await page.locator(`.body[data-locale="${lang}"] table`).evaluateAll((all) => all.filter((table) => table.scrollWidth > table.clientWidth + 1).map((table) => `${table.scrollWidth - table.clientWidth} px: ${table.querySelector("tr")!.textContent!.replace(/\s+/g, " ")}`));
    expect(cut, `${lang}: tables wider than the page`).toEqual([]);
    // From the top: a button cut by the edge of the view is measured too small.
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
