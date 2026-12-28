# PROJECT_CONTEXT

## Orientamento
- Sito personale di Matteo Sonaglioni: una home disegnata (un paese di mare di notte), due manifesti, un corso ("Capire l'AI", 49 lezioni scritte, 40 online), un pannello ABOUT, un'intro alla prima visita e una pagina 404.
- Root app: `portfolio/`, dentro Portfolio2/. Astro 7 con output statico, TS strict, Tailwind 4 via Vite, contenuti MDX; nessun CMS/backend, nessun React, nessuna hydration.
- Disegni a 1 bit su canvas 2D, tutti generati dal codice. GSAP per timeline e clock, Lenis per la rotella; nessun ScrollTrigger.
- ClientRouter di Astro per la navigazione tra pagine.

## Rotte
- `/home`: il porto. Ogni voce di `src/data/projects.ts` è un link vero posato sulla scena: un manifesto è una stella, un progetto una casa, un esperimento una barca. Le case dei progetti sono sempre accese e con il nome in vista; la prima è quella del corso (`learn`, la torre campanaria).
- `/manifest/<id>` (`ai`, `wetware`): la storia, una schermata con un simbolo scritto nel testo del manifesto, una riga e "Leggi".
- `/manifest/<id>/read`: il testo intero, con indice, capitoli, riferimenti. `/manifest/<id>/read-<n>` rimanda al capitolo `#n`.
- `/learn/ai` e `/learn/ai/<corso>/<lezione>`: il corso. Pagine e casa nel porto esistono solo con almeno una lezione visibile: le bozze contano in sviluppo e nella build dei test, non in produzione.
- `/about`: la home con il pannello aperto. Da ogni altra pagina ABOUT apre lo stesso pannello sopra la pagina, senza fetch, e aggiunge `/about` alla cronologia.
- `/404` e ogni indirizzo inesistente: "Fuori rotta", il mare aperto con 404 a galla.
- Redirect: `/` e `/en` alla home, `/curriculum` ad `/about`.

## Regole globali del progetto
- Gli URL non dipendono dalla lingua. Italiano predefinito; cambio IT/EN sincrono, senza redirect né reload, con persistenza.
- Tema iniziale **dark**; una preferenza già salvata prevale.
- Tutta la logica browser va in file **TypeScript** sotto `src/scripts/`. Nei componenti solo riferimenti agli script. Fanno eccezione i due bootstrap che decidono prima del primo rendering, `theme-bootstrap.ts` e `intro-bootstrap.ts`: compatibili con JavaScript, senza import, inseriti dal layout con `?raw`.
- Traduzioni dell'interfaccia tipizzate in `src/i18n/common.ts` e `src/i18n/pages/*.ts`, registrate in `src/i18n/index.ts`. I testi lunghi dei manifesti hanno le due lingue nel DOM (`Localized.astro`), una sola visibile.
- Ogni pagina usa il layout condiviso. Struttura per responsabilità: `pages` rotte, `layouts` documento, `components` UI, `scripts` comportamenti, `i18n` testi, `contents` manifesti e corso, `config` URL e contatti, `data` strutture, `styles` CSS globale.

