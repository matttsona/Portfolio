// JavaScript-compatible TypeScript, embedded from this source via ?raw.
// Keep import-free: the saved theme must apply before the first paint.
(() => {
  let theme = "dark";
  let language = "it";
  try {
    theme = localStorage.getItem("portfolio-theme") === "light" ? "light" : "dark";
    language = localStorage.getItem("portfolio-language") === "en" ? "en" : "it";
  } catch {
    // Static dark / Italian defaults work with storage disabled.
  }
  document.documentElement.dataset.theme = theme;
  document.documentElement.lang = language;
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    "content", theme === "dark" ? "#171717" : "#f2efe7",
  );
})();
