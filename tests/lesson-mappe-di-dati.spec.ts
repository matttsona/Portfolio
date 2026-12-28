import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Mappe di dati": what the reader does in it. Its numbers: tests/unit/lesson-mappe-di-dati.test.ts.
// (A long descent turns the last digit of an exponential into another map, and engines differ there: hence the ranges.)

const LESSON = "/learn/ai/machine-learning/mappe-di-dati";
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
const DEMOS = ["a-mano", "ascolto", "sei", "cifre", "gruppi", "rumore", "partenze"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);
const slide = (demo: Locator, value: number, which = 0) => demo.locator(".demo-slider:not([hidden]) input[type=range]").nth(which).evaluate((el: HTMLInputElement, v) => {
  el.value = String(v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}, value);
const choose = (demo: Locator, name: string, which = 0) => demo.locator(".demo-choice").nth(which).locator("label").filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) }).click();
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

test("four points: five distances right, then none very wrong", async ({ page }) => {
  const demo = await ready(page, "a-mano");
  await expect(say(demo)).toHaveText(/^Giuste, a meno del 5%: 3 distanze su 6\./);
  await goal(page, "five", () => slide(demo, -0.86, 1));
  await expect(say(demo)).toHaveText("Giuste, a meno del 5%: 5 distanze su 6. La più sbagliata è CD: 1,72 invece di 1.");
  await goal(page, "fair", async () => {
    for (const [name, x, y] of [["A", -0.42, -0.42], ["B", 0.42, -0.42], ["C", 0.42, 0.42], ["D", -0.42, 0.42]] as const) {
      await choose(demo, name);
      await slide(demo, x);
      await slide(demo, y, 1);
    }
  });
  await expect(say(demo)).toHaveText(/^Giuste, a meno del 5%: 0 distanze su 6\. La più sbagliata è .*: 1,19 invece di 1\.$/);
});

test("four points: a point is moved with the mouse too", async ({ page, isMobile }) => {
  test.skip(isMobile, "the mouse");
  const demo = await ready(page, "a-mano"), canvas = demo.locator("canvas"), before = await say(demo).textContent();
  await canvas.scrollIntoViewIfNeeded();
  // C is straight above D: down the middle of the drawing until something is taken.
  const box = (await canvas.boundingBox())!;
  for (let y = 0.1; y < 0.6 && await say(demo).textContent() === before; y += 0.08) {
    await page.mouse.move(box.x + box.width / 2, box.y + y * box.height);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 40, box.y + y * box.height, { steps: 4 });
    await page.mouse.up();
  }
  await expect(say(demo)).not.toHaveText(before!);
});

test("a digit listens: the wider the bell, the less for the nearest", async ({ page }) => {
  const demo = await ready(page, "ascolto");
  await expect(say(demo)).toHaveText(/^Campana larga 4,8\. Il più vicino riceve il 46,9% dell’ascolto, i 5 più vicini insieme il 92%\.$/);
  await expect(demo.locator(".nearest li")).toHaveCount(8);
  await goal(page, "shared", () => slide(demo, 25));
  await choose(demo, "3");
  await check(exercise(page, "shared"), "wrong");
  await slide(demo, 94);
  await check(exercise(page, "shared"), "right");
});

