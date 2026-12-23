// src/contents/manifest/types.ts
// Shared types for every manifest (ai, wetware, ...).
import type { Locale } from "../manifest.config";

/** Text with English required and the other languages optional. */
export interface Localized {
  en: string;
  it?: string;
}

export interface Axiom {
  id: string;
  order: number;
  title: Localized;
  text: Localized;
}

export interface Reference {
  id: string;
  group: string; // key of groupLabels
  year: number;
  org: string;
  title: Record<Locale, string>;
  note: Record<Locale, string>;
  url: string;
  doi?: string;
  cited: string[]; // chapter keys of the SAME manifest
}

export interface AboutText {
  lead: string;
  paragraphs: { title: string; text: string }[];
  facts: { label: string; value: string }[];
  cite: string;
}

/** A short note shown right after the hero (e.g. the epistemic note of the wetware manifest). */
export interface Notice {
  label: string;
  title: string;
  paragraphs: string[];
}

/** A numbered range of chapters grouped under one heading. */
export interface ManifestPart {
  from: number;
  to: number;
  label: Record<Locale, string>;
}

/** Everything a manifest needs besides its MDX chapters. */
export interface ManifestData {
  chapters: readonly string[]; // canonical order = chapter numbering
  axioms: Axiom[];
  references: Reference[];
  referenceGroups: string[]; // order in which groups are shown
  groupLabels: Record<string, Record<Locale, string>>;
  referencesChecked: string; // ISO date of the last link check
  about: Record<Locale, AboutText>;
  notice?: Record<Locale, Notice>;
  parts?: ManifestPart[];
}