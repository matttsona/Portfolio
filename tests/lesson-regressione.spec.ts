import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "La regressione lineare": what the reader does in it. Its numbers are checked in
// tests/unit/lesson-regressione.test.ts.

const LESSON = "/learn/ai/machine-learning/regressione-lineare";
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
const STEPPED = ["quadrati", "conto", "codice", "vero", "anscombe"], MANUAL = ["a-mano", "due-numeri", "mappa", "simboli", "fuori", "lontano", "rovescio"];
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
  let demo = await ready(page, "quadrati");
  for (let i = 0; i < 5; i++) await step(demo, "next").click();
  await expect(say(demo)).toContainText("Quadrato 7,5 × 7,5 = 56,25. Somma finora 86.");
  await expect(demo.locator(".sums tbody tr")).toHaveCount(6);
  demo = await ready(page, "conto");
  for (let i = 0; i < 7; i++) await step(demo, "next").click();
  await expect(say(demo)).toContainText("a = 416 / 520 = 0,8");
  await step(demo, "next").click();
  await expect(say(demo)).toContainText("b = 18 − 0,8 × 10 = 10. La somma dei quadrati dei residui è 33,2");
});

test("the demos to try by hand, and the exercises that ask for them", async ({ page }) => {
  test.slow();
  const goal = async (id: string, act: () => Promise<unknown>) => {
    await check(exercise(page, id), "wrong");
    await act();
    await check(exercise(page, id), "right");
  };
  let demo = await ready(page, "a-mano");
  await goal("near", async () => {
    await slide(demo.getByRole("slider").first(), 10);
    await slide(demo.getByRole("slider").last(), 26);
    await expect(say(demo)).toHaveText("Per 18 gradi la tua retta risponde 24,4 mila bici. Il giorno più lontano è quello a 17 gradi: 4,6 mila bici.");
  });
  demo = await ready(page, "due-numeri");
  await goal("city", async () => {
    await slide(demo.getByRole("slider").nth(0), 0.5);
    await slide(demo.getByRole("slider").nth(1), 4);
  });
  demo = await ready(page, "mappa");
  await expect(say(demo)).toContainText("somma dei quadrati 366");
  await goal("bottom", async () => {
    await slide(demo.getByRole("slider").first(), 0.8);
    await slide(demo.getByRole("slider").last(), 10);
    await expect(say(demo)).toHaveText("Retta con a = 0,8 e b = 10: somma dei quadrati 33,2. La più bassa trovata finora: 33,2.");
  });
  demo = await ready(page, "codice");
  await goal("down", () => page.locator('.body[data-locale="it"] input[data-param="y"]').fill("40, 12, 18, 22, 19, 0"));
  demo = await ready(page, "fuori");
  await goal("below", () => slide(demo.getByRole("slider"), -20));
  await expect(say(demo)).toContainText("−10,1 mila bici. Nessun giorno vero");
  await slide(demo.getByRole("slider"), 33);
  await expect(say(demo)).toContainText("guardali con «Tutti»");
  await demo.locator("label", { hasText: "Tutti" }).click();
  await expect(say(demo)).toHaveText("A 33 gradi la retta risponde 40,8 mila bici. I giorni veri entro un grado sono 4, in media 21,3 mila.");
  demo = await ready(page, "lontano");
  await goal("pull", async () => {
    await demo.locator("label", { hasText: "Mettilo nel conto" }).click();
    await expect(say(demo)).toContainText("pendenza 0,46");
    await slide(demo.getByRole("slider").first(), 25);
    await slide(demo.getByRole("slider").last(), 0);
  });
  demo = await ready(page, "rovescio");
  await demo.locator("label", { hasText: "I gradi" }).click();
  await expect(say(demo)).toContainText("0,9 gradi in più");
  demo = await ready(page, "simboli");
  await expect(say(demo)).toHaveText("Giorno 5: x = 17, y = 19, ŷ = 23,6, e = −4,6. Con questa retta S(a, b) = 33,2.");
});

test("the line and the map answer to the pointer", async ({ page, isMobile }) => {
  const at = async (canvas: Locator, x: number, y: number) => {
    const box = (await canvas.boundingBox())!;
    return [box.x + 30 + x * (box.width - 42), box.y + box.height - 36 - y * (box.height - 60)] as const;
  };
  let demo = await ready(page, "mappa");
  const map = demo.locator("canvas").last();
  await map.evaluate((el) => el.scrollIntoView({ block: "center" }));
  // The bottom of the valley: a = 0.8, b = 10.
  const bottom = await at(map, 0.5, 0.5);
  if (isMobile) await page.touchscreen.tap(...bottom);
  else await page.mouse.click(...bottom);
  await expect(say(demo)).toContainText("somma dei quadrati 33,2");
  if (isMobile) return;
  await page.mouse.move(...bottom);
  await page.mouse.down();
  await page.mouse.move(...(await at(map, 1 / 6, 0.9)), { steps: 8 });
  await page.mouse.up();
  await expect(say(demo)).toHaveText("Retta con a = 0 e b = 18: somma dei quadrati 366. La più bassa trovata finora: 33,2.");
  demo = await ready(page, "a-mano");
  const plot = demo.locator("canvas");
  await plot.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.mouse.move(...(await at(plot, 10 / 37, 18 / 40)));
  await page.mouse.down();
  await page.mouse.move(...(await at(plot, 10 / 37, 10 / 40)), { steps: 6 });
  await page.mouse.up();
  await expect(demo.getByRole("slider").first()).toHaveValue("10");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["predict", "12", "22"], ["residual", "-3", "3"], ["slope", "5", "2,5"], ["mae", "-1,5", "3"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["pair", "second", "first"], ["contour", "slope", "sum"], ["unit", "always", "mean"], ["cause", "both", "no"], ["flat", "gift", "metre"], ["bug", "residual", "add"]]) {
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
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
