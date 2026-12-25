import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The lesson "La dimensione VC": what the reader does in it. Its numbers: tests/unit/lesson-dimensione-vc.test.ts.

const LESSON = "/learn/ai/fondamenti/dimensione-vc";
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
const STEPPED = ["conta"], MANUAL = ["a-mano", "frantuma", "onda", "limite", "prezzo", "caso"];
const say = (demo: Locator) => demo.locator("[data-demo-say]");
const step = (demo: Locator, name: string) => demo.locator(`[data-step="${name}"]`);
const pick = (demo: Locator, value: string) => demo.locator(`label:has(input[type="radio"][value="${value}"])`).click();
const exercise = (page: Page, id: string) => page.locator(`.body[data-locale="it"] [data-exercise="${id}"]`);
async function ready(page: Page, name: string, lang: Lang = "it"): Promise<Locator> {
  const demo = page.locator(`.body[data-locale="${lang}"] [data-demo$="/${name}"]`);
  await expect(async () => {
    await demo.scrollIntoViewIfNeeded();
    await expect(demo).toHaveAttribute("data-ready", "", { timeout: 1000 });
  }).toPass();
  return demo;
}
const slide = (demo: Locator, index: number, value: number) => demo.getByRole("slider").nth(index).evaluate((el: HTMLInputElement, v) => {
  el.value = String(v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}, value);
async function check(form: Locator, verdict: "right" | "wrong") {
  await form.getByRole("button", { name: /Controlla|Check/ }).click();
  await expect(form.locator(`[data-verdict="${verdict}"]`)).toBeVisible();
  await expect(form.locator("[data-explain]")).toBeVisible();
}
async function toEnd(demo: Locator) {
  while (await step(demo, "next").getAttribute("aria-disabled") !== "true") await step(demo, "next").click();
}
/** An exercise that asks for a demo: wrong before, right after. */
async function goal(page: Page, id: string, act: () => Promise<unknown>) {
  await check(exercise(page, id), "wrong");
  await act();
  await check(exercise(page, id), "right");
}

test("counting goes forward and back, one way and two ways", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "conta");
  if (await step(demo, "restart").getAttribute("aria-disabled") !== "true") await step(demo, "restart").click();
  const first = await say(demo).innerText();
  await step(demo, "next").click();
  await expect(say(demo)).not.toHaveText(first);
  await step(demo, "back").click();
  await expect(say(demo)).toHaveText(first);
  await toEnd(demo);
  await expect(say(demo)).toContainText("In tutto 6 colorazioni, sulle 32 possibili.");
  await pick(demo, "two");
  await toEnd(demo);
  await expect(say(demo)).toContainText("In tutto 10 colorazioni, sulle 32 possibili.");
  // (Its points can be changed in the code beside it.)
  await page.locator('.body[data-locale="it"] input[data-param="points"]').fill("1, 6");
  await toEnd(demo);
  await expect(say(demo)).toContainText("In tutto 4 colorazioni, sulle 4 possibili.");
});

test("a line by hand: all 8 colourings of three points, and never two of the 16 of four", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "a-mano");
  await expect(say(demo)).toHaveText("Adesso: pieno C, vuoti A e B. Colorazioni trovate: 1 su 8.");
  await goal(page, "all", async () => {
    // (Three directions, the line in the middle and beyond the points, and the full side one way and the other.)
    for (const side of ["there", "here"]) {
      await pick(demo, side);
      for (const [angle, shift] of [[110, 0.6], [160, -1.4], [75, -1.2], [85, 3]]) {
        await slide(demo, 0, angle);
        await slide(demo, 1, shift);
      }
    }
    await expect(say(demo)).toContainText("Colorazioni trovate: 8 su 8. Ci sono tutte.");
  });
  await pick(demo, "4");
  for (const side of ["there", "here"]) {
    await pick(demo, side);
    for (const [angle, shift] of [[70, 3], [150, 1.4], [40, 1.4], [85, 0.2], [160, -1.4], [0, 0.8], [45, -1.4]]) {
      await slide(demo, 0, angle);
      await slide(demo, 1, shift);
    }
  }
  await expect(say(demo)).toContainText("Colorazioni trovate: 14 su 16. Le due che mancano hanno i pieni su una diagonale e i vuoti sull’altra.");
});

