# Portfolio di Matteo Sonaglioni

Sito personale in Astro, TypeScript e Tailwind CSS. La home è un paese di mare di notte, disegnato a 1 bit su canvas: le sue stelle portano ai due manifesti, sull'AI e sul Wetware, ciascuno con una pagina di storia e una di lettura; la torre campanaria porta al corso "Capire l'AI", da quando ha una lezione da leggere. Completano il sito il pannello ABOUT, un'intro alla prima visita e la pagina 404 "Fuori rotta".

## Avvio

Eseguire i comandi dalla cartella `portfolio/`, dentro `Portfolio2/`. Node richiesto: `>=22.23.4`.

```sh
npm ci
npm run dev -- --background
```

| Comando | Scopo |
| --- | --- |
| `npm run dev -- --background` | Avvia Astro, normalmente su localhost:4321 |
| `npm run astro -- dev status` | Stato del server |
| `npm run astro -- dev logs` | Log del server |
| `npm run astro -- dev stop` | Arresta il server |
| `npm run build` | Genera il sito statico in dist/ |
| `npm run preview` | Anteprima della build |
| `npm run typecheck` | `astro sync` e `tsc --noEmit` su sorgenti e test |
| `npm run check:refs` | Controlla la struttura dei riferimenti del manifesto Wetware |
| `npm run learn:new <corso> <lezione>` | Crea la bozza di una lezione del corso |
| `npm run test:unit` | Test del corso senza browser (alcuni fanno una build vera: non insieme a `typecheck`) |
| `npm run test:e2e` | Build e Playwright/axe su Chromium e WebKit |

Al primo utilizzo dei test installare i browser con `npx playwright install chromium webkit`. La suite fa una propria build con le sonde per i test in `dist-test/`, la serve sulla porta 4322 (sulla 4323 un corso di prova) e la chiude al termine; `dist/` contiene solo la build di produzione. Report in `playwright-report/`. Non è configurato un lint.

## Routing e preferenze

- `/` redirige a **/home**; `/en` e `/en/` sono redirect di compatibilità alla stessa home.
- `/manifest/ai` e `/manifest/wetware` sono le storie, con `/read` il testo intero. `/manifest/<id>/read-<n>` porta al capitolo.
- `/learn/ai` è il sommario del corso, `/learn/ai/<corso>/<lezione>` una lezione. `/learn/ai/glossario` e `/learn/ai/formule` raccolgono parole e formule delle lezioni pubblicate e si riempiono da sole; `glossario` e `formule` non possono essere nomi di corsi. Senza lezioni visibili queste pagine non vengono generate.
- `/about` è la home con il pannello aperto; da ogni pagina ABOUT apre il pannello sul posto. `/curriculum` vi redirige.
- ClientRouter Astro gestisce i link interni e la cronologia senza ricaricare il documento; la posizione nelle pagine di lettura è tenuta dal sito nella voce di cronologia. Nuove pagine ereditano il comportamento dal layout condiviso.
- Tema iniziale **dark**, salvo preferenza salvata. Contratto unico: `html[data-theme]`, chiave `portfolio-theme`.
- Italiano iniziale, selettore IT/EN sincrono sullo stesso URL. Aggiorna testi, attributi accessibili, title e description; salva `portfolio-language`.
- `/404` e il relativo `404.html` offrono messaggio localizzato e ritorno alla home. BACK torna alla pagina precedente del sito, con /home come fallback.
- Senza JavaScript restano disponibili HTML italiano, tema dark e link nativi (sulla home, un elenco semplice, che compare anche se la scena non si può disegnare); i controlli che richiedono JS sono disabilitati.
- Se localStorage è bloccato, le preferenze restano valide durante la navigazione client; al reload tornano i default.

La build statica genera redirect HTML con meta refresh. In produzione configurare sull'hosting gli eventuali redirect HTTP e la pagina di errore `404.html`. Non sono presenti backend o pagine SEO distinte per lingua: l'inglese viene applicato dal browser.

## Architettura

