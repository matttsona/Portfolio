// The rows of the index, or the entries of the glossary and of the formula sheet, when the search or a filter changes
// them: those that stay go to their new place, those that come back appear in it. A new change takes them up where they
// are. Only what is on screen moves.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/** ms: going to a new place, and appearing. */
const GOES = 320, COMES = 260;
/** px: from farther than this a row only comes the last part of the way. */
const FAR = 160;

/** What has others in it: a course, a part of it, the words of a letter. */
const OUTER = "[data-topic], [data-course], [data-group]";

/** `blocks`: what moves, the outer ones first (a course, its parts, their rows: each goes with the one it is in). `change` hides and shows them. */
export function moveRows(blocks: readonly HTMLElement[], change: () => void): void {
  if (calm.matches || !blocks.some((block) => block.getClientRects().length)) return change();
  const topOf = (block: HTMLElement) => (block.getClientRects().length ? block.getBoundingClientRect().top : null);
  const before = blocks.map(topOf);
  // (Where they are now, on their way or not, is where they leave from.)
  for (const block of blocks) for (const motion of block.getAnimations()) if (motion.id === "row") motion.cancel();
  change();
  const after = blocks.map(topOf), moved = new Map<Element, number>();
  blocks.forEach((block, i) => {
    const [was, is] = [before[i], after[i]];
    if (is === null) return;
    const outer = block.parentElement?.closest<HTMLElement>(OUTER), carried = (outer && moved.get(outer)) ?? 0;
    const by = was === null ? 0 : Math.max(-FAR, Math.min(FAR, was - is)), own = by - carried;
    moved.set(block, by);
    if (is > innerHeight && (was === null || was > innerHeight)) return;
    if (was === null) block.animate({ opacity: [0, 1] }, { id: "row", duration: COMES, easing: "ease-out" });
    else if (Math.abs(own) > 0.5) block.animate({ transform: [`translateY(${own}px)`, "none"] }, { id: "row", duration: GOES, easing: EASE });
  });
}
