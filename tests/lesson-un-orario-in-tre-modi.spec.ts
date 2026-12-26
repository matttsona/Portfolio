import { test, expect, type ElementHandle, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Lo stesso orario in tre modi": what the reader does in it. Its numbers: tests/unit/lesson-un-orario-in-tre-modi.test.ts.

const LESSON = "/learn/ai/ai-simbolica/un-orario-in-tre-modi";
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
const DEMOS = ["a-mano", "scritture", "passo", "gara", "esiste", "desideri", "malato"];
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

test("the small school by hand: a clash pointed at, then the timetable, with the keyboard", async ({ page }) => {
  const demo = await ready(page, "a-mano"), hours = demo.locator(".week td button"), subject = (name: string) => demo.locator(".week-keys button", { hasText: name });
  await subject("Italiano").click();
  await expect(say(demo)).toHaveText("1A, lunedì, ora 1: italiano. Ore vuote: 11. Scontri: 1. Chi insegna italiano è a casa lunedì.");
  await expect(demo.locator("td[data-bad]")).toHaveCount(1);
  await press(demo, "Azzera");
  await expect(say(demo)).toHaveText("1A, lunedì, ora 1: scegli una materia. Ore vuote: 12. Scontri: 0.");
  await goal(page, "solved", async () => {
    // (On the page the hours go line by line: the same hour of the three days.)
    const names = ["Matematica", "Scienze", "Italiano", "Matematica", "Italiano", "Tecnologia", "Scienze", "Matematica", "Matematica", "Italiano", "Tecnologia", "Italiano"];
    for (const [i, name] of names.entries()) {
      const slot = i % 6, line = (i < 6 ? 0 : 6) + (slot % 2) * 3 + Math.floor(slot / 2);
      await hours.nth(line).focus();
      await page.keyboard.press("Enter");
      await subject(name).focus();
      await page.keyboard.press("Space");
    }
  });
  await expect(say(demo)).toHaveText("Orario completo, senza scontri.");
});

test("a rule in its three writings", async ({ page }) => {
  const demo = await ready(page, "scritture");
  await expect(demo.locator("code")).toHaveText("ItaA1 \\= ItaB1");
  await expect(demo.locator(".gene-line i[data-bad]")).toHaveCount(4);
  await pick(demo, "Ore");
  await expect(demo.locator("code")).toHaveText("ora(ItaA1, GItaA1)");
  await expect(demo).toContainText("un obiettivo ora per ogni lezione: 12");
  await expect(demo.locator(".gene-line i[data-bad]")).toHaveCount(0);
});

test("the three ways, step by step to a timetable", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "passo");
  for (const [way, end] of [["Vincoli", "Orario trovato. Tentativi: 4."], ["Genetico", "Generazione 4. La stringa migliore non ha scontri. Prove: 146. Orario trovato."], ["Prolog", "Orario trovato. Passi: 187."]]) {
    await pick(demo, way);
    if (await step(demo, "restart").getAttribute("aria-disabled") !== "true") await step(demo, "restart").click();
    await expect(say(demo)).toHaveText("L’orario è vuoto. Vai avanti un passo alla volta.");
    await step(demo, "next").click();
    await step(demo, "next").click();
    await expect(say(demo)).not.toHaveText("L’orario è vuoto. Vai avanti un passo alla volta.");
    await step(demo, "back").click();
    for (let i = 0; i < 80 && await step(demo, "next").getAttribute("aria-disabled") !== "true"; i++) await step(demo, "next").click();
    await expect(say(demo)).toHaveText(end);
    await expect(demo.locator(".week tbody td", { hasText: /\S/ })).toHaveCount(12);
    await expect(demo.locator("td[data-bad]")).toHaveCount(0);
  }
});

