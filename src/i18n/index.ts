import * as common from "./common";
import * as home from "./pages/home";
import * as about from "./pages/about";
import * as notFound from "./pages/not-found";
import * as manifest from "./pages/manifest";
import * as learnKit from "./pages/learn-kit";

export const defaultLocale = "it";
export type Locale = "it" | "en";
const italian = { ...common.it, ...home.it, ...about.it, ...notFound.it, ...manifest.it, ...learnKit.it };
export type MessageKey = keyof typeof italian;
export const messages: Record<Locale, Record<MessageKey, string>> = {
  it: italian,
  en: { ...common.en, ...home.en, ...about.en, ...notFound.en, ...manifest.en, ...learnKit.en },
};

export function t(key: MessageKey, locale: Locale = defaultLocale): string {
  return messages[locale][key];
}

export function isMessageKey(key: string): key is MessageKey {
  return Object.hasOwn(italian, key);
}

export const translatedAttributes = ["aria-label", "title", "content", "alt", "placeholder"] as const;

/** Typed Astro bindings, with Italian HTML fallbacks for translated attributes. */
export function localize(key: MessageKey, attribute?: typeof translatedAttributes[number]) {
  return attribute
    ? { [`data-i18n-${attribute}`]: key, [attribute]: t(key) }
    : { "data-i18n": key };
}
