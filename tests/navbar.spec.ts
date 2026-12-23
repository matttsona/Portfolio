import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";

const originalIcons = JSON.parse(readFileSync(new URL("./fixtures/navigation-icons.json", import.meta.url), "utf8"));

const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
});
test.afterEach(({ page }) => {
  expect(pageErrors.get(page) ?? [], "No uncaught browser errors").toEqual([]);
});

// Playwright's Windows WebKit (WinCairo) crashes its WebContent process ~270ms after the hub's
// page-load on a client return to /home whenever the router creates a native view transition (an
// engine bug, see the Task 5c notes). On WebKit the tests run without startViewTransition, so Astro's
// router takes its swap fallback. Production is unchanged, and app.ts already skips every view
// transition; the WebKit projects keep their retries.
test.beforeEach(async ({ page, browserName }) => {
  if (browserName !== "webkit") return;
  await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});

async function open(page: Page, path = "/home") {
  const response = await page.goto(path);
  // A repeated visit may be answered from cache (304).
  if (path !== "/404") expect([200, 304]).toContain(response?.status());
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#theme-toggle")).toBeEnabled();
}

/** Settled geometry of the three-band navbar. */
async function layout(page: Page) {
  return page.evaluate(() => {
    const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const near = (a: number, b: number) => Math.abs(a - b) < 0.5;
    const grid = rect(".navbar-grid"), brand = rect(".nav-brand"), right = rect(".nav-right");
    const home = rect(".nav-home"), socials = rect(".nav-socials"), about = rect("#nav-about");
    const theme = rect(".theme-control"), language = rect(".language-control");
    const contact = rect(".nav-contact-slot"), contactButton = rect(".contact-control");
    const back = document.querySelector<HTMLElement>("#nav-back");
    const controls = [...document.querySelectorAll<HTMLElement>(".nav-control")].filter(el => !el.hidden && !el.inert);
    const languageText = document.createRange();
    languageText.selectNodeContents(document.querySelector(".language-control")!);
    return {
      navHeight: grid.height,
      mainOffset: parseFloat(getComputedStyle(document.querySelector("#main-content")!).paddingTop),
      overflow: document.documentElement.scrollWidth > innerWidth,
      columnsOverlap: brand.right > right.left + 0.5,
      controlsInside: controls.every(el => {
        const r = el.getBoundingClientRect();
        return r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.width >= 44 && r.height >= 44;
      }),
      rows: [home.top, socials.top, about.top],
      socialsHalved: [...document.querySelectorAll(".social-control")].every(el => near(el.getBoundingClientRect().width * 2, brand.width)),
      contactAligned: near(contact.left, right.left) && near(contact.right, right.right)
        && near(contact.top, theme.bottom) && near(contact.bottom, grid.bottom),
      contactPadded: [contactButton.left - contact.left - 1, contact.right - contactButton.right,
        contactButton.top - contact.top, contact.bottom - contactButton.bottom].every(gap => near(gap, 8)),
      topRowFilled: near(theme.left, right.left) && near(theme.right, language.left)
        && near(back?.isConnected && !back.hidden ? back.getBoundingClientRect().right : language.right, right.right),
      labelsFit: [[".about-label", "#nav-about"], [".contact-control span", ".contact-control"], [".brand-full", ".nav-home"]]
        .every(([label, control]) => rect(label).width <= rect(control).width - 2)
        && languageText.getBoundingClientRect().width <= language.width - 2,
    };
  });
}

async function expectLayout(page: Page) {
  await expect.poll(async () => (await layout(page)).topRowFilled, { message: "BACK slot settles" }).toBe(true);
  const m = await layout(page);
  expect(m.navHeight, "Three 64px bands on every route").toBe(192);
  expect(m.mainOffset, "Content starts below the fixed navbar").toBe(192);
  expect(m.rows).toEqual([0, 64, 128]);
  expect(m.overflow, "No horizontal scroll").toBe(false);
  expect(m.columnsOverlap, "Side columns do not overlap").toBe(false);
  expect(m.controlsInside, "Controls stay in the viewport with touch-sized targets").toBe(true);
  expect(m.socialsHalved, "The social pair fills the brand column").toBe(true);
  expect(m.contactAligned, "Contact spans the right column under the top row").toBe(true);
  expect(m.contactPadded, "Contact keeps 8px inside its bordered slot").toBe(true);
  expect(m.labelsFit, "Labels fit their controls").toBe(true);
}

