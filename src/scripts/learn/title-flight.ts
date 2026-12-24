// The title of a lesson on its way between its row in the index and the head of its own page (learn/course-passage.ts).
// It is one title: the page's own is out of sight for as long as this one is on the layer. It leaves from where the
// words of the one stand and comes to rest on the words of the other, each at its own size, however the lines break.
//
// Each word goes by itself, in two weights one over the other: its old one fades as the new one comes. Before the new
// page is there nobody knows where its title is: until then this one leans that way, further and further but slower and
// slower, so that it never stands still; and then it goes, with the speed it has. (A spring, solved exactly: no time to
// be fixed beforehand, and no jump when the goal changes.)
import type { Traveller } from "../manifest/passage-paper";
import { clamp01, scrollerNow } from "../manifest/passage-stage";

/** How much of the way it leans before the new page is there: at once, and as the wait goes on (in so many seconds). */
const LEAN = 0.24, MOST = 0.75, PATIENT = 1.6;
/** px: nearer than this it has arrived. */
const NEAR = 0.3;
/** px: from here on what it goes over may show, it is past it by the time that can be read. */
const PAST = 48;
/** Its place on the new page may move while it goes there (a font): it follows, this many times at most. */
const FOLLOWS = 3;
/** Seconds: it fades where its place is out of sight. */
const FADE = 0.12;

interface Place {
  x: number;
  y: number;
  width: number;
  /** The letters' size, px. */
  size: number;
}
/** A word's letters in one weight, laid out at their own size at the layer's corner. */
interface Letters {
  element: HTMLElement;
  at: Place;
}

/** The one of its two languages on screen. */
const shownIn = (title: Element) => [...title.querySelectorAll<HTMLElement>("[data-locale]")].find((el) => el.getClientRects().length > 0) ?? null;

/** The title with this lesson's name on the page on screen. (The index has two, in the list and beside the map: the one shown.) */
export function titleOfLesson(id: string): HTMLElement | null {
  const all = [...document.querySelectorAll<HTMLElement>(`[data-lesson-title="${CSS.escape(id)}"]`)];
  return all.find(shownIn) ?? all[0] ?? null;
}

/** All of it is on screen. */
export function isInView(title: Element | null): title is Element {
  const box = title && shownIn(title)?.getBoundingClientRect(), view = scrollerNow()?.getBoundingClientRect();
  return !!box && !!view && box.top >= view.top && box.bottom <= Math.min(view.bottom, innerHeight);
}

/** Its words and where each stands (parts of one, where a line may break inside it). Null: one is broken in some other way. */
function wordsOf(text: HTMLElement): { word: string; place: Place }[] | null {
  const words: { word: string; place: Place }[] = [], size = parseFloat(getComputedStyle(text).fontSize);
  const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const { 0: word, index } of node.textContent!.matchAll(/[^\s-]+-*|-+/g)) {
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const [box, more] = range.getClientRects();
      if (!box || more) return null;
      words.push({ word, place: { x: box.left, y: box.top, width: box.width, size } });
    }
  }
  return words.length ? words : null;
}

const mix = (a: number, b: number, p: number) => a + (b - a) * p;
/** The first half of a change done early, or late: words that go to other lines pass one another without touching. */
const early = (p: number) => 1 - (1 - p) ** 2.5, late = (p: number) => p * p;
/** How far down a word is from the first, in heights of a letter. */
const down = (words: readonly Place[], i: number) => (words[i].y - words[0].y) / words[i].size;
const sameLine = (words: readonly Place[], i: number, j: number) => Math.abs(down(words, i) - down(words, j)) < 0.5;