| Percorso | Responsabilità |
| --- | --- |
| `src/pages/` | Rotte: home, about, 404, `manifest/[id]/` (storia, `read`, rimandi `read-[n]`), `learn/` (corso) |
| `src/layouts/Layout.astro` | Documento, metadati, ClientRouter, script, navbar, pannello ABOUT e main |
| `src/config/` | URL condivisi, profili social, contatti, indirizzo pubblico del codice. Se cambia il dominio va aggiornato anche `site` in `astro.config.mjs` |
| `src/data/projects.ts` | Che cosa la home collega, e dove sta nella scena |
| `src/data/about.ts` | Struttura delle righe di ABOUT |
| `src/contents/manifest/` | Manifesti: registro, capitoli MDX in IT/EN, riferimenti |
| `src/contents/learn/` | Il corso: lezioni, concetti, controlli, indirizzi pubblicati |
| `src/i18n/` | Traduzioni tipizzate dell'interfaccia e helper t/localize |
| `src/components/` | Navbar, About, porto (`hub/`), manifesti (`manifest/`), corso (`learn/`), icone SVG |
| `src/scripts/app.ts` | Lifecycle client: preferenze al cambio pagina, focus, history |
| `src/scripts/page-features.ts` | Comportamenti di pagina: montati dopo lo swap, distrutti prima del successivo |
| `src/scripts/navigation*.ts` | Navbar, transizione di BACK, ancore interne |
| `src/scripts/about-panel.ts` | Pannello ABOUT e la sua cronologia |
| `src/scripts/hub/harbour/` | La scena della home |
| `src/scripts/intro.ts`, `intro/` | Intro della prima visita |
| `src/scripts/adrift/` | La scena di /404 |
| `src/scripts/manifest/` | Simbolo della storia, passaggio al testo, testo che si stampa, salti, barra di scorrimento |
| `src/scripts/learn/` | Pagine del corso; in `kit/` gli strumenti delle demo |
| `src/scripts/smooth-scroll.ts`, `scroll-memory.ts` | Rotella con Lenis; posizione nella cronologia |
| `src/scripts/preferences/`, `theme-bootstrap.ts` | Tema e lingua; tema salvato prima del primo rendering |
| `src/styles/` | Token, griglia e accessibilità (`global.css`), grana, pannello, intro |

Gli alias `@/*` puntano a `src/*`. Astro genera HTML statico; tutte le icone sono componenti `.astro` con SVG inline.

