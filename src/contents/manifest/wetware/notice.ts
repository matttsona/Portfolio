// src/contents/manifest/wetware/notice.ts
// The epistemic note, shown right after the hero.
import type { Locale } from "../../manifest.config";
import type { Notice } from "../types";

export const notice: Record<Locale, Notice> = {
  en: {
    label: "Epistemic note",
    title: "How to read this manifesto",
    paragraphs: [
      "Part I sets out principles, limits and rules. Part II describes the theories of mind, consciousness and computation that are used to think about living computers: integrated information, perturbational complexity, brain rhythms, active inference, reward prediction, dynamical systems and quantum approaches.",
      "These models are among the best theoretical frameworks available today. None of them is proven. Some are strongly contested, and none can tell us for certain whether a given piece of living tissue can feel.",
      "That is why the limits in Part I do not depend on any single theory. They are built to hold while the answer is unknown, and to change when the evidence does.",
    ],
  },
  it: {
    label: "Nota epistemica",
    title: "Come leggere questo manifesto",
    paragraphs: [
      "La Parte I fissa principi, limiti e regole. La Parte II descrive le teorie della mente, della coscienza e del calcolo che si usano per pensare ai computer viventi: informazione integrata, complessità perturbativa, ritmi cerebrali, inferenza attiva, previsione della ricompensa, sistemi dinamici e approcci quantistici.",
      "Questi modelli sono tra i migliori quadri teorici oggi disponibili. Nessuno è dimostrato. Alcuni sono fortemente contestati e nessuno può dirci con certezza se un dato tessuto vivente possa provare qualcosa.",
      "Per questo i limiti della Parte I non dipendono da una singola teoria. Sono costruiti per reggere finché la risposta è ignota e per cambiare quando cambiano le prove.",
    ],
  },
};