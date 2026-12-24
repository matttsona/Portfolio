// The index's other view: the lessons as a map to move around in (CourseMap.astro has everything a reader can open).
// A lesson chosen shows all its links and why they are there; its words open on a sphere (sphere.ts). Which view, which
// lesson and where on the map are kept for the visit (visit.ts): whoever comes back from a lesson finds the map as it was.
import { gsap } from "gsap";
import type { PageFeature } from "../../page-features";
import { keepScroll } from "../../scroll-memory";
import { glideTo } from "../../smooth-scroll";
import { loadProgress, loadSolved, stateOf } from "../progress-store";
import { VISIT } from "../visit";
import { fit, placeNames, reveal, within, zoom, type View } from "./geometry";
import { forgetPoint, leaveForPoint } from "./map-return";
import { createSphere } from "./sphere";
import { createViewChange } from "./view-change";

/** On the root, by index-filters.ts: some lessons are in or out (data-out on their nodes). */
export const FILTERED = "learn:filtered";

const KEY = VISIT.map;
/** px before a press becomes a drag. */
const SLOP = 6;
/** How wide the button of a lesson is, where there is room: what a thumb needs. */
const TOUCH = 44;

interface Kept {
  view: "list" | "map";
  lesson: string | null;
  /** Its words are open, and the one being read. */
  inside: boolean;
  word: string | null;
}
function readKept(): Kept {
  try {
    const { view, lesson, inside, word } = JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
    return { view: view === "map" ? "map" : "list", lesson: typeof lesson === "string" ? lesson : null, inside: inside === true, word: typeof word === "string" ? word : null };
  } catch {
    return { view: "list", lesson: null, inside: false, word: null };
  }
}
function keep(kept: Kept): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Not remembered: the index opens as a list.
  }
}

