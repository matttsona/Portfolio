import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The demo kit of the AI course (scripts/learn/kit, components/learn), on its sample lesson: a page of the test
// build only (astro.config.mjs, tests/fixtures/learn-kit).

const PAGE = "/test/learn-kit";
const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(({ page }) => {
  expect(pageErrors.get(page) ?? [], "No uncaught browser errors").toEqual([]);
});

type Lang = "it" | "en";
const body = (page: Page, lang: Lang = "it") => page.locator(`.body[data-locale="${lang}"]`);
const demoOf = (page: Page, name: string, lang: Lang = "it") => body(page, lang).locator(`[data-demo="sample/${name}"]`);
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const count = (demo: Locator) => demo.locator("[data-step-count]");
const say = (demo: Locator) => demo.locator("[data-demo-say]");

async function open(page: Page): Promise<Locator> {
  await page.goto(PAGE);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  return ready(page, "average");
}
async function ready(page: Page, name: string, lang: Lang = "it"): Promise<Locator> {
  const demo = demoOf(page, name, lang);
  await demo.scrollIntoViewIfNeeded();
  await expect(demo).toHaveAttribute("data-ready", "");
  return demo;
}
/** The drawing as it is now. */
const picture = (demo: Locator) => demo.locator("canvas").evaluate((el) => (el as HTMLCanvasElement).toDataURL());
/** The drawing once it has come to rest. */
async function settled(demo: Locator): Promise<string> {
  let last = "";
  await expect.poll(async () => {
    const before = last;
    last = await picture(demo);
    return last === before;
  }).toBe(true);
  return last;
}

test("every control does what it says, and going back shows what was there", async ({ page }) => {
  const demo = await open(page);
  await expect(count(demo)).toHaveText("Passo 1 / 10");
  await expect(say(demo)).toContainText("12 + 14 + 13 = 39. 39 ÷ 3 = 13:");
  await expect(step(demo, "back")).toHaveAttribute("aria-disabled", "true");
  const first = await settled(demo);
  await step(demo, "next").click();
  await expect(count(demo)).toHaveText("Passo 2 / 10");
  await expect(say(demo)).toContainText("14 + 13 + 19 = 46. 46 ÷ 3 ≈ 15,33:");
  expect(await settled(demo)).not.toBe(first);
  await step(demo, "back").click();
  await expect(count(demo)).toHaveText("Passo 1 / 10");
  expect(await settled(demo)).toBe(first);

  await demo.locator('[data-speed="4"]').click();
  await expect(demo.locator('[data-speed="4"]')).toHaveAttribute("aria-pressed", "true");
  await step(demo, "play").click();
  await expect(step(demo, "play")).toHaveText("Pausa");
  await expect(count(demo)).toHaveText("Passo 10 / 10");
  await expect(step(demo, "play")).toHaveText("Avvia");
  await expect(step(demo, "next")).toHaveAttribute("aria-disabled", "true");
  await step(demo, "next").click({ force: true });
  await expect(count(demo)).toHaveText("Passo 10 / 10");
  await step(demo, "restart").click();
  await expect(count(demo)).toHaveText("Passo 1 / 10");
  expect(await settled(demo)).toBe(first);

  await demo.locator('[data-speed="0.5"]').click();
  await step(demo, "play").click();
  await step(demo, "play").click();
  await expect(count(demo)).toHaveText("Passo 2 / 10");
  await page.waitForTimeout(2300);
  await expect(count(demo)).toHaveText("Passo 2 / 10");
});

test("fast steps back and forth end on the right drawing", async ({ page }) => {
  const demo = await open(page);
  await step(demo, "next").click();
  await step(demo, "next").click();
  const third = await settled(demo);
  await demo.evaluate((el) => {
    const press = (name: string) => el.querySelector<HTMLElement>(`[data-step="${name}"]`)!.click();
    for (const name of ["next", "next", "back", "next", "back", "back"]) press(name);
  });
  await expect(count(demo)).toHaveText("Passo 3 / 10");
  expect(await settled(demo)).toBe(third);
});

test("the arrow keys step only while the focus is in the demo, and leave the sliders alone", async ({ page }) => {
  const demo = await open(page);
  await page.locator("#main-content").focus();
  await page.keyboard.press("ArrowRight");
  await expect(count(demo)).toHaveText("Passo 1 / 10");
  await step(demo, "next").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await expect(count(demo)).toHaveText("Passo 2 / 10");
  await page.keyboard.press("Enter");
  await expect(count(demo)).toHaveText("Passo 3 / 10");
  await expect(step(demo, "next")).toBeFocused();
  // At the end the button turns itself down and keeps the focus.
  for (let i = 0; i < 9; i++) await page.keyboard.press("Enter");
  await expect(step(demo, "next")).toHaveAttribute("aria-disabled", "true");
  await expect(step(demo, "next")).toBeFocused();
  await step(demo, "restart").click();
  await demo.locator("input[type=range]").focus();
  await page.keyboard.press("ArrowRight");
  await expect(demo.locator("output")).toHaveText("4");
  await expect(count(demo)).toHaveText("Passo 1 / 9");
});

test("nothing plays by itself; playing stops out of view, in a hidden tab and under About", async ({ page, isMobile }) => {
  const demo = await open(page);
  await page.waitForTimeout(1300);
  await expect(count(demo)).toHaveText("Passo 1 / 10");
  await demo.locator('[data-speed="0.5"]').click();
  const playing = () => demo.locator("[data-step-controls]").evaluate((el) => el.hasAttribute("data-playing"));

  await step(demo, "play").click();
  await page.locator("[data-page-scroller]").evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect.poll(playing).toBe(false);
  await demo.scrollIntoViewIfNeeded();

  await step(demo, "play").click();
  expect(await playing()).toBe(true);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    delete (document as { hidden?: boolean }).hidden;
  });
  expect(await playing()).toBe(false);

  // (On a small screen the bar of a page to read has no ABOUT.)
  if (isMobile) return;
  await step(demo, "play").click();
  expect(await playing()).toBe(true);
  await page.locator("#nav-about").click();
  await expect.poll(playing).toBe(false);
});

test("the step is read out by hand, never while it plays", async ({ page }) => {
  const demo = await open(page);
  const voice = demo.locator("[data-demo-voice]");
  await expect(voice).toHaveAttribute("aria-live", "polite");
  await expect(voice).toHaveText("");
  await step(demo, "next").click();
  await expect(voice).toHaveText(await say(demo).innerText());
  await step(demo, "play").click();
  await expect(voice).toHaveText("");
  await page.waitForTimeout(700);
  await expect(voice).toHaveText("");
  await step(demo, "play").click();
  await expect(voice).toHaveText(await say(demo).innerText());
});

