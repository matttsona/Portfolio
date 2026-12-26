import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The first lesson, "Che cos'è un modello": what the reader does in it, from the top. Its algorithm and the numbers
// in its texts are checked in tests/unit/lesson-modello.test.ts; the kit and the pages have their own specs.

const LESSON = "/learn/ai/fondamenti/che-cos-e-un-modello";
const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, browserName }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && message.text().startsWith("Demo ") && errors.push(message.text()));
  if (browserName === "webkit") await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});
test.afterEach(({ page }) => expect(pageErrors.get(page), "No browser errors").toEqual([]));

type Lang = "it" | "en";
const DEMOS = ["a-mano", "errore", "ricerca", "tutti", "simboli", "codice", "mai-visti"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const count = (demo: Locator) => demo.locator("[data-step-count]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const wrong = (demo: Locator) => demo.locator(".tally li[data-wrong]");
const exercise = (page: Page, id: string, lang: Lang = "it") => page.locator(`.body[data-locale="${lang}"] [data-exercise="${id}"]`);

async function open(page: Page) {
  await page.goto(LESSON);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
}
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
/** Where a length is in a strip of the twelve (view.ts: FEW and SIDES), and how far apart its rows are. */
async function strip(demo: Locator) {
  const canvas = demo.locator("canvas").first();
  await canvas.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = (await canvas.boundingBox())!;
  const scale = (box.width - 42) / 45;
  return { x: (mm: number) => box.x + 30 + (mm - 181) * scale, y: box.y, pitch: Math.max(10, Math.min(13, Math.floor(scale) - 1)) + 1 };
}

test("by hand: the line moves by keyboard and by mouse, and the lowest count is recognised", async ({ page, isMobile }) => {
  await open(page);
  const demo = await ready(page, "a-mano"), slider = demo.getByRole("slider", { name: "Linea" });
  // (Nothing here is called a threshold, or a model, or t: they come later.)
  await expect(demo.locator(".demo-key")).toHaveText(/qui rispondi Papua$/);
  await expect(say(demo)).toHaveText("Linea a 190 mm: 5 errori su 12. Adelia a destra della linea: 190, 193, 197, 202, 208.");
  await check(exercise(page, "best"), "wrong");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(say(demo)).toContainText("Linea a 191 mm: 4 errori su 12");
  // The verdict was about the old place.
  await expect(exercise(page, "best").locator("[data-verdict]:visible")).toHaveCount(0);
  if (isMobile) await slide(slider, 205);
  else {
    const { x, y } = await strip(demo);
    await page.mouse.move(x(191), y + 60);
    await page.mouse.down();
    await page.mouse.move(x(205), y + 60, { steps: 6 });
    await page.mouse.up();
  }
  await expect(say(demo)).toHaveText("Linea a 205 mm: 1 errore su 12. Adelia a destra della linea: 208.");
  await check(exercise(page, "best"), "right");
});

test("by touch at 320 px: sideways moves the line, up and down scrolls", async ({ browser, browserName, baseURL }) => {
  test.skip(browserName !== "chromium", "real touches come from Chromium's protocol");
  const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page);
  const demo = await ready(page, "a-mano"), value = demo.locator("output");
  const client = await context.newCDPSession(page);
  const swipe = async (from: [number, number], to: [number, number]) => {
    const touch = (type: string, points: { x: number; y: number }[]) => client.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: points });
    await touch("touchStart", [{ x: from[0], y: from[1] }]);
    for (let i = 1; i <= 12; i++) {
      await touch("touchMove", [{ x: from[0] + ((to[0] - from[0]) * i) / 12, y: from[1] + ((to[1] - from[1]) * i) / 12 }]);
      await page.waitForTimeout(16);
    }
    await touch("touchEnd", []);
  };
  const top = () => page.locator("[data-page-scroller]").evaluate((el) => el.scrollTop);
  let at = await strip(demo);
  const before = await top();
  await swipe([at.x(190), at.y + 60], [at.x(206), at.y + 60]);
  const moved = Number(await value.innerText());
  expect(moved).toBeGreaterThan(200);
  expect(await top()).toBe(before);
  await swipe([at.x(moved), at.y + 60], [at.x(moved), at.y - 90]);
  await expect.poll(top).toBeGreaterThan(before + 40);
  await expect(value).toHaveText(String(moved));
  // A penguin, in the demo of the code.
  const code = await ready(page, "codice");
  at = await strip(code);
  const row = at.y + 22 + (4.75 - 1) * at.pitch;
  await swipe([at.x(202), row], [at.x(196), row]);
  await expect(code.locator("select option").nth(4)).not.toHaveText(/202/);
  await expect(say(code)).not.toContainText("204,5");
  await context.close();
});