export function mountCourseMap(root: HTMLElement): PageFeature {
  const lifecycle = new AbortController(), { signal } = lifecycle;
  const one = <T extends Element = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const every = <T extends Element = HTMLElement>(selector: string) => [...root.querySelectorAll<T>(selector)];
  const map = one("[data-map]"), stage = one("[data-stage]"), ground = one("[data-ground]"), list = one("[data-list]"), views = one("[data-views]"), why = one("[data-why]");
  const lines = one<SVGGElement>("[data-links]"), links = every<SVGGElement>("[data-link]"), panels = every("[data-panel-of]"), controls = one("[data-zoom]");
  const pair = (written: string) => written.split(" ").map(Number);
  const nodes = every("[data-node]").map((element) => ({ element, id: element.dataset.node!, x: 0, y: 0, name: element.querySelector<HTMLElement>("[data-name]")!, ties: 0, hit: 0, width: 0, height: 0, short: { width: 0, height: 0 } }));
  let world = { width: 1, height: 1 }, layout = "";
  const nodeOf = new Map(nodes.map((node) => [node.id, node]));
  for (const { dataset } of links) for (const id of [dataset.link!, dataset.to!]) nodeOf.get(id)!.ties++;
  const motion = matchMedia("(prefers-reduced-motion: reduce)"), calm = () => motion.matches, narrow = matchMedia("(max-width: 999px)");

  const kept = readKept();
  let view: View = { x: 0, y: 0, k: 1 }, whole = true, chosen: string | null = null, inside = false, word: string | null = null, shown: Kept["view"] = "list";
  const remember = () => keep({ view: shown, lesson: chosen, inside, word });
  const size = () => ({ width: stage.clientWidth, height: stage.clientHeight });

  // ---- Where the reader is with each lesson ----
  const progress = loadProgress(), solved = loadSolved();
  for (const { element, id } of nodes) {
    if ("planned" in element.dataset) continue;
    const state = stateOf(progress, solved, id, Number(element.dataset.version));
    element.dataset.state = state;
    for (const word of element.querySelectorAll<HTMLElement>("[data-word]")) word.hidden = word.dataset.word !== state;
  }

  // ---- The map ----
  /** How much room each name takes, whole and in short. (Read all together, not one after a change to the other.) */
  function sizeNames(): void {
    for (const { element } of nodes) element.toggleAttribute("data-short", true);
    for (const node of nodes) node.short = { width: node.name.offsetWidth, height: node.name.offsetHeight };
    for (const { element } of nodes) element.removeAttribute("data-short");
    for (const node of nodes) Object.assign(node, { width: node.name.offsetWidth, height: node.name.offsetHeight });
  }
  /** The one of the two maps that fills this stage better. */
  function arrange(): void {
    const which = stage.clientWidth < stage.clientHeight ? "tall" : "wide";
    if (which === layout) return;
    layout = which;
    whole = true;
    const [width, height] = pair(stage.dataset[which]!);
    world = { width, height };
    for (const node of nodes) [node.x, node.y] = pair(node.element.dataset[which]!);
    for (const link of links) {
      const [a, b] = [nodeOf.get(link.dataset.link!)!, nodeOf.get(link.dataset.to!)!];
      for (const path of link.children) path.setAttribute("d", `M${a.x} ${a.y}L${b.x} ${b.y}`);
    }
  }
  const on = (node: { x: number; y: number }) => ({ x: view.x + node.x * view.k, y: view.y + node.y * view.k });
  function draw(): void {
    lines.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.k})`);
    const room = stage.clientWidth, places = nodes.map(on);
    // Each button as wide as it can be without lying on the middle of its neighbour (a thumb between two: nearest).
    nodes.forEach((node, i) => {
      const free = Math.min(...places.map((other, j) => (i === j ? Infinity : Math.max(Math.abs(other.x - places[i].x), Math.abs(other.y - places[i].y)))));
      const hit = Math.max(24, Math.min(TOUCH, Math.floor(free)));
      if (hit === node.hit) return;
      node.hit = hit;
      node.element.style.setProperty("--hit", `${hit}px`);
    });
    const names = nodes.map(({ element, x, y, width, height, short }) => {
      const at = on({ x, y }), now = change.at(element.dataset.node!, at);
      element.style.transform = `translate(${now.x.toFixed(1)}px, ${now.y.toFixed(1)}px)`;
      element.style.opacity = now.there < 1 ? now.there.toFixed(2) : "";
      // A name near the side of the stage leans in, as long as it stays under its mark.
      const lean = Math.max(0, 4 - at.x + width / 2) - Math.max(0, at.x + width / 2 - room + 4);
      return { ...at, width, height, short, lean: Math.max(16 - width / 2, Math.min(width / 2 - 16, lean)) };
    });
    // (Nor under the buttons.)
    const buttons = controls.hidden ? [] : [{ left: controls.offsetLeft, right: controls.offsetLeft + controls.offsetWidth, top: controls.offsetTop, bottom: controls.offsetTop + controls.offsetHeight }];
    const first = ({ id, element, ties }: (typeof nodes)[number]) => (id === chosen ? 1000 : "near" in element.dataset ? 100 : 0) + ties;
    const order = nodes.map((_, i) => i).filter((i) => !("out" in nodes[i].element.dataset)).sort((a, b) => first(nodes[b]) - first(nodes[a]) || a - b);
    const placed = placeNames(names, buttons, order, size(), order.filter((i) => first(nodes[i]) >= 100).length);
    nodes.forEach(({ id, element, name }, i) => {
      const place = placed.get(i) ?? { x: names[i].lean, y: 0, short: false };
      name.style.setProperty("--aside", `${place.x.toFixed(1)}px`);
      name.style.setProperty("--rise", `${place.y.toFixed(1)}px`);
      element.toggleAttribute("data-short", place.short);
      element.toggleAttribute("data-quiet", id !== chosen && !placed.has(i));
    });
  }
  const change = createViewChange({ root, list, map, stage }, draw);
  function look(to: View, seconds = 0.5): void {
    gsap.killTweensOf(view);
    why.hidden = true;
    if (calm() || !seconds) {
      Object.assign(view, to);
      draw();
    } else gsap.to(view, { ...to, duration: seconds, ease: "power3.out", onUpdate: draw });
  }
  function measure(): void {
    if (map.hidden || !stage.clientWidth) return;
    arrange();
    sizeNames();
    gsap.killTweensOf(view);
    Object.assign(view, whole ? fit(world, size()) : within(view, world, size()));
    const node = chosen && nodeOf.get(chosen);
    if (node && !whole) Object.assign(view, reveal(view, node, size(), { x: 60, y: 60 }));
    draw();
  }
  const zoomBy = (by: number, at = { x: stage.clientWidth / 2, y: stage.clientHeight / 2 }, seconds = 0.35) => {
    const to = by ? zoom(view, by, at, world, size()) : fit(world, size());
    whole = to.k <= fit(world, size()).k + 0.001;
    look(whole ? fit(world, size()) : to, seconds);
  };

  /** Some words take the place of others. (Not on a page that opens: they are there with it.) */
  let open = false;
  function comeIn(element: HTMLElement): void {
    if (open && !calm() && !("changing" in root.dataset)) element.animate({ opacity: [0, 1], transform: ["translateY(8px)", "none"] }, { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  }

  // ---- A lesson ----
  const showPanel = (id: string) => {
    const next = panels.find(({ dataset }) => dataset.panelOf === id), fresh = !!next?.hidden;
    for (const panel of panels) panel.hidden = panel !== next;
    one("[data-panel]").scrollTop = 0;
    if (fresh) comeIn(next);
  };
  function choose(id: string | null): void {
    chosen = id;
    remember();
    stage.toggleAttribute("data-chosen", !!id);
    why.hidden = true;
    const near = new Set<string>();
    for (const link of links) {
      const { link: from, to } = link.dataset, lit = !!id && (from === id || to === id);
      link.toggleAttribute("data-lit", lit);
      link.removeAttribute("data-touched");
      if (lit) near.add(from === id ? to! : from!);
    }
    for (const node of nodes) {
      node.element.setAttribute("aria-pressed", String(node.id === id));
      node.element.toggleAttribute("data-near", near.has(node.id));
    }
    showPanel(id ?? "");
    // (The names in bold are wider.)
    sizeNames();
    draw();
  }
  /** Chosen from beside the map, or with the keyboard: it comes in sight. */
  function bring(id: string): void {
    const node = nodeOf.get(id)!, to = reveal(view, node, size(), { x: Math.min(100, stage.clientWidth / 4), y: Math.min(80, stage.clientHeight / 4) });
    if (to.x !== view.x || to.y !== view.y) {
      whole = false;
      look(to);
    }
  }

  // ---- Its words ----
  function read(id: string | null): void {
    word = id;
    for (const button of every("[data-word-of]")) button.setAttribute("aria-pressed", String(button.dataset.wordOf === word));
    for (const text of every("[data-definition]")) {
      const fresh = text.hidden;
      text.hidden = text.dataset.definition !== word;
      if (fresh && !text.hidden) comeIn(text);
    }
    remember();
  }
  const sphere = createSphere(one("[data-sphere]"), read, calm, signal);
  /** `still`: the reader is back, and finds it as it was. */
  function openWords(id: string, still = false): void {
    inside = true;
    choose(id);
    read(null);
    showPanel(`words:${id}`);
    sphere.open(id, on(nodeOf.get(id)!), still);
    ground.inert = true;
    stage.toggleAttribute("data-inside", true);
    controls.hidden = true;
    if (still) return;
    // The word the reader has searched for is the first they see.
    const named = root.querySelector<HTMLElement>(`[data-words="${CSS.escape(id)}"] [data-named]`)?.dataset.wordOf;
    if (named) {
      read(named);
      sphere.show(named);
    }
    one<HTMLButtonElement>("[data-back]").focus({ preventScroll: true });
    settle();
  }
  function closeWords(then: string | null = sphere.shown): void {
    ground.inert = false;
    stage.removeAttribute("data-inside");
    controls.hidden = false;
    inside = false;
    word = null;
    choose(then);
    if (then) {
      bring(then);
      nodeOf.get(then)!.element.focus({ preventScroll: true });
    }
    sphere.close(then ? on(nodeOf.get(then)!) : null, () => {});
  }

  /** The map comes whole on screen, with as much as there is room for of what is above it; on a phone, of what is under it. */
  function settle(still = false): void {
    const scroller = root.closest<HTMLElement>("[data-page-scroller]");
    if (!scroller) return;
    const place = () => {
      const shown = scroller.getBoundingClientRect(), box = stage.getBoundingClientRect(), now = scroller.scrollTop;
      if (box.top >= shown.top && box.bottom <= shown.bottom) return now;
      return now + (narrow.matches ? box.top - shown.top - 8 : Math.min(box.top - shown.top - 8, box.bottom - shown.bottom + 16));
    };
    if (still) keepScroll(scroller, () => (scroller.scrollTop = place()));
    else if (calm()) scroller.scrollTop = place();
    else glideTo(scroller, place(), 0.6, gsap.parseEase("power3.out"), () => {}, () => {});
  }

  /** Once more on the lesson already chosen: its words. */
  function pick(id: string): void {
    if (id === chosen && root.querySelector(`[data-open="${id}"]`)) openWords(id);
    else choose(id);
  }
  /** Where the marks are close together the lesson meant is the nearest, if it is near at all. (Null for the keyboard.) */
  function nearest({ clientX, clientY, detail }: MouseEvent): string | null {
    if (!detail) return null;
    const box = stage.getBoundingClientRect(), far = (node: (typeof nodes)[number]) => Math.hypot(on(node).x - clientX + box.left, on(node).y - clientY + box.top);
    const best = nodes.reduce((best, node) => (far(node) < far(best) ? node : best));
    return far(best) <= TOUCH * Math.SQRT1_2 ? best.id : null;
  }

  root.addEventListener("click", (event) => {
    const target = event.target as Element, hit = <T extends HTMLElement>(selector: string) => target.closest<T>(selector);
    const viewButton = hit("[data-view]"), node = hit("[data-node]"), go = hit("[data-go]"), point = hit("[data-point]"), open = hit("[data-open]"), by = hit("[data-by]");
    if (dragged && target.closest("[data-stage]")) return;
    if (point) leaveForPoint(point.dataset.point!);
    else if (viewButton) {
      show(viewButton.dataset.view as Kept["view"], true);
    } else if (node) {
      pick(nearest(event) ?? node.dataset.node!);
    } else if (go) {
      const id = go.dataset.go!;
      if (sphere.shown) closeWords(id);
      else {
        choose(id);
        bring(id);
        nodeOf.get(id)!.element.focus({ preventScroll: true });
      }
      settle();
    } else if (open) openWords(open.dataset.open!);
    else if (hit("[data-back]")) closeWords();
    else if (hit("[data-leave]")) {
      const id = chosen;
      choose(null);
      if (id) nodeOf.get(id)!.element.focus({ preventScroll: true });
    } else if (by) zoomBy(Number(by.dataset.by));
    else if (target.closest("[data-link]")) tell(target.closest<SVGGElement>("[data-link]")!, event);
    else if (target.closest("[data-ground]")) {
      const near = nearest(event);
      if (near) pick(near);
      else if (why.hidden) choose(null);
      why.hidden = true;
      for (const link of links) link.removeAttribute("data-touched");
    }
  }, { signal });
  root.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || shown === "list" || !(event.target as Element).closest("[data-map]")) return;
    if (sphere.shown) closeWords();
    else if (chosen) choose(null);
  }, { signal });
  ground.addEventListener("focusin", ({ target }) => {
    const node = (target as Element).closest<HTMLElement>("[data-node]");
    if (node?.matches(":focus-visible")) bring(node.dataset.node!);
  }, { signal });

  // ---- A link: what the two lessons have in common ----
  function tell(link: SVGGElement, { clientX, clientY }: { clientX: number; clientY: number }): void {
    const { link: from, to } = link.dataset;
    if (!link.hasAttribute("data-touched")) {
      for (const other of links) other.toggleAttribute("data-touched", other === link);
      const names = [from!, to!].map((id) => {
        const strong = document.createElement("strong");
        strong.append(...[...nodeOf.get(id)!.name.querySelector("[data-whole]")!.childNodes].map((child) => child.cloneNode(true)));
        return strong;
      });
      const words = root.querySelector(`[data-panel-of="${to}"] [data-why-of="${from}"]`)!;
      why.replaceChildren(...names, ...[...(words.querySelector(".common") ? words.querySelectorAll(".common") : words.children)].map((child) => child.cloneNode(true)));
    }
    why.hidden = false;
    const box = stage.getBoundingClientRect(), x = clientX - box.left + 14, y = clientY - box.top + 14;
    why.style.transform = `translate(${Math.max(8, Math.min(x, stage.clientWidth - why.offsetWidth - 8))}px, ${y + why.offsetHeight + 8 > stage.clientHeight ? Math.max(8, y - why.offsetHeight - 28) : y}px)`;
  }
  stage.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || held.size) return;
    const link = (event.target as Element).closest<SVGGElement>("[data-link]");
    if (link) tell(link, event);
    else if (!why.hidden) {
      why.hidden = true;
      for (const other of links) other.removeAttribute("data-touched");
    }
  }, { signal });
  stage.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch") why.hidden = true;
  }, { signal });

  // ---- Moving it: a drag, two fingers, the wheel with Ctrl (alone it scrolls the page) ----
  const held = new Map<number, { x: number; y: number }>();
  let dragged = false, start = { x: 0, y: 0 };
  const middle = () => {
    const all = [...held.values()], box = stage.getBoundingClientRect();
    return { x: all.reduce((sum, { x }) => sum + x, 0) / all.length - box.left, y: all.reduce((sum, { y }) => sum + y, 0) / all.length - box.top, wide: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 };
  };
  ground.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || held.size > 1) return;
    if (!held.size) {
      dragged = false;
      start = { x: event.clientX, y: event.clientY };
    }
    held.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }, { signal });
  ground.addEventListener("pointermove", (event) => {
    const finger = held.get(event.pointerId);
    if (!finger) return;
    if (!dragged) {
      if (held.size < 2 && Math.hypot(event.clientX - start.x, event.clientY - start.y) < SLOP) return;
      dragged = true;
      stage.toggleAttribute("data-held", true);
      why.hidden = true;
    }
    if (!ground.hasPointerCapture(event.pointerId)) ground.setPointerCapture(event.pointerId);
    const before = middle();
    Object.assign(finger, { x: event.clientX, y: event.clientY });
    const now = middle(), closer = before.wide ? zoom(view, now.wide / before.wide, before, world, size()) : view;
    whole = false;
    look(within({ k: closer.k, x: closer.x + now.x - before.x, y: closer.y + now.y - before.y }, world, size()), 0);
  }, { signal });
  const drop = ({ pointerId }: PointerEvent) => {
    held.delete(pointerId);
    if (!held.size) stage.removeAttribute("data-held");
  };
  // (Also outside: a press that never became a drag is not captured.)
  window.addEventListener("pointerup", drop, { signal });
  window.addEventListener("pointercancel", drop, { signal });
  stage.addEventListener("pointerdown", (event) => {
    // A new press anywhere else on the stage is not the end of a drag.
    if (!ground.contains(event.target as Node)) dragged = false;
  }, { signal, capture: true });
  ground.addEventListener("wheel", (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    event.stopPropagation();
    const box = stage.getBoundingClientRect();
    zoomBy(Math.exp(-Math.max(-60, Math.min(60, event.deltaY)) * 0.006), { x: event.clientX - box.left, y: event.clientY - box.top }, 0);
  }, { signal, passive: false });

  root.addEventListener(FILTERED, () => {
    const out = new Set(nodes.filter(({ element }) => "out" in element.dataset).map(({ id }) => id)), left = nodes.filter(({ id }) => !out.has(id));
    for (const link of links) link.toggleAttribute("data-out", out.has(link.dataset.link!) || out.has(link.dataset.to!));
    if (map.hidden) return;
    if (chosen && out.has(chosen)) {
      if (sphere.shown) closeWords(null);
      else choose(null);
    }
    draw();
    if (left.length === 1 && !sphere.shown) bring(left[0].id);
  }, { signal });

  // ---- One view or the other ----
  function show(which: Kept["view"], pressed = false): void {
    const other = which !== shown;
    change.finish();
    shown = which;
    for (const button of every("[data-view]")) button.setAttribute("aria-pressed", String(button.dataset.view === which));
    const place = () => {
      (which === "map" ? map : list).hidden = false;
      if (which === "map" && !inside) choose(chosen);
      measure();
      remember();
    };
    if (pressed && other && !calm()) change.start(which, place);
    else {
      place();
      (which === "map" ? list : map).hidden = true;
    }
    if (pressed && which === "map" && !inside) settle();
  }

  const sizes = new ResizeObserver(measure);
  sizes.observe(stage);
  const words = new MutationObserver(measure);
  words.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  void document.fonts?.ready.then(() => !signal.aborted && measure());

  if (kept.lesson && nodeOf.has(kept.lesson)) chosen = kept.lesson;
  if (kept.view === "map") {
    show("map");
    // Back from where a word is explained: its sphere, with that word in front.
    if (chosen && kept.inside && root.querySelector(`[data-words="${CSS.escape(chosen)}"]`)) {
      openWords(chosen, true);
      if (kept.word?.startsWith(`${chosen}/`)) {
        read(kept.word);
        sphere.show(kept.word, true);
      }
    }
    if (chosen) settle(true);
  }
  forgetPoint();
  open = true;

  return {
    root,
    destroy() {
      change.finish();
      sizes.disconnect();
      words.disconnect();
      gsap.killTweensOf(view);
      lifecycle.abort();
    },
  };
}
