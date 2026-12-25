import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Giocare contro qualcuno": what the reader does in it. Its numbers: tests/unit/lesson-minimax.test.ts.

const LESSON = "/learn/ai/ai-simbolica/minimax";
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
const STEPPED = ["finale", "tagli"], MANUAL = ["tris", "albero", "ordine", "forza4", "orizzonte"];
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
    for (let i = 0; i < 30 && await step(demo, "next").getAttribute("aria-disabled") !== "true"; i++) await step(demo, "next").click();
    await expect(say(demo)).toContainText(name === "finale" ? "I valori delle tue mosse sono −1, 1, −1." : "Fine: 5 finali guardati su 8, e in cima c’è 5, come a mano.");
  }
});

test("noughts and crosses: a whole game with the keyboard alone, and the machine first", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "tris"), squares = demo.locator(".tris-board button");
  await expect(say(demo)).toHaveText("Tocca a te. Caselle libere: 9.");
  await demo.locator("label", { hasText: "In vista" }).click();
  await expect(squares.nth(4)).toHaveAccessibleName("Riga 2, colonna 2: libera, vale 0");
  await goal(page, "hold", async () => {
    // Always a square worth the most: nobody loses.
    for (let i = 0; i < 5; i++) {
      await expect(say(demo)).not.toHaveText("Tocca alla macchina.");
      if (/^Pari/.test(await say(demo).innerText())) break;
      const names = await squares.evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")!)), at = names.findIndex((name) => name.endsWith("vale 0"));
      await squares.nth(at).focus();
      await page.keyboard.press(i % 2 ? "Space" : "Enter");
      await expect(squares.nth(at)).toHaveAccessibleName(/✕, tua/);
    }
    await expect(say(demo)).toHaveText("Pari: nessuno ha tre segni in fila.");
  });
  // The machine opens in the centre: a side is a mistake.
  await demo.locator("label", { hasText: "Macchina" }).click();
  await expect(squares.nth(4)).toHaveAccessibleName(/○, della macchina/);
  await expect(squares.nth(1)).toHaveAccessibleName(/vale −1/);
  await expect(squares.nth(0)).toHaveAccessibleName(/vale 0/);
  await squares.nth(1).click();
  await expect(say(demo)).toHaveText("Tocca a te. La casella migliore vale −1: comunque giochi, la macchina può vincere.");
  await demo.getByRole("button", { name: "Nuova partita" }).click();
  await expect(demo.locator(".tris-board [data-last]")).toHaveCount(1);
});

test("the small tree: by hand, and in the best order", async ({ page }) => {
  let demo = await ready(page, "albero"), knot = (n: number) => demo.locator(".knot").nth(n - 1);
  await goal(page, "top", async () => {
    await knot(8).click();
    await expect(say(demo)).toHaveText("Qui scegli tu, e 3 non è il più alto dei due.");
    for (const n of [9, 10, 13, 14]) await knot(n).click();
    await knot(5).click();
    await expect(say(demo)).toHaveText("Qui sceglie l’altro: non ti lascia 8, se può darti meno.");
    for (const n of [4, 6, 2]) await knot(n).click();
    await expect(say(demo)).toContainText("In cima arriva 5");
  });
  demo = await ready(page, "ordine");
  await expect(say(demo)).toHaveText("Finali guardati: 8 su 8. In cima il valore è sempre 5. Non si salta niente.");
  await goal(page, "five", async () => { for (const n of [1, 2, 3, 5]) await knot(n).click(); });
  await expect(say(demo)).toHaveText("Finali guardati: 5 su 8. In cima il valore è sempre 5. Meno di così non si può.");
});

test("connect four: the machine answers, and is beaten when it looks one move ahead", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "forza4"), column = (n: number) => demo.locator(".four-column").nth(n - 1);
  await column(4).focus();
  await page.keyboard.press("Enter");
  await expect(say(demo)).toContainText("Posizioni guardate:");
  await expect(demo.locator(".mark-sheet")).toBeVisible();
  await demo.getByRole("button", { name: "Nuova partita" }).click();
  await expect(say(demo)).toHaveText("Tocca a te: scegli una colonna. I tuoi gettoni sono quelli pieni.");
  await slide(demo.getByRole("slider"), 1);
  await goal(page, "win", async () => {
    for (const [i, n] of [4, 3, 5, 2].entries()) {
      await column(n).click();
      if (i < 3) await expect(demo.locator(".four-column .other")).toHaveCount(i + 1);
    }
    await expect(say(demo)).toHaveText("Hai vinto tu.");
  });
});

test("the horizon", async ({ page }) => {
  const demo = await ready(page, "orizzonte");
  await expect(say(demo)).toHaveText("Guardando 4 mosse avanti, la macchina ti consiglia la colonna 4. Vede perse le colonne 1, 2, 5, 6, 7.");
  await goal(page, "sees", () => slide(demo.getByRole("slider"), 6));
  await expect(say(demo)).toHaveText("Guardando 6 mosse avanti, la macchina ti consiglia la colonna 3. Vede perse le colonne 1, 2, 4, 5, 6, 7.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["reply", "6", "2"], ["grow", "21", "343"], ["half", "81", "17"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["error", "win", "least"], ["skip", "hope", "skip"], ["same", "value", "work"], ["dice", "worst", "mean"]]) {
    for (const [option, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator(`label:has(input[value="${option}"])`).click();
      await check(exercise(page, id), verdict);
    }
  }
});

test("the board and the mark in the code change the demos", async ({ page }) => {
  const body = page.locator('.body[data-locale="it"]'), field = body.locator('input[data-param="board"]');
  const demo = await ready(page, "finale");
  await field.scrollIntoViewIfNeeded();
  // Another end, where nobody can win any more, and one that is not an end.
  await field.fill("1, -1, 1, 1, -1, -1, 0, 0, 0");
  await expect(demo.locator(".end-tree")).toBeVisible();
  for (let i = 0; i < 40 && await step(demo, "next").getAttribute("aria-disabled") !== "true"; i++) await step(demo, "next").click();
  await expect(say(demo)).toContainText("Finito");
  await field.fill("1, 1, 1, 0, 0, 0, -1, -1, -1");
  await expect(body.getByText("nessuno deve avere già tre segni in fila")).toBeVisible();
  const game = await ready(page, "forza4");
  for (const name of ["two", "three", "centre"]) await body.locator(`input[data-param="${name}"]`).fill("0");
  await game.locator(".four-column").nth(0).click();
  await expect(game.locator(".four-column b").nth(6)).toHaveText("0");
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