test("the error, a penguin at a time: every comparison is written, and moving the threshold starts over", async ({ page }) => {
  await open(page);
  const demo = await ready(page, "errore");
  await expect(count(demo)).toHaveText("Passo 1 / 12");
  await expect(say(demo)).toHaveText("184 ≥ 200? No: il modello risponde Adelia. L’etichetta dice Adelia. Giusto: errori finora 0.");
  await expect(demo.locator(".tally li[data-waiting]")).toHaveCount(11);
  for (let i = 0; i < 4; i++) await step(demo, "next").click();
  await expect(say(demo)).toHaveText("202 ≥ 200? Sì: il modello risponde Papua. L’etichetta dice Adelia. Sbagliato, aggiungo 1: errori finora 1.");
  await expect(wrong(demo)).toHaveCount(1);
  await step(demo, "back").click();
  await expect(wrong(demo)).toHaveCount(0);
  await expect(say(demo)).toContainText("197 ≥ 200? No");
  for (let i = 0; i < 8; i++) await step(demo, "next").click();
  await expect(say(demo)).toContainText("Finito: con la soglia a 200 mm, 2 errori su 12.");
  await expect(wrong(demo)).toHaveCount(2);
  await step(demo, "restart").click();
  await slide(demo.getByRole("slider"), 210);
  await expect(count(demo)).toHaveText("Passo 1 / 12");
  await expect(say(demo)).toContainText("184 ≥ 210?");
  await slide(demo.getByRole("slider"), 200);
  await step(demo, "next").click();
  await expect(say(demo)).toContainText("190 ≥ 200?");
});

test("the search: each threshold with its count, the best one kept, and the result at the end", async ({ page }) => {
  await open(page);
  const demo = await ready(page, "ricerca");
  const steps = [
    ["187 mm, a metà fra 184 e 190: 5 errori su 12. È la prima: la tengo.", 5],
    ["191,5 mm, a metà fra 190 e 193: 4 errori su 12. Meno di 5: è la migliore finora.", 4],
    ["195 mm, a metà fra 193 e 197: 3 errori su 12. Meno di 4", 3],
    ["199,5 mm, a metà fra 197 e 202: 2 errori su 12. Meno di 3", 2],
    ["204,5 mm, a metà fra 202 e 207: 1 errore su 12. Meno di 2", 1],
    ["207,5 mm, a metà fra 207 e 208: 2 errori su 12. La migliore resta 204,5 mm, con 1 errore.", 2],
  ] as const;
  for (const [i, [text, errors]] of steps.entries()) {
    if (i) await step(demo, "next").click();
    await expect(count(demo)).toHaveText(`Passo ${i + 1} / 11`);
    await expect(say(demo)).toContainText(text);
    // The written comparisons and the sentence agree.
    await expect(wrong(demo)).toHaveCount(errors);
  }
  await step(demo, "back").click();
  await expect(say(demo)).toContainText("204,5 mm, a metà fra 202 e 207");
  await demo.getByRole("button", { name: "4×" }).click();
  await step(demo, "play").click();
  await expect(say(demo)).toHaveText("Finito: la soglia imparata è 204,5 mm, con 1 errore su 12.", { timeout: 15_000 });
  await expect(wrong(demo)).toHaveCount(1);
});

test("all the penguins: the numbers of the text", async ({ page }) => {
  test.slow();
  await open(page);
  const demo = await ready(page, "tutti");
  await expect(count(demo)).toHaveText("Passo 1 / 47");
  await demo.getByRole("button", { name: "4×" }).click();
  await step(demo, "play").click();
  await expect(say(demo)).toHaveText("Finito: la soglia imparata è 206 mm, con 1 errore su 179.", { timeout: 25_000 });
});

