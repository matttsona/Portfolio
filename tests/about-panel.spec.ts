import { test, expect, type Page } from '@playwright/test';
import { distance, isPaper, paintedArea, paintedRow, parseRgb, type Rgb } from './helpers/pixels';
import type { AboutProbe } from '../src/scripts/about-panel';

// The About panel lives in the layout of every page, closed and inert. ABOUT opens it over the current
// page (no fetch, no swap) and pushes /about; the page under it dithers out along the panel's front
// (about-dither.ts: a layer in the background colour over main, under the panel's surface).

const pageErrors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const messages: string[] = [];
  pageErrors.set(page, messages);
  page.on('pageerror', error => messages.push(error.message));
});
test.afterEach(({ page }) => expect(pageErrors.get(page), 'No uncaught browser errors').toEqual([]));

// Playwright's Windows WebKit (WinCairo) crashes its WebContent process on a client return to /home when
// the router creates a native view transition (see hub.spec.ts). On WebKit the tests run without
// startViewTransition, so Astro's router takes its swap fallback; production is unchanged.
test.beforeEach(async ({ page, browserName }) => {
  if (browserName !== 'webkit') return;
  await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});

const PANEL = '.about-panel';
const HARBOUR = '[data-harbour]';
const expectClosed = (page: Page) => expect(page.locator(PANEL)).toHaveAttribute('aria-hidden', 'true');
const expectOpen = (page: Page) => expect.poll(() => page.locator(PANEL).evaluate(el => (el as HTMLElement).inert)).toBe(false);

type Sample = { at: number; top: number; bottom: number; width: number; height: number; edgeTop: number; edgeBottom: number; visible: boolean; ruleFront: number; leaked: boolean };

async function home(page: Page): Promise<void> {
  await page.goto('/home');
  await expect(page.locator('#theme-toggle')).toBeEnabled();
}

/** Follows a same-origin link through the router, like a click on an in-page link. */
async function followRoute(page: Page, path: string): Promise<void> {
  await page.evaluate(href => {
    const link = document.createElement('a');
    link.href = href;
    document.body.append(link);
    link.click();
    link.remove();
  }, path);
  await expect(page).toHaveURL(new RegExp(path + '$'));
  await expect(page.locator('#theme-toggle')).toBeEnabled();
}

async function motion(page: Page, action: 'open' | 'close' | 'outside' | 'escape'): Promise<Sample[]> {
  return page.evaluate(async action => {
    const opening = action === 'open';
    const samples: Sample[] = [];
    return new Promise<Sample[]>((resolve, reject) => {
      let frame = 0;
      const start = performance.now();
      const timeout = window.setTimeout(() => { cancelAnimationFrame(frame); reject(new Error(`Unfinished ${action}`)); }, 6000);
      const read = () => {
        const panel = document.querySelector<HTMLElement>('.about-panel');
        if (panel) {
          const r = panel.getBoundingClientRect();
          const line = panel.querySelector<SVGLineElement>('.about-edge line')!;
          samples.push({ at: performance.now() - start, top: parseFloat(panel.style.getPropertyValue('--about-front-top')), bottom: parseFloat(panel.style.getPropertyValue('--about-front-bottom')), width: r.width, height: r.height, edgeTop: Number(line.getAttribute('x1')), edgeBottom: Number(line.getAttribute('x2')), visible: getComputedStyle(line).visibility === 'visible' && getComputedStyle(line).stroke !== 'none',
            // The top rule reads the same front as the surface; the content must not inherit it.
            ruleFront: parseFloat(getComputedStyle(panel.querySelector('.about-rule-top')!).getPropertyValue('--about-front-top')),
            leaked: getComputedStyle(panel.querySelector('.about-inner')!).getPropertyValue('--about-front-top') !== '' });
        }
        if (opening ? panel && !panel.inert : panel?.getAttribute('aria-hidden') === 'true') { clearTimeout(timeout); resolve(samples); }
        else frame = requestAnimationFrame(read);
      };
      if (action === 'outside') document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 4, clientY: innerHeight - 10 }));
      else if (action === 'escape') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      else document.querySelector<HTMLElement>('#nav-about')!.click();
      frame = requestAnimationFrame(read);
    });
  }, action);
}

