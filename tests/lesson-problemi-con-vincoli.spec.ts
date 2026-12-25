import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Problemi con vincoli": what the reader does in it. Its numbers: tests/unit/lesson-problemi-con-vincoli.test.ts.

const LESSON = "/learn/ai/ai-simbolica/problemi-con-vincoli";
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
const STEPPED = ["indietro", "togli"], MANUAL = ["a-mano", "italia", "nove", "orario"];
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
async function goal(page: Page, id: string, act: () => Promise<unknown>) {
  await check(exercise(page, id), "wrong");
  await act();
  await check(exercise(page, id), "right");
}

test("every demo with steps goes forward and back, to its end", async ({ page }) => {
  test.slow();
  for (const name of STEPPED) {
    const demo = await ready(page, name);
    if (await step(demo, "restart").getAttribute("aria-disabled") !== "true") await step(demo, "restart").click();
    const first = await say(demo).innerText();
    await step(demo, "next").click();
    await expect(say(demo), name).not.toHaveText(first);
    await step(demo, "back").click();
    await expect(say(demo), name).toHaveText(first);
    for (let i = 0; i < 40 && await step(demo, "next").getAttribute("aria-disabled") !== "true"; i++) await step(demo, "next").click();
    await expect(say(demo)).toContainText(name === "indietro" ? "Il sudoku è pieno: 29 tentativi, 6 strade." : "il sudoku è risolto, senza nessun tentativo.");
  }
});

test("the small sudoku by hand, with the keyboard, and a step back", async ({ page }) => {
  const demo = await ready(page, "a-mano"), boxes = demo.locator(".box-cell"), number = (n: number) => demo.locator(".box-keys button").nth(n - 1);
  await expect(say(demo)).toHaveText("Riga 1, colonna 1: può prendere 1 o 3 o 4. Caselle vuote: 12. Passi indietro: 0.");
  await expect(number(2)).toHaveAttribute("aria-disabled", "true");
  await boxes.nth(5).click();
  await expect(say(demo)).toContainText("Il 2 è un indizio");
  // A wrong number, then back.
  await boxes.nth(0).click();
  await number(3).click();
  await expect(boxes.nth(0)).toHaveAccessibleName("Riga 1, colonna 1: 3, tuo");
  await demo.getByRole("button", { name: "Cancella" }).click();
  await expect(say(demo)).toContainText("Passi indietro: 1.");
  await goal(page, "solve", async () => {
    const solution = "4132321414232341";
    for (let box = 0; box < 16; box++) {
      if (await boxes.nth(box).getAttribute("data-given") !== null) continue;
      await boxes.nth(box).focus();
      await page.keyboard.press("Enter");
      await number(+solution[box]).focus();
      await page.keyboard.press("Space");
    }
  });
  await expect(say(demo)).toHaveText("Risolto. Passi indietro: 1.");
});

test("Italy: by hand with the list, by touch, and the machine with three and four patterns", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "italia"), regions = demo.locator(".map-region"), pattern = (n: number) => demo.locator(".map-paints label").nth(n - 1);
  const fill = async (at: number, n: number) => {
    await pattern(n).click();
    await demo.locator("select").selectOption(String(at));
    await demo.getByRole("button", { name: "Colora" }).click();
  };
  await fill(8, 1);
  await fill(9, 1);
  await expect(say(demo)).toHaveText("Umbria: retino 1. Regioni ancora vuote: 18. Confini in conflitto: 1, per esempio Toscana e Umbria.");
  await expect(demo.locator(".map-region[data-bad]")).toHaveCount(2);
  // Touched again with the same pattern, a region is empty again.
  await regions.nth(9).click();
  await expect(say(demo)).toHaveText("Umbria: di nuovo vuota. Regioni ancora vuote: 19. Confini in conflitto: 0.");
  // What the machine does is not the reader's work.
  await demo.getByRole("button", { name: "Fai tu" }).click();
  await expect(say(demo)).toHaveText("La macchina ha finito con 4 retini, in 19 tentativi.");
  const found = await regions.evaluateAll((all) => all.map((el) => Number(el.getAttribute("fill")!.match(/(\d)\)$/)![1])));
  // Not even after a touch: Sicily borders nobody, and takes another pattern without a conflict.
  await pattern(found[18] % 4 + 1).click();
  await regions.nth(18).click();
  await expect(say(demo)).toHaveText("Tutte e 20 le regioni, 4 retini, nessun confine in conflitto.");
  await check(exercise(page, "four"), "wrong");
  await demo.getByRole("button", { name: "Cancella" }).click();
  await goal(page, "four", async () => { for (const [at, n] of found.entries()) await fill(at, n); });
  await expect(say(demo)).toHaveText("Tutte e 20 le regioni, 4 retini, nessun confine in conflitto.");
  await demo.locator("label", { hasText: /^3$/ }).click();
  await demo.getByRole("button", { name: "Fai tu" }).click();
  await expect(say(demo)).toHaveText("Con 3 retini è impossibile: la macchina ha chiuso tutte le strade in 21 tentativi.");
});

