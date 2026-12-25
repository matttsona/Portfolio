// The index as a path to follow: one course after the other, one lesson after the other, along a single road
// (CoursePath.astro has the stops). Where the reader has been the road is full, in the ink of the course; ahead it is
// only dithered. It is laid under the stops wherever they stand, and seen on its way the first time the path comes in.
import { gsap } from "gsap";
import type { PageFeature } from "../../page-features";
import { keepScroll } from "../../scroll-memory";
import { glideTo } from "../../smooth-scroll";
import { loadProgress, loadSolved, stateOf } from "../progress-store";
import { stretch, type Stop } from "./road";

const NS = "http://www.w3.org/2000/svg";
/** px: how far from the edge of its column the road turns. */
const EDGE = 9;
/** Seconds: the road walked so far comes in, a stretch at a time, and all of it in no more than this. */
const STEP = 0.12, WALK = 1.3;

export function mountCoursePath(root: HTMLElement): PageFeature {
  const path = root.querySelector<HTMLElement>("[data-path]")!, ground = path.querySelector<HTMLElement>("[data-road]")!, lines = path.querySelector<SVGGElement>("[data-road-lines]")!;
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), progress = loadProgress(), solved = loadSolved();

  // ---- Where the reader is ----
  const stops = [...path.querySelectorAll<HTMLElement>("[data-spot]")].map((element) => {
    const { spot, version, ink } = element.dataset, leg = element.closest<HTMLElement>("[data-leg]")!, gate = "gate" in element.dataset;
    const state = version ? stateOf(progress, solved, spot!, Number(version)) : null, done = state === "seen" || state === "completed";
    if (state) {
      element.dataset.state = state;
      for (const word of element.querySelectorAll<HTMLElement>("[data-word]")) word.hidden = word.dataset.word !== state;
    }
    return { element, leg, gate, state, done, ink: ink!, mark: element.querySelector<SVGElement>(".course-mark")! };
  });
  const lessons = stops.filter(({ gate, state }) => !gate && state), next = lessons.find(({ done }) => !done);
  for (const count of path.querySelectorAll<HTMLElement>("[data-walked-of]")) {
    const mine = lessons.filter(({ leg }) => leg === count.closest("[data-leg]"));
    count.textContent = `${mine.filter(({ done }) => done).length}/${mine.length}`;
  }
  if (next) {
    const flag = path.querySelector<HTMLElement>("[data-flag]")!, begun = next.state === "started" || lessons.some(({ done }) => done);
    for (const word of flag.querySelectorAll<HTMLElement>("[data-flag-of]")) word.hidden = word.dataset.flagOf !== (begun ? "on" : "start");
    next.element.setAttribute("aria-current", "step");
    next.element.append(flag);
    flag.hidden = false;
  }

  // ---- The road ----
  const roads = stops.slice(1).map(({ done, gate, ink }, i) => {
    // (The way to a course is walked once its first lesson is.)
    const walked = done || (gate && stops[i + 2]?.done), ahead = document.createElementNS(NS, "path"), full = walked ? document.createElementNS(NS, "path") : null;
    ahead.setAttribute("class", "ahead");
    full?.setAttribute("class", "walked");
    full?.setAttribute("pathLength", "1");
    full?.style.setProperty("stroke", `var(--course-${ink})`);
    return { ahead, full };
  });
  lines.append(...roads.map(({ ahead }) => ahead), ...roads.flatMap(({ full }) => full ?? []));

  let width = 0;
  function lay(): void {
    const box = ground.getBoundingClientRect(), first = stops.find(({ gate }) => !gate);
    if (!box.width || !first) return;
    const side = first.element.parentElement!.getBoundingClientRect().width / 2 - EDGE;
    let row = 0, y = 0;
    const places = stops.map(({ gate, mark, leg }): Stop => {
      const at = mark.getBoundingClientRect(), place = { x: at.left + at.width / 2 - box.left, y: at.top + at.height / 2 - box.top };
      if (gate) {
        row = -1;
        y = -Infinity;
        return { ...place, row: 0, above: leg.getBoundingClientRect().top - box.top };
      }
      if (place.y > y + 1) {
        row++;
        y = place.y;
      }
      return { ...place, row };
    });
    roads.forEach(({ ahead, full }, i) => {
      const d = stretch(places[i], places[i + 1], side);
      ahead.setAttribute("d", d);
      full?.setAttribute("d", d);
    });
  }
  function walk(): void {
    const full = roads.flatMap(({ full }) => full ?? []);
    if (!full.length || calm.matches) return;
    const step = Math.min(STEP, WALK / full.length);
    gsap.fromTo(full, { strokeDasharray: "1 1", strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: step, stagger: step, delay: 0.3, ease: "none", clearProps: "strokeDasharray,strokeDashoffset" });
  }

  /** The stop is brought to the middle of the page, if it is not on screen. */
  function reach(element: HTMLElement, still: boolean): void {
    const scroller = root.closest<HTMLElement>("[data-page-scroller]");
    if (!scroller) return;
    const place = () => {
      const view = scroller.getBoundingClientRect(), box = element.getBoundingClientRect();
      return box.top >= view.top && box.bottom <= view.bottom ? scroller.scrollTop : scroller.scrollTop + box.top - view.top - (view.height - box.height) / 2;
    };
    if (still) keepScroll(scroller, () => (scroller.scrollTop = place()));
    else if (calm.matches) scroller.scrollTop = place();
    else glideTo(scroller, place(), 0.9, gsap.parseEase("power2.inOut"), () => {}, () => {});
  }

  const sizes = new ResizeObserver(() => {
    const came = !width && ground.clientWidth > 0;
    width = ground.clientWidth;
    lay();
    // (Chosen just now, not there with the page.)
    if (!came || root.dataset.changing !== "path") return;
    walk();
    if (next && lessons.some(({ done }) => done)) reach(next.element, false);
  });
  sizes.observe(ground);
  // Back from a lesson: on it.
  const left = root.querySelector<HTMLElement>("[data-from]")?.dataset.row, back = left && stops.find(({ element }) => element.dataset.spot === left);
  if (back && !path.hidden) reach(back.element, true);

  return {
    root,
    destroy() {
      sizes.disconnect();
      gsap.killTweensOf(roads.flatMap(({ full }) => full ?? []));
    },
  };
}