function assertMotion(samples: Sample[], opening: boolean): void {
  expect(samples.length).toBeGreaterThan(3);
  const intermediate = samples.filter(s => s.top > s.width * .15 && s.top < s.width * .85);
  // One mid-travel frame is enough to see the slant: emulated WebKit paints this
  // animation at well under 20fps, and fewer still when test workers share the CPU.
  expect(intermediate.length).toBeGreaterThan(0);
  expect(Math.max(...intermediate.map(s => s.top - s.bottom))).toBeGreaterThan(20);
  const height = samples[0].height;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    expect(s.height).toBeCloseTo(height, 1);
    expect(s.edgeTop).toBeCloseTo(s.top - .75, 2);
    expect(s.edgeBottom).toBeCloseTo(s.bottom - .75, 2);
    expect(s.ruleFront).toBeCloseTo(s.top, 2);
    expect(s.leaked).toBe(false);
    if (s.top > 2) expect(s.visible).toBe(true);
    if (i) expect((s.top - samples[i - 1].top) * (opening ? 1 : -1)).toBeGreaterThanOrEqual(-.01);
  }
}

test('socials precede ABOUT; three full opening and closing cycles keep the slash and navbar', async ({ page }) => {
  await home(page);
  const order = await page.locator('.nav-brand').evaluate(el => [...el.children].map(c => c.className));
  expect(order).toEqual(['nav-control nav-home', 'nav-socials', 'nav-about-slot']);
  const button = await page.locator('#nav-about').elementHandle();
  for (const closing of ['close', 'outside', 'escape'] as const) {
    assertMotion(await motion(page, 'open'), true);
    await expect(page).toHaveURL(/\/about$/);
    const geometry = await page.locator(PANEL).evaluate(el => {
      const r = el.getBoundingClientRect(), b = document.querySelector('#nav-about')!.getBoundingClientRect();
      const line = el.querySelector('line')!;
      return { top:r.top, buttonTop:b.top, bottom:r.bottom, viewport:innerHeight, straight:line.getAttribute('x1') === line.getAttribute('x2'), socialsFree:[...document.querySelectorAll<HTMLElement>('.social-control')].every(c => { const r = c.getBoundingClientRect(); return c.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)); }) };
    });
    expect(geometry.top).toBeCloseTo(geometry.buttonTop, 1);
    expect(geometry.bottom).toBeCloseTo(geometry.viewport, 1);
    expect(geometry.straight).toBe(true);
    expect(geometry.socialsFree).toBe(true);
    assertMotion(await motion(page, closing), false);
    await expect(page).toHaveURL(/\/home$/);
    await expectClosed(page);
    expect(await button?.evaluate(el => el === document.querySelector('#nav-about'))).toBe(true);
  }
});

test('closing reverses from the current position without replacing the panel', async ({ page }) => {
  await home(page); await motion(page, 'open');
  const result = await page.evaluate(async () => {
    const panel = document.querySelector<HTMLElement>('.about-panel')!;
    const button = document.querySelector<HTMLElement>('#nav-about')!;
    button.click();
    return new Promise<boolean>(resolve => {
      const sample = () => {
        const top = parseFloat(panel.style.getPropertyValue('--about-front-top'));
        // Mid-close (wide: emulated WebKit paints few frames of a 0.4s close).
        if (top > panel.clientWidth * .1 && top < panel.clientWidth * .9) {
          button.click();
          resolve(document.querySelector('.about-panel') === panel && parseFloat(panel.style.getPropertyValue('--about-front-top')) === top);
        } else requestAnimationFrame(sample);
      }; requestAnimationFrame(sample);
    });
  });
  expect(result).toBe(true);
  await expect(page).toHaveURL(/\/about$/);
  await expectOpen(page);
  assertMotion(await motion(page, 'close'), false);
  await expect(page).toHaveURL(/\/home$/);
});

test('real outside click closes; theme and language keep the panel open', async ({ page }) => {
  await home(page); await page.locator('#nav-about').click();
  await expectOpen(page);
  await page.locator('#theme-toggle').click(); await page.locator('.language-control').click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator('#nav-about')).toHaveAttribute('aria-expanded', 'true');
  await page.mouse.click(4, (page.viewportSize()?.height ?? 700) - 10);
  await expectClosed(page);
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator('#nav-about')).toBeFocused();
});