test("the formulas: numbers for the signs, and a sign lights up in the drawing", async ({ page }) => {
  await open(page);
  const demo = await ready(page, "simboli");
  await expect(say(demo)).toHaveText("Pinguino 5: x = 202, y = 0, ŷ = 1. ŷ e y sono diversi: 1 errore. Con t = 200 gli errori in tutto sono E(t) = 2.");
  await slide(demo.getByRole("slider", { name: "Pinguino i" }), 7);
  await expect(say(demo)).toContainText("Pinguino 7: x = 207, y = 1, ŷ = 1. ŷ e y sono uguali: nessun errore.");
  const picture = (n: number) => demo.locator("canvas").nth(n).evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const plain = [await picture(0), await picture(1)];
  const legend = page.locator('.body[data-locale="it"] .legend');
  for (const [symbol, canvas] of [["x", 0], ["yhat", 0], ["t", 0], ["E", 1], ["best", 1]] as const) {
    const entry = legend.locator(`button[data-symbol="${symbol}"]`).first();
    await entry.focus();
    await page.keyboard.press("Enter");
    await expect(entry).toHaveAttribute("data-lit", "");
    expect(await picture(canvas), symbol).not.toBe(plain[canvas]);
    await page.keyboard.press("Escape");
  }
});

test("the code: the reader's data in the panel and in the drawing, and bad data are refused with a hint", async ({ page, isMobile }) => {
  await open(page);
  const demo = await ready(page, "codice");
  const panel = page.locator('.body[data-locale="it"] .code', { hasText: "L’apprendimento" }), lengths = panel.locator('input[data-param="x"]');
  // It opens on the result.
  await expect(count(demo)).toHaveText("Passo 11 / 11");
  await expect(say(demo)).toContainText("204,5 mm, con 1 errore su 12");
  await check(exercise(page, "move"), "wrong");

  await lengths.fill("184, 190, 193, 197, 204, 208, 207, 208, 210, 215, 218, 222");
  await expect(say(demo)).toContainText("la soglia imparata è 205,5 mm");
  await check(exercise(page, "move"), "right");
  await lengths.fill("184, 190, 193");
  await expect(panel.locator('[data-problem="x"]')).toBeVisible();
  await expect(say(demo)).toContainText("205,5 mm");
  await panel.getByRole("button", { name: "Valori iniziali" }).click();
  await expect(say(demo)).toContainText("204,5 mm");

  // The list to choose from: a penguin far from the border does not count, one brought between the two does.
  const length = demo.getByRole("slider", { name: "Lunghezza della pinna" });
  await demo.getByRole("combobox").selectOption("0");
  await slide(length, 192);
  await expect(lengths).toHaveValue(/^192, 190/);
  await expect(say(demo)).toContainText("204,5 mm");
  await slide(length, 205);
  await expect(say(demo)).toContainText("206 mm");
  await panel.getByRole("button", { name: "Valori iniziali" }).click();

  if (!isMobile) {
    const { x, y, pitch } = await strip(demo), row = y + 22 + (4.75 - 1) * pitch;
    await page.mouse.move(x(202), row);
    await page.mouse.down();
    await page.mouse.move(x(196), row, { steps: 6 });
    await page.mouse.up();
    await expect(lengths).toHaveValue("184, 190, 193, 197, 196, 208, 207, 208, 210, 215, 218, 222");
    await expect(say(demo)).toContainText("la soglia imparata è 202 mm");
  }
  // Labels too, and the steps on the new data.
  await panel.locator('input[data-param="y"]').fill("0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1");
  await expect(say(demo)).toContainText("con 0 errori su 12");
  // All Gentoos: a threshold outside them would do better, and the demo says why it is not the one learned.
  await panel.locator('input[data-param="y"]').fill("1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1");
  await expect(say(demo)).toContainText("con 1 errore su 12. Una soglia fuori da tutti i pinguini farebbe 0 errori: non è fra quelle provate.");
  await panel.locator('input[data-param="y"]').fill("0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1");
  await expect(say(demo)).toHaveText(/con 0 errori su 12\.$/);
  await step(demo, "restart").click();
  await expect(count(demo)).toContainText("Passo 1 /");
  await expect(say(demo)).toContainText("È la prima: la tengo.");
});

