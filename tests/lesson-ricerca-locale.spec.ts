import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "Ricerca locale e algoritmi genetici": what the reader does in it. Its numbers: tests/unit/lesson-ricerca-locale.test.ts.

const LESSON = "/learn/ai/ai-simbolica/ricerca-locale";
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
const STEPPED = ["raffredda", "generazione"], MANUAL = ["fondale", "mossa", "ripartenze", "accettare", "incrocio", "gara"];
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
const button = (demo: Locator, name: RegExp | string) => demo.locator(".local-button").filter({ hasText: name });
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

test("every demo with steps goes forward and back, to its end", async ({ page }) => {
  test.slow();
  for (const name of STEPPED) {
    const demo = await ready(page, name);
    if (await step(demo, "restart").getAttribute("aria-disabled") !== "true") await step(demo, "restart").click();
    const first = await say(demo).innerText();
    await step(demo, "next").click();
    await expect(say(demo), name).not.toHaveText(first);
    await step(demo, "back").click();
    await expect(say(demo), name).toHaveText(first);
    for (let i = 0; i < 80 && await step(demo, "next").getAttribute("aria-disabled") !== "true"; i++) await step(demo, "next").click();
    await expect(say(demo)).toContainText(name === "raffredda" ? "Fine, dopo 2000 prove: il più corto incontrato è di 3444 km. È il più corto che esista." : "Generazione 15. La migliore è 26174835, con 0 attacchi.");
  }
});

test("the boat: with the keyboard to a pit, and to the deepest", async ({ page }) => {
  const demo = await ready(page, "fondale"), right = button(demo, /estra/), left = button(demo, /inistra/);
  await expect(say(demo)).toHaveText("Qui sotto ci sono 112 m. A sinistra 110 m, a destra 135 m. Punti misurati: 3 su 48.");
  await right.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Enter");
  await expect(say(demo)).toContainText("Dai due lati è meno profondo.");
  await goal(page, "deepest", async () => {
    await left.focus();
    for (let i = 0; i < 17; i++) await page.keyboard.press("Enter");
    await button(demo, "Scopri il fondale").click();
    await expect(say(demo)).toContainText("È il punto più profondo di tutti.");
  });
  await expect(button(demo, "Copri il fondale")).toBeVisible();
});

test("a stretch by hand, then the machine to the end", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "mossa"), [first, last] = [demo.getByRole("slider").nth(0), demo.getByRole("slider").nth(1)];
  await expect(say(demo)).toHaveText("Da Cagliari a L’Aquila: togli 613 e 483 km, metti 291 e 693 km. Il giro passerebbe da 8955 a 8843 km.");
  await goal(page, "one", async () => {
    await slide(first, 2);
    await slide(last, 10);
    await expect(say(demo)).toContainText("Il giro passerebbe da 8955 a 7741 km.");
    await button(demo, "Gira il pezzo").click();
    await expect(say(demo)).toContainText("il giro è passato da 8955 a 7741 km.");
  });
  await button(demo, "Da capo").click();
  const machine = button(demo, "Mossa della macchina");
  await machine.click();
  await expect(say(demo)).toContainText("Alla prima prova la macchina ha girato");
  for (let i = 0; i < 33; i++) await machine.click();
  await expect(say(demo)).toHaveText("Provate tutte le 170 mosse: nessuna accorcia. Fermo a 3505 km, dopo 33 mosse.");
});

test("two hundred descents, a temperature, a cut and the race", async ({ page }) => {
  let demo = await ready(page, "ripartenze");
  await expect(say(demo)).toHaveText("La prima discesa si ferma a 3505 km. Il giro più corto è di 3444 km.");
  await slide(demo.getByRole("slider"), 200);
  await expect(say(demo)).toContainText("Finora la più corta è di 3444 km, trovata 56 volte su 200.");
  demo = await ready(page, "accettare");
  const hot = demo.getByRole("slider").nth(1);
  await expect(say(demo)).toHaveText("Δ/T = 100/50 = 2, e la probabilità è 13,5%. Su questi 100 sorteggi il giro più lungo è accettato 13 volte.");
  await goal(page, "half", () => slide(hot, 145));
  demo = await ready(page, "incrocio");
  await goal(page, "valid", () => slide(demo.getByRole("slider"), 5));
  await expect(say(demo)).toContainText("Con questo taglio l’incrocio semplice dà un giro valido: le prime 5 città sono le stesse nei due genitori. Con l’ordine: A, B, C, D ed E dal primo, poi H, F e G");
  demo = await ready(page, "gara");
  await expect(say(demo)).toHaveText("Quante volte arrivano al giro più corto: discese 122, ricottura 96, genetico 1, su 200 sorteggi.");
  await demo.locator('label:has(input[value="many"])').click();
  await expect(say(demo)).toContainText("In 30 sorteggi il giro più corto non lo trova nessuno.");
});

test("the numbers in the code change the cooling", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "raffredda"), body = page.locator('.body[data-locale="it"]');
  await goal(page, "slow", async () => {
    await demo.locator('label:has(input[value="many"])').click();
    await body.locator('input[data-param="tries"]').fill("200000");
    await body.locator('input[data-param="hot"]').fill("100");
  });
  await body.locator('input[data-param="cold"]').fill("300");
  await expect(body.getByText("non più grande di hot")).toBeVisible();
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["five", "24", "12"], ["delta", "150", "-150"], ["again", "50", "43,75"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["local", "best", "near"], ["child", "swap", "right"], ["hot", "stop", "wander"], ["proof", "none", "nothing"]]) {
    for (const [option, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator(`label:has(input[value="${option}"])`).click();
      await check(exercise(page, id), verdict);
    }
  }
});

test("on a phone the drawing, the controls and the sentence fit in the screen together", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const name of [...MANUAL, ...STEPPED]) {
    const demo = await ready(page, name);
    const tall = await demo.evaluate((el) => {
      const say = el.querySelector("[data-demo-say]")!, words = document.createRange();
      words.selectNodeContents(say);
      return Math.round(words.getBoundingClientRect().bottom - el.querySelector("[data-demo-stage]")!.getBoundingClientRect().top + (el.querySelector<HTMLElement>("[data-step-bar]")?.offsetHeight ?? 0));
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
    for (const name of [...MANUAL, ...STEPPED]) {
      const demo = await ready(page, name, lang);
      const out = await demo.evaluate((el) => {
        const edge = el.querySelector(".stage")!.getBoundingClientRect().right;
        return [...el.querySelectorAll<HTMLElement>("*")].filter((inner) => !inner.closest(".sr-only, svg") && inner.getBoundingClientRect().width && inner.getBoundingClientRect().right > edge + 1).map((inner) => inner.className || inner.tagName);
      });
      expect(out, `${lang} ${name}`).toEqual([]);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.evaluate(() => scrollTo(0, 0));
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