test('reduced motion opens and closes immediately with a straight edge', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await home(page);
  const samples = await motion(page, 'open');
  for (const s of samples) { expect(s.top).toBeCloseTo(s.width, 1); expect(s.top).toBeCloseTo(s.bottom, 1); }
  await page.keyboard.press('Escape');
  await expectClosed(page);
});

test('opening can be interrupted and the next full opening starts at the left edge', async ({ page }) => {
  await home(page);
  await page.evaluate(async () => {
    document.querySelector<HTMLElement>('#nav-about')!.click();
    await new Promise<void>(resolve => {
      const sample = () => {
        const panel = document.querySelector<HTMLElement>('.about-panel');
        const top = panel ? parseFloat(panel.style.getPropertyValue('--about-front-top')) : 0;
        if (panel && top > panel.clientWidth * .2 && top < panel.clientWidth * .65) {
          document.querySelector<HTMLElement>('#nav-about')!.click(); resolve();
        } else requestAnimationFrame(sample);
      }; requestAnimationFrame(sample);
    });
  });
  await expectClosed(page);
  await expect(page).toHaveURL(/\/home$/);
  const samples = await motion(page, 'open');
  // From the left edge, not from where the interrupted opening was: no further than the opening's
  // ease (power4.out, 0.5s) reaches by the first sample, give or take a frame (GSAP starts a tween at
  // its last tick, and emulated WebKit paints few frames).
  const [first, second] = samples;
  const reach = (ms: number) => 1 - (1 - Math.min(1, ms / 500)) ** 4;
  expect(first.top).toBeLessThan(first.width * reach(first.at + (second.at - first.at) + 20) + 2);
  assertMotion(samples, true);
  assertMotion(await motion(page, 'close'), false);
});

/** Where the container's top edge has to be painted, in viewport pixels. */
async function topEdge(page: Page) {
  // Let the panel re-measure after a resize before reading its geometry (its ResizeObserver
  // re-measures on the frame after the one that reports the resize).
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  return page.evaluate(() => {
    const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const panel = rect('.about-panel'), right = rect('.nav-right');
    return {
      y: panel.top - 1, socialRow: rect('.nav-socials').bottom - 1, navBottom: rect('.navbar').bottom - 1,
      left: panel.left, buttonRight: rect('#nav-about').right, end: Math.min(panel.right, right.left),
      rightColumn: right.left, viewport: document.documentElement.clientWidth,
      line: getComputedStyle(document.querySelector('.nav-socials')!).borderBottomColor,
      background: getComputedStyle(document.documentElement).backgroundColor,
    };
  });
}

async function expectTopEdge(page: Page, label: string) {
  const colours = (e: Awaited<ReturnType<typeof topEdge>>) => {
    const line = parseRgb(e.line), background = parseRgb(e.background);
    return {
      isLine: (pixel: readonly [number, number, number]) => distance(pixel, line) < 12,
      // (The grain of the paper included.)
      isBackground: (pixel: readonly [number, number, number]) => isPaper(pixel, background),
    };
  };
  // Unbroken from the panel's left edge to its front, or to the right column the panel slides under.
  // Polled: after a resize across a breakpoint, emulated WebKit can paint a frame or two of the old
  // geometry; a gap that stays fails here all the same.
  await expect.poll(async () => {
    const e = await topEdge(page);
    return (await paintedRow(page, e.y, Math.ceil(e.left), Math.floor(e.end))).filter(colours(e).isBackground).length;
  }, { message: `${label}: gaps in the top edge`, timeout: 2000 }).toBe(0);
  const e = await topEdge(page);
  const { isLine, isBackground } = colours(e);
  expect(e.y, `${label}: shares the pixel row of the social border`).toBe(e.socialRow);
  if (e.end - e.buttonRight > 8) {
    expect((await paintedRow(page, e.y, e.buttonRight + 2, e.end - 3)).every(isLine), `${label}: drawn in the grid colour`).toBe(true);
    for (const y of [e.y - 2, e.y + 2]) {
      expect((await paintedRow(page, y, e.buttonRight + 2, e.end - 3)).every(isBackground), `${label}: one pixel thick`).toBe(true);
    }
  }
  if (e.rightColumn - e.end > 8) {
    expect((await paintedRow(page, e.y, e.end + 3, e.rightColumn - 3)).every(isBackground), `${label}: stops at the front`).toBe(true);
  }
  // Past the container, the navbar's own bottom rule carries on to the viewport edge.
  expect((await paintedRow(page, e.navBottom, e.end + 3, e.viewport - 3)).every(isLine), `${label}: navbar rule resumes after the panel`).toBe(true);
}

