import { test, expect, type Page } from "@playwright/test";

// The first load's intro (scripts/intro.ts, intro-bootstrap.ts, styles/intro.css). The test build leaves it
// out unless sessionStorage has "__playIntro" (Layout.astro): these tests ask for it.

const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, browserName }) => {
  const messages: string[] = [];
  errors.set(page, messages);
  page.on("pageerror", (error) => messages.push(error.message));
  // See hub.spec.ts: Playwright's Windows WebKit crashes on native view transitions back to the home.
  if (browserName === "webkit") await page.addInitScript(() => {
    delete (Document.prototype as { startViewTransition?: unknown }).startViewTransition;
  });
});
test.afterEach(({ page }) => expect(errors.get(page), "No uncaught browser errors").toEqual([]));

interface Seen {
  /** data-intro's values, with their times (ms from the document's start); "" once it is gone. */
  intro: [string, number][];
  /** When the harbour's entrance began. */
  entering: number | null;
  /** When its scene was there, under the cover. */
  live: number | null;
  /** The first input. */
  input: number | null;
  /** Whether the cover was still on screen shortly after it. */
  covered: boolean | null;
}

/** The times the spec gives, and a fifth more (ms from the first frame of the cursor). */
const HOME_TIME = 3500 * 1.2, PAGE_TIME = 2200 * 1.2;
const INPUTS = ["click", "keydown", "wheel", "touchmove"];