test("an edit while it plays leaves no old number; at the end the result follows the edit", async ({ page }) => {
  const demo = await open(page);
  const width = body(page).locator('input[data-param="width"]');
  await expect(width).toBeEnabled();
  await step(demo, "play").click();
  await width.fill("5");
  await expect(count(demo)).toHaveText("Passo 1 / 8");
  await expect(say(demo)).toContainText("12 + 14 + 13 + 19 + 14 = 72. 72 ÷ 5 = 14,4:");
  await page.waitForTimeout(1300);
  await expect(count(demo)).toHaveText("Passo 1 / 8");
  await step(demo, "next").focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
  await width.fill("1");
  await expect(count(demo)).toHaveText("Passo 12 / 12");
  await expect(say(demo)).toContainText("19 ÷ 1 = 19:");
});

test("the code panel shows the module's code, and its inputs are the demo's", async ({ page }) => {
  const demo = await open(page);
  const panel = body(page).locator("[data-code-of]");
  const values = panel.locator('input[data-param="values"]'), width = panel.locator('input[data-param="width"]');
  await expect(panel.locator("code").first()).toContainText("for (let i = start; i < start + width; i++) sum += values[i];");
  await expect(panel.locator("code").first()).not.toContainText("#region");
  await expect(values).toHaveValue("12, 14, 13, 19, 14, 15, 17, 16, 10, 17, 18, 19");
  await values.fill("1, 2.5, 3, 4, 5");
  await expect(count(demo)).toHaveText("Passo 1 / 3");
  await expect(say(demo)).toContainText("1 + 2,5 + 3 = 6,5. 6,5 ÷ 3 ≈ 2,17:");

  const problem = panel.locator('[data-problem="width"]');
  for (const wrong of ["9", "2.5", "x", ""]) {
    await width.fill(wrong);
    await expect(problem).toBeVisible();
    await expect(width).toHaveAttribute("aria-invalid", "true");
    await expect(count(demo)).toHaveText("Passo 1 / 3");
  }
  // Left, the field goes back to what the algorithm runs on.
  await width.blur();
  await expect(width).toHaveValue("3");
  await expect(problem).toBeHidden();
  await demo.locator("input[type=range]").fill("2");
  await expect(width).toHaveValue("2");
  await panel.locator("[data-panel-reset]").click();
  await expect(width).toHaveValue("3");
  await expect(count(demo)).toHaveText("Passo 1 / 10");
});

test("a symbol lights up in the formula, the legend, the code and the drawing", async ({ page, isMobile }) => {
  const demo = await open(page);
  const it = body(page);
  const lit = () => it.locator("[data-symbol][data-lit]").evaluateAll((els) => [...new Set(els.map((el) => el.getAttribute("data-symbol")))].join());
  const plain = await settled(demo);
  const legend = it.locator('.legend button[data-symbol="k"]');
  if (!isMobile) {
    await it.locator('math [data-symbol="m"]').hover();
    expect(await lit()).toBe("m");
    await page.mouse.move(2, 2);
    expect(await lit()).toBe("");
    // By keyboard: on the entry while it has the focus.
    await it.locator('.legend button[data-symbol="m"]').focus();
    await page.keyboard.press("Tab");
    await expect(legend).toBeFocused();
    expect(await lit()).toBe("k");
    await page.keyboard.press("Escape");
    expect(await lit()).toBe("");
    await legend.blur();
  }
  const press = (el: Locator) => (isMobile ? el.tap() : el.click());
  await press(it.locator('math mi[data-symbol="k"]'));
  if (!isMobile) await page.mouse.move(2, 2);
  expect(await lit()).toBe("k");
  await expect(legend).toHaveAttribute("aria-pressed", "true");
  expect(await it.locator('code [data-symbol="k"][data-lit]').count()).toBe(5);
  await expect(demo.locator('.demo-slider [data-symbol="k"]')).toHaveAttribute("data-lit", "");
  expect(await settled(demo)).not.toBe(plain);
  await press(legend);
  if (!isMobile) {
    await page.mouse.move(2, 2);
    await legend.blur();
  }
  expect(await lit()).toBe("");
  expect(await settled(demo)).toBe(plain);
});

test("exercises explain every answer, right or wrong, and can be tried again", async ({ page }) => {
  await open(page);
  const it = body(page);
  const verdict = (form: Locator) => form.locator("[data-verdict]:visible");

  const choice = it.locator('[data-exercise="wider"]'), check = choice.getByRole("button", { name: "Controlla" });
  await check.click();
  await expect(verdict(choice)).toHaveText("Scegli prima una risposta.");
  await expect(choice.locator("[data-explain]")).toBeHidden();
  await choice.getByText("più frastagliata").click();
  await check.click();
  await expect(verdict(choice)).toHaveText("Non è così.");
  await expect(choice.locator("[data-why]:visible")).toHaveText("Succede il contrario: ogni errore pesa di meno.");
  await expect(choice.locator("[data-explain]")).toBeVisible();
  await choice.getByText("più liscia").click();
  await expect(verdict(choice)).toHaveCount(0);
  await check.click();
  await expect(verdict(choice)).toHaveText("Giusto.");
  await expect(choice.locator("[data-explain]")).toBeVisible();

  const number = it.locator('[data-exercise="mean"]'), field = number.getByRole("textbox");
  for (const [typed, told] of [["", "Scrivi un numero"], ["dodici", "Scrivi un numero"], ["12", "Non è così."], ["12,5", "Giusto."], ["12.5", "Giusto."], ["12,55", "Giusto."], ["12,56", "Non è così."]]) {
    await field.fill(typed);
    await field.press("Enter");
    await expect(verdict(number), typed).toContainText(told);
  }

  const goal = it.locator('[data-exercise="best"]');
  await goal.getByRole("button").click();
  await expect(verdict(goal)).toHaveText("Non ancora.");
  const threshold = await ready(page, "threshold");
  await threshold.locator("input[type=range]").fill("205");
  // What was said of the old threshold is gone.
  await expect(verdict(goal)).toHaveCount(0);
  await goal.getByRole("button").click();
  await expect(verdict(goal)).toHaveText("Giusto.");
});

// ---- Right is green, wrong is red ----

/** The colours of the verdict, as this theme has them, and what the form shows. */
const colours = (form: Locator) => form.evaluate(async (el) => {
  // (With reduced motion global.css gives every change a transition of 0.01 ms: the frame after has the new colours.)
  for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(done));
  const read = (token: string) => {
    const probe = document.createElement("i");
    probe.style.color = `var(${token})`;
    document.body.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  };
  const [right, wrong] = [read("--right"), read("--wrong")];
  const name = (colour: string) => (colour === right ? "right" : colour === wrong ? "wrong" : "none");
  const told = [...el.querySelectorAll<HTMLElement>("[data-verdict]")].find((p) => !p.hidden);
  const options = [...el.querySelectorAll<HTMLElement>(".option")], entry = el.querySelector<HTMLElement>(".entry input");
  return {
    verdict: told ? name(getComputedStyle(told).color) : "nothing",
    sign: told?.querySelector("svg") ? told.querySelector("svg")!.getAttribute("aria-hidden") : null,
    options: options.map((option) => name(getComputedStyle(option).color)),
    entry: entry && [name(getComputedStyle(entry).borderTopColor), name(getComputedStyle(entry).color)],
    frame: name(getComputedStyle(el).borderTopColor),
  };
});