test('the top edge is drawn from the left edge to the front, in both themes and at every size', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await home(page);
  const initial = page.viewportSize()!;
  for (const theme of ['dark', 'light']) {
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.locator('#nav-about').click();
    await expect(page).toHaveURL(/\/about$/);
    await expectOpen(page);
    await page.locator('#nav-about').blur();
    await expectTopEdge(page, `${theme} ${initial.width}`);
    for (const width of [1440, 820, 601, 600, 390, 320, initial.width]) {
      await page.setViewportSize({ width, height: initial.height });
      await expectTopEdge(page, `${theme} ${width}`);
    }
    await page.keyboard.press('Escape');
    await expectClosed(page);
    await page.locator('#theme-toggle').click();
  }
});

test('the top edge is already in place on a direct visit, before any animation', async ({ page }) => {
  await page.goto('/about');
  await expect(page.locator('#theme-toggle')).toBeEnabled();
  await expectOpen(page);
  await expectTopEdge(page, 'direct');
});

test('opening About moves nothing in the navbar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await home(page);
  const boxes = () => page.evaluate(() => [...document.querySelectorAll('.nav-control, .nav-contact-slot, .navbar')]
    .map(el => { const r = el.getBoundingClientRect(); return [el.className, r.x, r.y, r.width, r.height]; }));
  const closed = await boxes();
  await page.locator('#nav-about').click();
  await expect(page).toHaveURL(/\/about$/);
  expect(await boxes()).toEqual(closed);
  await page.keyboard.press('Escape');
  await expectClosed(page);
  expect(await boxes()).toEqual(closed);
});

test('the full divider of inner routes continues the social border on the same pixel row', async ({ page }) => {
  await page.goto('/404');
  await expect(page.locator('#theme-toggle')).toBeEnabled();
  await expect.poll(() => page.locator('.nav-third-divider').evaluate(el => getComputedStyle(el).opacity)).toBe('1');
  const rows = await page.evaluate(() => {
    const divider = document.querySelector('.nav-third-divider')!.getBoundingClientRect();
    const socials = document.querySelector('.nav-socials')!.getBoundingClientRect();
    return { divider: [divider.top, divider.height], social: [socials.bottom - 1, 1] };
  });
  expect(rows.divider).toEqual(rows.social);
});

// --- The overlay: instant, over the page, with the browser's history (renewal spec §2, Decisions 1–3) ---

test('about opens without a request', async ({ page }) => {
  await home(page);
  await expect(page.locator(`${HARBOUR}[data-harbour-live]`)).toHaveCount(1);
  const requests: string[] = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname.replace(/\/+$/, '') === '/about') requests.push(request.url());
  });
  await page.route('**/about', route => { requests.push(route.request().url()); return route.continue(); });
  const hub = await page.locator(HARBOUR).elementHandle();
  await page.locator('#nav-about').click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator(PANEL)).toHaveAttribute('aria-hidden', 'false', { timeout: 600 });
  await expect(page).toHaveTitle('Chi sono | Matteo Sonaglioni');
  // The page under is the same page: no swap, the harbour is still the live one.
  expect(await hub!.evaluate(el => el.isConnected && el === document.querySelector('[data-harbour]'))).toBe(true);
  await expectOpen(page);
  await page.waitForTimeout(300);
  expect(requests).toEqual([]);
});

test('panel starts within a frame', async ({ page }) => {
  await home(page);
  const elapsed = await page.evaluate(() => new Promise<number>(resolve => {
    const panel = document.querySelector<HTMLElement>('.about-panel')!;
    const start = performance.now();
    document.querySelector<HTMLElement>('#nav-about')!.click();
    const read = () => {
      const now = performance.now();
      if (parseFloat(panel.style.getPropertyValue('--about-front-top')) > 0) resolve(now - start);
      else if (now - start > 1000) resolve(Infinity);
      else requestAnimationFrame(read);
    };
    requestAnimationFrame(read);
  }));
  expect(elapsed).toBeLessThan(50);
});