test("the removals: a wrong number, and other clues from the code", async ({ page }) => {
  const demo = await ready(page, "togli"), clues = page.locator('.body[data-locale="it"] input[data-param="clues"]');
  const toEnd = async () => { for (let i = 0; i < 40 && await step(demo, "next").getAttribute("aria-disabled") !== "true"; i++) await step(demo, "next").click(); };
  await demo.locator("label", { hasText: /^3$/ }).click();
  await toEnd();
  await expect(say(demo)).toContainText("A riga 2, colonna 4 non resta niente: strada chiusa");
  await demo.locator("label", { hasText: "Niente" }).click();
  await clues.fill("0, 0, 0, 0, 0, 2, 1, 0, 0, 4, 0, 0, 0, 0, 0, 0");
  await toEnd();
  await expect(say(demo)).toContainText("ora bisogna provare");
  await clues.fill("0, 0, 0, 0, 2, 2, 1, 0, 0, 4, 0, 3, 0, 0, 0, 0");
  await expect(page.locator('.body[data-locale="it"]').getByText("lo stesso numero non si ripete")).toBeVisible();
});

test("the large sudoku: the ways, a clash, more than one solution, none, and the stop", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "nove"), cells = demo.locator(".box-cell"), press = (name: string) => demo.getByRole("button", { name, exact: true }).click();
  const yes = (nth: number) => demo.locator(".in-line").nth(nth).locator("label", { hasText: "Sì" }).click();
  await press("Risolvi");
  await expect(say(demo)).toHaveText(/^Risolto: 794 tentativi, [\d.,]+ millisecondi\. È l’unica soluzione\.$/, { timeout: 20_000 });
  await goal(page, "fast", async () => {
    await press("Difficile");
    await yes(0);
    await yes(1);
    await press("Risolvi");
    await expect(say(demo)).toContainText("Risolto: 131 tentativi", { timeout: 20_000 });
  });
  await expect(cells.nth(0)).toHaveAccessibleName("Riga 1, colonna 1, la macchina ha trovato 7");
  await expect(demo.locator(".box-sheet tr[data-now]")).toContainText("131");
  // One in the wrong place: two alike in the row, and nothing to solve.
  await cells.nth(0).fill("5");
  await expect(say(demo)).toContainText("Numero ripetuto nella stessa riga, colonna o quadrato: riga 1, colonna 1.");
  await expect(demo.getByRole("button", { name: "Risolvi" })).toHaveAttribute("aria-disabled", "true");
  await cells.nth(0).fill("6");
  await press("Risolvi");
  await expect(say(demo)).toContainText("Nessuna soluzione", { timeout: 20_000 });
  await press("Vuota");
  await press("Risolvi");
  await expect(say(demo)).toContainText("Ma non è l’unica soluzione", { timeout: 20_000 });
  // The arrows go from box to box.
  await cells.nth(0).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(cells.nth(10)).toBeFocused();
  // In order, the hard one takes long enough to be stopped.
  await press("Difficile");
  for (const nth of [0, 1]) await demo.locator(".in-line").nth(nth).locator("label", { hasText: "No" }).click();
  await press("Risolvi");
  await press("Ferma");
  await expect(say(demo)).toContainText("Fermata dopo");
});

test("the timetable: requests granted, and two that clash", async ({ page }) => {
  const demo = await ready(page, "orario"), ask = (name: string) => demo.getByRole("button", { name, exact: true });
  await expect(say(demo)).toHaveText("Orario trovato, in 96 tentativi. Richieste: 0. Ore buche degli insegnanti: 2.");
  await expect(demo.locator(".plan tbody:not(.asked) td", { hasText: /\S/ })).toHaveCount(45);
  await goal(page, "clash", async () => {
    await ask("Italiano, a casa lunedì").click();
    await expect(say(demo)).toContainText("Richieste: 1.");
    await ask("Matematica, a casa lunedì").focus();
    await page.keyboard.press("Enter");
  });
  await expect(say(demo)).toHaveText("Nessun orario possibile. Non possono stare insieme: Italiano lunedì e Matematica lunedì.");
  await ask("Scienze, a casa mercoledì").click();
  await expect(demo.locator(".plan button[data-bad]")).toHaveCount(2);
  await expect(demo.locator(".plan button[aria-pressed='true']")).toHaveCount(3);
  await ask("Togli tutte le richieste").click();
  await expect(say(demo)).toContainText("Richieste: 0.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["count", "12", "81"], ["chain", "4", "6"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["three", "many", "knot"], ["stuck", "yes", "unknown"], ["first", "five", "two"], ["pieces", "rooms", "exams"], ["empty", "none", "last"]]) {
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
      const out = await demo.evaluate((el) => {
        const edge = el.querySelector(".stage")!.getBoundingClientRect().right;
        return [...el.querySelectorAll<HTMLElement>("*")].filter((inner) => !inner.closest(".sr-only, svg") && inner.getBoundingClientRect().width && inner.getBoundingClientRect().right > edge + 1).map((inner) => inner.className || inner.tagName);
      });
      expect(out, `${lang} ${name}`).toEqual([]);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
