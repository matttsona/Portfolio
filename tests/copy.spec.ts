import { test, expect, type Page } from "@playwright/test";

// Task 12 (spec 2026-12-10 §3): a UI string stays only if it is needed to act (control and link labels) or to
// know where you are (page or manifest name). Per route, the visible text outside the navbar, the manifest's
// own text (chapters, references, the epistemic note, the "about the manifesto" block, the table of contents'
// chapter list) and the About biography has to be exactly the allow-list below: the "keep" rows of the
// inventory in .superpowers/sdd/manifest-hub/task-12-report.md, in both languages.

const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(({ page }) => {
  expect(pageErrors.get(page) ?? [], "No uncaught browser errors").toEqual([]);
});

// Playwright's Windows WebKit crashes on a native view transition (see hub.spec.ts): run without it.
test.beforeEach(async ({ page, browserName }) => {
  if (browserName !== "webkit") return;
  await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});

type Locale = "it" | "en";

/** Visible text of the page outside what the rule leaves alone, one entry per text-carrying element. */
async function interfaceCopy(page: Page, skip: string[]): Promise<string[]> {
  return page.evaluate((skipSelectors) => {
    const skipAll = [".navbar", ".skip-link", "script", "style", "noscript", "template", "[aria-hidden='true']", ".sr-only", "[inert]", ...skipSelectors].join(",");
    const texts: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.replace(/\s+/g, " ").trim();
      const element = node.parentElement;
      if (!text || !element || element.closest(skipAll)) continue;
      if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) continue;
      texts.push(text);
    }
    return texts;
  }, skip);
}

/** Decorative glyphs that may sit in aria-hidden nodes: the arrow of a link. Anything else hidden from assistive tech is still shown. */
const DECORATIVE = ["→"];

/** Visible text inside aria-hidden nodes, outside the navbar, the symbol grids (the picture) and the About panel (its own test). */
async function decorativeCopy(page: Page, skip: string[] = []): Promise<string[]> {
  return page.evaluate((skipSelectors) => {
    const skipAll = [".navbar", ".skip-link", "script", "style", "noscript", "template", "[data-symbol-image]", "[data-symbol-lens]", ".about-panel", ...skipSelectors].join(",");
    const texts: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.replace(/\s+/g, " ").trim();
      const element = node.parentElement;
      if (!text || !element || element.closest(skipAll) || !element.closest("[aria-hidden='true']")) continue;
      if (!element.checkVisibility({ visibilityProperty: true })) continue;
      texts.push(text);
    }
    return texts;
  }, skip);
}

async function expectOnlyGlyphs(page: Page, skip: string[] = []) {
  const stray = (await decorativeCopy(page, skip)).filter((text) => !DECORATIVE.includes(text));
  expect(stray, "text hidden from assistive tech is decoration only: arrows").toEqual([]);
}

async function open(page: Page, path: string, locale: Locale) {
  await page.addInitScript((value) => localStorage.setItem("portfolio-language", value), locale);
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("html")).toHaveAttribute("lang", locale);
}

const MANIFESTS = {
  ai: {
    it: { title: "Manifesto sull'AI", line: "Il limite è la misura." },
    en: { title: "AI Manifesto", line: "The limit is the measure." },
  },
  wetware: {
    it: { title: "Manifesto sul Wetware", line: "Se può sentire, conta." },
    en: { title: "Wetware Manifesto", line: "If it can feel, it counts." },
  },
} as const;

const READ_LABELS = {
  it: { back: "Torna al porto", toc: "Indice", top: "Torna in alto", read: "Leggi" },
  en: { back: "Back to the harbour", toc: "Contents", top: "Back to top", read: "Read" },
} as const;

const ABOUT = {
  it: { heading: "Chi sono", labels: ["Formazione", "Estero", "Competenze", "Esperienza", "Lingue", "Interessi"] },
  en: { heading: "About", labels: ["Education", "Abroad", "Skills", "Experience", "Languages", "Interests"] },
} as const;

const NOT_FOUND = {
  it: ["Pagina non trovata", "Torna al porto"],
  en: ["Page not found", "Back to the harbour"],
} as const;