for (const theme of ["dark", "light"] as const) test(`right is green and wrong is red, on the verdict and on the answer only, ${theme}`, async ({ page }) => {
  await page.addInitScript((t) => localStorage.setItem("portfolio-theme", t), theme);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const choice = body(page).locator('[data-exercise="wider"]'), press = (form: Locator) => form.getByRole("button", { name: /Controlla|Check/ }).click();
  const NONE = ["none", "none", "none"];
  await press(choice);
  expect(await colours(choice), "no answer").toMatchObject({ verdict: "none", sign: null, options: NONE, frame: "none" });
  await choice.locator('input[value="jagged"]').check();
  await press(choice);
  // (The right one is not given away.)
  expect(await colours(choice), "wrong").toMatchObject({ verdict: "wrong", sign: "true", options: ["none", "wrong", "none"], frame: "none" });
  await choice.locator('input[value="smoother"]').check();
  expect(await colours(choice), "changed").toMatchObject({ verdict: "nothing", options: NONE });
  await press(choice);
  expect(await colours(choice), "right").toMatchObject({ verdict: "right", sign: "true", options: ["right", "none", "none"] });

  const number = body(page).locator('[data-exercise="mean"]'), field = number.getByRole("textbox");
  for (const [typed, verdict] of [["dodici", "none"], ["12", "wrong"], ["12,5", "right"]]) {
    await field.fill(typed);
    await press(number);
    expect(await colours(number), typed).toMatchObject({ verdict, entry: [verdict, verdict], frame: "none" });
  }
  await field.fill("12,");
  expect(await colours(number), "changed").toMatchObject({ verdict: "nothing", entry: ["none", "none"] });

  const goal = body(page).locator('[data-exercise="best"]'), threshold = await ready(page, "threshold");
  await press(goal);
  await expect(goal.locator("[data-verdict]:visible")).toHaveText("Non ancora.");
  expect(await colours(goal)).toMatchObject({ verdict: "wrong", sign: "true", frame: "wrong" });
  await threshold.locator("input[type=range]").fill("205");
  expect(await colours(goal), "changed").toMatchObject({ verdict: "nothing", frame: "none" });
  await press(goal);
  await expect(goal.locator("[data-verdict]:visible")).toHaveText("Giusto.");
  expect(await colours(goal)).toMatchObject({ verdict: "right", frame: "right" });

  // The other language says the same.
  await page.locator(".language-control").click();
  const other = (id: string) => body(page, "en").locator(`[data-exercise="${id}"]`);
  expect(await colours(other("wider"))).toMatchObject({ verdict: "right", options: ["right", "none", "none"] });
  expect(await colours(other("best"))).toMatchObject({ verdict: "right", frame: "right" });
});

test("the verdict's colours have enough contrast, on every ground they lie on, hover included", async ({ page, isMobile }) => {
  test.slow();
  for (const theme of ["dark", "light"]) {
    await page.addInitScript((t) => localStorage.setItem("portfolio-theme", t), theme);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await ready(page, "threshold");
    for (const answer of ["smoother", "jagged"]) {
      const choice = body(page).locator('[data-exercise="wider"]'), number = body(page).locator('[data-exercise="mean"]'), goal = body(page).locator('[data-exercise="best"]');
      await choice.locator(`input[value="${answer}"]`).check();
      await number.getByRole("textbox").fill(answer === "smoother" ? "12,5" : "7");
      await body(page).locator('[data-demo="sample/threshold"] input[type=range]').fill(answer === "smoother" ? "205" : "185");
      for (const form of [choice, number, goal]) {
        await form.getByRole("button").click();
        await expect(form.locator("[data-verdict]:visible")).toHaveCount(1);
      }
      if (!isMobile) await choice.locator(".option:has(:checked)").hover();
      // What is painted: each colour laid over the ones under it.
      const found = await body(page).evaluate((root) => {
        const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const over = (colours: string[]) => {
          for (const colour of colours) {
            pen.fillStyle = colour;
            pen.fillRect(0, 0, 1, 1);
          }
          return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3);
        };
        const ground = (el: Element | null): string[] => (el ? [...ground(el.parentElement), getComputedStyle(el).backgroundColor] : []);
        const light = (rgb: number[]) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
        const ratio = (ink: string, el: Element) => {
          const under = ground(el), [a, b] = [light(over(under)), light(over([...under, ink]))];
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        };
        const texts = [...root.querySelectorAll(".option:has(:checked), .entry input, [data-verdict]:not([hidden]) span")].map((el) => ratio(getComputedStyle(el).color, el));
        const lines = [...root.querySelectorAll('.option input:checked, .entry input, [data-exercise="best"]')].map((el) => ratio(getComputedStyle(el).borderTopColor, el.parentElement!));
        return { texts, lines };
      });
      expect(found.texts.length).toBe(5);
      expect(Math.min(...found.texts), `${theme} ${answer}: ${found.texts.map((n) => n.toFixed(2))}`).toBeGreaterThanOrEqual(4.5);
      expect(Math.min(...found.lines), `${theme} ${answer}: ${found.lines.map((n) => n.toFixed(2))}`).toBeGreaterThanOrEqual(3);
      const { violations } = await new AxeBuilder({ page }).include(".body[data-locale=it]").withTags(["wcag2a", "wcag2aa", "wcag21aa", "best-practice"]).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target.join(" "))])).toEqual([]);
    }
  }
});

test("in forced colours the words and the sign say it, and the chosen answer can be told", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "forced colours are emulated in Chromium");
  await page.emulateMedia({ forcedColors: "active" });
  await open(page);
  const choice = body(page).locator('[data-exercise="wider"]');
  await choice.locator('input[value="jagged"]').check();
  await choice.getByRole("button").click();
  await expect(choice.locator("[data-verdict]:visible")).toHaveText("Non è così.");
  await expect(choice.locator("[data-verdict]:visible svg")).toBeVisible();
  await expect(choice.locator("input:checked")).toHaveCSS("appearance", "auto");
});

// ---- The motion of a verdict ----

