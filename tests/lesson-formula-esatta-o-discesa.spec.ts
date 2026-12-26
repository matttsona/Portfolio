import { test, expect, type ElementHandle, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Formula esatta o discesa?": what the reader does in it. Its numbers: tests/unit/lesson-formula-esatta-o-discesa.test.ts.

const LESSON = "/learn/ai/machine-learning/formula-esatta-o-discesa";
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
const DEMOS = ["a-mano", "equazioni", "lavoro", "gara", "cifre"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const pick = (demo: Locator, text: string) => demo.locator(".demo-choice label", { hasText: new RegExp(`^${text}$`) }).click();
const press = (demo: Locator, name: string) => demo.getByRole("button", { name, exact: true }).click();
/** Clicks what starts a search, and stops it at once, inside the page: from out here it could be over before the second click. */
const startAndStop = async (demo: Locator, start: Locator) => demo.evaluate((el, start) => new Promise<void>((done) => {
  const stop = [...el.querySelectorAll("button")].find(({ textContent }) => textContent === "Ferma")!;
  const seen = new MutationObserver(() => {
    if (stop.getAttribute("aria-disabled") === "true") return;
    seen.disconnect();
    stop.click();
    done();
  });
  seen.observe(stop, { attributeFilter: ["aria-disabled"] });
  start.click();
}), (await start.elementHandle()) as ElementHandle<HTMLElement>);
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

const slider = (demo: Locator, name: string) => demo.locator(".demo-slider", { hasText: name }).locator("input");
/** The draw is over, and nothing is under way: a race may take seconds on a busy computer. */
const raced = async (demo: Locator, words: RegExp) => expect(say(demo)).toHaveText(words, { timeout: 90_000 });

test("the same line by hand: seven steps, and not six or eight", async ({ page }) => {
  const demo = await ready(page, "a-mano");
  await expect(say(demo)).toHaveText("Nessun passo: la discesa parte da una retta piatta, a 0. A 18 °C la formula prevede 24,4. Le sono servite 36 moltiplicazioni e divisioni.");
  await goal(page, "near", async () => {
    await slider(demo, "Passi").fill("8");
    await check(exercise(page, "near"), "wrong");
    await slider(demo, "Passi").fill("7");
    await expect(say(demo)).toHaveText("7 passi, 182 moltiplicazioni. A 18 °C la discesa prevede 24,33, la formula 24,4: differenza 0,067.");
  });
});

test("the formula at work, step by step to the three weights", async ({ page }) => {
  const demo = await ready(page, "equazioni"), cells = demo.locator(".equations tbody td"), found = demo.locator(".found");
  await expect(cells.nth(0)).toHaveText("1,0");
  await expect(found).toHaveText("bici = ? + ? × temperatura + ? × sole");
  for (let i = 0; i < 5; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Dopo 352 giorni, tutti. Da qui in poi i giorni non servono più: bastano queste caselle.");
  await expect(cells).toHaveText(["352,0", "4491,6", "4800,4", "6156,2", "4491,6", "105.624,9", "78.508,2", "109.438,8", "4800,4", "78.508,2", "85.715,0", "103.480,1"]);
  await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Dalla riga 2 tolgo la riga 1 moltiplicata per 12,76, dalla riga 3 la riga 1 moltiplicata per 13,638. Il peso fisso sparisce da tutte e due.");
  await expect(demo.locator("td[data-gone]")).toHaveCount(2);
  for (let i = 0; i < 4; i++) await step(demo, "next").click();
  await expect(step(demo, "next")).toHaveAttribute("aria-disabled", "true");
  await expect(found).toHaveText("bici = 3,86 + 0,42 × temperatura + 0,60 × sole");
  await step(demo, "back").click();
  await expect(found).toHaveText("bici = ? + 0,42 × temperatura + 0,60 × sole");
});

test("the work and the memory, for any size", async ({ page }) => {
  const demo = await ready(page, "lavoro"), columns = slider(demo, "Colonne"), rows = slider(demo, "Righe");
  await expect(say(demo)).toHaveText("Righe: 1 milione. Colonne: 100. La formula costa come 26 passi della discesa su tutte le righe.");
  await goal(page, "hundred", async () => {
    await columns.fill("6");
    await check(exercise(page, "hundred"), "wrong");
    await columns.fill("7");
    await expect(say(demo)).toHaveText("Righe: 1 milione. Colonne: 500. La formula costa come 126 passi della discesa su tutte le righe.");
  });
  await goal(page, "stream", async () => {
    await pick(demo, "Memoria");
    await columns.fill("5");
    await rows.fill("6");
    await expect(say(demo)).toHaveText("Righe: 100 milioni. Colonne: 100. La tabella occupa 80 GB, le somme della formula 41 kB. In 16 GB la tabella non sta, le somme sì: le righe si possono leggere un po’ alla volta.");
  });
  await columns.fill("14");
  await expect(say(demo)).toContainText("le somme della formula 40 GB. In 16 GB non sta nessuna delle due.");
});

test("the race: a draw by itself, one more, the stop, and the four on the columns", async ({ page }) => {
  test.setTimeout(400_000);
  const demo = await ready(page, "gara"), rows = demo.locator(".race-table tbody tr");
  await raced(demo, /^100\.000 righe, un sorteggio\. Formula [\d,]+ m?s, discesa [\d,]+ m?s, mini-batch [\d,]+ m?s\.$/);
  await expect(rows).toHaveCount(12);
  // (The steps of a draw are always the same: the times are not.)
  await expect(rows.nth(2)).toHaveText(/^Discesa3120\.060/);
  await press(demo, "Un altro");
  await raced(demo, /^100\.000 righe, a metà di 2 sorteggi\. /);
  await startAndStop(demo, demo.locator(".demo-choice label", { hasText: "Somiglianti" }));
  await expect(say(demo)).toHaveText("Fermo. Premi «Un altro» per ripartire.");
  await expect(demo.getByRole("button", { name: "Un altro" })).toHaveAttribute("aria-disabled", "false");
  await pick(demo, "Slegate");
  await expect(say(demo)).toHaveText(/^100\.000 righe, a metà di 2 sorteggi\. /);
  await goal(page, "four", async () => {
    await demo.locator(".demo-choice").nth(0).locator("label", { hasText: "Colonne" }).click();
    for (const [kind, rule] of [["Slegate", "Buono"], ["Slegate", "Identico"], ["Somiglianti", "Identico"], ["Somiglianti", "Buono"]]) {
      await pick(demo, kind);
      await pick(demo, rule);
      await press(demo, "Un altro");
      await raced(demo, /^500 colonne, (un sorteggio|a metà di)/);
      if (rule === "Identico") await expect(say(demo)).toContainText("mini-batch non arrivata in");
    }
  });
});

test("two columns that look alike: the digits and the steps", async ({ page }) => {
  const demo = await ready(page, "cifre");
  await expect(say(demo)).toHaveText("Condizionamento: 2,6. Cifre giuste: 15 dalle somme, 15 con gli angoli retti. La discesa arriva a 3 cifre dopo 23 passi.");
  await slider(demo, "Differenza").fill("4");
  await expect(say(demo)).toHaveText("Condizionamento: 20.000. Cifre giuste: 7 dalle somme, 12 con gli angoli retti. La discesa arriva a 3 cifre dopo 1,4 miliardi di passi.");
  await expect(demo.locator(".digits").first().locator("i[data-right]")).toHaveCount(7);
  await goal(page, "narrow", async () => {
    await slider(demo, "Differenza").fill("0");
    await pick(demo, "× 1000");
    await expect(say(demo)).toContainText("Cifre giuste: 15 dalle somme, 15 con gli angoli retti. La discesa arriva a 3 cifre dopo 14 milioni di passi.");
  });
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["cells", "400", "230"], ["digits", "11", "6"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["rows", "formula", "same"], ["winner", "formula", "ask"], ["which", "sums", "batch"]]) {
    for (const [option, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator(`label:has(input[value="${option}"])`).click();
      await check(exercise(page, id), verdict);
    }
  }
});

test("on a phone the drawing, the controls and the sentence fit in the screen together", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const fits = async (demo: Locator, name: string) => {
    const tall = await demo.evaluate((el) => {
      const say = el.querySelector("[data-demo-say]")!, words = document.createRange();
      words.selectNodeContents(say);
      return Math.round(words.getBoundingClientRect().bottom - el.querySelector("[data-demo-stage]")!.getBoundingClientRect().top + (el.querySelector<HTMLElement>("[data-step-bar]")?.offsetHeight ?? 0));
    });
    expect(tall, name).toBeLessThanOrEqual(612);
  };
  for (const name of DEMOS) await fits(await ready(page, name), name);
  const tables = page.locator('.body[data-locale="it"] table:not(.demo *)');
  expect(await tables.evaluateAll((all) => all.map((table) => table.scrollWidth - table.clientWidth))).toEqual([0, 0, 0, 0, 0]);
  // With their longest sentences.
  const work = await ready(page, "lavoro");
  await pick(work, "Memoria");
  await slider(work, "Righe").fill("6");
  await fits(work, "lavoro, Memoria");
  const alike = await ready(page, "cifre");
  await slider(alike, "Differenza").fill("6");
  await fits(alike, "cifre, 0,000001");
  const race = await ready(page, "gara");
  await pick(race, "Identico");
  await raced(race, /mini-batch non arrivata/);
  await fits(race, "gara, Identico");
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
    // The tables of the text are whole too: nobody has to guess that they scroll.
    const tables = page.locator(`.body[data-locale="${lang}"] table:not(.demo *)`);
    expect(await tables.evaluateAll((all) => all.map((table) => table.scrollWidth - table.clientWidth)), lang).toEqual([0, 0, 0, 0, 0]);
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