// Exercise a normal same-origin link without adding navigation to unfinished content.
async function followRoute(page: Page, path: string) {
  await page.evaluate((href) => {
    const link = document.createElement("a");
    link.href = href;
    document.body.append(link);
    link.click();
    link.remove();
  }, path);
  await expect(page).toHaveURL(new RegExp(path + "$"));
  await expect(page.locator("#theme-toggle")).toBeEnabled();
}

test("three bands fit every width from 320px up, with and without BACK", async ({ page }) => {
  for (const path of ["/home", "/404"]) {
    await open(page, path);
    for (const width of [320, 351, 352, 390, 600, 601, 820, 1280, 1440]) {
      await page.setViewportSize({ width, height: width > 700 ? 600 : 800 });
      await expectLayout(page);
    }
  }
});

test("dark is initial, theme persists and language switches without navigation", async ({ page, isMobile }) => {
  await open(page);
  const toggle = page.locator("#theme-toggle");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#171717");
  await expect(page.locator("html")).toHaveCSS("background-color", "rgb(23, 23, 23)");
  if (isMobile) await toggle.tap();
  else await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#f2efe7");
  await page.reload();
  await expect(toggle).toBeEnabled();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const before = await page.evaluate(() => {
    Reflect.set(window, "documentMarker", "same document");
    return { url: location.href, history: history.length };
  });
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(toggle).toHaveAccessibleName("Switch to dark theme");
  await expect(page.locator(".about-label")).toHaveText("ABOUT");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", "Matteo Sonaglioni's personal portfolio.");
  await expect(page.locator("#language-announcement")).toHaveText("Language set to English");
  expect(await page.evaluate(() => ({ url: location.href, history: history.length }))).toEqual(before);
  expect(await page.evaluate(() => Reflect.get(window, "documentMarker"))).toBe("same document");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".language-control")).toBeEnabled();
  await page.locator(".language-control").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "it");
  await expect(toggle).toHaveAccessibleName("Attiva il tema scuro");
  await expect(page.locator(".about-label")).toHaveText("CHI SONO");
});

test("keyboard navigation, skip link and language button remain usable", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip-link")).toBeFocused();
  await expect(page.locator(".skip-link")).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
  await open(page);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.locator(".nav-home")).toBeFocused();
  await expect(page.locator(".nav-home")).toHaveCSS("outline-style", "solid");
  await expect(page.locator(".nav-home")).toHaveCSS("outline-offset", "-5px");
  // Visual order: brand, social row, ABOUT, then the right column.
  for (const selector of [".linkedin-control", ".github-control", "#nav-about", "#theme-toggle"]) {
    await page.keyboard.press("Tab");
    await expect(page.locator(selector)).toBeFocused();
    await expect(page.locator(selector)).toHaveCSS("outline-style", "solid");
  }
  await page.keyboard.press("Space");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.keyboard.press("Tab");
  await expect(page.locator(".language-control")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".language-control")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator(".contact-control")).toBeFocused();
});

test("accessibility checks pass on every route in both themes and languages", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/home", "/about", "/404", "/manifest/ai", "/manifest/wetware", "/manifest/ai/read", "/manifest/wetware/read"]) {
    await open(page, path);
    for (const theme of ["dark", "light"]) {
      if (theme === "light") {
        await page.locator("#theme-toggle").click();
        await page.locator(".language-control").click();
      }
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "best-practice"]).analyze();
      expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })), `${path} ${theme}`).toEqual([]);
    }
    await page.evaluate(() => localStorage.clear());
  }
});

test("HTML, redirects and home links remain usable without JavaScript", async ({ browser, baseURL }, testInfo) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: testInfo.project.use.viewport,
    isMobile: testInfo.project.use.isMobile,
    hasTouch: testInfo.project.use.hasTouch,
  });
  const page = await context.newPage();
  try {
    await page.goto(baseURL!);
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator(".nav-home")).toHaveAccessibleName("Matteo Sonaglioni — Home");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("html")).toHaveAttribute("lang", "it");
    await expect(page.locator(".language-control")).toBeDisabled();
    await expect(page.locator("#theme-toggle")).toBeDisabled();
    // The About panel is plain HTML: readable and closable through its link.
    await page.locator("#nav-about").click();
    await expect(page).toHaveURL(/\/about\/?$/);
    await expect(page.locator("#about-title")).toHaveText("Chi sono");
    await expect(page.locator(".about-lead")).toBeVisible();
    await page.locator("#nav-about").click();
    await expect(page).toHaveURL(/\/home\/?$/);
    await page.goto(baseURL + "/404");
    await expect(page.locator("main h1")).toHaveText("Pagina non trovata");
    await page.locator(".return-home").click();
    await expect(page).toHaveURL(/\/home$/);
  } finally {
    await context.close();
  }
});