test("the race: a draw by itself, five more, and the stop", async ({ page }) => {
  test.setTimeout(240_000);
  const demo = await ready(page, "gara");
  await expect(say(demo)).toHaveText("Sorteggio 1. Prolog: trovato, 199 passi. Vincoli: trovato, 4 tentativi. Genetico: trovato, 204 prove.", { timeout: 20_000 });
  await press(demo, "Un altro");
  await expect(say(demo)).toHaveText(/^Sorteggio 2\. .*Genetico: trovato, 146 prove\.$/, { timeout: 20_000 });
  await goal(page, "five", async () => {
    await pick(demo, "Media");
    await expect(say(demo)).toHaveText(/^Sorteggio 1\. Prolog: (trovato|fermato dopo 3 s), .* Vincoli: trovato, 62 tentativi\. Genetico: trovato, 1683 prove\.$/, { timeout: 60_000 });
    await press(demo, "Altri 5");
    await expect(say(demo)).toHaveText(/^Sorteggio 6\. .*Genetico: /, { timeout: 120_000 });
  });
  await startAndStop(demo, demo.locator(".demo-choice label", { hasText: "Grande" }));
  await expect(say(demo)).toHaveText("Fermo. Premi «Un altro» per ripartire.");
  await expect(demo.getByRole("button", { name: "Un altro" })).toHaveAttribute("aria-disabled", "false");
  // The draws of the medium school are still there.
  await pick(demo, "Media");
  await expect(say(demo)).toHaveText(/^Sorteggio 6\./);
  // With the memory it is another race: the same draw, and other attempts.
  await pick(demo, "Con memoria");
  await press(demo, "Un altro");
  await expect(say(demo)).toHaveText(/^Sorteggio 1\. .* Vincoli: trovato, 48 tentativi\. Genetico: trovato, 1683 prove\.$/, { timeout: 60_000 });
});

test("the four questions: it exists, it does not, unknown", async ({ page }) => {
  test.setTimeout(180_000);
  const demo = await ready(page, "esiste"), box = (way: string, question: string) => demo.getByRole("button", { name: new RegExp(`^${way}, .*A casa: ${question}: `) }), wait = { timeout: 60_000 };
  await box("Vincoli", "Ita e Mat lunedì").first().click();
  await expect(say(demo)).toHaveText("Vincoli, 0 tentativi: ha chiuso tutte le strade. Un orario non esiste.", wait);
  await box("Prolog", "Ita e Mat lunedì").first().click();
  await expect(say(demo)).toHaveText("Prolog, 1612 passi: ha chiuso tutte le strade. Un orario non esiste.", wait);
  await goal(page, "asked", async () => {
    const [friday, monday] = [demo.locator("tbody").nth(1).getByRole("button"), demo.locator("tbody").nth(2).getByRole("button")];
    await friday.nth(1).click();
    await expect(say(demo)).toHaveText("Vincoli, 39 tentativi: ecco un orario, quindi esiste.", wait);
    await monday.nth(1).click();
    await expect(say(demo)).toHaveText("Vincoli, 3 tentativi: ha chiuso tutte le strade. Un orario non esiste.", wait);
    await expect(monday.nth(1)).toHaveText("non c’è");
    await friday.nth(2).click();
    await expect(friday.nth(2)).toHaveText(/^(c’è|non so)$/, wait);
    await monday.nth(2).click();
    await expect(say(demo)).toHaveText(/^Genetico, sorteggio 1, .* restano scontri: [34]\. Tocca ancora per un altro sorteggio\.$/, wait);
    await expect(monday.nth(2)).toHaveText("non so");
    await monday.nth(2).click();
    await expect(say(demo)).toHaveText(/^Genetico, sorteggio 2, .* restano scontri: [34]\./, wait);
  });
  // Stopped is not an answer, and it goes on from there.
  const room = demo.locator("tbody").nth(3).getByRole("button");
  await startAndStop(demo, room.nth(1));
  await expect(room.nth(1)).toHaveText("non so");
  for (const done of ["20.000", "40.000"]) {
    await room.nth(1).click();
    await expect(say(demo)).toHaveText(`Vincoli, ${done} tentativi: fermato senza risposta. Tocca ancora per farlo continuare.`, wait);
  }
});