for (const locale of ["it", "en"] as const) {
  test.describe(`ui copy stays lean (${locale})`, () => {
    test("home: only the names of the stars and houses, nothing else", async ({ page }) => {
      await open(page, "/home", locale);
      await expect(page.locator("[data-harbour][data-harbour-live]")).toHaveCount(1);
      // The harbour is a canvas; its links carry the names (lit ones show them). Whatever else is visible is a caption.
      expect(await interfaceCopy(page, ["[data-harbour-link]", "[data-harbour-marks]"])).toEqual([]);
      // Each mark holds its title in this language and nothing else.
      const marks = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("[data-harbour-link]")].map((mark) => {
          const texts: string[] = [];
          const walker = document.createTreeWalker(mark, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = node.textContent?.replace(/\s+/g, " ").trim();
            const element = node.parentElement!;
            if (text && !element.closest("[aria-hidden='true']") && element.checkVisibility()) texts.push(text);
          }
          return { id: mark.dataset.id, texts };
        }),
      );
      expect(marks).toEqual([
        { id: "ai", texts: [MANIFESTS.ai[locale].title] },
        { id: "wetware", texts: [MANIFESTS.wetware[locale].title] },
        { id: "learn", texts: [locale === "it" ? "Capire l’AI" : "Understanding AI"] },
      ]);
      await expectOnlyGlyphs(page);
    });

    test("about: the panel shows its heading, the biography and the section labels, nothing else", async ({ page }) => {
      await open(page, "/about", locale);
      await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "false");
      const panel = await page.evaluate(() => {
        const root = document.querySelector<HTMLElement>(".about-panel")!;
        const text = (el: Element) => el.textContent?.replace(/\s+/g, " ").trim() ?? "";
        const visible = (selector: string) => [...root.querySelectorAll(selector)].filter((el) => el.checkVisibility()).map(text);
        // Text outside the heading, the lead, the body and the ledger would be a caption of its own.
        const stray: string[] = [];
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const el = node.parentElement!;
          const value = node.textContent?.replace(/\s+/g, " ").trim();
          if (value && !el.closest(".about-intro, .about-ledger") && el.checkVisibility()) stray.push(value);
        }
        return {
          intro: [...root.querySelectorAll(".about-intro > *")].map((el) => el.className),
          heading: visible("h1"),
          labels: visible(".about-ledger dt"),
          stray,
        };
      });
      expect(panel.stray).toEqual([]);
      expect(panel.intro).toEqual(["about-title", "about-lead", "about-text"]);
      expect(panel.heading).toEqual([ABOUT[locale].heading]);
      expect(panel.labels).toEqual(ABOUT[locale].labels);
    });

    for (const id of ["ai", "wetware"] as const) {
      test(`story ${id}: the name, the one line and the way in`, async ({ page }) => {
        await open(page, `/manifest/${id}`, locale);
        // The line and the link rise in after the symbol composes: wait for them to be fully shown.
        await expect(page.locator(".read")).toHaveCSS("opacity", "1");
        await expect(page.locator(".line:visible")).toHaveCSS("opacity", "1");
        expect(await interfaceCopy(page, [])).toEqual([MANIFESTS[id][locale].title, MANIFESTS[id][locale].line, READ_LABELS[locale].read]);
        await expectOnlyGlyphs(page);
      });

      test(`read ${id}: the name, the contents label, the way back to the harbour and the way up`, async ({ page }) => {
        await open(page, `/manifest/${id}/read`, locale);
        const labels = READ_LABELS[locale];
        // Manifest text and its structure (chapters, references, the epistemic note, "about the manifesto",
        // the contents' chapter list and part labels) are the manifest's own: out of scope for the rule.
        // The head reveals itself as it mounts: poll until it has settled.
        await expect
          .poll(() => interfaceCopy(page, [".chapter", ".references", ".notice", ".about", ".toc ol"]))
          .toEqual([MANIFESTS[id][locale].title, labels.toc, labels.back, labels.top]);
        await expectOnlyGlyphs(page, [".chapter", ".references", ".notice", ".about", ".toc ol"]);
      });
    }

    test("404: the name of the page and the way out", async ({ page }) => {
      await open(page, "/404", locale);
      expect(await interfaceCopy(page, [])).toEqual([...NOT_FOUND[locale]]);
      await expectOnlyGlyphs(page);
    });
  });
}