test("shattering: kinds of model, layouts, a dragged point and a picked colouring", async ({ page }) => {
  test.slow();
  const demo = await ready(page, "frantuma");
  await expect(say(demo)).toContainText("Riescono tutte le 8 colorazioni: questi punti sono frantumati.");
  await slide(demo, 0, 4);
  await expect(say(demo)).toHaveText("Riescono 14 colorazioni su 16. Nel disegno: pieno D, vuoti A, B e C. Non si può fare: la figura tratteggiata di un gruppo tocca l’altro gruppo.");
  // (D is in the middle of the drawing: up from there, it is no longer inside the triangle.)
  const box = (await demo.locator("canvas").boundingBox())!, x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, box.y + 12, { steps: 8 });
  await page.mouse.up();
  await expect(say(demo)).not.toContainText("pieno D, vuoti A, B e C");
  await expect(demo.locator('input[value="scattered"]')).not.toBeChecked();
  await demo.getByRole("button", { name: "pieno D, vuoti A, B e C" }).click();
  await expect(say(demo)).toContainText("pieno D, vuoti A, B e C. Si può fare.");
  await goal(page, "box", async () => {
    await pick(demo, "rectangle");
    await pick(demo, "diamond");
  });
  await expect(say(demo)).toContainText("Riescono tutte le 16 colorazioni");
  await slide(demo, 0, 5);
  await expect(say(demo)).toContainText("il rettangolo più piccolo attorno ai pieni prende anche un vuoto");
  for (const [kind, why] of [["threshold", "a destra di un pieno"], ["either", "cambia più di una volta"], ["interval", "un vuoto fra due pieni"]]) {
    await pick(demo, kind);
    await expect(say(demo)).toContainText(why);
  }
});

test("the wave, the price, the penguins and the coin", async ({ page }) => {
  test.slow();
  let demo = await ready(page, "onda");
  for (let k = 1; k < 32; k += 2) await slide(demo, 0, k);
  await expect(say(demo)).toHaveText("k = 31: tutti vuoti. Colorazioni trovate: 16 su 16. Ci sono tutte: un numero solo ha frantumato quattro punti.");
  await slide(demo, 0, 13);
  await expect(say(demo)).toContainText("k = 13: pieni 1/2 e 1/16, vuoti 1/4 e 1/8.");
  demo = await ready(page, "limite");
  await expect(say(demo)).toContainText("Con 1000 esempi e dimensione 3");
  await expect(say(demo)).toContainText("Il prezzo è 45,1 punti percentuali.");
  await goal(page, "ten", () => slide(demo, 0, 11));
  await expect(say(demo)).toContainText("Con 50000 esempi e dimensione 3");
  await slide(demo, 0, 0);
  await expect(say(demo)).toContainText("questa promessa non dice niente");
  demo = await ready(page, "prezzo");
  await goal(page, "lowest", async () => {
    await pick(demo, "333");
    await slide(demo, 0, 5);
  });
  await expect(say(demo)).toHaveText("16 intervalli, 333 pinguini. Errore visto 21,3%, prezzo 14,9 punti: in tutto 36,2.");
  demo = await ready(page, "caso");
  await expect(say(demo)).toHaveText("La retta migliore, con il sesso vero: 18 errori sui 100 pinguini visti, 54 sui 233 nuovi, cioè 23 su 100.");
  await goal(page, "heart", async () => {
    await pick(demo, "neighbour");
    await expect(say(demo)).toContainText("0 errori sui 100 pinguini visti, 42 sui 233 nuovi");
    await pick(demo, "coin");
  });
  await expect(say(demo)).toHaveText("Il vicino più simile, con le etichette della moneta: 0 errori sui 100 pinguini visti, 124 sui 233 nuovi, cioè 53 su 100.");
});

test("the other exercises, wrong and right", async ({ page }) => {
  for (const [id, bad, good] of [["interval", "8", "7"], ["wave", "19", "13"], ["sauer", "36", "22"], ["rows", "190", "200"]]) {
    for (const [answer, verdict] of [[bad, "wrong"], [good, "right"]] as const) {
      await exercise(page, id).locator("input[data-answer]").fill(answer);
      await check(exercise(page, id), verdict);
    }
  }
  for (const [id, bad, good] of [["crossed", "corner", "diagonal"], ["row", "lower", "one"], ["params", "more", "unknown"]]) {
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
    const formulas = await page.locator(`.body[data-locale="${lang}"] .formula .signs`).evaluateAll((all) => all.map((el) => el.scrollWidth - el.clientWidth));
    expect(formulas, `${lang} formulas`).toEqual([0, 0]);
    const { violations } = await new AxeBuilder({ page }).include(`.body[data-locale="${lang}"]`).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), lang).toEqual([]);
  }
});