export class TitleFlight implements Traveller {
  readonly element = document.createElement("div");
  landed = false;
  private readonly words: string[];
  private from: Place[];
  private to: Place[];
  private readonly old: Letters[];
  private fresh: Letters[] = [];
  /** Of the way from `from` to `to`: how far, how fast, and how far it is to go. */
  private way = 0;
  private speed = 0;
  private aim = LEAN;
  private waited = 0;
  private follows = 0;
  /** The words that stay side by side, from line to line, go together: for each, the first of them. */
  private leads: number[];
  /** What sets them apart, down and across: which comes first. More lines, and they part before they move over; fewer, the reverse. */
  private down = (p: number) => p;
  private across = (p: number) => p;
  private fading = 0;
  /** The page's own titles out of sight. */
  private readonly away: HTMLElement[] = [];
  private text: HTMLElement | null = null;

  /** Null where the title cannot be taken up word by word. `lean`: where it may be going, the corner and the size of its letters. */
  static of(title: Element, id: string, quick: number, lean: (now: Place) => { x: number; y: number; size: number }): TitleFlight | null {
    const text = shownIn(title), words = text && wordsOf(text);
    return words ? new TitleFlight(text, words, id, quick, lean) : null;
  }

  /** `quick`, 1/s: how quick the spring is. It is there, to the eye, in about ten times its inverse. */
  private constructor(text: HTMLElement, words: { word: string; place: Place }[], private readonly id: string, private readonly quick: number, lean: (now: Place) => { x: number; y: number; size: number }) {
    this.element.className = "passage__title";
    this.element.dataset.waiting = "";
    this.words = words.map(({ word }) => word);
    this.from = words.map(({ place }) => place);
    const [first] = this.from, goal = lean(first), scale = goal.size / first.size;
    this.to = this.from.map(({ x, y, width }) => ({ x: goal.x + (x - first.x) * scale, y: goal.y + (y - first.y) * scale, width: width * scale, size: goal.size }));
    this.leads = this.from.map(() => 0);
    this.old = this.lettersLike(text);
    this.hide(text);
  }

  /** Its top, or that of its place if higher: neither ahead of it nor behind it is there text to go over. */
  get clear(): number {
    if (this.landed || this.fading || this.farthest() * (1 - this.way) < PAST) return Infinity;
    return Math.min(this.at(0).y, this.to[0].y);
  }

  tick(seconds: number): void {
    if (this.landed) return;
    if (this.fading) {
      this.fading = Math.max(0, this.fading - seconds);
      this.element.style.opacity = String(this.fading / FADE);
      if (!this.fading) this.landed = true;
      return;
    }
    if (this.aim < 1) this.aim = LEAN + (MOST - LEAN) * (1 - Math.exp(-(this.waited += seconds) / PATIENT));
    const off = this.way - this.aim, push = this.speed + this.quick * off, left = Math.exp(-this.quick * seconds);
    this.way = this.aim + (off + push * seconds) * left;
    this.speed = (this.speed - push * this.quick * seconds) * left;
    if (this.aim === 1 && this.farthest() * (1 - this.way) < NEAR) return this.arrive();
    this.draw();
  }

  /** The page to come has the same title: out of sight there from its first frame, before anybody knows where it is. */
  awaitIn(next: Document): void {
    for (const text of next.querySelectorAll<HTMLElement>(`[data-lesson-title="${CSS.escape(this.id)}"] [data-locale]`)) this.hide(text);
  }

  land(): void {
    this.release();
    const title = titleOfLesson(this.id), text = title && shownIn(title), words = text && isInView(title) ? wordsOf(text) : null;
    if (!words || words.length !== this.words.length || words.some(({ word }, i) => word !== this.words[i])) {
      this.fading = FADE;
      return;
    }
    this.text = text!;
    this.hide(text!);
    this.fresh = this.lettersLike(text!);
    this.head(words.map(({ place }) => place));
    this.draw();
  }

  release(): void {
    for (const text of this.away.splice(0)) text.removeAttribute("data-in-flight");
  }