test('page dithers under the front', async ({ page }) => {
  await home(page);
  // A flat colour over the page content (inside main) makes the mask readable pixel by pixel.
  const box = await page.evaluate(() => {
    const block = document.createElement('div');
    block.style.cssText = 'position:absolute;left:0;top:0;width:100vw;height:100vh;background:#f0f;z-index:50';
    document.querySelector('#main-content')!.append(block);
    const main = document.querySelector('#main-content')!.getBoundingClientRect();
    const panel = document.querySelector('.about-panel')!.getBoundingClientRect();
    return { left: main.left, right: main.right, y: Math.round(panel.top + panel.height / 2) };
  });
  const magenta: Rgb = [255, 0, 255];
  const isPage = (pixel: Rgb) => distance(pixel, magenta) < 40;
  const baseline = await paintedRow(page, box.y, 0, page.viewportSize()!.width);
  const at = (progress: number) => page.evaluate(([progress, y]) => {
    const panel = document.querySelector<HTMLElement>('.about-panel')!;
    if (panel.getAttribute('aria-hidden') === 'true') document.querySelector<HTMLElement>('#nav-about')!.click();
    const { band } = (panel as HTMLElement & { aboutProbe: AboutProbe }).aboutProbe.seek(progress);
    const r = panel.getBoundingClientRect();
    const top = parseFloat(panel.style.getPropertyValue('--about-front-top'));
    const bottom = parseFloat(panel.style.getPropertyValue('--about-front-bottom'));
    const layer = document.querySelector('.about-dither');
    return { front: r.left + top + (bottom - top) * (y - r.top) / r.height, band, layer: layer ? getComputedStyle(layer).display : 'none' };
  }, [progress, box.y] as const);
  // Half open where 300px past the front still lies on the page; nearer the left edge on phones.
  let probe = await at(.5);
  if (probe.front + 300 > box.right - 6) probe = await at(.2);
  const right = Math.min(probe.front + 300, box.right - 6);
  expect(right, 'the probe lies past the band').toBeGreaterThan(probe.front + probe.band + 2);
  expect(probe.layer, 'the dither layer is up').not.toBe('none');
  // Left of the front: the panel. Behind the band the page is fully masked, the gutter included.
  const behind = await paintedRow(page, box.y, 0, probe.front - 3);
  expect(behind.filter(isPage).length, 'page pixels left of the front').toBe(0);
  // Past the band: the page, untouched.
  expect((await paintedRow(page, box.y, right, right + 1)).every(isPage), 'page past the band').toBe(true);
  // In the band, the 4×4 Bayer thresholds: some cells of the page, some not.
  if (probe.band > 24) {
    const band = await paintedRow(page, box.y, probe.front + 3, probe.front + probe.band - 3);
    expect(band.some(isPage) && band.some(pixel => !isPage(pixel)), 'a dithered band').toBe(true);
  }
  // The layer goes with the panel and the page comes back whole.
  await page.keyboard.press('Escape');
  await expectClosed(page);
  await expect(page.locator('.about-dither')).toBeHidden();
  const after = await paintedRow(page, box.y, 0, page.viewportSize()!.width);
  expect(after.filter((pixel, x) => distance(pixel, baseline[x]) > 12).length, 'the page comes back whole').toBe(0);
});

