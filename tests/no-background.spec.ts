import { test, expect, type Page } from "@playwright/test";
import { distance, isPaper, paintedArea, parseRgb, speckOn, type Rgb } from "./helpers/pixels";

const pages = ["/home", "/about", "/manifest/ai", "/manifest/ai/read", "/404"];

for (const path of pages) {
  test(`no background canvas on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("#theme-toggle")).toBeEnabled();
    await page.waitForTimeout(300);
    // The home harbour's scene is a canvas (HarbourHub.astro), and the open sea's (404.astro); no other canvas:
    // the background is one still image.
    expect(await page.locator("canvas:not([data-harbour-canvas], [data-adrift-canvas])").count()).toBe(0);
    const scripts = await page.evaluate(() => performance.getEntriesByType("resource").map((entry) => entry.name));
    expect(scripts.filter((url) => /fish/i.test(url))).toEqual([]);
  });
}

const token = (page: Page, name: string) =>
  page.evaluate((name) => {
    const probe = document.createElement("i");
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, name);

/** WCAG relative luminance. */
const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

test("the page paints --background and its grain, nothing else, and the grain is faint", async ({ page }, testInfo) => {
  await page.goto("/404");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  await page.addStyleTag({ content: "[data-adrift-stage] { display: none }" });
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.locator("#theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.waitForTimeout(500);
    const background = parseRgb(await token(page, "--background")), speck = speckOn(background);
    // Under the error page's link and above its pause button, between the grid lines, without the scene.
    const area = await page.evaluate(() => {
      const main = document.getElementById("main-content")!.getBoundingClientRect();
      const link = document.querySelector("main a")!.getBoundingClientRect();
      return { left: main.left + 3, right: main.right - 3, top: link.bottom + 10, bottom: innerHeight - 100 };
    });
    expect(area.bottom - area.top, "an empty stretch of page").toBeGreaterThan(40);
    const pixels = await paintedArea(page, area);
    expect(pixels.filter((pixel) => !isPaper(pixel, background)).slice(0, 5), `${theme}: neither background nor grain`).toEqual([]);
    // The bounds: one speck stays under 1.45:1 against the background, and the paper as a whole (what a
    // text's contrast is made of) within 1% of the background's own contrast with the muted text.
    expect(contrast(speck, background), `${theme}: a speck is faint`).toBeLessThan(1.45);
    const mean = [0, 1, 2].map((i) => pixels.reduce((sum, pixel) => sum + pixel[i], 0) / pixels.length) as unknown as Rgb;
    const muted = parseRgb(await token(page, "--muted"));
    expect(contrast(muted, mean), `${theme}: muted text, AA on the paper`).toBeGreaterThan(4.5);
    expect(contrast(muted, mean) / contrast(muted, background), `${theme}: contrast kept`).toBeGreaterThan(0.99);
    // The amount of ink, where a tile pixel is a whole number of screen pixels.
    if (testInfo.project.name !== "mobile-chromium") {
      const inked = pixels.filter((pixel) => distance(pixel, speck) < distance(pixel, background)).length / pixels.length;
      expect(inked, `${theme}: the grain is there`).toBeGreaterThan(0.005);
      expect(inked, `${theme}: and sparse`).toBeLessThan(0.04);
    }
  }
});

test("the grain is the viewport's: it stands still under the scrolled text, and weighs little", async ({ page }) => {
  await page.goto("/manifest/ai/read");
  await expect(page.locator("#theme-toggle")).toBeEnabled();
  const layer = () => page.evaluate(() => {
    const style = getComputedStyle(document.documentElement, "::before");
    return { position: style.position, image: style.backgroundImage, at: style.backgroundPosition, scale: style.transform };
  });
  const before = await layer();
  expect(before.position).toBe("fixed");
  expect(before.image).toMatch(/^url\("data:image\/png;base64,/);
  expect(before.image.length * 0.75, "bytes of the tile").toBeLessThan(10_240);
  await page.evaluate(() => (document.querySelector("[data-page-scroller]")!.scrollTop = 5000));
  expect(await layer()).toEqual(before);
  // About's surface draws the same tile from the same corner: no seam along the panel.
  const about = await page.evaluate(() => {
    const style = getComputedStyle(document.querySelector(".about-surface")!, "::before");
    return { position: style.position, image: style.backgroundImage, at: style.backgroundPosition, scale: style.transform };
  });
  expect(about).toEqual(before);
});
