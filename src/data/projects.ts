// What the home harbour links to, and where each lives in it: a manifesto in a star of the sky, a project
// in a house of the town, an experiment in a boat of the harbour. Slots are the world's own ids
// (scripts/hub/harbour/world.ts: STARS, LOTS, MOORINGS); the order here is the links' Tab order.
import { MANIFESTS } from "../contents/manifest/registry";
import type { Locale } from "../i18n";
import { learn } from "../i18n/pages/learn";

export type ProjectKind = "manifest" | "project" | "experiment";

export interface ProjectEntry {
  id: string;
  kind: ProjectKind;
  href: string;
  title: Record<Locale, string>;
  /** A star's, a lot's or a mooring's id in the world. */
  slot: string;
  /** CSS colour of its light: a manifesto's accent. (A house's is the lamps' amber, HarbourHub.astro.) */
  accent?: string;
}

const manifesto = (id: keyof typeof MANIFESTS, slot: string): ProjectEntry => ({
  id,
  kind: "manifest",
  href: `/manifest/${id}`,
  title: { it: MANIFESTS[id].text.it.title, en: MANIFESTS[id].text.en.title },
  slot,
  accent: MANIFESTS[id].accent,
});

export const PROJECTS: ProjectEntry[] = [
  manifesto("ai", "ai"),
  manifesto("wetware", "wetware"),
  // The course, in the bell tower: the highest house, clear of the others. It shows only while there is a lesson to read (HarbourHub.astro).
  { id: "learn", kind: "project", href: "/learn/ai", title: learn("name"), slot: "borgo-2" },
];