## Mappa / flusso
- `src/layouts/Layout.astro` -> metadati traducibili, bootstrap, ClientRouter, `intro.ts`, `app.ts`, navbar, pannello ABOUT, main.
- `src/scripts/app.ts` -> unico punto di lifecycle: prepara il documento in arrivo (tema, lingua, navbar), focus, profondità nella cronologia (`portfolioDepth`) per BACK, ripristino dello scroll.
- `src/scripts/page-features.ts` -> elenco dei comportamenti di pagina (selettore -> mount). Montati dopo lo swap, distrutti prima del successivo; uno che fallisce è registrato in console e non tocca gli altri.
- `src/scripts/navigation*.ts` -> navbar (tema, lingua, HOME, BACK, ABOUT/X), sua transizione, ancore interne che sostituiscono la voce di cronologia invece di aggiungerne una.
- `src/scripts/about-panel.ts`, `about-dither.ts`, `styles/about-panel.css`, `components/About.astro` -> pannello ABOUT. Righe in `src/data/about.ts`, testi in `src/i18n/pages/about.ts`, fonte dei fatti `src/assets/CV.pdf` (non pubblicato).
- `src/components/hub/HarbourHub.astro` + `src/scripts/hub/harbour/` -> il porto: `scene.ts` (stato e interazione), `render.ts` (un fotogramma), `world.ts` (geometria), `art/` (pittura; `houselight.ts` la luce delle case dei progetti), `marks.ts` (link e nomi sulla scena), `layers.ts` (colori del tema), `arrival.ts` (il paese che si compone), `warm.ts` (il paese preparato in anticipo sulle altre pagine).
- `src/scripts/intro.ts` + `intro/` + `styles/intro.css` -> intro, una volta per sessione al primo caricamento, mai su /404; un clic, un tasto o la rotella la chiudono. Il codice del disegno si scarica solo se parte.
- `src/scripts/adrift/` -> la scena di /404, scaricata solo lì.
- `src/scripts/manifest/` -> `symbol/` (simbolo della storia), `passage.ts` (sceglie il passaggio fra due pagine), `passage-stage.ts` (livello, orologio, che cosa lo chiude), `passage-letters.ts` + `letters.ts` (storia -> testo con le lettere), `passage-paper.ts` (testo -> storia, ogni pagina -> home e le pagine del corso sotto la carta), `reading-reveal.ts` + `print.ts` (testo che si stampa allo scroll), `jump.ts` (salti animati), `scroll-rail.ts` + `rail-marks.ts` (barra di scorrimento), `toc-tracker.ts`, `back-to-top.ts`.
- `src/scripts/smooth-scroll.ts` -> Lenis; `scroll-memory.ts` -> posizione tenuta nella voce di cronologia.
- `src/scripts/page-busy.ts` -> la pagina è occupata, o una scena si muove: i lavori che possono aspettare rallentano.
- `src/contents/manifest/` -> `registry.ts` (titoli, riga, accento), `<id>/chapters.ts` (ordine), `<id>/{it,en}/*.mdx` (capitoli), `<id>/references.ts`. Schema in `src/content.config.ts`.
- `src/contents/learn/` + `components/learn/` + `scripts/learn/` -> il corso: `courses/<corso>.yaml` (ordine delle lezioni e `intro`, la lezione 0: `/learn/ai/<corso>`, `CourseIntro.astro`), `lessons/<id>/` (dati, testi, demo), `query.ts` (unico punto che legge i file), `checks.ts` (errori che fermano la build), `published.txt` (indirizzi usciti online, mai da togliere), `scripts/learn/kit/` (strumenti delle demo), `progress-store.ts` + `progress.ts` (lezione da vedere, iniziata, vista, completata, esercizi completati: solo in localStorage, chiavi `portfolio-learn` e `portfolio-learn-exercises`), `course-passage.ts` + `title-flight.ts` (passaggi fra indice e lezioni; la luce della torre è in `hub/harbour/opening.ts`). `scripts/learn-demos.mjs` tiene le demo delle bozze fuori dalla produzione. Come si scrive una lezione: README.
- La mappa delle lezioni, nell'indice accanto all'elenco: `contents/learn/graph.ts` ricava dal catalogo i legami (prerequisiti, evoluzioni, concetti spiegati in una lezione e nominati nell'altra), il segno di ogni corso (`position` nel suo yaml) e le parole di ogni lezione; `graph-layout.ts` calcola le posizioni per tre riquadri (largo, largo e basso, telefono: `course-map.ts` sceglie quello che si riempie meglio), sempre uguali a parità di lezioni. Non c'è niente da scrivere a mano. `CourseMap.astro` contiene già tutto ciò che si può aprire, `scripts/learn/map/course-map.ts` lo mostra e muove, `sphere.ts` è la sfera delle parole, `map-return.ts` riporta alla sfera chi ne arriva. Ricerca e filtri: `LessonFilters.astro`, `index-filters.ts`, `filter.ts`. In sessionStorage: `portfolio-learn-map`, `portfolio-learn-filters`, `portfolio-learn-from-sphere` (nomi in `scripts/learn/visit.ts`): durano finché si va e viene fra indice e lezioni, e la home li cancella, così dalla torre il corso si apre sempre sull’elenco, dall’inizio. I colori dei corsi (`CourseMark.astro`) sono verificati a due a due anche per chi non distingue rosso e verde: non cambiarne uno da solo.
- Il percorso, terza vista dell’indice: le stesse lezioni come tappe di un’unica strada, un corso dopo l’altro, nell’ordine dell’elenco. `CoursePath.astro` ha le tappe (collegamenti alle lezioni; le righe vanno a destra e a sinistra a turno, solo con il CSS, da 2 a 6 colonne), `scripts/learn/path/course-path.ts` misura dove stanno e ci passa sotto la strada (`road.ts`, senza DOM): piena, nel colore del corso, fino a dove il lettore è arrivato, a retino da lì in poi. Mette anche «Comincia da qui» o «Riparti da qui» sulla prima lezione non ancora vista. Quale vista si vede lo decide sempre `course-map.ts`; fra il percorso e le altre due passa la carta (`view-sweep.ts`), fra elenco e mappa volano i segni (`map/view-change.ts`).
- Ogni corso è diviso in argomenti (`topics` nel suo yaml, ognuno dalla sua prima lezione `from` al successivo; senza `from` è «in arrivo»). Sulla mappa un nome che non ha posto sotto il segno ne cerca un altro; se serve si accorcia (`short` nel `lesson.yaml`; senza, il titolo fino ai due punti), va su due righe, o fa spostare un vicino (`placeNames` in `map/geometry.ts`). Vista da lontano i segni sono più piccoli. Con un filtro la mappa si avvicina alle lezioni rimaste: è il modo di leggere tutti i nomi quando le lezioni sono tante.
- «Segnala un errore», in fondo a ogni lezione (`Report.astro`, `scripts/learn/report.ts`, `report-text.ts`): il testo si compone nella pagina e parte solo con un collegamento, email o segnalazione su GitHub. L'id `segnala`, come `definizioni`, è riservato: una sezione con quel nome ferma la build. Per tenere la segnalazione sempre in vista, su schermi larghi scorre solo l'elenco del sommario (`[data-toc-list]`), non la colonna.
- Glossario e formulario (`Glossary.astro`, `FormulaSheet.astro`, `CourseViews.astro` per i cinque pulsanti, `scripts/learn/lookup.ts` per ricerca e filtri): `contents/learn/glossary.ts` e `formulas.ts` li ricavano dai testi delle lezioni pubblicate durante la build. Non c'è niente da scrivere a mano; le parole delle lezioni in arrivo restano fuori.
- Da elenco a mappa e ritorno (`scripts/learn/map/view-change.ts`): ogni segno parte dal numero della sua lezione, o ci torna, mentre le righe si sgranano sotto la carta di `paper-cover.ts`. Ricerca e filtri spostano le righe che restano (`list-motion.ts`). Dalla mappa il titolo nel pannello vola in testa alla lezione, come quello di una riga (`title-flight.ts`).
- `npm run learn:dates` -> scrive in `made.updated` di ogni lezione il giorno dell'ultima modifica, preso da git; `tests/unit/learn-made.test.ts` controlla data, librerie e versioni.
- `npm run learn:map [lezione]` -> i legami di una lezione, le parole di altre lezioni nominate senza `<Concept>`, e `graphify-out/graph.json` per graphify (`query`, `path`, `explain`). Lanciare graphify con `GRAPHIFY_NO_AUTO_REFRESH=1`: altrimenti sostituisce la skill installata.
- Risultati calcolati una volta sola e salvati nelle lezioni: `quattro-classificatori/data/sorteggi.json` (venti sorteggi con scikit-learn 1.10.0 sullo SMS Spam Collection: 4070 messaggi per imparare, 1017 da parte, le 300 parole più frequenti; per ogni metodo gli iperparametri scelti con la validazione incrociata sui 4070), `misture-gaussiane/fits.ts` (`mixture(SCALED, k, 60)`), `quattro-clustering/runs.ts` (il codice delle quattro lezioni). Gli ultimi due li rifà `npm run test:unit`.
- `src/styles/global.css` -> token, griglia, focus, reduced motion; `grain.css` -> grana della carta, generata da `scripts/make-grain.mjs`; `scripts/paper-cover.ts` -> la carta retinata che copre e scopre.
- `src/components/icons/*.astro` -> icone SVG. Licenze in `public/licenses/`.

## Convenzioni / aree delicate
- Tema: `html[data-theme=light|dark]`, storage `portfolio-theme`. Lingua: `html[lang]`, storage `portfolio-language`.
- Senza JS: HTML italiano/dark, controlli interattivi disabilitati, link utilizzabili. La home mostra l'elenco semplice dei link; lo stesso elenco compare se la scena non si può disegnare.
- Navbar: tre fasce da 64px (192px); una sola da 52px (HOME, tema, lingua, BACK) su schermi piccoli, sotto 600px di larghezza o 500 di altezza, in ogni pagina che si legge (`main[data-page-scroller]`: manifesti, indice, lezioni). La regola è in due posti, `styles/global.css` e `Navbar.astro`; home e /about la tengono intera. Le linee orizzontali stanno sull'ultimo pixel della fascia superiore (63, 127, 191). Colonne laterali: 208px, 160px sotto 600px, mai più di metà dello spazio fra le gronde.
- BACK compare solo fuori da /home e /about: torna alla pagina precedente del sito, altrimenti va alla home.
- Pannello ABOUT: il fronte è un clip-path guidato da `--about-front-top/bottom`, proprietà registrate `inherits: false`: chi le legge le dichiara con `inherit`. Con il pannello aperto il main è `inert` e la pagina sotto sta ferma. Su /home il porto resta visibile accanto, le pagine di testo spariscono.
- Le pagine dei manifesti scorrono dentro `main[data-page-scroller]`, non nel documento. /home e /404 non scorrono.
- Scroll: Lenis solo con mouse e motion permesso; su touch lo scroll è del browser. Chiunque altro muova la posizione (tasti, barra, focus, ricerca) vince subito.
- Testo che si stampa: lo stato naturale è il testo intero. Si nasconde solo ciò che sta sotto lo schermo; un errore o reduced motion lo lasciano leggibile.
- Canvas: un solo callback su `gsap.ticker` per scena, fermo a scheda nascosta, in pausa e con reduced motion. Lavori lunghi a fette brevi (`slices.ts`).
- Il passaggio tra pagine finisce subito a un clic, un tasto, la rotella o un dito; ciò che resta è la pagina intera.
- Ritorno dalla cache del browser (`pageshow` con `persisted`): scena e pannello tornano utilizzabili.
- Reduced motion si rispetta anche se cambia a metà animazione.
- Link e pulsanti hanno tabindex=0 esplicito anche per WebKit; main ha tabindex=-1 e riceve il focus a ogni cambio pagina.

## Verifiche
- `npm run typecheck` -> `astro sync` + `tsc --noEmit` su sorgenti e test.
- `npm run check:refs` -> struttura dei riferimenti del manifesto Wetware.
- `npm run test:unit` -> corso e strumenti delle demo, in Node. Alcuni test fanno build vere: non insieme a `typecheck`.
- `npm run test:e2e` -> build di produzione, poi Playwright/axe su Chromium e WebKit, desktop e mobile emulato. Per singole spec: `npx playwright test tests/<nome>.spec.ts`.
- Playwright fa una build propria (`--mode test`, in `dist-test/`) e la serve su :4322; su :4323 serve un corso di prova (`tests/fixtures/learn/pages`). Solo quella contiene le sonde per i test (`harbourProbe`, `adriftProbe`, `aboutProbe`) e tiene spenta l'intro salvo richiesta: `dist/` non ne ha traccia.
- Una spec per area in `tests/`: navbar, navigation, about-panel, hub, home-arrival, intro, story-symbol, passage, manifest, reading-reveal, smooth-scroll, not-found, paper-grain, no-background, copy, cross-device, learn, learn-kit, course-passage e una `lesson-*` per lezione.
- Browser iniziali: `npx playwright install chromium webkit`. Su WebKit i test tolgono `startViewTransition` (crash della build Windows) e i progetti hanno 2 retry: un test passato al secondo tentativo va guardato.
- Nessun lint, nessun progetto Firefox. I test emulati non sostituiscono dispositivi reali o screen reader.

## Debito aperto
- Favicon definitiva.
- Output statico: redirect HTML tramite meta refresh. Per redirect HTTP e URL inesistenti configurare l'hosting con /home e 404.html.
- HTML statico in italiano, inglese applicato nel browser: non ci sono pagine SEO separate per lingua.
- Il CV in `src/assets/CV.pdf` riporta un profilo GitHub (`MattSona99`) diverso da quello del sito (`matttsona`, l'unico esistente): aggiornare il PDF.
- Il repository è questa cartella (`matttsona/Portfolio`), distinto da quello che risale a C:/Users/matte. `docs/` e il CV sono solo in locale, fuori da Git.
- Skill adottate ma non ancora installate: `playwright-cli`, `impeccable`, `ponytail`. Stato e cautele in `docs/SKILLS.md`.

## Workflow / skill
- Leggere prima questo file; codice fonte di verità. Aggiornare la documentazione su richiesta, descrivendo lo stato corrente.
- `README.md` -> uso, architettura ed estensione; `AGENTS.md` -> regole operative; `docs/SKILLS.md` -> catalogo skill; `docs/superpowers/` -> spec e piani.
- Caricamento mirato: frontend-design (UI), web-design-guidelines o impeccable (review, mai entrambe per lo stesso compito), GSAP pertinenti, astro-lenis-motion (lifecycle), ponytail (implementazioni e review diff), playwright-cli (verifica visiva esplorativa). Le ultime tre solo quando risultano installate.
- Nessun refactoring esteso estraneo alla richiesta. Brief e convenzioni prevalgono sulle preferenze generiche delle skill.
