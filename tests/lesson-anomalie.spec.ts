import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Trovare le anomalie": what the reader does in it. Its numbers: tests/unit/lesson-anomalie.test.ts.

const LESSON = "/learn/ai/machine-learning/anomalie";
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
const DEMOS = ["a-mano", "due-misure", "tagli", "densita", "soglia", "gara", "gruppo"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);
const slide = (demo: Locator, value: number, which = 0) => demo.getByRole("slider").nth(which).evaluate((el: HTMLInputElement, v) => {
  el.value = String(v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}, value);
const choose = (demo: Locator, name: string) => demo.locator(".demo-choice label", { hasText: name }).click();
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

/** Takes the little square from one place of the drawing to another, in shares of its width and height. */
async function drag(page: Page, demo: Locator, from: [number, number], to: [number, number]) {
  const canvas = demo.locator("canvas").first();
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!, at = ([x, y]: [number, number]) => [box.x + x * box.width, box.y + y * box.height] as const;
  await page.mouse.move(...at(from));
  await page.mouse.down();
  await page.mouse.move(...at(to), { steps: 4 });
  await page.mouse.up();
}

test("by hand: the mean lets the odd payment through, the median does not, until they are half", async ({ page }) => {
  const demo = await ready(page, "a-mano");
  await expect(say(demo)).toHaveText("Media 15,7 €, deviazione standard 14,9 €. 60 € sta a 2,98 deviazioni: nessun allarme.");
  await slide(demo, 100);
  await expect(say(demo)).toContainText("100 € sta a 2,99 deviazioni: nessun allarme.");
  await choose(demo, "mediana");
  await slide(demo, 60);
  await expect(say(demo)).toHaveText("Mediana 11 €, distanza tipica 2 €. 60 € sta a 24,5 distanze tipiche: allarme.");
  await slide(demo, 4, 1);
  await expect(say(demo)).toContainText("a 19,6 distanze tipiche: allarme.");
  await goal(page, "broken", () => slide(demo, 5, 1));
  await expect(say(demo)).toContainText("60 € sta a 1 distanza tipica: nessun allarme.");
  // The ordinary payments can be written again; nine equal ones leave no ruler, and are refused.
  const usual = page.locator('.body[data-locale="it"] input[data-param="usual"]');
  await slide(demo, 1, 1);
  await usual.fill("20, 21, 22, 23, 24, 25, 26, 27, 28");
  await expect(say(demo)).toHaveText(/^Mediana 24,5 €/);
  await usual.fill("20, 21");
  await expect(page.locator('.body[data-locale="it"]').getByText("usual vuole nove numeri fra 1 e 50, separati da virgole.")).toBeVisible();
});

test("two measures: common in each column, far from all", async ({ page, isMobile }) => {
  const demo = await ready(page, "due-misure");
  await goal(page, "hidden", async () => {
    await slide(demo, 8.2);
    await slide(demo, 52, 1);
  });
  await expect(say(demo)).toHaveText("Alle 8:12, 52 €. Ora: a 0,9 deviazioni dalla media. Euro: a 1. Pagamento più vicino: a 1,7.");
  if (isMobile) return;
  const at = await demo.locator("canvas").evaluate((el) => {
    const { width, height } = el.getBoundingClientRect(), place = (hour: number, euros: number) => [(32 + ((width - 42) * (hour - 5)) / 19) / width, (22 + (height - 64) * (1 - euros / 90)) / height] as [number, number];
    return { from: place(8.2, 52), to: place(20.5, 50) };
  });
  await drag(page, demo, at.from, at.to);
  await expect(say(demo)).toContainText(/^Alle 20:(24|30|36), (49|50|51) €\./);
});

test("random cuts: four are enough here, nine there", async ({ page }) => {
  const demo = await ready(page, "tagli");
  if (await step(demo, "restart").getAttribute("aria-disabled") !== "true") await step(demo, "restart").click();
  await expect(say(demo)).toHaveText("Nessun taglio: nel riquadro ci sono 71 pagamenti.");
  await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Taglio 1, alle 10:58: ne restano 41.");
  for (let i = 0; i < 3; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Taglio 4, a 47,3 €: è solo. Media su 100 alberi: 3,7 tagli.");
  await goal(page, "unlucky", () => slide(demo, 7));
  await choose(demo, "comune");
  await check(exercise(page, "unlucky"), "wrong");
});

test("two crowds, and where to stop", async ({ page }) => {
  const crowds = await ready(page, "densita");
  await expect(say(crowds)).toHaveText("Con 5 vicini A è al posto 15 su 61, dal più strano.");
  await goal(page, "first", () => choose(crowds, "LOF"));
  await slide(crowds, 30);
  await expect(say(crowds)).toHaveText("Con 30 vicini A è al posto 60 su 61, dal più strano.");
  const alarms = await ready(page, "soglia");
  await expect(say(alarms)).toHaveText("100 allarmi: 9 frodi e 91 pagamenti onesti. Precisione 9%, richiamo 90%, accuratezza 95,4%.");
  await goal(page, "nine", () => slide(alarms, 12));
  await slide(alarms, 0);
  await expect(say(alarms)).toHaveText("Nessun allarme e nessuna frode trovata. Accuratezza 99,5%.");
});

test("the race, and frauds that keep each other company", async ({ page }) => {
  const race = await ready(page, "gara");
  await expect(say(race)).toHaveText("Satellite: 5803 casi, 71 anomalie. 71 casi presi a caso ne conterrebbero in media 0,9.");
  await expect(race.locator(".race")).toHaveText("colonna49centro59distanza28LOF5foresta62");
  await goal(page, "local", () => slide(race, 3));
  await expect(race.locator(".race")).toHaveText(/^colonna16centro8distanza39LOF45foresta\d$/);
  const group = await ready(page, "gruppo");
  await expect(say(group)).toHaveText("5 frodi uguali: fra i primi 5 posti ne trova 5.");
  await slide(group, 6);
  await expect(say(group)).toHaveText("6 frodi uguali: fra i primi 6 posti ne trova 0.");
  await slide(group, 12);
  await goal(page, "twelve", () => slide(group, 12, 1));
  await choose(group, "foresta");
  await expect(say(group)).toHaveText(/^12 frodi uguali: fra i primi 12 posti ne trova [2-4]\.$/);
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["first-cut", "50", "80"], ["ratio", "12", "3"], ["bayes", "90", "8"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const option of ["fraud", "broken", "new"]) {
    await exercise(page, "december").locator(`label:has(input[value="${option}"])`).click();
    await check(exercise(page, "december"), option === "new" ? "right" : "wrong");
  }
});

test("on a phone, what changes, its sentence and the controls are seen together", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  for (const name of DEMOS) {
    const demo = await ready(page, name);
    if (name === "tagli") for (let i = 0; i < 4; i++) await step(demo, "next").click({ timeout: 2000 }).catch(() => {});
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
    // The formulas are whole.
    const formulas = await page.locator(`.body[data-locale="${lang}"] math[display="block"]`).evaluateAll((all) => all.map((math) => { const parent = math.parentElement!; return parent.scrollWidth - parent.clientWidth; }));
    expect(formulas, lang).toEqual([0, 0, 0]);
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
