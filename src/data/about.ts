import type { MessageKey } from "../i18n";

/** One line of the About ledger: a statement and, optionally, its context. */
export interface AboutItem {
  title: MessageKey;
  detail?: MessageKey;
}

export interface AboutSection {
  label: MessageKey;
  items: readonly AboutItem[];
}

/**
 * Structure of the About ledger. Texts live in src/i18n/pages/about.ts;
 * adding a row means one entry here and its two translations there.
 */
export const aboutSections: readonly AboutSection[] = [
  {
    label: "about.education",
    items: [
      { title: "about.education.msc", detail: "about.education.msc.detail" },
      { title: "about.education.bsc", detail: "about.education.bsc.detail" },
      { title: "about.education.diploma", detail: "about.education.diploma.detail" },
    ],
  },
  {
    label: "about.abroad",
    items: [
      { title: "about.abroad.erasmus", detail: "about.abroad.erasmus.detail" },
      { title: "about.abroad.london", detail: "about.abroad.london.detail" },
    ],
  },
  {
    label: "about.skills",
    items: [
      { title: "about.skills.programming", detail: "about.skills.programming.detail" },
      { title: "about.skills.ai", detail: "about.skills.ai.detail" },
      { title: "about.skills.data", detail: "about.skills.data.detail" },
      { title: "about.skills.systems", detail: "about.skills.systems.detail" },
    ],
  },
  {
    label: "about.work",
    items: [
      { title: "about.work.support", detail: "about.work.support.detail" },
      { title: "about.work.print", detail: "about.work.print.detail" },
      { title: "about.work.other", detail: "about.work.other.detail" },
    ],
  },
  { label: "about.languages", items: [{ title: "about.languages.list" }] },
  { label: "about.interests", items: [{ title: "about.interests.list" }] },
];
