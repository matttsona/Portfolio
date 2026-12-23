// src/contents/manifest/registry.ts
// One place that describes every manifest: its titles and one line per language, its accent colour and its data.
import type { Locale, ManifestId } from "../manifest.config";
import type { ManifestData } from "./types";
import { data as ai } from "./ai";
import { data as wetware } from "./wetware";

export interface ManifestDef {
  id: ManifestId;
  accent: string; // CSS colour, set as --accent on the page
  text: Record<
    Locale,
    {
      title: string; // the manifesto's name: story tag, reading title, harbour label
      line: string; // the one line on the story page, beside "Leggi"
    }
  >;
}

export const MANIFESTS: Record<ManifestId, ManifestDef> = {
  ai: {
    id: "ai",
    accent: "var(--manifest)",
    text: {
      en: {
        title: "AI Manifesto",
        line: "The limit is the measure.",
      },
      it: {
        title: "Manifesto sull'AI",
        line: "Il limite è la misura.",
      },
    },
  },
  wetware: {
    id: "wetware",
    accent: "var(--wetware)",
    text: {
      en: {
        title: "Wetware Manifesto",
        line: "If it can feel, it counts.",
      },
      it: {
        title: "Manifesto sul Wetware",
        line: "Se può sentire, conta.",
      },
    },
  },
};

export const DATA: Record<ManifestId, ManifestData> = { ai, wetware };