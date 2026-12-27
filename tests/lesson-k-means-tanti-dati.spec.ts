import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "K-means su tanti dati": what the reader does in it. Its numbers: tests/unit/lesson-k-means-tanti-dati.test.ts.

const LESSON = "/learn/ai/machine-learning/k-means-tanti-dati";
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
const DEMOS = ["arrivi", "manciate", "memoria", "spostare", "gara", "quadro", "ordine"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);
const slide = (demo: Locator, value: number, which = 0) => demo.getByRole("slider").nth(which).evaluate((el: HTMLInputElement, v) => {
  el.value = String(v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}, value);
const pick = (demo: Locator, which: number, value: string) => demo.locator(".demo-choice").nth(which).locator("label", { hasText: new RegExp(`^${value}$`) }).click();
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

const answer = async (page: Page, id: string, wrong: string, right: string) => {
  for (const [value, verdict] of [[wrong, "wrong"], [right, "right"]] as const) {
    await exercise(page, id).getByRole("textbox").fill(value);
    await check(exercise(page, id), verdict);
  }
};
const choice = async (page: Page, id: string, wrong: string, right: string) => {
  for (const [text, verdict] of [[wrong, "wrong"], [right, "right"]] as const) {
    await exercise(page, id).locator("label", { hasText: text }).click();
    await check(exercise(page, id), verdict);
  }
};

test("by hand: a quarter of the way for the fourth delivery", async ({ page }) => {
  const demo = await ready(page, "arrivi");
  await expect(say(demo)).toHaveText("Consegna 2, al km 8. Il deposito era al km 4 e va al km 8. La media delle prime 2 è 6: non ci sei.");
  await goal(page, "fourth", async () => {
    await slide(demo, 4);
    await pick(demo, 0, "1/4");
  });
  await expect(say(demo)).toHaveText("Consegna 4, al km 9. Il deposito era al km 5 e va al km 6. La media delle prime 4 è 6: ci sei.");
  await answer(page, "heavy", "45", "20,5");
});

test("a handful at a time, to the end of one reading", async ({ page }) => {
  const demo = await ready(page, "manciate");
  await expect(say(demo)).toHaveText("Venti depositi, messi su venti consegne estratte a caso. Totale 33.722. Nessuna distanza misurata.");
  await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Manciata 1: 64 consegne lette, 1280 distanze. Totale 10.514.");
  for (let i = 0; i < 10; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Manciata 313: 20.000 consegne lette, 400.000 distanze. Totale 4414.");
  await slide(demo, 1);
  // (Another draw, seen at the same step.)
  await expect(say(demo)).toHaveText("Manciata 313: 20.000 consegne lette, 400.000 distanze. Totale 5155.");
  await answer(page, "work", "640", "12800");
  await choice(page, "stay", "altre dieci volte", "resta lì");
});

test("the memory, and the depot that moves", async ({ page }) => {
  const memory = await ready(page, "memoria");
  await expect(say(memory)).toHaveText("Passo 0: nessuna manciata perde peso. È la media di prima.");
  await goal(page, "half", () => slide(memory, 7));
  await expect(say(memory)).toHaveText("Passo 7%. Rispetto all’ultima manciata, quella di 10 fa conta 48 su cento, quella di 30 fa 11 su cento.");
  const demo = await ready(page, "spostare");
  await expect(say(demo)).toHaveText("Totale 80,5. K-means è fermo qui.");
  await goal(page, "low", async () => {
    await pick(demo, 0, "3");
    await expect(say(demo)).toHaveText("Senza il deposito 3 il totale salirebbe di 93,1. Scegli dove metterlo.");
    await pick(demo, 0, "1");
    await pick(demo, 1, "4");
  });
  await expect(say(demo)).toHaveText("Il deposito 1 va accanto al 4, poi un giro di k-means. Totale: da 80,5 a 11,8.");
  await answer(page, "cost", "24", "17");
});

test("the race: a city by itself, one more, and the stop", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "gara"), rows = demo.locator(".many-table tbody tr");
  await expect(say(demo)).toHaveText("Una città. Alla fine: K-means 3,8%, Mini-batch 14,2%, E-means 0%.", { timeout: 60_000 });
  await expect(rows).toHaveCount(3);
  await demo.getByRole("button", { name: "Un’altra città" }).click();
  await expect(say(demo)).toContainText("Città corse: 2.", { timeout: 60_000 });
  // (Clicked inside the page: from out here the run could be over before the second click.)
  await demo.evaluate((el) => new Promise<void>((done) => {
    const [one, stop] = el.querySelectorAll<HTMLButtonElement>(".many-button");
    const seen = new MutationObserver(() => {
      if (stop.getAttribute("aria-disabled") === "true") return;
      seen.disconnect();
      stop.click();
      done();
    });
    seen.observe(stop, { attributeFilter: ["aria-disabled"] });
    one.click();
  }));
  await expect(say(demo)).toContainText("Città corse: 2.");
  await expect(demo.getByRole("button", { name: "Un’altra città" })).toHaveAttribute("aria-disabled", "false");
});

test("the painting: a red sun costs", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "quadro");
  await expect(say(demo)).toContainText("K-means, letture del quadro: 1. Totale", { timeout: 60_000 });
  await goal(page, "sun", async () => {
    await slide(demo, 2);
    await slide(demo, 7, 1);
    await expect(say(demo)).toHaveText("K-means, letture del quadro: 3. Totale 19,4% sopra il più basso che conosciamo.", { timeout: 60_000 });
  });
  await pick(demo, 0, "E-means");
  await expect(say(demo)).toHaveText("E-means, letture del quadro: 3. Totale 0% sopra il più basso che conosciamo.", { timeout: 60_000 });
  await answer(page, "round", "19840", "413623904");
});

test("the order of the file", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "ordine"), toEnd = async () => {
    await step(demo, "restart").click();
    for (let i = 0; i < 16; i++) await step(demo, "next").click();
  };
  for (let i = 0; i < 16; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Lette 20.000 consegne; i punti grossi sono le ultime. Totale 32.111.");
  await pick(demo, 0, "Mescolate");
  await toEnd();
  await expect(say(demo)).toContainText("Totale 3238.");
});

test("on a phone, what changes, its sentence and the controls are seen together", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  for (const name of DEMOS) {
    const demo = await ready(page, name);
    if (name === "gara" || name === "quadro") await expect(say(demo)).toContainText("%", { timeout: 60_000 });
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
    // The tables of the text: whole, the last column too.
    const tables = page.locator(`.body[data-locale="${lang}"] table:not(.sheet *, .demo *)`);
    await expect(tables).toHaveCount(6);
    expect(await tables.evaluateAll((all) => all.map((table) => Math.max(0, table.scrollWidth - table.clientWidth, Math.ceil(table.getBoundingClientRect().right) - innerWidth))), lang).toEqual([0, 0, 0, 0, 0, 0]);
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
