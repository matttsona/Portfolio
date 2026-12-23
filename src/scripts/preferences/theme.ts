import { t } from "@/i18n";

export type Theme = "light" | "dark";

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

export function applyTheme(target: Document, theme: Theme): void {
  target.documentElement.dataset.theme = theme;
  target.querySelector('meta[name="theme-color"]')?.setAttribute(
    "content", theme === "dark" ? "#171717" : "#f2efe7",
  );
  const button = target.querySelector("#theme-toggle");
  const key = theme === "dark" ? "common.theme.light" : "common.theme.dark";
  button?.setAttribute("aria-pressed", String(theme === "dark"));
  button?.setAttribute("data-i18n-aria-label", key);
  button?.setAttribute("aria-label", t(key, target.documentElement.lang === "en" ? "en" : "it"));
}

export function setTheme(theme: Theme): void {
  applyTheme(document, theme);
  try {
    localStorage.setItem("portfolio-theme", theme);
  } catch {
    // DOM state still survives client navigation.
  }
}