test("root and legacy URLs redirect to the unique home and to About", async ({ page }) => {
  for (const path of ["/", "/en", "/en/"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    await expect(page.locator("#nav-back")).toHaveCount(0);
  }
  await page.goto("/curriculum");
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator("#about-panel")).toBeVisible();
});

test("ABOUT becomes the close control, metadata and labels translate, the navbar persists", async ({ page }) => {
  await open(page);
  await expect(page.locator(".about-label")).toHaveText("CHI SONO");
  await expect(page.locator(".contact-control")).toHaveText("CONTATTAMI");
  await expect(page.locator(".contact-control")).toHaveAttribute("href", "mailto:matteosonaglioni@proton.me");
  await expect(page).toHaveTitle("Matteo Sonaglioni | Portfolio");
  await page.locator(".language-control").click();
  await expect(page.locator(".about-label")).toHaveText("ABOUT");
  await expect(page.locator(".contact-control")).toHaveText("CONTACT");
  await page.evaluate(() => {
    const navbar = document.querySelector(".navbar")!;
    // An already-open page can carry the persistence key from the previous edit.
    navbar.setAttribute("data-astro-transition-persist", "site-navbar-previous");
    Reflect.set(window, "aboutMarker", navbar);
  });
  await page.locator("#nav-about").click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page).toHaveTitle("About | Matteo Sonaglioni");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /MSc student in Computer and Automation Engineering/);
  await expect(page.locator("#nav-about")).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#nav-about")).toHaveAttribute("href", "/home");
  await expect(page.locator("#nav-about")).toHaveAccessibleName("Close");
  await expect(page.locator("#nav-back")).toHaveCount(0);
  expect(await page.evaluate(() => Reflect.get(window, "aboutMarker") === document.querySelector(".navbar"))).toBe(true);
  await expect.poll(() => page.locator(".about-panel").evaluate(el => (el as HTMLElement).inert)).toBe(false);
  await expect(page.locator("#about-title")).toHaveText("About");
  await expect(page.locator(".about-entry dt").first()).toHaveText("Education");
  await expectLayout(page);
  await page.locator(".language-control").click();
  await expect(page).toHaveTitle("Chi sono | Matteo Sonaglioni");
  await expect(page.locator("#about-title")).toHaveText("Chi sono");
  await expect(page.locator(".about-entry dt").first()).toHaveText("Formazione");
  await expect(page.locator("#nav-about")).toHaveAccessibleName("Chiudi");
  await page.locator("#nav-about").click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator("#nav-about")).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#nav-about")).toHaveAccessibleName("CHI SONO");
  await expect(page).toHaveTitle("Matteo Sonaglioni | Portfolio");
});

test("the About ledger renders every dictionary entry and stays inside the panel", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/about");
  const entries = page.locator(".about-entry");
  await expect(entries).toHaveCount(6);
  await expect(page.locator(".about-entry dd")).toHaveCount(14);
  expect(await page.locator(".about-panel [data-i18n]").evaluateAll(nodes => nodes.filter(node => !node.textContent?.trim()).length)).toBe(0);
  for (const width of [320, 390, 820, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const fit = await page.locator(".about-scroll").evaluate(scroll => {
      const box = scroll.getBoundingClientRect();
      return {
        horizontal: scroll.scrollWidth <= scroll.clientWidth,
        inside: [...scroll.querySelectorAll("[data-i18n]")].every(node => {
          const r = node.getBoundingClientRect();
          return r.left >= box.left - 0.5 && r.right <= box.right + 0.5;
        }),
        readable: [...scroll.querySelectorAll("dd, p")].every(node => parseFloat(getComputedStyle(node).fontSize) >= 16),
      };
    });
    expect(fit, `width ${width}`).toEqual({ horizontal: true, inside: true, readable: true });
  }
  // Keyboard users can scroll the region.
  await page.setViewportSize({ width: 390, height: 600 });
  await page.locator(".about-scroll").focus();
  await page.keyboard.press("End");
  await expect.poll(() => page.locator(".about-scroll").evaluate(el => el.scrollTop)).toBeGreaterThan(0);
});

test("BACK enters on inner routes and leaves on Home, also with reduced motion", async ({ page }) => {
  await open(page);
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    await followRoute(page, "/404");
    await expect(page.locator("#nav-back")).toBeVisible();
    await expect(page.locator(".navbar-grid")).toHaveClass(/has-back/);
    await expect.poll(() => page.locator(".navbar-grid").evaluate(el => getComputedStyle(el).getPropertyValue("--nav-back-progress").trim())).toBe("1");
    await expectLayout(page);
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator("#nav-back")).toHaveCount(0);
    await expectLayout(page);
  }
});

