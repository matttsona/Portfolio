import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "La discesa del gradiente": what the reader does in it. Its numbers are checked in
// tests/unit/lesson-gradiente.test.ts.

const LESSON = "/learn/ai/machine-learning/discesa-del-gradiente";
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
const STEPPED = ["passi", "tasso", "due", "scala", "codice", "fondi", "mucchi"], MANUAL = ["nebbia", "misura", "simboli", "curva"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const button = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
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
    if (await button(demo, "restart").getAttribute("aria-disabled") !== "true") await button(demo, "restart").click();
    const first = await say(demo).innerText();
    await button(demo, "next").click();
    await expect(say(demo), name).not.toHaveText(first);
    await button(demo, "back").click();
    await expect(say(demo), name).toHaveText(first);
  }
  let demo = await ready(page, "passi");
  await button(demo, "next").click();
  await expect(say(demo)).toHaveText("Pendenza −120. Nuovo b = 0 − 0,05 × (−120) = 6. Ora l’errore è 129,2.");
  await expect(demo.locator(".sums tbody tr")).toHaveCount(2);
  demo = await ready(page, "due");
  await button(demo, "next").click();
  await expect(say(demo)).toHaveText("Passo 1. Pendenze: −2992 per a, −216 per b. Nuova a = 0 − 0,0005 × (−2992) = 1,496. Nuova b = 0 − 0,0005 × (−216) = 0,108. Errore 336,68.");
  demo = await ready(page, "scala");
  await button(demo, "next").click();
  await expect(say(demo)).toContainText("a = 4,16, b = 10,8, errore 420,92");
});

test("the exercises that ask for a demo", async ({ page }) => {
  test.slow();
  const goal = async (id: string, act: () => Promise<unknown>) => {
    await check(exercise(page, id), "wrong");
    await act();
    await check(exercise(page, id), "right");
  };
  const slider = async (name: string) => (await ready(page, name)).getByRole("slider").first();
  await goal("fog", async () => slide(await slider("nebbia"), 13));
  await expect(say(await ready(page, "nebbia"))).toContainText("Con b = 13 l’errore è 80. Sotto i piedi è piatto");
  await goal("fast", async () => slide(await slider("tasso"), 0.08));
  await goal("away", async () => slide(await slider("tasso"), 0.2));
  await goal("valley", async () => slide(await slider("due"), 0.0007));
  await ready(page, "codice");
  await goal("reach", () => page.locator('.body[data-locale="it"] input[data-param="rate"]').fill("0.05"));
  await goal("deep", async () => slide(await slider("fondi"), 5));

  let demo = await ready(page, "misura");
  await expect(say(demo)).toContainText("−54 / 1 = −54");
  await demo.locator("label", { hasText: /^0,1$/ }).click();
  await expect(say(demo)).toHaveText("Con b = 5 l’errore è 183,2; con b = 5,1 è 177,26. Cambia di −5,94 in 0,1: la pendenza misurata è −5,94 / 0,1 = −59,4.");
  demo = await ready(page, "fondi");
  await demo.locator("label", { hasText: "Altopiano" }).click();
  await slide(demo.getByRole("slider"), 0);
  await expect(say(demo)).toContainText("0,954");
  demo = await ready(page, "mucchi");
  await demo.locator("label", { hasText: "tutti" }).click();
  await button(demo, "next").click();
  await expect(say(demo)).toContainText("Passi fatti: 1. Giorni letti: 134.");
  await expect(say(demo)).toContainText("289,72");
  demo = await ready(page, "curva");
  await expect(say(demo)).toContainText("Si ferma al passo 10");
  await slide(demo.getByRole("slider"), 0.17);
  await expect(say(demo)).toContainText("Il tasso è troppo grande");
  demo = await ready(page, "simboli");
  await expect(say(demo)).toContainText("∂S/∂b = 168");
});

test("the map of two parameters answers to the pointer", async ({ page, isMobile }) => {
  const demo = await ready(page, "due"), map = demo.locator("canvas").first();
  await map.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = (await map.boundingBox())!;
  // The bottom of the valley: a = 0.8 between -0.4 and 2.4, b = 10 between -2 and 20.
  const at = [box.x + 36 + (1.2 / 2.8) * (box.width - 48), box.y + box.height - 36 - (12 / 22) * (box.height - 60)] as const;
  if (isMobile) await page.touchscreen.tap(...at);
  else await page.mouse.click(...at);
  await expect(say(demo)).toHaveText("Si parte da a = 0,8 e b = 10: l’errore è 33,2.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["measure", "2,46", "24,6"], ["onestep", "14,8", "11,2"], ["epoch", "50", "20"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["scale", "floor", "area"], ["single", "luck", "short"], ["history", "more", "lower"], ["sign", "right", "left"], ["bug", "slope", "update"]]) {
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