/** What moves in the forms and around them now, by name. */
const moving = (page: Page) => page.evaluate(() => document.getAnimations().map(({ id }) => id).filter((id) => id.startsWith("verdict")).sort());
/** Presses from inside the page, and says for each of the next frames what moves and where things are. */
const film = (page: Page, form: string, frames = 40) => page.evaluate(async ([selector, count]) => {
  const el = [...document.querySelectorAll<HTMLElement>(selector as string)].find((el) => el.getClientRects().length)!;
  const next = [...el.parentElement!.children].slice([...el.parentElement!.children].indexOf(el) + 1).find((el) => el.getClientRects().length)!;
  const shot = (at: number) => ({
    at,
    names: document.getAnimations().map(({ id }) => id).filter((id) => id.startsWith("verdict")),
    words: [...el.querySelectorAll<HTMLElement>("[data-verdict]")].find((p) => !p.hidden && p.getClientRects().length)?.textContent?.trim() ?? "",
    top: el.getBoundingClientRect().top,
    below: next.getBoundingClientRect().top,
    scrolled: document.querySelector("[data-page-scroller]")!.scrollTop,
  });
  const before = shot(0), shots: ReturnType<typeof shot>[] = [];
  el.querySelector<HTMLElement>("button")!.click();
  const start = performance.now();
  for (let i = 0; i < (count as number); i++) {
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    shots.push(shot(performance.now() - start));
  }
  return { before, shots };
}, [form, frames] as const);
const left = (page: Page) => page.evaluate(() => ({ layers: document.querySelectorAll("[data-verdict-layer]").length, styled: [...document.querySelectorAll<HTMLElement>("[data-exercise], [data-exercise] *")].filter((el) => el.getAttribute("style")).length }));

test("a verdict moves at once and is soon over: right and wrong in their own ways, and nothing below jumps", async ({ page }) => {
  await open(page);
  const seen: Record<string, string[]> = {};
  for (const [answer, words] of [["jagged", "Non è così."], ["smoother", "Giusto."]]) {
    const form = body(page).locator('[data-exercise="wider"]');
    await form.locator(`input[value="${answer}"]`).check();
    await form.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(200);
    const { before, shots } = await film(page, '[data-exercise="wider"]', 60);
    // In the first frame: the words, and the motion.
    expect(shots[0].words).toBe(words);
    expect(shots[0].names.length).toBeGreaterThan(1);
    seen[answer] = [...new Set(shots[0].names)].sort();
    // The form stays, and what is below goes down little by little to its place, never back.
    expect(new Set(shots.map(({ top, scrolled }) => `${top} ${scrolled}`)), "the page stays").toEqual(new Set([`${before.top} ${before.scrolled}`]));
    const places = [before.below, ...shots.map(({ below }) => below)], whole = places.at(-1)! - before.below;
    expect(whole).toBeGreaterThan(40);
    expect(places.every((y, i) => !i || y >= places[i - 1] - 0.5), `${places.map(Math.round)}`).toBe(true);
    expect(shots[0].below - before.below, "the first frame is not the last").toBeLessThan(whole * 0.6);
    const over = shots.find(({ names }) => !names.length);
    expect(over, "it ends").toBeTruthy();
    expect(shots.filter(({ at }) => at > 700).every(({ names }) => !names.length)).toBe(true);
    expect(await left(page)).toEqual({ layers: 0, styled: 0 });
  }
  expect(seen.jagged).toContain("verdict-shake");
  expect(seen.jagged).not.toContain("verdict-spread");
  expect(seen.smoother).toContain("verdict-spread");
  expect(seen.smoother).not.toContain("verdict-shake");
});

test("a number and a goal move too, each in its place", async ({ page }) => {
  await open(page);
  const number = body(page).locator('[data-exercise="mean"]');
  for (const [typed, name] of [["3", "verdict-shake"], ["12,5", "verdict-spread"]]) {
    await number.getByRole("textbox").fill(typed);
    expect((await film(page, '[data-exercise="mean"]', 3)).shots[0].names, typed).toContain(name);
  }
  const demo = await ready(page, "threshold");
  for (const [at, name] of [["185", "verdict-shake"], ["205", "verdict-spread"]]) {
    await demo.locator("input[type=range]").fill(at);
    expect((await film(page, '[data-exercise="best"]', 3)).shots[1].names, at).toContain(name);
  }
  await expect.poll(() => moving(page)).toEqual([]);
  expect(await left(page)).toEqual({ layers: 0, styled: 0 });
});

test("pressed again and again, or with the answer changed half way, it leaves nothing behind", async ({ page }) => {
  await open(page);
  const form = body(page).locator('[data-exercise="wider"]');
  const state = await form.evaluate(async (el) => {
    const frame = () => new Promise((done) => requestAnimationFrame(done)), button = el.querySelector("button")!;
    const pick = (value: string) => el.querySelector<HTMLInputElement>(`input[value="${value}"]`)!.click();
    const count = () => document.getAnimations().filter(({ id }) => id.startsWith("verdict")).length;
    pick("smoother");
    button.click();
    await frame();
    const one = count();
    for (let i = 0; i < 12; i++) {
      button.click();
      await frame();
    }
    const many = count();
    // Changed half way: at once as if nothing had been said.
    pick("jagged");
    const changed = [count(), document.querySelectorAll("[data-verdict-layer]").length, el.dataset.result ?? "none"];
    button.click();
    await frame();
    pick("same");
    button.click();
    return { one, many, changed };
  });
  expect(state.many).toBeLessThanOrEqual(state.one);
  expect(state.changed).toEqual([0, 0, "none"]);
  await expect.poll(() => moving(page)).toEqual([]);
  expect(await left(page)).toEqual({ layers: 0, styled: 0 });
  expect(await colours(form)).toMatchObject({ verdict: "wrong", options: ["none", "none", "wrong"] });
});

test("a language switch half way ends it: the other language has the result, and does not play it", async ({ page }) => {
  await open(page);
  const form = body(page).locator('[data-exercise="wider"]');
  await form.locator('input[value="smoother"]').check();
  const after = await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    document.querySelector<HTMLElement>('.body[data-locale="it"] [data-exercise="wider"] button')!.click();
    for (let i = 0; i < 4; i++) await frame();
    const names = () => document.getAnimations().filter(({ id }) => id.startsWith("verdict")).length;
    const running = names();
    document.querySelector<HTMLElement>(".language-control")!.click();
    const switched = names();
    await frame();
    document.querySelector<HTMLElement>(".language-control")!.click();
    await frame();
    return { running, switched, back: names() };
  });
  expect(after.running).toBeGreaterThan(0);
  expect(after).toMatchObject({ switched: 0, back: 0 });
  expect(await left(page)).toEqual({ layers: 0, styled: 0 });
  await expect(form.locator("[data-verdict]:visible")).toHaveText("Giusto.");
  expect(await colours(form)).toMatchObject({ verdict: "right", options: ["right", "none", "none"] });
});

