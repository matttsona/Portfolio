import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Cercare una strada": what the reader does in it. Its search is checked in tests/unit/lesson-ricerca.test.ts.

const LESSON = "/learn/ai/ai-simbolica/ricerca";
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
const STEPPED = ["cieche", "costo", "stima", "troppo", "mappa", "citta"], MANUAL = ["a-mano", "segni"];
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

test("every demo with steps goes forward and back, and Dijkstra to its end", async ({ page }) => {
  test.slow();
  for (const name of STEPPED) {
    const demo = await ready(page, name), first = await say(demo).innerText();
    await step(demo, "next").click();
    await expect(say(demo), name).not.toHaveText(first);
    await step(demo, "back").click();
    await expect(say(demo), name).toHaveText(first);
  }
  const demo = await ready(page, "costo");
  while (await step(demo, "next").getAttribute("aria-disabled") !== "true") await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Rifugio è l’arrivo: Borgo → Fonte → Pozzo → Ponte → Rifugio. Sono 4 + 4 + 4 + 5 = 17 km. Posti guardati: 9.");
});

test("the demos the reader changes, and the exercises that ask for them", async ({ page }) => {
  test.slow();
  const goal = async (id: string, act: () => Promise<unknown>) => {
    await check(exercise(page, id), "wrong");
    await act();
    await check(exercise(page, id), "right");
  };
  let demo = await ready(page, "a-mano");
  await goal("best", async () => {
    // The way back has its own place, the first, whatever there is beside it.
    const back = demo.locator(".way-exits button").first();
    await expect(back).toHaveText("Un passo indietro");
    await expect(back).toHaveAttribute("aria-disabled", "true");
    for (const name of ["Cava", "Un passo indietro", "Fonte", "Pozzo", "Ponte", "Rifugio"]) await demo.getByRole("button", { name }).click();
  });
  await expect(say(demo)).toHaveText("Sei arrivato: Rifugio. In tutto 4 + 4 + 4 + 5 = 17 km.");

  demo = await ready(page, "segni");
  await demo.locator("select").selectOption({ label: "Torre" });
  await expect(say(demo)).toHaveText("Per Torre: 11 + 6 = 17. La vera strada più corta che passa di lì è di 11 + 12 = 23 km.");

  demo = await ready(page, "troppo");
  await goal("worse", () => demo.locator("input[type=range]").fill("3"));

  demo = await ready(page, "mappa");
  const row = (name: string) => demo.locator(".way-results label", { hasText: name });
  await expect(row("Greedy")).toContainText("25 km");
  await goal("lucky", async () => {
    await demo.locator("select").nth(2).selectOption({ label: "Fonte – Torre" });
    await demo.getByRole("button", { name: "Chiudi" }).click();
  });
  await expect(row("Greedy")).toContainText("17 km");
  await demo.getByRole("button", { name: "Riapri" }).click();
  await demo.getByRole("button", { name: "Un km in più" }).click();
  await expect(demo.locator("output").first()).toHaveText("10 km");
  // The start given to the goal: the two change places.
  await demo.locator("select").nth(0).selectOption({ label: "Rifugio" });
  await expect(demo.locator("select").nth(1).locator("option:checked")).toHaveText("Borgo");

  demo = await ready(page, "citta");
  const astar = demo.locator(".way-results label", { hasText: "A*" });
  await expect(astar).toContainText("1762 m");
  await page.locator('.body[data-locale="it"] input[data-param="weight"]').fill("3");
  await expect(astar).toContainText("2017 m");
  await expect(demo.getByRole("link", { name: "OpenStreetMap" })).toBeVisible();
});

test("the other exercises, wrong and right", async ({ page }) => {
  test.slow();
  for (const [answer, verdict] of [["12", "wrong"], ["81", "right"]] as const) {
    await exercise(page, "grow").locator("input[data-answer]").fill(answer);
    await check(exercise(page, "grow"), verdict);
  }
  for (const [id, bad, good] of [["next", "new", "old"], ["fewest", "km", "roads"], ["stop", "all", "sure"], ["which", "a", "b"], ["zero", "greedy", "dijkstra"], ["time", "average", "top"], ["choose", "greedy", "astar"]]) {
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
    const wide = await page.evaluate((lang) => [...document.querySelectorAll<HTMLElement>(`.body[data-locale="${lang}"] :is(table, math)`)].filter((el) => el.getBoundingClientRect().width && el.getBoundingClientRect().right > innerWidth).map((el) => el.textContent!.slice(0, 60)), lang);
    expect(wide, lang).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