  /** From where it is, at the speed it has. */
  private head(to: Place[]): void {
    const now = this.from.map((_, i) => this.at(i)), before = this.reach(this.from, this.to);
    this.speed = Math.min(this.quick / 2, (this.speed * before) / Math.max(1, this.reach(now, to)));
    const last = to.length - 1, more = down(to, last) - down(now, last);
    [this.down, this.across] = more > 0 ? [early, late] : [late, early];
    this.leads = [];
    to.forEach((_, i) => this.leads.push(i && sameLine(now, i, i - 1) && sameLine(to, i, i - 1) ? this.leads[i - 1] : i));
    this.from = now;
    this.to = to;
    this.way = 0;
    this.aim = 1;
    delete this.element.dataset.waiting;
  }

  private arrive(): void {
    const words = wordsOf(this.text!);
    if (words && this.follows < FOLLOWS && words.some(({ place }, i) => Math.hypot(place.x - this.to[i].x, place.y - this.to[i].y) > 0.5)) {
      this.follows++;
      this.head(words.map(({ place }) => place));
      return;
    }
    this.way = 1;
    this.landed = true;
    // From here on it is the page's own.
    this.element.remove();
    this.release();
  }

  private hide(text: HTMLElement): void {
    text.setAttribute("data-in-flight", "");
    this.away.push(text);
  }

  private reach = (from: Place[], to: Place[]) => Math.hypot(to[0].x - from[0].x, to[0].y - from[0].y);
  /** The longest way any word has to go, px. */
  private farthest = () => Math.max(...this.from.map((a, i) => Math.max(Math.hypot(this.to[i].x - a.x, this.to[i].y - a.y), Math.abs(this.to[i].width - a.width))));

  /** Where a word is now: along the way of the title's first, its lead's distance from that, and its own from its lead. */
  private at(i: number): Place {
    const p = this.way, k = this.leads[i], [a, b] = [this.from[i], this.to[i]], [al, bl] = [this.from[k], this.to[k]], [a0] = this.from, [b0] = this.to;
    const x = mix(a0.x, b0.x, p) + mix(al.x - a0.x, bl.x - b0.x, this.across(p)) + mix(a.x - al.x, b.x - bl.x, p);
    const y = mix(a0.y, b0.y, p) + mix(al.y - a0.y, bl.y - b0.y, this.down(p)) + mix(a.y - al.y, b.y - bl.y, p);
    return { x, y, width: mix(a.width, b.width, p), size: mix(a.size, b.size, p) };
  }

  /** All the words in a title's own type. (Measured once in the document: `element` has to be there by the first draw.) */
  private lettersLike(text: HTMLElement): Letters[] {
    const { fontSize, fontWeight, letterSpacing } = getComputedStyle(text);
    const size = parseFloat(fontSize);
    const all = this.words.map((word) => {
      const element = document.createElement("span");
      element.textContent = word;
      Object.assign(element.style, { fontSize, fontWeight, letterSpacing });
      return { element, at: { x: 0, y: 0, width: 0, size } };
    });
    this.element.append(...all.map(({ element }) => element));
    return all;
  }

  private draw(): void {
    // (On the layer by now: where the letters lie in their own boxes, read before anything is moved.)
    for (const letters of [this.old, this.fresh]) {
      if (!letters.length || letters[0].at.width) continue;
      const range = document.createRange(), corner = this.element.getBoundingClientRect();
      for (const { element, at } of letters) {
        range.selectNodeContents(element);
        const box = range.getBoundingClientRect();
        Object.assign(at, { x: box.left - corner.left, y: box.top - corner.top, width: box.width });
      }
    }
    const changing = this.fresh.length ? this.way : 0;
    this.words.forEach((_, i) => {
      const { x, y, width, size } = this.at(i);
      for (const [letters, there] of [[this.old[i], clamp01((1 - changing) * 2)], [this.fresh[i], clamp01(changing * 2)]] as const) {
        if (!letters) continue;
        const { element, at } = letters, across = width / at.width, down = size / at.size;
        element.style.transform = `translate(${x - at.x * across}px, ${y - at.y * down}px) scale(${across}, ${down})`;
        element.style.opacity = String(there);
      }
    });
  }
}