test("the penguins never seen: the text's result, and another year aside", async ({ page }) => {
  test.slow();
  await open(page);
  const demo = await ready(page, "mai-visti"), figures = demo.locator(".figures");
  await expect(count(demo)).toHaveText("Passo 1 / 95");
  await expect(figures).toContainText("Usati per imparare: 1 errore su 179, 0,6%");
  await demo.getByRole("button", { name: "4×" }).click();
  await step(demo, "play").click();
  await expect(figures).toContainText("Mai visti: 2 errori su 95, 2,1%", { timeout: 25_000 });
  // At the end it stays at the end: the result follows the year.
  await demo.locator("label", { hasText: "2007" }).click();
  await expect(figures).toContainText("Usati per imparare: 3 errori su 191, 1,6%");
  await expect(figures).toContainText("Mai visti: 0 errori su 83, 0%");
  await demo.locator("label", { hasText: "2008" }).click();
  await expect(figures).toContainText("Mai visti: 2 errori su 96, 2,1%");
  await expect(say(demo)).toContainText("≥ 202,5?");
});

test("the other exercises, wrong and right", async ({ page }) => {
  await open(page);
  for (const [id, bad, good] of [["count", "1", "2"], ["learn", "192", "200"]]) {
    const form = exercise(page, id);
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await form.locator("input[data-answer]").fill(answer);
      await check(form, verdict);
    }
  }
  for (const [id, options, right] of [["edge", ["adelie", "none", "gentoo"], "gentoo"], ["bug", ["start", "loop", "return", "compare"], "compare"], ["trust", ["first", "same", "second"], "second"]] as const) {
    const form = exercise(page, id);
    for (const option of options) {
      await form.locator(`label:has(input[value="${option}"])`).click();
      await check(form, option === right ? "right" : "wrong");
      // A wrong choice is told why.
      if (option !== right) await expect(form.locator(`[data-why="${option}"]`)).toBeVisible();
    }
  }
});

