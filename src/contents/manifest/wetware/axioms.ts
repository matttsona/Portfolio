// src/contents/manifest/wetware/axioms.ts
// The ten pillars of the wetware manifest.
import type { Axiom } from "../types";

export const axioms: Axiom[] = [
  {
    id: "dignity",
    order: 1,
    title: { en: "Dignity", it: "Dignità" },
    text: {
      en: "Living human tissue is not raw material. It comes from a person, and that person's rights do not end at the donation.",
      it: "Il tessuto umano vivente non è materia prima. Viene da una persona, e i diritti di quella persona non finiscono con la donazione.",
    },
  },
  {
    id: "consent",
    order: 2,
    title: { en: "Consent", it: "Consenso" },
    text: {
      en: "Tissue is used only with informed, specific and revocable consent that names computing, commercial and future uses.",
      it: "Il tessuto si usa solo con un consenso informato, specifico e revocabile che nomini gli usi di calcolo, commerciali e futuri.",
    },
  },
  {
    id: "doubt",
    order: 3,
    title: { en: "Doubt", it: "Dubbio" },
    text: {
      en: "Where we cannot rule out that a system can feel, the caution we owe it grows with the possibility.",
      it: "Dove non possiamo escludere che un sistema possa provare qualcosa, la cautela che gli dobbiamo cresce con la possibilità.",
    },
  },
  {
    id: "evidence",
    order: 4,
    title: { en: "Evidence", it: "Prove" },
    text: {
      en: "Nobody may sell, or deny, sentience or consciousness without evidence, and these words must carry their precise meaning.",
      it: "Nessuno può vendere, o negare, senzienza o coscienza senza prove, e queste parole devono avere il loro significato preciso.",
    },
  },
  {
    id: "limits",
    order: 5,
    title: { en: "Limits", it: "Limiti" },
    text: {
      en: "The size, complexity, lifespan and embodiment of living systems are capped by what can be responsibly assessed.",
      it: "Dimensione, complessità, durata di vita e incarnazione fisica dei sistemi viventi sono limitate da ciò che si può valutare con responsabilità.",
    },
  },
  {
    id: "endings",
    order: 6,
    title: { en: "Endings", it: "Fine" },
    text: {
      en: "No living system is ended, replaced or discarded without a rule, a reason and care. The off switch is a moral act.",
      it: "Nessun sistema vivente viene spento, sostituito o scartato senza una regola, un motivo e cura. Il tasto di spegnimento è un atto morale.",
    },
  },
  {
    id: "respect",
    order: 7,
    title: { en: "Respect", it: "Rispetto" },
    text: {
      en: "Life used as an instrument keeps a claim to respect, and is never created only to be consumed.",
      it: "La vita usata come strumento conserva un diritto al rispetto e non viene mai creata solo per essere consumata.",
    },
  },
  {
    id: "openness",
    order: 8,
    title: { en: "Openness", it: "Trasparenza" },
    text: {
      en: "Facilities, sources, protocols, incidents and welfare data, including those of remote services, are open to independent audit.",
      it: "Strutture, fonti, protocolli, incidenti e dati sul benessere, compresi quelli dei servizi in remoto, sono aperti a verifiche indipendenti.",
    },
  },
  {
    id: "safety",
    order: 9,
    title: { en: "Safety", it: "Sicurezza" },
    text: {
      en: "No help to harm: no militarisation, controlled access, and benefits that are shared.",
      it: "Nessun aiuto a fare danno: niente militarizzazione, accesso controllato e benefici condivisi.",
    },
  },
  {
    id: "humility",
    order: 10,
    title: { en: "Humility", it: "Umiltà" },
    text: {
      en: "Our best theories of mind are not proven. We act with caution and not with certainty, and we revise the rules as the evidence changes.",
      it: "Le nostre migliori teorie della mente non sono dimostrate. Agiamo con cautela e non con certezza, e rivediamo le regole al mutare delle prove.",
    },
  },
];