test("Astro icons preserve the original built SVG without React hydration", async ({ page }) => {
  const builtHtml = readFileSync(new URL("../dist/404.html", import.meta.url), "utf8");
  expect(builtHtml).not.toContain("<astro-island");
  await open(page, "/404");
  for (const [name, selector] of Object.entries({ Sun03: ".icon-sun svg", Moon02: ".icon-moon svg", Rewind: "#nav-back svg" })) {
    const icon = await page.locator(selector).evaluate(element => {
      const attributes = (node: Element) => Object.fromEntries([...node.attributes]
        .filter(attr => !["class", "aria-hidden", "focusable"].includes(attr.name) && !attr.name.startsWith("data-astro-"))
        .map(attr => [attr.name, attr.value]));
      return { svg: attributes(element), paths: [...element.querySelectorAll("path")].map(attributes) };
    });
    expect(icon).toEqual(originalIcons[name]);
  }
});

test("social profiles keep their identity, accessible names and nodes across About", async ({ page }) => {
  await open(page);
  await expect(page.locator(".linkedin-control")).toHaveAttribute("href", "https://www.linkedin.com/in/matteo-sonaglioni-b299272b7/");
  await expect(page.locator(".github-control")).toHaveAttribute("href", "https://github.com/matttsona");
  await expect(page.locator(".contact-control")).toHaveCSS("font-weight", "900");
  for (const selector of [".linkedin-control", ".github-control"]) {
    await expect(page.locator(selector)).toHaveAttribute("target", "_blank");
    await expect(page.locator(selector)).toHaveAttribute("rel", "noopener noreferrer");
    await expect(page.locator(selector)).toHaveAccessibleName(/nuova scheda/);
  }
  await page.evaluate(() => Reflect.set(window, "socialNodes", [...document.querySelectorAll(".social-control")]));
  for (let visit = 0; visit < 3; visit++) {
    await page.locator("#nav-about").click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.locator(".social-control")).toHaveCount(2);
    expect(await page.evaluate(() => (Reflect.get(window, "socialNodes") as Element[])
      .every((node, index) => node === document.querySelectorAll(".social-control")[index]))).toBe(true);
    await page.locator(".nav-home").focus();
    await page.keyboard.press("Tab");
    await expect(page.locator(".linkedin-control")).toBeFocused();
    await expect(page.locator(".linkedin-control")).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Tab");
    await expect(page.locator(".github-control")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "true");
  }
  await page.locator(".language-control").click();
  await expect(page.locator(".linkedin-control")).toHaveAccessibleName("Matteo Sonaglioni on LinkedIn (opens in a new tab)");
  await expect(page.locator(".github-control")).toHaveAccessibleName("Matteo Sonaglioni on GitHub (opens in a new tab)");
});

test("Contact uses the opposite palette in both themes", async ({ page }) => {
  await open(page);
  for (const theme of ["dark", "light"]) {
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    // Its text takes the page colour, its fill the opposite tone.
    await expect.poll(() => page.locator(".contact-control").evaluate((element) =>
      getComputedStyle(element).color === getComputedStyle(document.documentElement).backgroundColor)).toBe(true);
    expect(await page.locator(".contact-control").evaluate(element => getComputedStyle(element).backgroundColor))
      .toBe(theme === "dark" ? "rgb(231, 227, 217)" : "rgb(23, 23, 23)");
    if (theme === "dark") await page.locator("#theme-toggle").click();
  }
});

