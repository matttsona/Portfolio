// scripts/check-wetware-references.mjs
// Node-only structural check (no browser, no server). Run: npm run check:refs
// `cited` arrays are curated by hand: a chapter is listed only if it relies on the source.
// This script does NOT check that judgement. It checks structure only:
//   1. reference ids are unique;
//   2. every `cited` key is a valid chapter key;
//   3. no `cited` array is empty, except the ids in ORPHANS (owner decides);
//   4. no duplicate key inside one `cited` array.
// Optional: pass a path to another references.ts (used to prove the check can fail).
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "src", "contents", "manifest", "wetware");
const refsPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, "references.ts");
const { references } = await import(pathToFileURL(refsPath).href);
const { chapters } = await import(pathToFileURL(path.join(root, "chapters.ts")).href);

// Genuine orphans: no chapter relies on them. Left for the owner to keep or remove.
const ORPHANS = new Set(["hartung-elsi-2024", "moore-bioethics-today"]);

const errors = [];
const seen = new Set();
for (const r of references) {
  if (seen.has(r.id)) errors.push(`duplicate reference id: ${r.id}`);
  seen.add(r.id);
  const keys = new Set();
  for (const k of r.cited) {
    if (!chapters.includes(k)) errors.push(`${r.id}: cited key "${k}" is not a chapter key`);
    if (keys.has(k)) errors.push(`${r.id}: duplicate cited key "${k}"`);
    keys.add(k);
  }
  if (r.cited.length === 0 && !ORPHANS.has(r.id)) errors.push(`${r.id}: empty cited array (not in ORPHANS)`);
  if (r.cited.length > 0 && ORPHANS.has(r.id)) errors.push(`${r.id}: listed in ORPHANS but has cited keys`);
}
for (const id of ORPHANS) if (!seen.has(id)) errors.push(`ORPHANS lists unknown id: ${id}`);

if (errors.length) {
  for (const e of errors) console.error("FAIL:", e);
  console.error(`${errors.length} problem(s) in ${references.length} references.`);
  process.exit(1);
}
console.log(`OK: ${references.length} references, ${chapters.length} chapters, ids unique, cited keys valid and non-empty (orphans allowed: ${[...ORPHANS].join(", ")}).`);