for (const [width, height] of [[320, 640], [390, 844], [1280, 800]]) {
  test(`whoever presses "next step" sees the step: the drawing and the controls together (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const view = page.locator("[data-page-scroller]"), sizes: Record<string, string> = {};
    for (const name of ["errore", "ricerca", "tutti"]) {
      const demo = await ready(page, name), bar = demo.locator("[data-step-bar]"), canvases = demo.locator("canvas");
      await canvases.first().evaluate((el) => {
        const main = document.querySelector("[data-page-scroller]")!;
        main.scrollTop += el.getBoundingClientRect().top - main.getBoundingClientRect().top;
      });
      await page.waitForTimeout(150);
      const [frame, first, last, foot] = [(await view.boundingBox())!, (await canvases.first().boundingBox())!, (await canvases.last().boundingBox())!, (await bar.boundingBox())!];
      sizes[name] = `drawing ${Math.round(last.y + last.height - first.y)}, bar ${foot.height}, page ${frame.height}`;
      expect(first.y, name).toBeGreaterThanOrEqual(frame.y - 1);
      expect(last.y + last.height, `${name}: ${sizes[name]}`).toBeLessThanOrEqual(foot.y + 1);
      expect(foot.y + foot.height, name).toBeLessThanOrEqual(frame.y + frame.height + 1);
      // The site's own fixed button is free.
      const top = (await page.locator("[data-back-to-top]").boundingBox())!;
      expect(top.x >= foot.x + foot.width || top.y >= foot.y + foot.height, `${name}: the bar covers "back to top"`).toBe(true);
      const picture = () => canvases.evaluateAll((all) => all.map((el) => (el as HTMLCanvasElement).toDataURL()).join());
      const [before, at] = [await picture(), await view.evaluate((el) => el.scrollTop)];
      await step(demo, "next").click();
      await expect.poll(picture).not.toBe(before);
      expect(await view.evaluate((el) => el.scrollTop)).toBe(at);
    }
    test.info().annotations.push({ type: "sizes", description: JSON.stringify(sizes) });
    if (process.env.LEARN_SIZES) console.log(`${width}×${height}`, sizes);
  });
}

test("the opening paragraph is there to read, in both languages", async ({ page }) => {
  await open(page);
  const opening = page.locator("[data-learn] .opening p");
  await expect(opening.locator("visible=true").first()).toBeVisible();
  await page.locator(".language-control").click();
  await expect(opening.locator("visible=true").first()).toBeVisible();
});

test("a window made narrower or wider has the drawings of a page opened at that width", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const heights = async () => (await ready(page, "tutti")).locator("canvas").evaluateAll((all) => all.map((el) => el.clientHeight));
  const fresh: Record<number, number[]> = {};
  for (const width of [390, 330]) {
    await page.setViewportSize({ width, height: 844 });
    await open(page);
    fresh[width] = await heights();
  }
  expect(fresh[390]).not.toEqual(fresh[330]);
  for (const width of [390, 330]) {
    await page.setViewportSize({ width, height: 844 });
    await expect.poll(heights, `${width} px`).toEqual(fresh[width]);
  }
});

// What the reader is looking at stays where it is on screen: the drawing of a demo, or a paragraph.
for (const [width, height] of [[1280, 800], [390, 844]]) {
  test(`a switch of language, there and back, moves nothing under the reader's eyes (${width}×${height})`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width, height });
    await open(page);
    // As a reader gets there: every demo on the way has been drawn.
    for (const name of DEMOS) await ready(page, name);
    const drawing = (name: string) => (lang: Lang) => page.locator(`.body[data-locale="${lang}"] [data-demo$="/${name}"] canvas`).first();
    const paragraph = (it: string, en: string) => (lang: Lang) => page.locator(`.body[data-locale="${lang}"] p`, { hasText: lang === "it" ? it : en }).first();
    const looks: [string, (lang: Lang) => Locator, number[]][] = [
      ["ricerca", drawing("ricerca"), [100, 5]],
      ["tutti", drawing("tutti"), [100, 5]],
      ["codice", drawing("codice"), [100]],
      ["a paragraph after the demos", paragraph("Per questo i 95 pinguini", "That is why the 95 penguins"), [10]],
      ["a paragraph between two demos", paragraph("Ora gli stessi passi", "Now the same steps"), [100, 10]],
      ["a paragraph before the demos", paragraph("Il problema è riconoscere", "The task is to tell"), [10]],
      ["the ways to report a mistake, after the text", () => page.locator("[data-report-text] ~ ul li:visible").first(), [10]],
      ["the sources, after the text", () => page.locator("#lesson-sources ~ * li").first(), [10]],
    ];
    for (const [name, look, places] of looks) for (const below of places) {
      const place = async (lang: Lang) => (await look(lang).boundingBox())!.y;
      await look("it").evaluate((el, d) => {
        const main = document.querySelector("[data-page-scroller]")!;
        main.scrollTop += el.getBoundingClientRect().top - main.getBoundingClientRect().top - d;
      }, below);
      await page.waitForTimeout(300);
      const before = await place("it"), moved: number[] = [];
      for (const lang of ["en", "it", "en", "it"] as const) {
        await page.locator(".language-control").click();
        await expect(page.locator("html")).toHaveAttribute("lang", lang);
        await page.waitForTimeout(400);
        moved.push(Math.round((await place(lang)) - before));
      }
      if (process.env.LEARN_SIZES) console.log(`${width}×${height}`, name, below, moved);
      expect.soft(Math.max(...moved.map(Math.abs)), `${name}, ${below} px down: ${moved}`).toBeLessThanOrEqual(3);
    }
  });
}