test("with reduced motion a verdict has its colour, its sign and its words at once; asked for half way, it ends there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const form = body(page).locator('[data-exercise="wider"]');
  await form.locator('input[value="smoother"]').check();
  const { shots } = await film(page, '[data-exercise="wider"]', 5);
  expect(shots.map(({ names }) => names.length)).toEqual([0, 0, 0, 0, 0]);
  expect(new Set(shots.map(({ below }) => below)).size).toBe(1);
  expect(await colours(form)).toMatchObject({ verdict: "right", options: ["right", "none", "none"] });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await film(page, '[data-exercise="wider"]', 1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => moving(page), { timeout: 200 }).toEqual([]);
});

test("the language changes half way: the step, the numbers, the answers and the place stay", async ({ page }) => {
  const demo = await open(page);
  await body(page).locator('input[data-param="width"]').fill("4");
  await step(demo, "next").click();
  await step(demo, "next").click();
  await demo.locator('[data-speed="2"]').click();
  await body(page).locator('[data-exercise="mean"] input').fill("7,5");
  await body(page).locator('[data-exercise="mean"] button').click();
  await demo.scrollIntoViewIfNeeded();
  const height = (el: Locator) => el.locator("[data-demo-stage]").evaluate((stage) => stage.getBoundingClientRect().height);
  const before = await height(demo);
  await page.locator(".language-control").click();
  const other = demoOf(page, "average", "en");
  await expect(other).toHaveAttribute("data-ready", "");
  await expect(count(other)).toHaveText("Step 3 / 9");
  await expect(say(other)).toContainText("13 + 19 + 14 + 15 = 61. 61 ÷ 4 = 15.25:");
  await expect(other.locator('[data-speed="2"]')).toHaveAttribute("aria-pressed", "true");
  await expect(step(other, "play")).toHaveText("Play");
  // (On the narrowest phones the key takes one more line in English.)
  expect(Math.abs((await height(other)) - before)).toBeLessThan(page.viewportSize()!.width < 360 ? 22 : 2);
  expect(await demo.locator("canvas").count(), "only the language on screen is drawn").toBe(0);
  const exercise = body(page, "en").locator('[data-exercise="mean"]');
  await expect(exercise.locator("input")).toHaveValue("7,5");
  await expect(exercise.locator("[data-verdict]:visible")).toHaveText("Not quite.");
  // And back, from another step.
  await step(other, "next").click();
  await page.locator(".language-control").click();
  await expect(count(demo)).toHaveText("Passo 4 / 9");
});

test("it goes on playing across a language change", async ({ page }) => {
  const demo = await open(page);
  await step(demo, "play").click();
  await page.locator(".language-control").click();
  const other = demoOf(page, "average", "en");
  await expect(step(other, "play")).toHaveText("Pause");
  await expect(count(other)).toHaveText("Step 4 / 10");
});

test("the drawing follows the theme, and is sharp at the screen's density", async ({ page }) => {
  const demo = await open(page);
  await step(demo, "next").click();
  const dark = await settled(demo);
  await page.locator("#theme-toggle").click();
  await expect.poll(() => picture(demo)).not.toBe(dark);
  await expect(count(demo)).toHaveText("Passo 2 / 10");
  await page.locator("#theme-toggle").click();
  await expect.poll(() => picture(demo)).toBe(dark);
  const sharp = await demo.locator("canvas").evaluate((el) => {
    const canvas = el as HTMLCanvasElement;
    return [canvas.width - Math.round(canvas.clientWidth * devicePixelRatio), canvas.height - Math.round(canvas.clientHeight * devicePixelRatio)];
  });
  expect(sharp).toEqual([0, 0]);
});

test("with reduced motion a step is there at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const demo = await open(page);
  const [now, later] = await demo.evaluate(async (el) => {
    const canvas = el.querySelector("canvas")!;
    el.querySelector<HTMLElement>('[data-step="next"]')!.click();
    const at = canvas.toDataURL();
    await new Promise((done) => setTimeout(done, 500));
    return [at, canvas.toDataURL()];
  });
  expect(now).toBe(later);
});

test("a demo that breaks leaves its description and a message; the rest works", async ({ page }) => {
  const other = await open(page);
  const demo = await ready(page, "broken");
  await expect(demo.locator("[data-demo-problem]")).toBeHidden();
  await step(demo, "next").click();
  await step(demo, "next").click();
  await expect(demo.locator("[data-demo-problem]")).toBeVisible();
  await expect(demo.getByText("La sua descrizione deve restare qui.")).toBeVisible();
  await expect(demo.locator("[data-step-controls]")).toBeHidden();
  await step(other, "next").click();
  await expect(count(other)).toHaveText("Passo 2 / 10");
  await page.locator(".language-control").click();
  await expect(demoOf(page, "broken", "en").locator("[data-demo-problem]")).toHaveText(/did not start/);
  await expect(count(demoOf(page, "average", "en"))).toHaveText("Step 2 / 10");
});

test("a demo whose file does not come says so too", async ({ page }) => {
  await page.route(/\/_astro\/average\..*\.js/, (route) => route.abort());
  await page.goto(PAGE);
  await expect(demoOf(page, "average").locator("[data-demo-problem]")).toBeVisible();
  await expect(body(page).locator("[data-exercise=mean] button")).toBeEnabled();
});

test("a demo is fetched when the reader comes near it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await open(page);
  await expect(demoOf(page, "threshold")).not.toHaveAttribute("data-ready", "");
  await ready(page, "threshold");
});

test("the threshold is dragged sideways with the mouse, and with the keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "the touch test below");
  await open(page);
  const demo = await ready(page, "threshold");
  const box = (await demo.locator("canvas").boundingBox())!;
  const x = (mm: number) => box.x + 12 + ((mm - 175) / 55) * (box.width - 28);
  await page.mouse.move(x(185), box.y + 80);
  await expect(demo.locator("canvas")).toHaveCSS("cursor", "grab");
  await page.mouse.down();
  await page.mouse.move(x(200), box.y + 60, { steps: 5 });
  await expect(demo.locator("output")).toHaveText("200");
  await page.mouse.move(x(600), box.y + 60, { steps: 5 });
  await expect(demo.locator("output")).toHaveText("228");
  await page.mouse.up();
  await page.mouse.move(x(190), box.y + 60);
  await expect(demo.locator("output")).toHaveText("228");
  await demo.locator("input[type=range]").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(say(demo)).toContainText("Con la soglia a 227 mm");
});

