import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Il margine più largo: SVM": what the reader does in it. Its numbers: tests/unit/lesson-svm.test.ts.

const LESSON = "/learn/ai/machine-learning/svm";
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
const DEMOS = ["a-mano", "sostegni", "manopola", "errore", "lontano", "codice", "disuguali"];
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

test("by hand: a border without mistakes, then a wide street", async ({ page }) => {
  const demo = await ready(page, "a-mano");
  await expect(say(demo)).toHaveText("Nessuno sbaglio sui 20. Strada larga 1,8 mm.");
  await choose(demo, "mostrati");
  await expect(say(demo)).toHaveText("Nessuno sbaglio sui 20. Strada larga 1,8 mm. Sui 194 nuovi: 27 sbagli.");
  await slide(demo, 50);
  await expect(say(demo)).toContainText("non c’è una strada libera");
  await goal(page, "wide", async () => {
    await slide(demo, 44);
    await slide(demo, 0.2, 1);
  });
  await expect(say(demo)).toHaveText("Nessuno sbaglio sui 20. Strada larga 3,5 mm. Sui 194 nuovi: 7 sbagli.");
});

test("the points that hold the street, and those that do not", async ({ page }) => {
  const demo = await ready(page, "sostegni"), press = (name: string) => demo.getByRole("button", { name, exact: true }).click();
  await expect(say(demo)).toHaveText("Strada larga 4. La reggono A, E e F.");
  await press("A");
  await expect(demo.getByRole("button", { name: "A", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(say(demo)).toHaveText("Strada larga 6,4. La reggono D e F.");
  await press("A");
  await goal(page, "still", async () => { for (const name of "BCDGH") await press(name); });
  await expect(say(demo)).toHaveText("Strada larga 4. La reggono A, E e F.");
  await press("A");
  await expect(say(demo)).toContainText("Un gruppo è vuoto");
  await check(exercise(page, "still"), "wrong");
});

test("the price of being inside, and what a mistake costs", async ({ page }) => {
  const knob = await ready(page, "manopola");
  await expect(say(knob)).toHaveText("C = 0,01: strada larga 4,33, la reggono 92 pinguini. Sbagli: 40 sui visti, 42 su quelli messi da parte.");
  await slide(knob, 12);
  await expect(say(knob)).toContainText("C = 100: strada larga 0,39");
  await goal(page, "chosen", () => slide(knob, 6));
  await expect(say(knob)).toHaveText("C = 1: strada larga 0,65, la reggono 33 pinguini. Sbagli: 8 sui visti, 8 su quelli messi da parte.");
  const cost = await ready(page, "errore");
  await slide(cost, 1);
  await expect(say(cost)).toHaveText("Punteggio 1: nella SVM paga 0, nella logistica 0,31.");
  // With the keyboard, one notch back.
  await cost.getByRole("slider").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(say(cost)).toHaveText("Punteggio 0,5: nella SVM paga 0,5, nella logistica 0,47.");
});

test("a far point, and a small group", async ({ page }) => {
  const far = await ready(page, "lontano");
  await goal(page, "pulled", () => slide(far, -4));
  await expect(say(far)).toContainText("la SVM non sbaglia, la logistica sbaglia 1 volta.");
  await slide(far, -3);
  await expect(say(far)).toContainText("nessuno dei due confini sbaglia");
  const few = await ready(page, "disuguali");
  await expect(say(few)).toHaveText("Pinguini nuovi riconosciuti: 85 maschi su 158 e 74 femmine su 75.");
  await goal(page, "both", () => slide(few, 6));
  await expect(say(few)).toHaveText("Pinguini nuovi riconosciuti: 141 maschi su 158 e 68 femmine su 75.");
});

test("the code: forward, back, and with another price", async ({ page }) => {
  const demo = await ready(page, "codice"), field = (name: string) => page.locator(`.body[data-locale="it"] input[data-param="${name}"]`);
  if (await step(demo, "restart").getAttribute("aria-disabled") !== "true") await step(demo, "restart").click();
  const first = "Hanno spinto 8 punti su 8. w = (0,24; 0,19), b = 0, strada larga 6,6.";
  await expect(say(demo)).toHaveText(first);
  await step(demo, "next").click();
  await expect(say(demo)).toContainText("Hanno spinto 3 punti su 8.");
  await step(demo, "back").click();
  await expect(say(demo)).toHaveText(first);
  await goal(page, "soft", () => field("C").fill("0.05"));
  await field("C").fill("20");
  await expect(page.locator('.body[data-locale="it"]').getByText("In C serve un numero fra 0,01 e 10.")).toBeVisible();
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["distance", "1", "2"], ["price", "3", "1,5"], ["pairs", "30", "15"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, ...options] of [["knob", "wider", "same", "narrower"], ["winner", "svm", "logistic", "neither"], ["meaning", "twice", "support", "far"]]) {
    for (const option of options) {
      await exercise(page, id).locator(`label:has(input[value="${option}"])`).click();
      await check(exercise(page, id), option === options.at(-1) ? "right" : "wrong");
    }
  }
});

test("on a phone, what changes, its sentence and the controls are seen together", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  for (const name of DEMOS) {
    const demo = await ready(page, name);
    if (name === "a-mano") await choose(demo, "mostrati");
    if (name === "lontano") await slide(demo, -8);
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
    // The tables of the mistakes: whole, the last column too.
    const tables = page.locator(`.body[data-locale="${lang}"] table:not(.sheet *, .demo *)`);
    await expect(tables).toHaveCount(2);
    expect(await tables.evaluateAll((all) => all.map((table) => Math.max(0, table.scrollWidth - table.clientWidth, Math.ceil(table.getBoundingClientRect().right) - innerWidth))), lang).toEqual([0, 0]);
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
