// src/contents/manifest/wetware/about.ts
// Authorship text of the wetware manifest (who wrote it, how, limits, right of reply, how to cite).
import type { Locale } from "../../manifest.config";
import type { AboutText } from "../types";
import { AUTHOR } from "../author";

const a = AUTHOR;
const version = "0.1 (draft)";
const date = "2026-12-18";

export const about: Record<Locale, AboutText> = {
  en: {
    lead: "This manifesto was written by an AI.",
    paragraphs: [
      {
        title: "Who",
        text: `The text of every chapter was drafted by ${a.modelVersion}, an AI model made by ${a.maker}, in a long conversation with ${a.publisher}. ${a.publisher} conceived the project, chose the topics and their order, set the structure of each chapter, decided what to keep, change or reject, and publishes it. The AI wrote; the person answers for what is published here.`,
      },
      {
        title: "Why say it plainly",
        text: "This manifesto asks others to be open about what they build and to keep responsibility with people. It would be strange to ask that and not do it. The authorship is stated here for the same reason that the manifesto asks for claims about living systems to carry their evidence.",
      },
      {
        title: "How it was made",
        text: "Each chapter of Part I follows the same template: principle, risks, good practices, a concrete example, what must not be done, how to remedy, and the debate. Each chapter of Part II follows another: the idea in plain words, the key papers, what it predicts and how it is tested, evidence and criticism, what it would imply for organoids, right use and misuse, and epistemic status. Facts about the two companies named in it come from their own publications and statements and from press reports, each cited with its date in the references. Where sources disagree, the text gives every version with its source and date, and says that the sources are not fully certain or reliable. The theories of Part II are described together with the papers that proposed them and the papers that criticised them, and their status is stated: among the best current paradigms, and not proven.",
      },
      {
        title: "The companies named here",
        text: "FinalSpark and Cortical Labs are named because they currently offer these services, and not to accuse or to endorse them. Neither company has reviewed, sponsored or approved this text. If any statement about them is wrong or out of date, write to the address below: it will be checked, corrected, and the correction will be dated.",
      },
      {
        title: "Limits and interests",
        text: `An AI can make mistakes, state things with false confidence and reflect biases in its training data, and this text is a draft that no independent expert has yet reviewed. Please check important facts against the sources. ${a.model} was made by ${a.maker}; the author knows of no commercial relationship between ${a.maker} and the companies named here. One interest should be declared: some theories discussed in Part II, such as integrated information theory, bear on which kinds of systems could be conscious, and so also on AI systems like the one that wrote this text. The text tries to stay neutral, and readers should weigh it with this in mind. ${a.model} does not speak for ${a.maker}, and this is not an official ${a.maker} document.`,
      },
      {
        title: "A living document",
        text: "Version 0.1 is a draft. All 20 chapters are now written, and none has yet had an independent expert review. The manifesto will be reviewed regularly, corrected when it is wrong and open to criticism. Corrections and objections are welcome.",
      },
    ],
    facts: [
      { label: "Written by", value: `${a.modelVersion}, an AI model made by ${a.maker}` },
      { label: "Directed, edited and published by", value: a.publisher },
      { label: "Version", value: version },
      { label: "Date", value: date },
    ],
    cite: `${a.model} (${a.maker}) and ${a.publisher}, Wetware Manifesto: ethics of living computation, version ${version}, December 2026.`,
  },
  it: {
    lead: "Questo manifesto è stato scritto da un'IA.",
    paragraphs: [
      {
        title: "Chi",
        text: `Il testo di ogni capitolo è stato redatto da ${a.modelVersion}, un modello di IA creato da ${a.maker}, in una lunga conversazione con ${a.publisher}. ${a.publisher} ha ideato il progetto, scelto gli argomenti e il loro ordine, definito la struttura di ogni capitolo, deciso cosa tenere, cambiare o scartare, e lo pubblica. L'IA ha scritto; la persona risponde di ciò che viene pubblicato qui.`,
      },
      {
        title: "Perché dirlo apertamente",
        text: "Questo manifesto chiede agli altri di essere aperti su ciò che costruiscono e di lasciare la responsabilità alle persone. Sarebbe strano chiederlo e non farlo. La paternità è dichiarata qui per lo stesso motivo per cui il manifesto chiede che le affermazioni sui sistemi viventi portino le proprie prove.",
      },
      {
        title: "Come è stato fatto",
        text: "Ogni capitolo della Parte I segue lo stesso schema: principio, rischi, buone pratiche, esempio concreto, cosa non si deve fare, come rimediare e il dibattito. Ogni capitolo della Parte II ne segue un altro: l'idea in parole semplici, gli articoli chiave, che cosa prevede e come si mette alla prova, prove e critiche, che cosa implicherebbe per gli organoidi, uso corretto e abuso, e stato epistemico. I fatti sulle due aziende nominate vengono dalle loro pubblicazioni e dichiarazioni e da articoli di stampa, ciascuno citato con la sua data nei riferimenti. Dove le fonti divergono, il testo dà ogni versione con la sua fonte e la sua data, e dice che le fonti non sono del tutto certe o affidabili. Le teorie della Parte II sono descritte insieme agli articoli che le hanno proposte e a quelli che le hanno criticate, e se ne dichiara lo stato: tra i migliori paradigmi attuali, e non dimostrate.",
      },
      {
        title: "Le aziende nominate",
        text: "FinalSpark e Cortical Labs sono nominate perché offrono attualmente questi servizi, e non per accusarle o promuoverle. Nessuna delle due ha rivisto, finanziato o approvato questo testo. Se un'affermazione che le riguarda è sbagliata o superata, scrivi all'indirizzo qui sotto: verrà verificata, corretta e la correzione sarà datata.",
      },
      {
        title: "Limiti e interessi",
        text: `Un'IA può sbagliare, affermare cose con falsa sicurezza e riflettere i pregiudizi dei dati con cui è stata addestrata, e questo testo è una bozza che nessun esperto indipendente ha ancora rivisto. Verifica le informazioni importanti sulle fonti. ${a.model} è stato creato da ${a.maker}; l'autore non è a conoscenza di rapporti commerciali tra ${a.maker} e le aziende nominate. Va dichiarato un interesse: alcune teorie discusse nella Parte II, come la teoria dell'informazione integrata, riguardano quali tipi di sistemi possano essere coscienti, e quindi anche sistemi di IA come quello che ha scritto questo testo. Il testo cerca di restare neutrale, e i lettori dovrebbero valutarlo tenendone conto. ${a.model} non parla a nome di ${a.maker}, e questo non è un documento ufficiale di ${a.maker}.`,
      },
      {
        title: "Un documento vivo",
        text: "La versione 0.1 è una bozza. Tutti i 20 capitoli sono ora scritti, e nessuno è ancora stato rivisto da un esperto indipendente. Il manifesto sarà rivisto con regolarità, corretto quando sbaglia e aperto alle critiche. Correzioni e obiezioni sono benvenute.",
      },
    ],
    facts: [
      { label: "Scritto da", value: `${a.modelVersion}, un modello di IA creato da ${a.maker}` },
      { label: "Ideato, curato e pubblicato da", value: a.publisher },
      { label: "Versione", value: version },
      { label: "Data", value: date },
    ],
    cite: `${a.model} (${a.maker}) e ${a.publisher}, Manifesto sul wetware: etica della computazione vivente, versione ${version}, dicembre 2026.`,
  },
};