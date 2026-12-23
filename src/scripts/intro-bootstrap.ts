// JavaScript-compatible TypeScript, embedded in <head> from this source via ?raw. Keep import-free: it
// decides before the first paint whether this load opens with the intro (intro.ts, intro.css).
// Once per browser session, on the first document it loads; never on a page whose script tag says
// data-no-intro (/404), nor under reduced motion. Those still count as the session's first load.
(() => {
  const key = "portfolio-intro";
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "seen");
  } catch {
    return; // Nothing to remember it with: it would play on every load.
  }
  if (document.currentScript?.hasAttribute("data-no-intro")) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.dataset.intro = "waiting";
  // Any input skips it while it waits, before intro.ts is there to listen too (which hears the same event and
  // tidies up). Once it plays, intro.ts alone answers: it thins the cover out.
  const types = ["click", "keydown", "wheel", "touchmove"];
  const skip = () => {
    if (document.documentElement.dataset.intro === "waiting") delete document.documentElement.dataset.intro;
    for (const type of types) removeEventListener(type, skip, true);
  };
  for (const type of types) addEventListener(type, skip, { capture: true, passive: true });
})();