test("six points find their place, and other numbers go in through the code", async ({ page }) => {
  const demo = await ready(page, "sei");
  if (await step(demo, "restart").getAttribute("aria-disabled") !== "true") await step(demo, "restart").click();
  await expect(say(demo)).toHaveText("Giro 0. Coppia 1–2: 18,6% e 3,3%. Divergenza 1,33 bit.");
  await expect(demo.locator(".pairs tbody tr").nth(3)).toHaveText("1–50,2%10,1%");
  for (let i = 0; i < 10; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Giro 10. Coppia 1–2: 18,6% e 5%. Divergenza 0,48 bit.");
  const first = page.locator('.body[data-locale="it"] input[data-param="a"]');
  await first.fill("4, 5, 4, 4, 5, 4");
  await expect(say(demo)).not.toContainText("18,6%");
  await first.fill("1, 2");
  await expect(page.locator('.body[data-locale="it"]').getByText("a vuole sei numeri fra 0 e 9, separati da virgole.")).toBeVisible();
});

test("three hundred digits settle, with the tail and with the bell", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "cifre");
  if (await step(demo, "restart").getAttribute("aria-disabled") !== "true") await step(demo, "restart").click();
  await expect(say(demo)).toHaveText(/^Giro 0\. Vicine che restano: 3,8 su 10\./);
  await step(demo, "play").click();
  await expect(say(demo)).toHaveText(/^Giro 500\. Vicine che restano: 7,[78] su 10\. Divergenza 0,3[78] bit\.$/, { timeout: 40_000 });
  await choose(demo, "30, con campana");
  await expect(say(demo)).toContainText("Giro 500. Vicine che restano: 6,", { timeout: 40_000 });
});

test("groups, noise, starts: what the map does not say", async ({ page }) => {
  test.slow();
  const groups = await ready(page, "gruppi");
  await expect(say(groups)).toHaveText(/^Anelli larghi 1×, sulla mappa (1|0,9|1,1)×\. Croci lontane 1×, sulla mappa (1|0,9|1,1)×\.$/);
  await slide(groups, 3);
  await slide(groups, 10, 1);
  await expect(say(groups)).toHaveText(/larghi 3×, .*lontane 10×/);
  const noise = await ready(page, "rumore");
  await expect(say(noise)).toHaveText(/^Perplessità 5, giro 500\. Veri vicini che restano: 1,[345] su 5\.$/);
  await choose(noise, "30");
  await expect(say(noise)).toHaveText(/^Perplessità 30, giro/);
  const starts = await ready(page, "partenze");
  await expect(say(starts)).toHaveText("t-SNE, partenza a caso n. 1: accordo fra le distanze 0,64.");
  await choose(starts, "PCA", 1);
  await expect(say(starts)).toHaveText("t-SNE, partenza dalla PCA: accordo fra le distanze 0,87.");
  await goal(page, "round", () => choose(starts, "UMAP"));
  await expect(say(starts)).toHaveText("UMAP, partenza dalla PCA: accordo fra le distanze 0,99.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["share", "80", "53,3"], ["tail", "9", "3"], ["union", "1,1", "0,8"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, ...options] of [["pair", "pull", "still", "push"], ["bits", "hundred", "five", "neither"], ["size", "scale", "room", "bell"], ["again", "true", "half", "no"], ["types", "redo", "big", "columns"]]) {
    for (const option of options) {
      await exercise(page, id).locator(`label:has(input[value="${option}"])`).click();
      await check(exercise(page, id), option === options.at(-1) ? "right" : "wrong");
    }
  }
});

test("on a phone, what changes, its sentence and the controls are seen together", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  const heights: Record<string, number> = {};
  for (const name of DEMOS) {
    const demo = await ready(page, name);
    heights[name] = await demo.evaluate((el) => {
      const box = (part: string) => el.querySelector(`[data-demo-${part}]`)!.getBoundingClientRect(), bar = el.querySelector("[data-step-bar]");
      return box("say").bottom - box("stage").top + (bar?.getBoundingClientRect().height ?? 0);
    });
  }
  expect(Object.entries(heights).filter(([, tall]) => tall > 612)).toEqual([]);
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
    // The three tables: whole, the last column too. The formulas too.
    const tables = page.locator(`.body[data-locale="${lang}"] table:not(.sheet *, .demo *)`);
    await expect(tables).toHaveCount(3);
    expect(await tables.evaluateAll((all) => all.map((table) => Math.max(0, table.scrollWidth - table.clientWidth, Math.ceil(table.getBoundingClientRect().right) - innerWidth))), lang).toEqual([0, 0, 0]);
    const formulas = await page.locator(`.body[data-locale="${lang}"] math[display="block"]`).evaluateAll((all) => all.map((math) => { const parent = math.parentElement!; return parent.scrollWidth - parent.clientWidth; }));
    expect(formulas, lang).toEqual([0, 0]);
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