test("the wish: left out, as a rule, in the cost", async ({ page }) => {
  const demo = await ready(page, "desideri"), slider = (name: string) => demo.locator(".demo-slider", { hasText: name }).locator("input");
  await expect(say(demo)).toHaveText("Vincoli, 62 tentativi. Scontri: 0. Ore buche: 3, quante ne capitano.");
  await expect(slider("Peso scontri")).toBeHidden();
  await pick(demo, "Regola");
  await expect(say(demo)).toHaveText("Vincoli, con la regola «nessuna ora buca», 50 tentativi. Scontri: 0. Ore buche: 0.");
  await goal(page, "both", async () => {
    await pick(demo, "Nel costo");
    await slider("Peso scontri").fill("0");
    await expect(say(demo)).toHaveText(/Ore buche: 0\. Costo: 0 × \d+ \+ 0 = 0\.$/);
    await expect(demo.locator("td[data-bad]").first()).toBeVisible();
    await slider("Peso scontri").fill("1");
    await expect(say(demo)).toHaveText("Genetico, 2930 prove. Scontri: 0. Ore buche: 0. Costo: 1 × 0 + 0 = 0.");
  });
});

test("a teacher at home: how many hours change, in three ways", async ({ page }) => {
  const demo = await ready(page, "malato");
  await expect(say(demo)).toHaveText("Ore cambiate: 16 su 45. Il minimo possibile è 2.");
  await expect(demo.locator("td[data-fresh]")).toHaveCount(16);
  await pick(demo, "Prima il vecchio");
  await expect(say(demo)).toHaveText("Ore cambiate: 2 su 45. Il minimo possibile è 2.");
  await press(demo, "italiano, a casa lunedì");
  await expect(say(demo)).toHaveText("Dopo 1000 tentativi ha rinunciato al vecchio orario. Ore cambiate: 21 su 45. Il minimo possibile è 9.");
  await pick(demo, "Da capo");
  await press(demo, "scienze, a casa martedì");
  await expect(say(demo)).toHaveText("Ore cambiate: 19 su 45. Il minimo possibile è 0.");
  await goal(page, "still", async () => {
    await pick(demo, "Prima il vecchio");
    await expect(say(demo)).toHaveText("Ore cambiate: 0 su 45. Il minimo possibile è 0.");
  });
  await press(demo, "italiano, a casa mercoledì");
  await pick(demo, "Evolvi");
  await expect(say(demo)).toHaveText(/^Scontri rimasti: \d+\. Non si può usare\. Uno giusto esiste, e cambia 8 ore\.$/);
  await press(demo, "italiano, a casa lunedì");
  await expect(say(demo)).toHaveText("Ore cambiate: 11 su 45. Il minimo possibile è 9.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["strings", "180", "32400"], ["tries", "150", "146"], ["laboratory", "10", "20"], ["weight", "3", "4"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["units", "twelve", "both"], ["stuck", "none", "nothing"], ["which", "genetic", "constraints"]]) {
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
  // With their second slider, and with their longest sentences.
  for (const [name, way] of [["desideri", "Nel costo"], ["malato", "Evolvi"]]) {
    const demo = await ready(page, name);
    await pick(demo, way);
    await expect(say(demo)).not.toHaveText("Sto cercando.");
    await fits(demo, `${name}, ${way}`);
  }
  const sick = await ready(page, "malato");
  for (const [request, way, said] of [["italiano, a casa mercoledì", "Evolvi", /^Scontri rimasti/], ["italiano, a casa lunedì", "Prima il vecchio", /^Dopo 1000 tentativi/]] as const) {
    await press(sick, request);
    await pick(sick, way);
    await expect(say(sick)).toHaveText(said);
    await fits(sick, `malato, ${way}, ${request}`);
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
    // The tables of the text are whole too: nobody has to guess that they scroll.
    const tables = page.locator(`.body[data-locale="${lang}"] table:not(.demo *)`);
    expect(await tables.evaluateAll((all) => all.map((table) => table.scrollWidth - table.clientWidth)), lang).toEqual([0, 0, 0]);
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
