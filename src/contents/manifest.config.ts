// src/contents/manifest.config.ts
// Languages and the list of manifests. Chapter lists live next to each manifest
// (src/contents/manifest/<id>/chapters.ts).

export const LOCALES = ["en", "it"] as const;
export type Locale = (typeof LOCALES)[number];

// Ids are used in URLs (/manifest/ai) and as folder names.
export const MANIFEST_IDS = ["ai", "wetware"] as const;
export type ManifestId = (typeof MANIFEST_IDS)[number];