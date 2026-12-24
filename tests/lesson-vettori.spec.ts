import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Vettori, matrici e distanze": what the reader does in it. Its numbers:
// tests/unit/lesson-vettori.test.ts.

const LESSON = "/learn/ai/fondamenti/vettori-e-matrici";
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
const STEPPED = ["tabella"], MANUAL = ["gusti", "passi", "angolo", "distanze", "trasforma"];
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
  let demo = await ready(page, "gusti");
  await expect(say(demo)).toHaveText("Gusti (3; 1). Punteggi: Rapina 16, Fuga 12, Vulcano 10, Nozze −2, Silenzio −10, Lettere −11.");
  await goal("silence", async () => {
    await slide(demo.getByRole("slider", { name: "Azione" }), -1);
    await slide(demo.getByRole("slider", { name: "Commedia" }), -4);
  });
  demo = await ready(page, "passi");
  await goal("reach", async () => {
    await slide(demo.getByRole("slider", { name: "Volte la prima" }), 2);
    await slide(demo.getByRole("slider", { name: "Volte la seconda" }), 1);
  });
  await expect(say(demo)).toHaveText("2 × (2; 1) + 1 × (−1; 2) = (3; 4). È il punto cerchiato.");
  demo = await ready(page, "angolo");
  await expect(say(demo)).toHaveText("Angolo 30°, coseno 0,87. Prodotto scalare: 4 × 3 × 0,87 ≈ 10,39.");
  await goal("right", () => slide(demo.getByRole("slider", { name: "Angolo" }), 90));
  await expect(say(demo)).toHaveText("Angolo 90°, coseno 0. Prodotto scalare: 4 × 3 × 0 = 0.");
  demo = await ready(page, "distanze");
  await expect(say(demo)).toHaveText("Da te, (2; 2): Ada 4,24, Bruno 2,83, Carla 3. La persona più vicina è Bruno.");
  await demo.locator("label", { hasText: "Manhattan" }).click();
  await expect(say(demo)).toHaveText("Da te, (2; 2): Ada 6, Bruno 4, Carla 3. La persona più vicina è Carla.");
  await demo.locator("label", { hasText: "Coseno" }).click();
  await expect(say(demo)).toHaveText("Da te, (2; 2): Ada 0, Bruno 0,29, Carla 0,68. La persona più vicina è Ada.");
  await goal("ada", async () => {
    for (const name of ["Azione", "Commedia"]) await slide(demo.getByRole("slider", { name }), 4);
  });
  demo = await ready(page, "tabella");
  for (let i = 0; i < 11; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Silenzio: (−2) × 3 + (−4) × 1 + 5 × (−2) = −20. Primo in classifica: Fuga.");
  await expect(demo.locator("td.score")).toHaveText(["8", "14", "6", "−20"]);
  await goal("volcano", () => page.locator('.body[data-locale="it"] input[data-param="tastes"]').fill("3, 1, 2"));
  demo = await ready(page, "trasforma");
  await goal("flat", () => demo.locator("label", { hasText: "Schiaccia" }).click());
  await expect(say(demo)).toHaveText("Righe della matrice: (1; 0,5) e (0,5; 0,25). La freccia (1; 0) va in (1; 0,5), la freccia (0; 1) in (0,5; 0,25).");
});

test("the arrow of the tastes is dragged by its tip", async ({ page, isMobile }) => {
  test.skip(isMobile, "With a mouse; on a phone the sliders are there too");
  const demo = await ready(page, "gusti"), canvas = demo.locator("canvas");
  await canvas.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = (await canvas.boundingBox())!;
  // (The plane: 24 px above, 38 below, 30 to the left, 10 to the right; 11.6 units high.)
  const unit = (box.height - 62) / 11.6, x = box.x + 30 + (box.width - 40) / 2, y = box.y + 24 + (box.height - 62) / 2;
  await page.mouse.move(x + 3 * unit, y - unit);
  await page.mouse.down();
  await page.mouse.move(x - 2 * unit, y + 3 * unit, { steps: 6 });
  await page.mouse.up();
  await expect(say(demo)).toContainText("Gusti (−2; −3).");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["length", "14", "10"], ["score", "10", "2"], ["taxi", "5", "7"], ["cost", "1050", "50000"], ["column", "6", "7"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["double", "order", "same"], ["articles", "euclidean", "cosine"], ["scale", "rooms", "rent"], ["opposite", "useless", "reverse"]]) {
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