Le icone gratuite Hugeicons sono MIT ([fonte ufficiale](https://hugeicons.com/docs/faqs/license-questions)); le tre icone originarie derivano dai componenti Animate UI, distribuiti con [MIT + Commons Clause](https://github.com/imskyleen/animate-ui/blob/main/LICENSE.md). Gli avvisi completi sono conservati e distribuiti in `public/licenses/`. `tests/fixtures/navigation-icons.json` registra gli SVG della build precedente alla conversione, per confrontarne tracciati e attributi con quelli Astro.

## Aggiornare ABOUT

I fatti vengono da `src/assets/CV.pdf` (non pubblicato: contiene dati personali). Per cambiare una frase modificare le due lingue in `src/i18n/pages/about.ts`; per aggiungere, togliere o riordinare righe modificare anche `src/data/about.ts`. Il componente non va toccato.

## Aggiungere una voce alla home

Aggiungere un elemento a `PROJECTS` in `src/data/projects.ts` con titolo nelle due lingue, indirizzo e uno `slot` libero di `src/scripts/hub/harbour/world.ts`: una stella per un manifesto, una casa per un progetto, un ormeggio per un esperimento. L'ordine dell'elenco è quello del tasto Tab. La casa di un progetto si accende da sola e tiene il nome sempre in vista, nell'ambra delle lampade; si preme la casa, non il nome; se il nome non ha dove stare senza coprire altro, resta la luce: scegliere una casa con un po' di vuoto intorno.

## Scrivere una lezione del corso

Una lezione è una cartella, `src/contents/learn/lessons/<lezione>/`:

- `lesson.yaml`: titolo, nome breve per la mappa (`short`, se il titolo è lungo), sommario, stato, versione, minuti, prerequisiti, fonti e, per una lezione pubblicata, `made`: ultima modifica, modello che l'ha generata, giorno in cui è girato il programma e librerie con le versioni (la pagina lo mostra in fondo; la data la scrive `npm run learn:dates`);
- `it.mdx` e `en.mdx`: il testo nelle due lingue;
- `demos/<nome>/index.ts`: le demo, richiamate nel testo con `<Demo id="<nome>" title="…">`.

L'ordine delle lezioni è in `courses/<corso>.yaml`; i concetti, con la frase che li ricorda, sono in `concepts/<concetto>.yaml`. I campi ammessi sono in `schema.ts`.

1. `npm run learn:new fondamenti nome-lezione` crea la cartella con una bozza e la mette in fondo al corso, che deve esistere. Non modifica mai una lezione che c'è già.
2. Con `status: draft` la lezione si vede con `npm run dev` e nella build dei test, mai in quella di produzione. `planned` ne mostra solo il titolo nel sommario. Finché nessuna lezione è visibile non ci sono né `/learn/ai` né la casa nel porto.
3. Con `status: published` la build chiede almeno una fonte, titolo e sommario propri e prerequisiti già pubblicati. Poi si ferma e dà la riga da aggiungere a `published.txt`, l'elenco degli indirizzi usciti online.
4. Le righe di `published.txt` restano per sempre: i lettori possono aver salvato l'indirizzo. Se una lezione si sposta, cambia nome o viene tolta, la build si ferma e dice come far portare il vecchio indirizzo al nuovo (`moved` nel corso, oppure `status: retired` con `replacedBy`).
5. `topics` in `courses/<corso>.yaml` divide il corso negli argomenti che si vedono nell'indice: ognuno ha un titolo e parte da una lezione (`from`), fino all'argomento dopo. Senza `from` compare come «in arrivo».
6. `intro` in `courses/<corso>.yaml` è la lezione 0 del corso, `/learn/ai/<corso>`: che cos'è, dove si usa, le lezioni raggruppate per la domanda a cui rispondono. Una lezione pubblicata va messa in un gruppo, con una frase che dice a che cosa serve: se manca, la build si ferma. Un corso senza `intro` parte dalla lezione 1.
7. `npm run learn:map nome-lezione` dice a quali lezioni è legata e quali parole spiegate altrove nomina senza collegarle: quelle usate in quel senso vanno in `<Concept id="…" />`, una volta. Da lì vengono anche i legami sulla mappa dell'indice, dove la lezione compare da sola.
8. Ogni lezione ha la sezione «Costi e limiti» (`## Costs and limits`), prima di «In pratica», uguale in tutte: un blocco `<Sheet>` con la tabella a due colonne (Ipotesi, Obiettivo, Tempo, Memoria, Garanzie, Iperparametri: solo le voci che hanno senso per quella lezione, Tempo e Memoria sempre) e tre elenchi negli slot `for` (vantaggi), `against` (svantaggi), `fails` (quando fallisce: la situazione, che cosa succede, che cosa fare). Tempo e memoria si dicono con `<Concept id="notazione-o">` e con un conto sui dati della lezione. Il modello è in `knn`.
9. Ogni `<Formula>` ha un `name` in tutte e due le lingue, che nessun'altra lezione usa: è il suo titolo nel formulario e da lì viene il suo indirizzo, quindi cambiarlo cambia il collegamento. Ogni sezione ha lo stesso numero di formule in italiano e in inglese.

Gli errori nei file del corso fermano la build, elencati tutti insieme con il file, il campo e il rimedio.

Nel testo italiano le parole inglesi vanno in `<En>training set</En>`, così uno screen reader le pronuncia da inglesi; non serve per quelle ormai italiane, come "browser". Per lo stesso motivo una fonte ha `lang`, la lingua del suo titolo: `en` se non è scritto, `it` per una fonte italiana.

Una parola che si definisce va in `<Term id="…">parola</Term>`: è in grassetto e torna nel riepilogo in fondo alla lezione. La sua definizione è quella di un concetto elencato in `explains`, oppure una voce di `terms:` in `lesson.yaml`. Un'altra lezione o un altro corso si nominano con `<LessonTitle id="…" />` e `<CourseTitle of="…" />`, così il titolo resta giusto se cambia.

Una demo è un `defineDemo` di `src/scripts/learn/kit/demo.ts`. In `mount(root, context)` il disegno va in `root`. Due aiuti del `context`:

- `context.more` è lo spazio dopo la frase della demo, per ciò che la completa: una tabella, i confronti scritti. Ciò che cambia a ogni passo e va visto insieme ai comandi resta in `root`.
- `context.room()` dà i pixel tra l'inizio della pagina e la barra dei comandi in fondo: un disegno non più alto si vede intero. È una misura del momento: va richiesta quando si calcolano le dimensioni.

Altri strumenti in `src/scripts/learn/kit/`: `strip.ts` (due gruppi di dati lungo un asse), `drag.ts` (trascinare nelle due direzioni senza bloccare lo scorrimento col dito), `relief.ts` (una quantità su un piano, a retino), `trees/` (alberi decisionali e i passeggeri del Titanic). Il `view.css` di una lezione vale solo per lei: le regole vengono limitate dalla build, e non può contenere `@keyframes` o `:root`.

## Modificare un manifesto

I capitoli sono file MDX in `src/contents/manifest/<id>/{it,en}/`; il loro ordine è in `<id>/chapters.ts`, titolo e riga della storia in `registry.ts`, le fonti in `<id>/references.ts`. Dopo aver toccato le fonti del Wetware eseguire `npm run check:refs`.

## Aggiungere una pagina

1. Creare il file Astro sotto `src/pages/`.
2. Creare `src/i18n/pages/<pagina>.ts` con gli stessi identificatori per italiano e inglese. Usare `Record<keyof typeof it, string>` per il dizionario inglese e registrare entrambi in `src/i18n/index.ts`.
3. Comporre la pagina con `Layout`, passando `titleKey` e `descriptionKey`. Registrare in `src/config/routes.ts` gli URL usati da più componenti.
4. Usare `t()` per il fallback statico e `localize()` per i binding del cambio lingua:

```astro
<h1 {...localize("notFound.heading")}>{t("notFound.heading")}</h1>
<section {...localize("hub.label", "aria-label")}></section>
```

Applicare i binding testuali a elementi foglia: l'aggiornamento usa textContent e non inserisce HTML. Spezzare eventuali frasi con markup in elementi traducibili dedicati.

Tutta la logica browser vive in `src/scripts/*.ts` o sottocartelle, con init e cleanup. Un nuovo comportamento di pagina è una voce di `page-features.ts`, che lo monta e lo distrugge a ogni visita. Nei componenti usare riferimenti `<script src="…/script.ts">`; solo i due bootstrap precoci (tema e intro) sono incorporati dai file TS tramite `?raw`, con sintassi JavaScript compatibile e nessun import.

## Animazioni e verifiche

La navbar ha sempre tre fasce da 64px. A sinistra HOME, la coppia LinkedIn/GitHub e ABOUT; a destra tema, lingua e BACK (solo fuori da /home e /about), poi CONTACT sulle due fasce inferiori, con padding da 8px, angoli da 6px e peso Lato 900. Le colonne laterali sono larghe 208px, 160px sotto 600px e comunque mai più di metà dello spazio disponibile, così il layout regge fino a 320px.

ABOUT apre un pannello che parte dal proprio bottone, sopra la pagina che c'è: il fronte avanza inclinato, la pagina sotto si dissolve in un retino e il bottone diventa la X. X, ESC, un clic all'esterno e il back del browser chiudono allo stesso modo, dal punto in cui il pannello si trova.

La home si compone a ogni arrivo, prima il mare e il cielo, poi l'isola, infine le luci. Alla prima visita della sessione la precede l'intro, che un clic o un tasto saltano. Dalla storia di un manifesto al suo testo le lettere del simbolo diventano il testo; nel testo i paragrafi si stampano quando arrivano sullo schermo. La rotella è ammorbidita da Lenis; su touch lo scroll è del browser. Nel corso, dalla home la luce della torre si allarga fino all'indice, il titolo di una lezione vola dalla sua riga alla cima della pagina e ritorno, e fra due lezioni il retino passa dal basso (avanti) o dall'alto (indietro). ScrollTrigger non è utilizzato.

Navbar e pannello persistono fra le rotte. Tutto il resto appartiene alla pagina e se ne va con lei; se un comportamento fallisce, l'errore è in console e la pagina resta usabile. Con reduced motion le pagine cambiano e basta, e le scene stanno ferme, anche se la preferenza cambia a metà animazione.

La suite copre ogni area con una spec propria in `tests/` (navbar, cronologia, pannello, porto, intro, storia, passaggi, lettura, corso, scroll, 404, grana, testi, dimensioni) e axe in entrambi i temi. Mobile è emulato e non sostituisce dispositivi fisici o screen reader; Firefox non è coperto.

## Documentazione

- [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md): contesto e regole globali.
- [AGENTS.md](AGENTS.md): workflow e verifiche.
- [Astro ClientRouter e lifecycle](https://docs.astro.build/en/guides/view-transitions/), [routing](https://docs.astro.build/en/guides/routing/), [traduzioni](https://docs.astro.build/en/recipes/i18n/).

Il repository del sito è questa cartella. `docs/` (spec, piani, materiale del corso) e il CV restano solo in locale.