test("a switch of language on a demo reached from the contents, and what is seen meanwhile", async ({ page }) => {
  await open(page);
  // Straight there: the demos above have never been drawn.
  const canvas = page.locator('[data-demo$="/ricerca"] canvas:visible').first();
  await page.locator('[data-demo$="/ricerca"]:visible').evaluate((el) => {
    const main = document.querySelector("[data-page-scroller]")!;
    main.scrollTop += el.querySelector("[data-demo-stage]")!.getBoundingClientRect().top - main.getBoundingClientRect().top - 40;
  });
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(500);
  const before = (await canvas.boundingBox())!.y;
  for (const lang of ["en", "it", "en"]) {
    // Where it is in each frame, once painted.
    const seen = await page.evaluate(async () => {
      document.querySelector<HTMLElement>(".language-control")!.click();
      const tops: number[] = [];
      for (let i = 0; i < 40; i++) {
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
        const canvas = [...document.querySelectorAll('[data-demo$="/ricerca"] canvas')].find((el) => el.getClientRects().length);
        if (canvas) tops.push(canvas.getBoundingClientRect().top);
      }
      return tops;
    });
    expect(seen.length, lang).toBeGreaterThan(38);
    expect(Math.max(...seen.map((top) => Math.abs(top - before))), `${lang}: ${seen.map(Math.round)}, before ${before}`).toBeLessThanOrEqual(3);
  }
  // Held, not nailed: the reader's own scroll goes through at once.
  await canvas.hover();
  await page.evaluate(() => (document.querySelector("[data-page-scroller]")!.scrollTop += 200));
  await page.waitForTimeout(300);
  expect(Math.abs((await canvas.boundingBox())!.y - before + 200)).toBeLessThanOrEqual(3);
});

test("a change of language half way keeps the step, the data and the answers", async ({ page }) => {
  await open(page);
  let demo = await ready(page, "ricerca");
  for (let i = 0; i < 5; i++) await step(demo, "next").click();
  const code = await ready(page, "codice");
  await code.getByRole("combobox").selectOption("4");
  await slide(code.getByRole("slider"), 204);
  await step(code, "back").click();
  await exercise(page, "count").locator("input[data-answer]").fill("3");
  await check(exercise(page, "count"), "wrong");
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(exercise(page, "count", "en").locator("input[data-answer]")).toHaveValue("3");
  demo = await ready(page, "ricerca", "en");
  await expect(count(demo)).toHaveText("Step 6 / 11");
  await expect(say(demo)).toContainText("Threshold 207.5 mm, halfway between 207 and 208: 2 errors out of 12. The best is still 204.5 mm, with 1 error.");
  const english = await ready(page, "codice", "en");
  await expect(count(english)).toHaveText("Step 10 / 11");
  await step(english, "next").click();
  await expect(say(english)).toHaveText("Done: the learned threshold is 205.5 mm, with 1 error out of 12.");
});

test("an edit while it plays leaves no old step", async ({ page }) => {
  await open(page);
  const demo = await ready(page, "errore");
  await demo.getByRole("button", { name: "4×" }).click();
  await step(demo, "play").click();
  await expect(count(demo)).toContainText(/Passo ([4-9]|1[01]) /);
  await slide(demo.getByRole("slider"), 220);
  await expect(say(demo)).toContainText("≥ 220?");
  for (let i = 0; i < 6; i++) await step(demo, i % 2 ? "back" : "next").click();
  await expect(count(demo)).toHaveText("Passo 1 / 12");
  await expect(say(demo)).toContainText("184 ≥ 220?");
  await expect(demo.locator(".tally li[data-waiting]")).toHaveCount(11);
});

test("the recap at the end: the lesson's words and the signs of its formulas, there and back", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  for (const [lang, names, word, sign] of [
    ["it", ["Dato", "Caratteristica", "Etichetta", "Soglia", "Modello", "Parametro", "Previsione", "Errore", "Algoritmo", "Apprendimento", "Funzione", "Dati di addestramento", "Dati di test", "Libreria", "Profondità di un albero"], "parola", "segno"],
    ["en", ["Data point", "Feature", "Label", "Threshold", "Model", "Parameter", "Prediction", "Error", "Algorithm", "Learning", "Function", "Training set", "Test set", "Library", "Depth of a tree"], "word", "sign"],
  ] as const) {
    if (lang === "en") await page.locator(".language-control").click();
    const recap = page.locator(`#definizioni .body[data-locale="${lang}"]`);
    await expect(recap.locator("dl:not(.signs) dt")).toHaveText(names);
    // Every link of the recap has its place, in this language's text.
    const lost = await recap.locator("dt a").evaluateAll((all, at) => all.map((a) => a.getAttribute("href")!).filter((href) => !document.querySelector(`.body[data-locale="${at}"]`) || !document.getElementById(href.slice(1))?.closest(`.body[data-locale="${at}"]`)), lang);
    expect(lost).toEqual([]);
    await recap.getByRole("link", { name: names[7], exact: true }).click();
    await expect(page.locator(`#${word}-errore`)).toBeInViewport();
    await page.locator(".to-recap:visible").click();
    await expect(recap.locator("dt", { hasText: names[7] })).toBeInViewport();
    // The signs, on request.
    const signs = recap.locator("details");
    // (Open in one language, open in the other.)
    if ((await signs.getAttribute("open")) === null) await signs.locator("summary").click();
    await expect(signs.locator("dt")).toHaveCount(10);
    await signs.locator("dt a").nth(3).click();
    await expect(page.locator(`#${sign}-E`)).toBeInViewport();
  }
});

