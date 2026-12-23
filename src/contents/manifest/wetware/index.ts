// src/contents/manifest/wetware/index.ts
import type { ManifestData } from "../types";
import { chapters } from "./chapters";
import { axioms } from "./axioms";
import { references, referenceGroups, groupLabels, referencesChecked } from "./references";
import { about } from "./about";
import { notice } from "./notice";
import { parts } from "./parts";

export const data: ManifestData = {
  chapters,
  axioms,
  references,
  referenceGroups,
  groupLabels,
  referencesChecked,
  about,
  notice,
  parts,
};