for (const path of ['/manifest/ai/read', '/manifest/ai', '/404']) {
  test(`a page of text is gone beside the open panel: ${path}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.startsWith('mobile'), 'On phones the panel covers the page');
    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
      await page.emulateMedia({ reducedMotion });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('#theme-toggle')).toBeEnabled();
      if (path.endsWith('/read')) await page.locator('[data-page-scroller]').evaluate(el => { el.scrollTop = 3000; });
      // The entrances (the story's symbol, the reveals, the rail's readout) come to rest.
      await page.waitForTimeout(2500);
      const area = await page.evaluate(() => {
        const main = document.querySelector('#main-content')!.getBoundingClientRect();
        const panel = document.querySelector('.about-panel')!.getBoundingClientRect();
        const nav = document.querySelector('.navbar-grid')!.getBoundingClientRect();
        // Between the panel's edge stroke and the page's right grid line, below the navbar's rule.
        return { left: panel.right + 3, right: main.right - 3, top: nav.bottom + 2, bottom: innerHeight - 4 };
      });
      expect(area.right - area.left, 'the page shows beside the panel').toBeGreaterThan(100);
      const background = parseRgb(await page.evaluate(() => getComputedStyle(document.querySelector('.about-surface')!).backgroundColor));
      const ink = async () => (await paintedArea(page, area)).filter(pixel => !isPaper(pixel, background, 8)).length;
      const scrollTop = () => page.evaluate(() => document.querySelector('[data-page-scroller]')?.scrollTop ?? scrollY);
      const position = await scrollTop();
      const before = await ink();
      expect(before, 'the page has ink there').toBeGreaterThan(20);
      await page.locator('#nav-about').click();
      await expectOpen(page);
      // (WebKit paints a layer just made a frame or two late.)
      await expect.poll(ink, { message: `page ink beside the panel (${reducedMotion})`, timeout: 1000 }).toBe(0);
      await expect(page.locator('[data-back-to-top]:visible, [data-scroll-rail]:visible')).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expectClosed(page);
      await expect(page.locator('.about-dither')).toBeHidden();
      expect(await scrollTop(), 'same scroll position').toBe(position);
      // The story's symbol never stands still, nor does the error page's sea unless it has to: the ink comes back, not the same pixels.
      if (path === '/manifest/ai' || (path === '/404' && reducedMotion === 'no-preference')) await expect.poll(ink, { message: 'the page is back' }).toBeGreaterThan(before / 2);
      else await expect.poll(ink, { message: 'the page is back' }).toBe(before);
    }
  });
}

test('the harbour stays in view beside the open panel', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.startsWith('mobile'), 'On phones the panel covers the page');
  await home(page);
  await page.locator('#nav-about').click();
  await expectOpen(page);
  const m = await page.evaluate(() => ({
    panel: document.querySelector('.about-panel')!.getBoundingClientRect().right,
    solid: document.querySelector('.about-dither polygon')!.getBoundingClientRect().right,
    shown: getComputedStyle(document.querySelector('.about-dither')!).display !== 'none',
  }));
  expect(m.shown, 'the fringe is up').toBe(true);
  expect(Math.abs(m.solid - m.panel), 'the page is solidly covered only up to the panel').toBeLessThan(10);
});

test('close returns in history', async ({ page }) => {
  await page.goto('/404');
  await expect(page.locator('#theme-toggle')).toBeEnabled();
  await followRoute(page, '/home');
  const before = await page.evaluate(() => history.length);
  await page.locator('#nav-about').click();
  await expect(page).toHaveURL(/\/about$/);
  await expectOpen(page);
  expect(await page.evaluate(() => history.state?.aboutOverlay)).toBe(true);
  expect(await page.evaluate(() => history.length)).toBe(before + 1);
  await page.locator('#nav-about').click();
  await expect(page).toHaveURL(/\/home$/);
  await expectClosed(page);
  await expect(page).toHaveTitle('Matteo Sonaglioni | Portfolio');
  // The /about entry was popped, not stacked under a new /home: Back leaves /home.
  expect(await page.evaluate(() => history.length)).toBe(before + 1);
  await page.goBack();
  await expect(page).toHaveURL(/\/404$/);
  await expect(page.locator('main h1')).toHaveText('Pagina non trovata');
});

test('direct /about closes to home', async ({ page }) => {
  await page.goto('/about');
  await expect(page.locator('#theme-toggle')).toBeEnabled();
  await expectOpen(page);
  await expect(page.locator(`${HARBOUR}[data-harbour-live]`)).toHaveCount(1);
  await expect(page).toHaveTitle('Chi sono | Matteo Sonaglioni');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/home$/);
  await expectClosed(page);
  await expect(page.locator(`${HARBOUR}[data-harbour-live]`)).toHaveCount(1);
  await expect(page).toHaveTitle('Matteo Sonaglioni | Portfolio');
});

test('a reload of the overlay entry closes to home', async ({ page }) => {
  // Decision 2: after a reload, /about is a direct entry, whatever the entry recorded before.
  await page.goto('/404');
  await expect(page.locator('#theme-toggle')).toBeEnabled();
  await page.locator('#nav-about').click();
  await expect(page).toHaveURL(/\/about$/);
  await expectOpen(page);
  await page.reload();
  await expect(page.locator('#theme-toggle')).toBeEnabled();
  await expectOpen(page);
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/home$/);
  await expectClosed(page);
  await expect(page.locator(`${HARBOUR}[data-harbour-live]`)).toHaveCount(1);
  // Replaced, not pushed: Back goes to the page before the overlay.
  await page.goBack();
  await expect(page).toHaveURL(/\/404$/);
});

test('about still opens after a hash link supersedes a navigation', async ({ page, isMobile }) => {
  test.skip(isMobile, 'On a small screen a page to read has no ABOUT in its bar');
  // A same-page hash link aborts a pending router navigation without any page-load.
  await page.route('**/404', async route => {
    await new Promise(resolve => setTimeout(resolve, 2500));
    await route.continue().catch(() => {});
  });
  await page.goto('/manifest/ai');
  await expect(page.locator('#theme-toggle')).toBeEnabled();
  await page.evaluate(() => {
    const link = Object.assign(document.createElement('a'), { href: '/404', textContent: 'away' });
    document.body.append(link);
    link.click();
    setTimeout(() => document.querySelector<HTMLElement>('.skip-link')!.click(), 100);
  });
  await page.waitForTimeout(400);
  await expect(page).toHaveURL(/\/manifest\/ai#main-content$/);
  await page.locator('#nav-about').click();
  await expect(page).toHaveURL(/\/about$/, { timeout: 1500 });
  await expect(page.locator(PANEL)).toHaveAttribute('aria-hidden', 'false', { timeout: 1500 });
  await expect(page.locator('[data-story-symbol]')).toHaveCount(1);
});

test('back and forward toggle the panel', async ({ page, isMobile }) => {
  test.skip(isMobile, 'On a small screen a page to read has no ABOUT in its bar');
  await home(page);
  await page.evaluate(() => Reflect.set(window, '__marker', 'kept'));
  await followRoute(page, '/manifest/ai');
  await expect(page.locator('[data-story-symbol][data-symbol-live]')).toHaveCount(1);
  await page.evaluate(() => Reflect.set(window, '__story', document.querySelector('[data-story-symbol]')));
  const sameStory = () => page.evaluate(() => {
    const story = Reflect.get(window, '__story') as Element;
    return Reflect.get(window, '__marker') === 'kept' && story.isConnected && story === document.querySelector('[data-story-symbol]');
  });
  await page.locator('#nav-about').click();
  await expect(page).toHaveURL(/\/about$/);
  await expectOpen(page);
  await page.goBack();
  await expect(page).toHaveURL(/\/manifest\/ai$/);
  await expectClosed(page);
  await expect(page.locator('#nav-about')).toHaveAttribute('aria-expanded', 'false');
  expect(await sameStory(), 'the story stays mounted, no reload').toBe(true);
  await page.goForward();
  await expect(page).toHaveURL(/\/about$/);
  await expectOpen(page);
  await expect(page.locator('#nav-about')).toHaveAttribute('aria-expanded', 'true');
  expect(await sameStory()).toBe(true);
  await page.goBack();
  await expect(page).toHaveURL(/\/manifest\/ai$/);
  await expectClosed(page);
  await page.goBack();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator(`${HARBOUR}[data-harbour-live]`)).toHaveCount(1);
  await expectClosed(page);
  expect(await page.evaluate(() => Reflect.get(window, '__marker'))).toBe('kept');
});

test('opened again while a closing one is waited for, the panel stays open', async ({ page, isMobile }) => {
  test.skip(isMobile, 'On a small screen a page to read has no ABOUT in its bar');
  await home(page);
  await followRoute(page, '/manifest/ai');
  await page.locator('#nav-about').click();
  await expectOpen(page);
  // Esc, HOME, Forward: the router waits for the panel to close, and then it is wanted open again.
  await page.evaluate(async () => {
    const soon = () => new Promise(done => setTimeout(done, 80));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await soon();
    document.querySelector<HTMLElement>('.nav-home')!.click();
    await soon();
    history.forward();
  });
  await expect(page).toHaveURL(/\/about$/);
  await expectOpen(page);
  // Past the fail-safe of the close that was given up.
  await page.waitForTimeout(1200);
  const { front, width, inert } = await page.locator(PANEL).evaluate(el => ({
    front: parseFloat((el as HTMLElement).style.getPropertyValue('--about-front-top')), width: el.getBoundingClientRect().width, inert: (el as HTMLElement).inert,
  }));
  expect(front, 'all of it shows').toBeCloseTo(width, 0);
  expect(inert).toBe(false);
});

test('about waits for a transition', async ({ page }) => {
  await home(page);
  await expect(page.locator(`${HARBOUR}[data-harbour-live]`)).toHaveCount(1);
  // Narrow views peek for ~3s after load: let the camera rest before aiming at a star.
  await expect.poll(() => page.locator(HARBOUR).evaluate(root => (root as HTMLElement).harbourProbe!.state().cameraMoving), { timeout: 8000 }).toBe(false);
  await page.evaluate(() => {
    const panel = document.querySelector('.about-panel')!;
    const wrong: string[] = [];
    Reflect.set(window, '__wrong', wrong);
    const check = () => {
      if (panel.getAttribute('aria-hidden') !== 'false') return;
      if (document.documentElement.hasAttribute('data-astro-transition')) wrong.push('open during the router transition');
      if (!document.querySelector('[data-story-symbol]')) wrong.push('open before the story is mounted');
    };
    new MutationObserver(check).observe(panel, { attributes: true, attributeFilter: ['aria-hidden'] });
    new MutationObserver(check).observe(document.documentElement, { attributes: true, attributeFilter: ['data-astro-transition'] });
    document.addEventListener('click', event => {
      if (event.target instanceof Element && event.target.closest('[data-harbour-link]')) Reflect.set(window, '__starAt', performance.now());
    }, { capture: true });
  });
  await page.locator('a[data-harbour-link][data-id="ai"]').click();
  const gap = await page.evaluate(() => {
    document.querySelector<HTMLElement>('#nav-about')!.click();
    return performance.now() - (Reflect.get(window, '__starAt') as number);
  });
  expect(gap).toBeLessThan(100);
  await expect(page.locator('[data-story-symbol]')).toHaveCount(1);
  await expect(page).toHaveURL(/\/about$/);
  await expectOpen(page);
  expect(await page.evaluate(() => Reflect.get(window, '__wrong'))).toEqual([]);
  // The story is the page under: closing goes back to it.
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/manifest\/ai$/);
  await expectClosed(page);
});

test('reduced motion opens instantly', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await home(page);
  const first = await page.evaluate(() => new Promise<{ top: number; bottom: number; width: number; hidden: string | null; inert: boolean; dither: string }>(resolve => {
    const panel = document.querySelector<HTMLElement>('.about-panel')!;
    document.querySelector<HTMLElement>('#nav-about')!.click();
    requestAnimationFrame(() => resolve({
      top: parseFloat(panel.style.getPropertyValue('--about-front-top')),
      bottom: parseFloat(panel.style.getPropertyValue('--about-front-bottom')),
      width: panel.getBoundingClientRect().width,
      hidden: panel.getAttribute('aria-hidden'), inert: panel.inert,
      dither: (document.querySelector('.about-dither') ? getComputedStyle(document.querySelector('.about-dither')!).display : 'none'),
    }));
  }));
  expect(first.top).toBeCloseTo(first.width, 1);
  expect(first.bottom).toBeCloseTo(first.width, 1);
  expect(first.hidden).toBe('false');
  expect(first.inert).toBe(false);
  expect(first.dither, 'no band').toBe('none');
});

test('no-JS /about', async ({ browser, baseURL }, testInfo) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: testInfo.project.use.viewport, isMobile: testInfo.project.use.isMobile, hasTouch: testInfo.project.use.hasTouch });
  const page = await context.newPage();
  try {
    await page.goto(baseURL + '/about');
    await expect(page.locator('#about-title')).toBeVisible();
    await expect(page.locator('#about-title')).toHaveText('Chi sono');
    await expect(page.locator('.about-lead')).toBeVisible();
    await expect(page.locator(PANEL)).toHaveAttribute('aria-hidden', 'false');
    // The home is behind it.
    await expect(page.locator(HARBOUR)).toHaveCount(1);
    await expect(page.locator('#nav-about')).toHaveAttribute('href', '/home');
    await page.goto(baseURL + '/home');
    await expect(page.locator(PANEL)).toBeHidden();
  } finally {
    await context.close();
  }
});