test("what to read next and how the method goes on are two things; the Gini index says where it will be treated", async ({ page }) => {
  await open(page);
  const end = page.locator("#da-dove-viene-dove-porta .body:visible");
  await expect(end).toContainText(/Da leggere adesso\s*La prossima lezione è Valutare un modello.* nel corso Fondamenti/, { useInnerText: true });
  await expect(end).toContainText(/Come si evolve il metodo.*albero decisionale.*nel corso Machine learning/s, { useInnerText: true });
  await expect(page.locator('[aria-labelledby="lesson-course"] .next')).toContainText(/Prossima lezione\s*Valutare un modello/, { useInnerText: true });
  await expect(page.locator('[aria-labelledby="lesson-evolution"]')).toContainText(/Si evolve in\s*L’albero decisionale.*nel corso Machine learning/s, { useInnerText: true });
  const deeper = page.locator("details[data-deepen]:visible", { hasText: "Due differenze dal nostro codice" });
  await deeper.locator("summary").click();
  await deeper.locator('.concept[popovertarget="concept-indice-di-gini"]').click();
  const card = page.locator("#concept-indice-di-gini");
  await expect(card).toContainText("Vale 0 se tutti hanno la stessa etichetta");
  await expect(card.getByRole("link", { name: "Vai alla lezione" })).toHaveAttribute("href", /albero-decisionale/);
});

test("without JavaScript the text, the formulas and the code are there", async ({ browser }) => {
  const { viewport, isMobile, hasTouch } = test.info().project.use;
  const context = await browser.newContext({ javaScriptEnabled: false, viewport, isMobile, hasTouch });
  const page = await context.newPage();
  await page.goto(LESSON);
  const body = page.locator('.body[data-locale="it"]');
  await expect(body.getByText("Ogni segno è un pinguino, messo alla lunghezza della sua pinna")).toBeVisible();
  await expect(body.locator("math")).toHaveCount(3);
  await expect(body.locator(".code pre", { hasText: "function* learn" })).toBeVisible();
  await expect(body.getByText("Il minimo è 1 errore")).toBeVisible();
  await context.close();
});

for (const theme of ["dark", "light"] as const) {
  test(`every demo opens in both languages, ${theme}, reduced motion, 320 px: nothing cut, axe passes`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 320, height: 640 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((value) => localStorage.setItem("portfolio-theme", value), theme);
    await open(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    for (const lang of ["it", "en"] as const) {
      if (lang === "en") await page.locator(".language-control").click();
      for (const name of DEMOS) {
        const demo = await ready(page, name, lang);
        // (Not where there are no steps, or on the last one.)
        const next = demo.locator('[data-step="next"]:not([aria-disabled="true"])');
        if (await next.count()) await next.click();
      }
      await page.locator("details[data-deepen]:visible").evaluateAll((all) => all.forEach((el) => ((el as HTMLDetailsElement).open = true)));
      const wide = await page.locator("[data-page-scroller]").evaluate((main) => {
        const edge = main.getBoundingClientRect().right;
        return [...main.querySelectorAll<HTMLElement>("*")].filter((el) => el.getClientRects().length && !el.closest("pre, table, [popover], .back-to-top") && el.getBoundingClientRect().right > edge + 1).map((el) => el.outerHTML.slice(0, 80));
      });
      expect(wide).toEqual([]);
      const cut = await page.locator(".formula .signs:visible, .tally li:visible").evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent));
      expect(cut).toEqual([]);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
    }
  });
}