/** Asks for the intro and records it on every document. */
async function ask(page: Page) {
  await page.addInitScript((inputs) => {
    sessionStorage.setItem("__playIntro", "1");
    const seen: Seen = { intro: [], entering: null, live: null, input: null, covered: null };
    const heard = () => {
      if (seen.input !== null) return;
      seen.input = performance.now();
      requestAnimationFrame(() => requestAnimationFrame(() => (seen.covered = !!document.querySelector(".intro-cover")?.getClientRects().length)));
    };
    for (const type of inputs) window.addEventListener(type, heard, { capture: true, passive: true });
    Reflect.set(window, "__seen", seen);
    new MutationObserver((records) => {
      for (const record of records) {
        if (record.attributeName === "data-intro") seen.intro.push([document.documentElement.getAttribute("data-intro") ?? "", performance.now()]);
        else if (record.attributeName === "data-harbour-live") seen.live ??= performance.now();
        else if (seen.entering === null && (record.target as Element).hasAttribute("data-harbour-entering")) seen.entering = performance.now();
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-intro", "data-harbour-entering", "data-harbour-live"] });
  }, INPUTS);
}
const seen = (page: Page) => page.evaluate(() => Reflect.get(window, "__seen") as Seen);
const phases = async (page: Page) => (await seen(page)).intro.map(([phase]) => phase);
const over = (page: Page) => expect(page.locator("html")).not.toHaveAttribute("data-intro", /.*/, { timeout: 9000 });
const playing = (page: Page) => expect(page.locator("html")).toHaveAttribute("data-intro", "playing");
/** The home is alive: its scene there, its lights on. */
async function alive(page: Page) {
  await expect(page.locator("[data-harbour][data-harbour-live]")).toHaveCount(1);
  await expect.poll(() => page.locator("[data-harbour]").evaluate((root) => (root as HTMLElement).harbourProbe!.state().entrance.phase)).toBe("done");
}
const ready = (page: Page) => expect(page.locator("#theme-toggle")).toBeEnabled();

test("plays once a session: the first load, not the router's pages nor a reload", async ({ page }) => {
  await ask(page);
  await page.goto("/manifest/ai");
  await ready(page);
  await over(page);
  expect(await phases(page)).toEqual(["waiting", "playing", ""]);
  const [, [, start], [, end]] = (await seen(page)).intro;
  expect(end - start).toBeGreaterThan(1900);
  expect(end - start).toBeLessThan(PAGE_TIME);
  // Nothing left: no canvas, no layer over the page.
  await expect(page.locator(".intro-cover")).toHaveCount(0);
  await expect(page.locator(".intro")).toBeHidden();
  // The router's next page, and a reload.
  await page.locator(".nav-home").click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator("[data-harbour][data-harbour-live]")).toHaveCount(1);
  expect(await phases(page)).toHaveLength(3);
  await page.reload();
  await ready(page);
  await page.waitForTimeout(300);
  expect(await phases(page)).toEqual([]);
});

test("covers the page while it plays, and lets clicks through once over", async ({ page }) => {
  await ask(page);
  await page.goto("/home", { waitUntil: "commit" });
  await expect(page.locator("html")).toHaveAttribute("data-intro", /.+/);
  const layer = page.locator(".intro");
  await expect(layer).toHaveAttribute("aria-hidden", "true");
  expect(await page.evaluate(() => document.elementFromPoint(60, 30)?.className)).toBe("intro");
  await over(page);
  await ready(page);
  expect(await page.evaluate(() => document.elementFromPoint(60, 30)?.closest(".intro") ?? null)).toBeNull();
  await page.locator("#nav-about").click();
  await expect(page).toHaveURL(/\/about$/);
});

for (const [name, path, act] of [
  ["a click", "/home", (page: Page) => page.mouse.click(200, 200)],
  ["a key", "/manifest/wetware", (page: Page) => page.keyboard.press("ArrowDown")],
  ["the wheel", "/home", (page: Page) => page.evaluate(() => void window.dispatchEvent(new WheelEvent("wheel", { deltaY: 40 })))],
  ["a touch scroll", "/manifest/wetware", (page: Page) => page.evaluate(() => void window.dispatchEvent(new Event("touchmove")))],
] as const) {
  test(`${name} skips it at once, on ${path}`, async ({ page }) => {
    await ask(page);
    await page.goto(path, { waitUntil: "commit" });
    await playing(page);
    await act(page);
    await over(page);
    const { intro, input } = await seen(page);
    expect(intro.map(([phase]) => phase)).toEqual(["waiting", "playing", ""]);
    expect(input).not.toBeNull();
    expect(intro[2][1] - input!, "from the input to the bare page").toBeLessThan(300);
    expect(intro[2][1] - input!, "it thins out, it is not cut").toBeGreaterThan(100);
    expect((await seen(page)).covered, "the cover, two frames after the input").toBe(true);
    expect(intro[2][1] - intro[1][1], "well before its own end").toBeLessThan(1900);
    await expect(page.locator(".intro-cover")).toHaveCount(0);
    expect(new URL(page.url()).pathname, "the input did nothing else").toBe(path);
    if (path === "/home") await alive(page);
  });
}

test("a scene that cannot be drawn ends it: the plain links show at once", async ({ page }) => {
  await ask(page);
  await page.addInitScript(() => {
    CanvasRenderingContext2D.prototype.createImageData = () => {
      Reflect.set(window, "__brokenAt", performance.now());
      throw new Error("broken for the test");
    };
  });
  await page.goto("/home", { waitUntil: "commit" });
  await expect(page.locator("[data-harbour-fallback='']")).toBeVisible();
  await over(page);
  const { intro } = await seen(page);
  const broken = await page.evaluate(() => Reflect.get(window, "__brokenAt") as number);
  expect(intro.at(-1)![1] - broken, "from the failure to the bare page").toBeLessThan(1000);
  await expect(page.locator(".intro-cover")).toHaveCount(0);
});

test("a click on a control that already shows works as a click", async ({ page }) => {
  await ask(page);
  await page.goto("/manifest/ai/read", { waitUntil: "commit" });
  await playing(page);
  // Looked at in the page, in one go: on the first frame at which the intro, still playing, says it is open.
  const under = await page.waitForFunction(() => {
    if (!document.documentElement.dataset.intro) return { playing: false, home: false };
    if (!document.querySelector(".intro[data-open]")) return null;
    return { playing: document.documentElement.dataset.intro === "playing", home: !!document.elementFromPoint(60, 30)?.closest(".nav-home") };
  }, undefined, { polling: "raf" });
  expect(await under.jsonValue(), "the intro lets the pointer through").toEqual({ playing: true, home: true });
  await page.locator(".nav-home").click();
  await expect(page).toHaveURL(/\/home$/);
});

/** Holds back the scripts whose text matches, each for its own time (ms). */
async function slow(page: Page, delays: readonly (readonly [RegExp, number])[]) {
  await page.route(/_astro\/.*\.js/, async (route) => {
    const response = await route.fetch(), body = await response.text();
    const wait = Math.max(0, ...delays.filter(([text]) => text.test(body)).map(([, ms]) => ms));
    await new Promise((done) => setTimeout(done, wait));
    await route.fulfill({ response, body }).catch(() => {});
  });
}
/** Records each time the layer comes to cover the page. */
const watchLayer = (page: Page) => page.addInitScript(() => {
  let shown = false, times = 0;
  const look = () => {
    const layer = document.querySelector(".intro"), style = layer && getComputedStyle(layer);
    const now = !!style && style.display !== "none" && style.visibility !== "hidden";
    if (now && !shown) Reflect.set(window, "__covers", ++times);
    shown = now;
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
});

test("a slow connection never covers a page that has already shown", async ({ page }) => {
  await ask(page);
  await watchLayer(page);
  // The intro's own script at 1 s, the app's (with the harbour) at 2.1 s.
  await slow(page, [[/intro-cover/, 1000], [/portfolioDepth/, 2100]]);
  await page.goto("/home");
  await ready(page);
  await alive(page);
  await over(page);
  expect(await page.evaluate(() => Reflect.get(window, "__covers"))).toBe(1);
  expect(await phases(page)).toEqual(["waiting", ""]);
});

test("a first frame that comes late does not cover the page again either", async ({ page }) => {
  await ask(page);
  // The intro's script comes in time, and right after it the page is stuck until the plate has left (1.9 s).
  await page.addInitScript(() => {
    const real = Element.prototype.getAnimations;
    Element.prototype.getAnimations = function (...args) {
      const animations = Reflect.apply(real, this, args);
      if (this.matches(".intro") && !Reflect.has(window, "__shown")) {
        const shown = Number(animations[0]?.currentTime ?? 0), start = performance.now();
        Reflect.set(window, "__shown", shown);
        queueMicrotask(() => {
          while (performance.now() - start < 2000 - shown);
        });
      }
      return animations;
    };
  });
  await slow(page, [[/intro-cover/, 500]]);
  await page.goto("/home");
  await ready(page);
  await alive(page);
  await over(page);
  expect(await page.evaluate(() => Reflect.get(window, "__shown") as number), "in time to play").toBeLessThan(1200);
  expect(await phases(page)).toEqual(["waiting", ""]);
});

test("a drawing that takes over at the last moment, and slowly, leaves no gap in the cover", async ({ page }) => {
  await ask(page);
  await watchLayer(page);
  await page.addInitScript(() => {
    // When the plate came up, as the intro reckons it.
    let up = 0, made = false, held = false;
    const { getAnimations, append } = Element.prototype, { getContext } = HTMLCanvasElement.prototype;
    Element.prototype.getAnimations = function (...args) {
      const animations = Reflect.apply(getAnimations, this, args);
      if (this.matches(".intro")) up ||= performance.now() - Number(animations[0]?.currentTime ?? 0);
      return animations;
    };
    const stuck = (until: number) => {
      while (performance.now() - up < until);
    };
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      if (this.className === "intro-cover") made = true;
      return Reflect.apply(getContext, this, args);
    } as typeof getContext;
    // This comes first in every frame. In the one where the drawing starts, stuck until shortly before the limit (1.8 s)...
    const look = () => {
      const layer = document.querySelector(".intro");
      if (layer && document.documentElement.hasAttribute("data-intro") && getComputedStyle(layer).visibility === "hidden") Reflect.set(window, "__gap", true);
      if (made && !held) {
        held = true;
        stuck(1750);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    // ...and again as it takes over, past the time when the plate would have left by itself (1.9 s).
    Element.prototype.append = function (...nodes) {
      if (this.matches(".intro")) {
        Reflect.set(window, "__from", performance.now() - up);
        stuck(2050);
      }
      Reflect.apply(append, this, nodes);
    };
  });
  await page.goto("/home");
  await ready(page);
  await over(page);
  expect(await phases(page)).toEqual(["waiting", "playing", ""]);
  expect(await page.evaluate(() => Reflect.get(window, "__from") as number), "at the last moment").toBeGreaterThan(1700);
  expect(await page.evaluate(() => Reflect.get(window, "__covers")), "one cover").toBe(1);
  expect(await page.evaluate(() => Reflect.has(window, "__gap")), "without a gap").toBe(false);
  await alive(page);
});

for (const comes of [true, false]) {
  test(`a scene that ${comes ? "is late is waited for" : "never comes ends the intro"}`, async ({ page }) => {
    test.slow();
    await ask(page);
    // The scene is prepared in slices, with a pause after each (scene.ts): held at the first one.
    await page.addInitScript(() => {
      const held = new Promise<void>((resolve) => Reflect.set(window, "__release", resolve));
      Object.defineProperty(window, "scheduler", { value: { yield: () => held }, configurable: true });
      window.MessageChannel = class {
        port1 = { onmessage: null as (() => void) | null };
        port2 = { postMessage: () => void held.then(() => this.port1.onmessage?.()) };
      } as unknown as typeof MessageChannel;
    });
    await page.goto("/home");
    await playing(page);
    const [, [, start]] = (await seen(page)).intro;
    await page.waitForFunction((from) => performance.now() > from + 3500 || !document.documentElement.dataset.intro, start);
    await expect(page.locator("html"), "it waits").toHaveAttribute("data-intro", "playing");
    await expect(page.locator("[data-harbour-live]")).toHaveCount(0);
    if (comes) await page.evaluate(() => (Reflect.get(window, "__release") as () => void)());
    await over(page);
    const { intro, entering } = await seen(page), end = intro[2][1];
    if (comes) {
      await alive(page);
      expect(entering, "the lamps within it").not.toBeNull();
      expect(entering!).toBeLessThan(end);
    } else {
      expect(end - start).toBeGreaterThan(5500);
      expect(end - start).toBeLessThan(7500);
      await expect(page.locator(".intro")).toBeHidden();
    }
  });
}

test("a resize that changes nothing leaves it playing; a real one skips it", async ({ page }) => {
  await ask(page);
  await page.goto("/manifest/ai", { waitUntil: "commit" });
  await playing(page);
  await page.evaluate(() => void window.dispatchEvent(new Event("resize")));
  await page.waitForTimeout(350);
  await expect(page.locator("html")).toHaveAttribute("data-intro", "playing");
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width: width + 40, height });
  await expect(page.locator("html")).not.toHaveAttribute("data-intro", /.*/, { timeout: 700 });
});

test("none under reduced motion", async ({ page }) => {
  await ask(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/home");
  await ready(page);
  expect(await phases(page)).toEqual([]);
  await expect(page.locator(".intro")).toBeHidden();
  await expect(page.locator("[data-harbour][data-harbour-live]")).toHaveCount(1);
});

test("none on /404, which still counts as the first load", async ({ page }) => {
  await ask(page);
  await page.goto("/404");
  await ready(page);
  expect(await phases(page)).toEqual([]);
  await page.goto("/home");
  await ready(page);
  expect(await phases(page)).toEqual([]);
});

test("off in the test build unless asked for", async ({ page }) => {
  await page.goto("/home");
  await ready(page);
  expect(await page.evaluate(() => [document.documentElement.dataset.intro ?? null, sessionStorage.getItem("portfolio-intro")])).toEqual([null, "off"]);
});

test("without JS there is no layer", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${baseURL}/home`);
  await expect(page.locator(".intro")).toBeHidden();
  await context.close();
});

test("the layer leaves by itself within 2 s when the script never comes", async ({ page }) => {
  await ask(page);
  await page.route(/_astro\/.*\.js/, (route) => route.abort());
  await page.goto("/home");
  await expect(page.locator("html")).toHaveAttribute("data-intro", "waiting");
  await expect(page.locator(".intro")).toBeHidden({ timeout: 2100 });
  expect(await page.evaluate(() => document.elementFromPoint(60, 30)?.closest(".intro") ?? null)).toBeNull();
});

test("a key before the script is there skips it, and the home comes to life", async ({ page }) => {
  await ask(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/_astro\/.*\.js/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/home", { waitUntil: "commit" });
  await expect(page.locator("html")).toHaveAttribute("data-intro", "waiting");
  await page.locator(".intro").waitFor({ state: "attached" });
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("html")).not.toHaveAttribute("data-intro", /.*/, { timeout: 500 });
  release();
  await ready(page);
  await expect(page.locator("[data-harbour][data-harbour-live]")).toHaveCount(1);
  await expect.poll(() => page.locator("[data-harbour]").evaluate((root) => (root as HTMLElement).harbourProbe!.state().entrance.phase)).toBe("done");
  expect(await phases(page)).toEqual(["waiting", ""]);
});

for (const [when, method] of [["before it starts", "getContext"], ["while it draws", "drawImage"]] as const) {
  test(`an error ${when} uncovers the page, and the home comes to life`, async ({ page }) => {
    await ask(page);
    await page.addInitScript((name) => {
      const own = (canvas: HTMLCanvasElement) => canvas.className === "intro-cover";
      if (name === "getContext") {
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
          if (own(this)) throw new Error("no canvas");
          return Reflect.apply(real, this, args);
        } as typeof real;
      } else {
        const real = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
          const { intro } = Reflect.get(window, "__seen") as Seen;
          if (own(this.canvas) && intro[1]?.[0] === "playing" && performance.now() - intro[1][1] > 700) throw new Error("no drawing");
          return Reflect.apply(real, this, args);
        } as typeof real;
      }
    }, method);
    await page.goto("/home");
    await over(page);
    expect(await phases(page)).toEqual(method === "getContext" ? ["waiting", ""] : ["waiting", "playing", ""]);
    const { intro } = await seen(page);
    if (method === "drawImage") expect(intro[2][1] - intro[1][1], "at the error, not at the end").toBeLessThan(2500);
    await expect(page.locator(".intro-cover")).toHaveCount(0);
    await ready(page);
    await alive(page);
  });
}

test("if the frames stall while it plays, the layer leaves by itself", async ({ page }) => {
  await ask(page);
  await page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (run) => (document.documentElement.dataset.intro === "playing" ? 0 : real(run));
  });
  await page.goto("/manifest/ai");
  await playing(page);
  await expect(page.locator(".intro")).toBeHidden({ timeout: 9000 });
  expect(await page.evaluate(() => document.elementFromPoint(60, 30)?.closest(".intro") ?? null)).toBeNull();
});

test("on the home the town's lamps come on within it, and it keeps its time", async ({ page }) => {
  await ask(page);
  await page.goto("/home");
  await over(page);
  await alive(page);
  const { intro, entering, live } = await seen(page);
  expect(intro.map(([phase]) => phase)).toEqual(["waiting", "playing", ""]);
  const [, [, start], [, end]] = intro;
  expect(end - start).toBeGreaterThan(3200);
  // The characters break 1.7 s in. A scene that is not there yet (a slow machine) is waited for: that is not counted.
  expect(live).not.toBeNull();
  expect(live! - start, "waited for, but not for long").toBeLessThan(3000);
  expect(end - Math.max(start, live! - 1700)).toBeLessThan(HOME_TIME);
  expect(entering, "the lamps").not.toBeNull();
  expect(entering! - start).toBeGreaterThan(2500);
  expect(entering!).toBeLessThan(end);
});

test("its last frame is the live scene: nothing jumps", async ({ page }) => {
  await ask(page);
  // Time stands still but for __step(ms), so that two pictures can be of the same instant.
  await page.addInitScript(() => {
    let now = 0, id = 0;
    const queue = new Map<number, FrameRequestCallback>(), epoch = Date.now();
    performance.now = () => now;
    Date.now = () => epoch + now;
    window.requestAnimationFrame = (run) => (queue.set(++id, run), id);
    window.cancelAnimationFrame = (which) => void queue.delete(which);
    Reflect.set(window, "__step", (ms: number) => {
      now += ms;
      const due = [...queue.values()];
      queue.clear();
      for (const run of due) run(now);
    });
    addEventListener("DOMContentLoaded", () => {
      document.head.append(Object.assign(document.createElement("style"), { textContent: ":root[data-intro] .intro { animation: none !important }" }));
    });
  });
  const step = (ms: number) => page.evaluate((by) => (Reflect.get(window, "__step") as (ms: number) => void)(by), ms);
  const phase = () => page.evaluate(() => document.documentElement.dataset.intro ?? "");
  const picture = async () => (await page.screenshot({ animations: "allow" })).toString("base64");
  /** The share of the stage's pixels that differ between two screenshots. */
  const apart = (a: string, b: string) => page.evaluate(async (shots) => {
    const box = document.querySelector("[data-harbour-stage]")!.getBoundingClientRect();
    const [one, two] = await Promise.all(shots.map(async (shot) => {
      const image = new Image();
      image.src = `data:image/png;base64,${shot}`;
      await image.decode();
      const scale = image.width / innerWidth;
      const canvas = Object.assign(document.createElement("canvas"), { width: Math.floor(box.width * scale), height: Math.floor((Math.min(innerHeight, box.bottom) - box.top) * scale) });
      const pen = canvas.getContext("2d")!;
      pen.drawImage(image, -box.left * scale, -box.top * scale);
      return pen.getImageData(0, 0, canvas.width, canvas.height).data;
    }));
    let off = 0;
    for (let i = 0; i < one.length; i += 4) if (Math.abs(one[i] - two[i]) + Math.abs(one[i + 1] - two[i + 1]) + Math.abs(one[i + 2] - two[i + 2]) > 12) off++;
    return off / (one.length / 4);
  }, [a, b]);
  await page.goto("/home");
  for (let i = 0; i < 40 && (await phase()) !== "playing"; i++) await step(16);
  await expect(async () => {
    await step(1);
    await expect(page.locator("[data-harbour][data-harbour-live]")).toHaveCount(1, { timeout: 100 });
  }).toPass({ timeout: 20_000 });
  // Up to the lamp: the dots have all given way, and what shows in the cover's place is the scene.
  let last = await picture(), before = last;
  const entered = () => page.locator("[data-harbour]").evaluate((root) => root.hasAttribute("data-harbour-entering"));
  for (let i = 0; i < 300 && !(await entered()); i++) await step(16);
  expect(await entered()).toBe(true);
  last = await picture();
  expect(await apart(before, last), "a picture was drawn meanwhile").toBeGreaterThan(0.02);
  await page.addStyleTag({ content: ".intro { visibility: hidden !important }" }).then(async (tag) => {
    before = await picture();
    await tag.evaluate((node) => (node as Element).remove());
  });
  expect(await apart(last, before), "the scene under the last dot").toBeLessThan(0.002);
  // Its very last frame, and the first without it, 1 ms later.
  const left = () => page.evaluate(() => 3500 - performance.now() + (Reflect.get(window, "__seen") as Seen).intro[1][1]);
  while ((await left()) > 20) await step(8);
  for (let i = 0; i < 60; i++) {
    const now = await picture();
    await step(1);
    if (!(await phase())) {
      last = now;
      break;
    }
  }
  expect(await phase()).toBe("");
  const jump = await apart(last, await picture());
  expect(jump, "the last frame and the first live one").toBeLessThan(0.005);
});
