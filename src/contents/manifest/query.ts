// src/contents/manifest/query.ts
// Joins the MDX collection with the canonical chapter list of each manifest.
import { getCollection, type CollectionEntry } from "astro:content";
import { LOCALES, MANIFEST_IDS, type Locale, type ManifestId } from "../manifest.config";
import { DATA } from "./registry";

export interface ChapterLocaleView {
  title: string;
  summary: string;
  entry: CollectionEntry<"chapters">;
}

export interface ChapterView {
  n: number; // position in chapters.ts, 1-based
  key: string;
  written: boolean; // an English entry exists
  part?: number;
  text: Partial<Record<Locale, ChapterLocaleView>>;
}

/** manifest and locale come from the path: <manifest>/<locale>/<file>. */
function parseId(entry: CollectionEntry<"chapters">): { manifest: ManifestId; locale: Locale } {
  const [manifest, locale] = entry.id.split("/");
  const valid =
    (MANIFEST_IDS as readonly string[]).includes(manifest) && (LOCALES as readonly string[]).includes(locale);
  if (!valid) throw new Error(`Unexpected chapter path: ${entry.filePath ?? entry.id}`);
  return { manifest: manifest as ManifestId, locale: locale as Locale };
}

export async function getChapterViews(id: ManifestId): Promise<ChapterView[]> {
  const keys: readonly string[] = DATA[id].chapters;
  const views: ChapterView[] = keys.map((key, i) => ({ n: i + 1, key, written: false, text: {} }));

  for (const entry of await getCollection("chapters")) {
    const { manifest, locale } = parseId(entry);
    if (manifest !== id) continue;
    const index = keys.indexOf(entry.data.chapter);
    if (index < 0) {
      throw new Error(`Chapter "${entry.data.chapter}" is not listed in ${id}/chapters.ts (${entry.filePath ?? entry.id})`);
    }
    const view = views[index];
    view.text[locale] = { title: entry.data.title, summary: entry.data.summary, entry };
    if (entry.data.part !== undefined && (locale === "en" || view.part === undefined)) view.part = entry.data.part;
  }

  for (const view of views) view.written = view.text.en !== undefined;
  return views;
}