test("every control fills from its center with rounded corners on hover or keyboard focus", async ({ page, isMobile }) => {
  await open(page, "/404");
  await expect(page.locator("#nav-back")).toBeVisible();
  if (isMobile) await page.keyboard.press("Tab");
  for (const selector of [".nav-home", ".about-control", ".linkedin-control", ".github-control", ".theme-control", ".language-control", ".contact-control", ".back-control"]) {
    const control = page.locator(selector);
    if (isMobile) await control.focus();
    else await control.hover();
    await expect.poll(() => control.evaluate((element) => {
      const style = getComputedStyle(element, "::before");
      const matrix = new DOMMatrixReadOnly(style.transform);
      const [x, y] = style.transformOrigin.split(" ").map(parseFloat);
      return {
        expanded: Math.abs(matrix.a - 1) < 0.001 && Math.abs(matrix.d - 1) < 0.001,
        centered: Math.abs(x - parseFloat(style.width) / 2) < 0.1 && Math.abs(y - parseFloat(style.height) / 2) < 0.1,
        rounded: style.borderTopLeftRadius === (element.classList.contains("contact-control") ? "6px" : "4px"),
      };
    }), selector).toEqual({ expanded: true, centered: true, rounded: true });
  }
  await page.locator("#theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.keyboard.press("Tab");
  await page.locator(".contact-control").focus();
  await expect.poll(() => page.locator(".contact-control").evaluate((element) => {
    const style = getComputedStyle(element, "::before");
    return { property: style.transitionProperty, transform: style.transform };
  })).toEqual({ property: "none", transform: "matrix(1, 0, 0, 1, 0, 0)" });
  await expect(page.locator("body")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(page.locator("html")).toHaveCSS("background-color", "rgb(242, 239, 231)");
});

test("touch input never leaves a control stuck in its hover state", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Touch-only behaviour");
  await open(page);
  await page.locator("#theme-toggle").tap();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator("#theme-toggle").blur();
  await expect.poll(() => page.locator("#theme-toggle").evaluate(el => getComputedStyle(el, "::before").transform)).toBe("matrix(0, 0, 0, 0, 0, 0)");
  await page.locator("#nav-about").tap();
  await expect(page).toHaveURL(/\/about$/);
  await expect.poll(() => page.locator(".about-panel").evaluate(el => (el as HTMLElement).inert)).toBe(false);
  // The scrolling region, not the page, takes the swipe.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).toBe("hidden");
  expect(await page.locator(".about-scroll").evaluate(el => getComputedStyle(el).overflowY)).toBe("auto");
  await page.touchscreen.tap(4, (page.viewportSize()?.height ?? 700) - 10);
  await expect(page).toHaveURL(/\/home$/);
});

test("client routes retain preferences, history and a single working navbar", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.locator(".language-control").click();
  await page.locator("#theme-toggle").click();
  await page.evaluate(() => Reflect.set(window, "routeMarker", "retained"));
  for (let i = 0; i < 3; i++) {
    await followRoute(page, "/404");
    expect(await page.evaluate(() => Reflect.get(window, "routeMarker"))).toBe("retained");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page).toHaveTitle("Page not found | Matteo Sonaglioni");
    await expect(page.locator("main h1")).toHaveText("Page not found");
    await expect(page.locator("#main-content")).toBeFocused();
    await page.locator("#nav-back").click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    // Duplicate handlers would toggle twice and fail these assertions.
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.locator(".language-control").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "it");
    await page.locator(".language-control").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  }
  await page.goForward();
  await expect(page).toHaveURL(/\/404$/);
  await expect(page.locator("main h1")).toHaveText("Page not found");
  await page.locator(".return-home").click();
  await expect(page).toHaveURL(/\/home$/);
  expect(await page.evaluate(() => Reflect.get(window, "routeMarker"))).toBe("retained");
});

test("browser back and forward open and close About like its own control", async ({ page }) => {
  await open(page);
  await page.locator("#nav-about").click();
  await expect(page).toHaveURL(/\/about$/);
  await expect.poll(() => page.locator(".about-panel").evaluate(el => (el as HTMLElement).inert)).toBe(false);
  await page.goBack();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator("#nav-about")).toHaveAttribute("aria-expanded", "false");
  await page.goForward();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator("#nav-about")).toHaveAttribute("aria-expanded", "true");
  await expect.poll(() => page.locator(".about-panel").evaluate(el => (el as HTMLElement).inert)).toBe(false);
  // Closing with X after a forward traversal goes back instead of stacking Home.
  const length = await page.evaluate(() => history.length);
  await page.locator("#nav-about").click();
  await expect(page).toHaveURL(/\/home$/);
  expect(await page.evaluate(() => history.length)).toBe(length);
  // A direct visit has no history to return to: the link itself leads Home.
  await open(page, "/about");
  await page.locator("#nav-about").click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator(".about-panel")).toHaveAttribute("aria-hidden", "true");
});

test("unknown and direct 404 pages translate and offer a safe home fallback", async ({ page }) => {
  const response = await page.goto("/missing-page");
  expect(response?.status()).toBe(404);
  await expect(page.locator("main h1")).toHaveText("Pagina non trovata");
  await expect(page.locator(".language-control")).toBeEnabled();
  await page.locator(".language-control").click();
  await expect(page).toHaveURL(/\/missing-page$/);
  await expect(page.locator("main h1")).toHaveText("Page not found");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(results.violations).toEqual([]);
  await page.locator("#nav-back").click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("blocked storage keeps controls and client navigation working", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("Storage unavailable"); } });
  });
  await open(page);
  await page.locator("#theme-toggle").click();
  await page.locator(".language-control").click();
  await followRoute(page, "/404");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("main h1")).toHaveText("Page not found");
  await page.locator(".return-home").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.reload();
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("lang", "it");
});