test("by touch at 320px: sideways moves the threshold, up and down scrolls the page", async ({ browser, browserName, baseURL }) => {
  test.skip(browserName !== "chromium", "real touches come from Chromium's protocol");
  const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(PAGE);
  const demo = demoOf(page, "threshold"), canvas = demo.locator("canvas");
  await expect(async () => {
    await demo.scrollIntoViewIfNeeded();
    await expect(demo).toHaveAttribute("data-ready", "", { timeout: 500 });
  }).toPass();
  await canvas.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const top = () => page.locator("[data-page-scroller]").evaluate((el) => el.scrollTop);
  const client = await context.newCDPSession(page);
  const touch = (type: string, x?: number, y?: number) => client.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: x === undefined ? [] : [{ x, y: y! }] });
  const swipe = async (from: [number, number], to: [number, number]) => {
    await touch("touchStart", ...from);
    for (let i = 1; i <= 12; i++) {
      await touch("touchMove", from[0] + ((to[0] - from[0]) * i) / 12, from[1] + ((to[1] - from[1]) * i) / 12);
      await page.waitForTimeout(16);
    }
    await touch("touchEnd");
  };
  const at = async (mm: number): Promise<[number, number]> => {
    const box = (await canvas.boundingBox())!;
    return [box.x + 12 + ((mm - 175) / 55) * (box.width - 28), box.y + 90];
  };
  const before = await top();
  await swipe(await at(185), await at(205));
  const moved = Number(await demo.locator("output").innerText());
  expect(moved).toBeGreaterThan(198);
  expect(await top()).toBe(before);
  // A finger that wobbles is not a drag.
  const start = await at(moved);
  await swipe(start, [start[0] + 5, start[1] + 3]);
  await expect(demo.locator("output")).toHaveText(String(moved));
  // Up from the line itself: a scroll, and the threshold never moves, not even for a moment.
  await demo.locator("output").evaluate((el) => {
    const seen: string[] = ((window as unknown as { seen: string[] }).seen = []);
    new MutationObserver(() => seen.push(el.textContent!)).observe(el, { childList: true, characterData: true, subtree: true });
  });
  await swipe(start, [start[0] + 4, start[1] - 150]);
  await expect.poll(top).toBeGreaterThan(before + 60);
  await expect(demo.locator("output")).toHaveText(String(moved));
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen.filter((text, i, all) => text !== (all[i - 1] ?? text)))).toEqual([]);
  await context.close();
});

test("nothing is left after ten visits", async ({ page, browserName }) => {
  test.setTimeout(90_000);
  await page.addInitScript((webkit) => {
    // (See navigation.spec.ts: a crash of Playwright's Windows WebKit.)
    if (webkit) delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
    const live = new Set<object>();
    for (const name of ["IntersectionObserver", "MutationObserver", "ResizeObserver"] as const) {
      const Real = window[name] as unknown as { new (...a: unknown[]): MutationObserver };
      (window as unknown as Record<string, unknown>)[name] = class extends Real {
        observe(...args: Parameters<MutationObserver["observe"]>) {
          live.add(this);
          super.observe(...args);
        }
        disconnect() {
          live.delete(this);
          super.disconnect();
        }
      };
    }
    let listeners = 0;
    const add = EventTarget.prototype.addEventListener, remove = EventTarget.prototype.removeEventListener;
    const lasting = (target: unknown) => target === window || target === document || target === document.documentElement || target instanceof MediaQueryList;
    EventTarget.prototype.addEventListener = function (this: EventTarget, ...args: Parameters<typeof add>) {
      const options = args[2];
      // (Not the scroll the harbour's warm-up listens to for a while on every other page: hub/harbour/warm.ts.)
      if (lasting(this) && args[0] !== "scroll" && !(typeof options === "object" && options.once)) {
        listeners++;
        if (typeof options === "object") options.signal?.addEventListener("abort", () => listeners--, { once: true });
      }
      return add.apply(this, args);
    };
    EventTarget.prototype.removeEventListener = function (this: EventTarget, ...args: Parameters<typeof remove>) {
      if (lasting(this) && args[0] !== "scroll") listeners--;
      return remove.apply(this, args);
    };
    (window as unknown as { left: () => number[] }).left = () => [live.size, listeners];
  }, browserName === "webkit");
  const go = async (path: string) => {
    await page.evaluate((href) => {
      const link = Object.assign(document.createElement("a"), { href });
      document.body.append(link);
      link.click();
      link.remove();
    }, path);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  };
  const visit = async () => {
    await go(PAGE);
    const demo = demoOf(page, "average");
    await expect(demo).toHaveAttribute("data-ready", "");
    await step(demo, "play").click();
    await go("/404");
    await expect(page.locator(".demo")).toHaveCount(0);
  };
  const left = () => page.evaluate(() => (window as unknown as { left: () => number[] }).left());
  await page.goto("/404");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await visit();
  const once = await left();
  for (let i = 0; i < 9; i++) await visit();
  expect(await left()).toEqual(once);
});

for (const theme of ["dark", "light"] as const) {
  test(`accessible, ${theme}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("portfolio-theme", t), theme);
    const demo = await open(page);
    await step(demo, "next").click();
    await ready(page, "threshold");
    await body(page).locator('.legend button[data-symbol="k"]').click();
    await body(page).locator('[data-exercise="wider"] input').first().check();
    await body(page).locator('[data-exercise="wider"] button').click();
    const results = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21aa", "best-practice"]).analyze();
    expect(results.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target.join(" "))])).toEqual([]);
  });
}

test("nothing is wider than the page, from 320px, and every control can be hit", async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 700 });
    const demo = await open(page);
    await ready(page, "threshold");
    expect(await page.evaluate(() => {
      const scroller = document.querySelector("[data-page-scroller]")!;
      return [scroller.scrollWidth - scroller.clientWidth, document.documentElement.scrollWidth - innerWidth];
    }), `${width}px`).toEqual([0, 0]);
    const small = await demo.locator("button").evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).filter((box) => box.width < 43.9 || box.height < 43.9).length);
    expect(small, `${width}px`).toBe(0);
  }
});

test("without JavaScript the text, the formula, the code and the explanations can be read", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(PAGE);
  const it = body(page);
  await expect(demoOf(page, "average").getByText("I punti sono dodici temperature")).toBeVisible();
  await expect(demoOf(page, "average").locator("noscript p")).toHaveText("L’animazione ha bisogno di JavaScript.");
  await expect(it.locator("math")).toBeVisible();
  await expect(it.locator("pre")).toContainText("averages.push(sum / width);");
  await expect(it.locator('[data-exercise="mean"]').getByText("50 ÷ 4 = 12,5")).toBeVisible();
  await expect(demoOf(page, "average").locator("[data-step-controls]")).toBeHidden();
  await context.close();
});

// ---- At the limits: /test/learn-kit-edges ------------------------------------------------------------------

const EDGES = "/test/learn-kit-edges";
async function openEdge(page: Page, name: string): Promise<Locator> {
  if (!page.url().endsWith(EDGES)) await page.goto(EDGES);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  const demo = body(page).locator(`[data-demo="edges/${name}"]`);
  await expect(async () => {
    await demo.scrollIntoViewIfNeeded();
    await expect(demo).toHaveAttribute("data-ready", "", { timeout: 500 });
  }).toPass();
  return demo;
}

test("an edit while the drawing glides leaves it on the new numbers", async ({ page }) => {
  const demo = await openEdge(page, "target");
  const place = demo.locator("[data-place]");
  await step(demo, "next").click();
  await expect(place).toHaveText("90");
  const [during, after] = await demo.evaluate(async (el) => {
    const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
    const place = () => Number(el.querySelector("[data-place]")!.textContent);
    el.querySelector<HTMLElement>('[data-step="restart"]')!.click();
    while (place() === 90) await wait(5);
    const during = place();
    const slider = el.querySelector<HTMLInputElement>("input[type=range]")!;
    slider.value = "40";
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    await wait(700);
    return [during, place()];
  });
  expect(during, "the edit came during the glide").not.toBe(2);
  expect(after).toBe(40);
});

test("a value the algorithm cannot take changes nothing and gets its hint", async ({ page }) => {
  const demo = await openEdge(page, "limits");
  const panel = body(page).locator('[data-code-of="edges/limits"]');
  const input = (name: string) => panel.locator(`input[data-param="${name}"]`);
  const hint = (name: string) => panel.locator(`[data-problem="${name}"]`);
  await step(demo, "next").click();
  await expect(say(demo)).toHaveText("Somma 14");
  // Wider than the data (accepts), then a value the run fails on.
  for (const [name, wrong, good] of [["width", "4", "2"], ["gain", "7", "1"]]) {
    await input(name).fill(wrong);
    await expect(hint(name)).toBeVisible();
    await expect(input(name)).toHaveValue(wrong);
    await expect(input(name)).toHaveAttribute("aria-invalid", "true");
    await expect(say(demo)).toHaveText("Somma 14");
    await expect(count(demo)).toHaveText("Passo 2 / 2");
    await input(name).blur();
    await expect(input(name)).toHaveValue(good);
    await expect(input(name)).toHaveAttribute("aria-invalid", "false");
  }
  await expect(hint("gain")).toBeVisible();
  // The slider goes back too.
  await demo.locator("input[type=range]").fill("9");
  await expect(demo.locator("input[type=range]")).toHaveValue("2");
  await expect(hint("width")).toBeVisible();
  await panel.locator("[data-panel-reset]").click();
  await expect(panel.locator("[data-problem]:visible")).toHaveCount(0);
  await input("gain").fill("2");
  await expect(say(demo)).toHaveText("Somma 28");
  await expect(demo.locator("[data-demo-problem]")).toBeHidden();
});

test("a slider dragged at the end of a 64x64 grid does not freeze the page", async ({ page }) => {
  const demo = await openEdge(page, "grid");
  await expect(count(demo)).toHaveText("Passo 1 / 4096");
  const slider = demo.locator("input[type=range]");
  // To the end: played from the last steps, there being no button for it.
  await step(demo, "next").focus();
  const longest = await demo.evaluate(async (el) => {
    const next = el.querySelector<HTMLElement>('[data-step="next"]')!;
    while (next.getAttribute("aria-disabled") !== "true") next.click();
    const input = el.querySelector<HTMLInputElement>("input[type=range]")!;
    const waits: number[] = [];
    for (let value = 2; value <= 41; value++) {
      const from = performance.now();
      input.value = String(value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((done) => setTimeout(done, 0));
      waits.push(performance.now() - from);
    }
    return waits.sort((a, b) => a - b)[30];
  });
  expect(longest).toBeLessThan(100);
  await expect(slider).toHaveValue("41");
  await expect(count(demo)).toHaveText("Passo 4096 / 4096");
  // The last cell of the picture: its four neighbours, the centre 41 times.
  const at = (x: number, y: number) => (x * y) % 97;
  await expect(say(demo)).toHaveText(`Cella 4095: ${at(62, 62) + at(63, 62) + at(62, 63) + 41 * at(63, 63)}`);
});

test("an endless algorithm stops at the cap, and the controls say so", async ({ page }) => {
  const demo = await openEdge(page, "endless");
  await expect(count(demo)).toHaveText("Passo 1 / 5000 (limite)");
  await step(demo, "next").click();
  await expect(count(demo)).toHaveText("Passo 2 / 5000 (limite)");
});

test("each language judges the answer by its own solution, an option by its id", async ({ page }) => {
  await openEdge(page, "target");
  const order = body(page).locator("[data-exercise=order]"), number = body(page).locator("[data-exercise=number]");
  await order.getByText("Riga 3").click();
  await order.getByRole("button").click();
  await expect(order.locator("[data-verdict]:visible")).toHaveText("Giusto.");
  await number.getByRole("textbox").fill("2");
  await number.getByRole("button").click();
  await expect(number.locator("[data-verdict]:visible")).toHaveText("Giusto.");
  await page.locator(".language-control").click();
  // The English options are in another order, and its number asks for 3.
  const other = body(page, "en").locator("[data-exercise=order]");
  await expect(other.getByRole("radio").nth(1)).toBeChecked();
  await expect(other.getByRole("radio").nth(0)).not.toBeChecked();
  await expect(other.locator("[data-verdict]:visible")).toHaveText("Right.");
  await expect(body(page, "en").locator("[data-exercise=number] [data-verdict]:visible")).toHaveText("Not quite.");
  await other.getByText("Line 2").click();
  await other.getByRole("button").click();
  await expect(other.locator("[data-why]:visible")).toHaveText("a + b is the sum.");
  await page.locator(".language-control").click();
  await expect(order.getByRole("radio").nth(1)).toBeChecked();
  await expect(order.locator("[data-verdict]:visible")).toHaveText("Non è così.");
  await expect(order.locator("[data-why]:visible")).toHaveText("a + b è la somma.");
});

test("an exercise holds code in its question and its options, within the page at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await openEdge(page, "target");
  const form = body(page).locator("[data-exercise=order]");
  await expect(form.locator(".question p code")).toHaveText("mean");
  await expect(form.locator(".question pre")).toContainText("return sum / 3;");
  await expect(form.locator(".option code").first()).toHaveText("sum / 3");
  await expect(form.locator(".option code.block")).toHaveText("return sum / 2;");
  // The site's ink, not a highlighter's.
  expect(await form.locator(".question pre").evaluate((pre) => {
    const ink = getComputedStyle(document.body).color;
    return [pre, ...pre.querySelectorAll("span")].every((el) => getComputedStyle(el).color === ink) && getComputedStyle(pre).backgroundColor === "rgba(0, 0, 0, 0)";
  })).toBe(true);
  expect(await page.locator("[data-page-scroller]").evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  const results = await new AxeBuilder({ page }).include(".body[data-locale=it] [data-exercise=order]").analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);
});

test("a panel or a goal with nothing behind it says so", async ({ page }) => {
  await openEdge(page, "target");
  for (const title of ["No demo", "Another demo"]) {
    const panel = body(page).locator(".code", { hasText: title });
    await panel.scrollIntoViewIfNeeded();
    await expect(panel.locator("[data-panel-dead]")).toBeVisible();
    await expect(panel.locator("input")).toBeDisabled();
  }
  for (const id of ["no-goal", "no-demo"]) {
    const form = body(page).locator(`[data-exercise=${id}]`);
    await form.getByRole("button").click();
    await expect(form.locator("[data-verdict]:visible")).toContainText("Questo esercizio ha bisogno di un’animazione");
    await expect(form.locator("[data-explain]")).toBeHidden();
  }
  // The demo the wrong panel names is none the worse.
  await expect(body(page).locator('[data-demo="edges/target"] [data-demo-problem]')).toBeHidden();
});

test("reduced motion asked for during a glide ends it at once", async ({ page }) => {
  // The animation's clock can be stopped, from before the animation library takes hold of it.
  await page.addInitScript(() => {
    const frame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (work) => ("stopped" in window ? 0 : frame(work));
  });
  const demo = await openEdge(page, "target");
  await demo.evaluate((el) => {
    Object.assign(window, { stopped: true });
    el.querySelector<HTMLElement>('[data-step="next"]')!.click();
  });
  await page.waitForTimeout(500);
  await expect(demo.locator("[data-place]")).not.toHaveText("90");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(demo.locator("[data-place]")).toHaveText("90");
});

test("piled marks: the canvas is as tall as they need, quiet ones in a softer ink; a choice by mouse and keyboard", async ({ page }) => {
  const demo = await openEdge(page, "marks"), canvas = demo.locator("canvas");
  const height = async () => (await canvas.boundingBox())!.height;
  const few = demo.getByRole("radio", { name: "Pochi" }), many = demo.getByRole("radio", { name: "Molti" });
  await expect(demo.getByRole("group", { name: "Dati" })).toBeVisible();
  await expect(few).toBeChecked();
  expect(await height()).toBe(92);
  await demo.locator("label", { hasText: "Molti" }).click();
  await expect(many).toBeChecked();
  await expect(say(demo)).toHaveText("Alti 6");
  await expect.poll(height).toBe(152);
  // Along the pile: the first mark in full ink, those above it in the muted one, with paper between them.
  const inks = await canvas.evaluate((el: HTMLCanvasElement) => {
    const probe = document.createElement("i");
    document.body.append(probe);
    const ink = (name: string) => {
      probe.style.color = `var(${name})`;
      return getComputedStyle(probe).color.match(/\d+/g)!.slice(0, 3).join();
    };
    const known = { [ink("--foreground")]: "full", [ink("--muted")]: "quiet" };
    const density = el.width / el.clientWidth, x = Math.round((40 + ((el.clientWidth - 56) * 2) / 4) * density);
    const column = el.getContext("2d")!.getImageData(x, 0, 1, el.height).data;
    const found: string[] = [];
    for (let i = 0; i < column.length; i += 4) {
      const name = known[[...column.slice(i, i + 3)].join()];
      if (name) found.push(name);
    }
    probe.remove();
    return { full: found.filter((name) => name === "full").length / density, quiet: found.filter((name) => name === "quiet").length / density };
  });
  expect(inks.full).toBeGreaterThanOrEqual(5);
  // Five marks stand on the first one, their outline thin at this size: at least one exact px each.
  expect(inks.quiet).toBeGreaterThanOrEqual(5);
  await many.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(few).toBeChecked();
  await expect(say(demo)).toHaveText("Alti 1");
});

for (const [width, height] of [[320, 640], [390, 844], [1280, 800]]) {
  test(`the controls stay at the foot of the view while their demo is on screen, and leave with it (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const demo = await open(page), view = page.locator("[data-page-scroller]"), bar = demo.locator("[data-step-bar]");
    const box = async (of: Locator) => {
      const { y, height } = (await of.boundingBox())!;
      return { top: y, bottom: y + height };
    };
    const scrollTo = async (of: Locator, below: number) => {
      await of.evaluate((el, d) => {
        const main = document.querySelector("[data-page-scroller]")!;
        main.scrollTop += el.getBoundingClientRect().top - main.getBoundingClientRect().top - d;
      }, below);
      await page.waitForTimeout(100);
    };
    const frame = await box(view);
    // The drawing at the top of the page: the bar is at the foot of the view, and works there.
    await scrollTo(demo.locator("[data-demo-stage]"), 0);
    expect((await box(bar)).bottom).toBeLessThanOrEqual(frame.bottom + 1);
    expect((await box(demo.locator("canvas"))).bottom).toBeLessThanOrEqual((await box(bar)).top);
    const top = await view.evaluate((el) => el.scrollTop);
    await step(demo, "next").click();
    await expect(count(demo)).toHaveText("Passo 2 / 10");
    expect(await view.evaluate((el) => el.scrollTop)).toBe(top);
    // Before the demo and after it there is no bar in view. (This demo is near the top of its page: some room above, to scroll away to.)
    await demo.evaluate((el, px) => el.before(Object.assign(document.createElement("div"), { style: `height: ${px}px` })), height);
    await scrollTo(demo, frame.bottom - frame.top + 2);
    expect((await box(bar)).top).toBeGreaterThanOrEqual(frame.bottom);
    await demo.evaluate((el) => (document.querySelector("[data-page-scroller]")!.scrollTop += el.getBoundingClientRect().bottom - document.querySelector("[data-page-scroller]")!.getBoundingClientRect().top + 1));
    await page.waitForTimeout(100);
    expect((await box(bar)).bottom).toBeLessThanOrEqual(frame.top + 1);
    // By keyboard, forwards from before the demo: nothing that has the focus is under the bar, and once on the bar
    // the drawing is in view.
    await scrollTo(demo, frame.bottom - frame.top - 4);
    await demo.locator(".demo-key").evaluate((el) => {
      const before = Object.assign(document.createElement("button"), { id: "before", textContent: "x" });
      el.closest("figure")!.before(before);
      before.focus({ preventScroll: true });
    });
    const slider = demo.getByRole("slider");
    await slider.focus();
    const [handle, foot] = [await box(slider), await box(bar)];
    expect(handle.bottom).toBeLessThanOrEqual(foot.top + 1);
    await scrollTo(demo, frame.bottom - frame.top - 4);
    await slider.evaluate((el) => el.focus({ preventScroll: true }));
    await page.keyboard.press("Tab");
    // (WebKit goes on to the buttons only with Alt.)
    if (!(await step(demo, "play").evaluate((el) => el === document.activeElement))) await page.keyboard.press("Alt+Tab");
    if (await step(demo, "play").evaluate((el) => el.matches(":focus-visible"))) await expect(async () => {
      expect((await box(demo.locator("canvas"))).bottom).toBeLessThanOrEqual((await box(bar)).top + 1);
    }).toPass({ timeout: 3000 });
  });
}
