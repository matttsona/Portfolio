# Regole operative

## Contesto e perimetro

- Leggere prima [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md). Aprire altri Markdown e sorgenti solo quando pertinenti; ampliare l'analisi seguendo dipendenze reali. Il codice è la fonte di verità: segnalare discrepanze.
- L'app è in `portfolio/`, con Astro, Tailwind 4, TypeScript e icone SVG in componenti `.astro`, senza React, Motion o hydration. Nessun WordPress/Astra. Lenis è attivo sui contenitori che scorrono (`src/scripts/smooth-scroll.ts`); ScrollTrigger assente.
- Prima di modifiche sostanziali, comprendere flusso e dipendenze. Preservare il comportamento, riutilizzare convenzioni valide e presentare i risultati della review prima di refactoring estesi.
- Non introdurre dipendenze o un router client senza motivazione legata alla richiesta. Non trasformare una correzione in un redesign.

## Skill

Catalogo e revisioni: [docs/SKILLS.md](docs/SKILLS.md). Caricare solo le skill pertinenti alla richiesta, senza leggere l'intero catalogo sorgente a ogni turno.

| Attività | Skill |
| --- | --- |
| Nuove sezioni, gerarchia visuale, tipografia, layout | `frontend-design` |
| Review UI, responsive, accessibilità, focus, tema | `web-design-guidelines` |
| Audit, critique, polish o distill di UI esistente | `impeccable` (se installata) |
| Tween, easing, stagger, responsive/reduced motion GSAP | `gsap-core` |
| Wordmark, sequenze e controllo play/reverse | `gsap-timeline` |
| Animazioni legate allo scroll, pin, scrub | `gsap-scrolltrigger` |
| Scatti, layout/paint, troppe animazioni concorrenti | `gsap-performance` |
| Integrazione Astro/Lenis, RAF, cleanup e geometrie | `astro-lenis-motion` |
| Implementazioni e review di diff, per evitare codice in eccesso | `ponytail` (se installata) |
| Verifica visiva esplorativa nel browser: hover, resize, screenshot | `playwright-cli` (se installata) |
| Metro di qualità "anti-slop" in implementazione e review: micro-interazioni, bordi, tap, contrasto, prestazioni | `design-taste-frontend` (taste-skill, solo come revisore) |

Le skill sono installate nell'area personale `~/.codex/skills/<nome>/SKILL.md` in questo ambiente. Usare il catalogo della sessione per individuarle; se una skill non è disponibile, leggere il file locale pertinente quando accessibile. Non dichiararla utilizzata se non è stata letta e applicata. Su un'altra macchina seguire le fonti del catalogo; non installare automaticamente pacchetti npm per usare istruzioni Markdown. Unica eccezione: l'installazione iniziale descritta sotto, solo su richiesta esplicita.

`impeccable`, `ponytail` e `playwright-cli` sono adottate ma, finché non compaiono nel catalogo di sessione o in `~/.codex/skills`, vanno considerate non disponibili: non simularne l'uso e non installarle di propria iniziativa. Se la richiesta ne richiede una non installata, dirlo e proporre l'installazione iniziale descritta sotto. `playwright-cli` è anche un pacchetto npm globale, esterno a `package.json`.

Le istruzioni dell'utente prevalgono sulle preferenze generiche delle skill. Conservare palette crema/inchiostro, Lato, griglia e linguaggio visivo corrente salvo richiesta di modifica. Gli esempi delle skill vanno verificati contro le API installate: per Lenis standard non aggiungere scrollerProxy per automatismo; limitare cleanup e mutazioni al componente proprietario. Se servono regole UI remote e la rete non è disponibile, dichiarare il limite senza fingere una verifica aggiornata.

### Regole per le skill di design e di implementazione

- `impeccable` si basa su `frontend-design`: per lo stesso compito caricarne una sola, e non affiancarla a `web-design-guidelines` nella stessa review. Non eseguire `/impeccable init` né generare `PRODUCT.md`/`DESIGN.md` senza richiesta esplicita; un eventuale `DESIGN.md` deve descrivere palette, Lato e griglia già esistenti, non proporne di nuovi. Prima di scrivere file di lavoro (`.impeccable/`) verificare la root, perché Git risale alla cartella utente.
- `ponytail` serve a ridurre il codice, non le garanzie: non rimuove cleanup, idempotenza su `astro:page-load`, i18n, accessibilità, gestione di `prefers-reduced-motion` o i test esistenti. Se una semplificazione cambia il comportamento, segnalarlo prima. Non applicarla a modifiche solo Markdown.
- `design-taste-frontend` (taste-skill 2.5.1, in `.claude/skills/design-taste-frontend/`, ignorata da Git) si usa **solo come revisore**, per scelta dell'utente: leggerne `SKILL.md` (regole 2, 4, 5 e checklist del §5: Motion, Keyboard and head, One system, Fast, 820/768/390/320) e i riferimenti pertinenti come metro di qualità, e usarne in via consultiva i controlli in browser sul sito già compilato (`assets/layout/check.mjs`, `scripts/perf.mjs`, con `--root dist` e profilo Chrome in `.taste-skill/`). Prevalgono sempre l'identità del sito (palette crema/inchiostro, Lato, griglia a linee sottili, carta con grana, disegni a 1 bit su canvas) e le scelte dell'utente nelle spec, anche dove la skill le vieta (testo che si rivela allo scroll, pin e scrub, carta nautica). Non applicarne il metodo di costruzione: niente palette o font sorteggiati (`start.mjs`, `deal.mjs`), foto stock (`photos.mjs`), kit copiato in `public/`, meta `page-type`, riscrittura dei testi dei manifesti. Non invocarla come skill né armare il suo gate (`gate.mjs --start`): il suo hook Stop resta inerte finché non esiste `.taste-skill/build.json`. Un rilievo dei suoi controlli è un'indicazione da valutare, non un FAIL bloccante.
- `playwright-cli` non sostituisce `npm run test:e2e`: serve a ispezionare. Usare sessioni nominate, chiudere le sessioni a fine lavoro, non salvare screenshot o snapshot nel repository (`.playwright-cli/` è un output già ignorato in `.gitignore`).

### Installazione iniziale delle skill adottate (una tantum)

Si esegue solo su richiesta esplicita dell'utente (ad esempio "installa le skill pianificate"), mai come effetto collaterale di un altro compito. Se una skill non installata serve per la richiesta, dirlo e proporre questa procedura invece di installarla in silenzio.

1. **Stato.** Leggere `docs/SKILLS.md` per l'elenco da installare e controllare cosa esiste già in `~/.codex/skills`, `.agents/skills` (utente e repository) e `.claude/skills`. Non reinstallare e non duplicare.
2. **Fonte.** Aprire il README di ciascun repository e usare il metodo valido per Codex, non quello per Claude Code (`/plugin ...`). Per le skill su GitHub preferire `skill-installer` con repository, path e revisione espliciti; la revisione è lo SHA del commit corrente al momento dell'installazione.
3. **Destinazione.** Area personale `~/.codex/skills/<nome>/` (Windows: `C:/Users/matte/.codex/skills/`), non il repository. Se un installer scrive altrove, copiare in `~/.codex/skills` e rimuovere solo la copia creata in questa esecuzione.
4. **`playwright-cli`.** È un pacchetto npm globale (`@playwright/cli`), esterno a `package.json`, più le sue skill. Dichiarare i comandi prima di eseguirli, poi verificare dove l'installer scrive le skill (stessa regola di destinazione). Installare il browser solo se manca: Chromium e WebKit della suite possono già esistere.
5. **Ispezione.** Prima di considerare attiva una skill leggere `SKILL.md` e gli script allegati; verificare frontmatter (`name`, `description`) e licenza. Non abilitare hook, plugin o configurazioni di progetto offerti dall'installer e non eseguire `/impeccable init`.
6. **Limiti.** Se rete, permessi di scrittura fuori dal progetto o sandbox lo impediscono, fermarsi, dire cosa è mancato e fornire i comandi manuali: non aggirare il blocco. Non installare skill fuori da questo elenco.
7. **Verifica.** Controllare che `SKILL.md` sia presente nella destinazione prima di dichiarare "installata". Le skill compaiono nel catalogo dal turno successivo: chiedere di riaprire la sessione se serve.
8. **Documenti.** L'utente autorizza, come parte della procedura, l'aggiornamento finale: in `docs/SKILLS.md` spostare le righe in "Installate", con link alla revisione fissata e comandi di reinstallazione; in questo file togliere "(se installata)", il paragrafo sulle skill non disponibili e questa sezione; in `PROJECT_CONTEXT.md` togliere la riga nel debito aperto e adeguare "Workflow / skill".

## Frontend e CSS

- Preferire HTML semantico e componenti Astro; usare React quando serve davvero stato/lifecycle React, valutando bundle e hydration.
- Tailwind 4 via Vite; token in `src/styles/global.css`, stili di componente scoped. Usare `:global()` solo dove necessario, come glifi creati da JS e attributi del tema sulla radice. Gli SVG hanno stili scoped in `components/icons/Icon.astro`.
- Nuove icone come componenti Astro con nome accessibile sul controllo. Conservare le licenze in `public/licenses/`: Hugeicons free è MIT; i componenti di origine Animate UI usano MIT + Commons Clause. Non reintrodurre React per le icone.
- Navbar: sempre tre fasce da 64px; social affiancati e larghi metà colonna anche su mobile. Colonne laterali mai più larghe di metà dello spazio fra le gronde, target mai sotto 44px. Le linee orizzontali stanno sull'ultimo pixel della fascia superiore. Profili in `config/social.ts`, nomi accessibili IT/EN e nuova scheda dichiarata.
- Tema iniziale dark, salvo preferenza salvata. Il contratto tema attivo è `html[data-theme]` + storage `portfolio-theme`, con i token di `global.css`: niente variante `dark:` di Tailwind (seguirebbe il sistema operativo); mantenere un solo sistema.
- Verificare layout stretto, zoom, tastiera, focus visibile, contrasto e offset della navbar fissa; hover non può essere l'unico accesso a un'azione.
- Asset significativi con testo alternativo e dimensioni riservate; caricare font/immagini/JS in proporzione al contenuto.

## Routing, script e traduzioni

- Home canonica /home; / redirige alla home. Gli URL non dipendono dalla lingua; /en è solo un redirect di compatibilità.
- Tutta la logica browser va in file .ts sotto src/scripts/ o sottocartelle. Nei componenti Astro solo riferimenti agli script; i bootstrap precoci provengono da theme-bootstrap.ts e intro-bootstrap.ts via ?raw, mantenuti compatibili con JavaScript senza import.
- Traduzioni tipizzate in src/i18n/common.ts e src/i18n/pages/*.ts, registrate in index.ts. Usare t/localize per HTML iniziale e aggiornamenti client, inclusi metadati e attributi accessibili.
- Switch IT/EN istantaneo, senza redirect/reload né perdita di scroll/focus. Preferenza in portfolio-language; italiano di default.
- Nuove pagine nel routing a file di Astro, con Layout condiviso. Rotte presenti: /home, /about, /404, /manifest/ai e /manifest/wetware con il loro /read. /curriculum redirige a /about; /manifest/<id>/read-<n> al capitolo.
- Separare pagine, layout, componenti, script, traduzioni e configurazione. Preferire API native e tipi condivisi a nuove dipendenze o astrazioni non necessarie.

## Animazioni

- Preservare nome accessibile del brand e `aria-hidden` della sua scritta; CSS scoped non raggiunge automaticamente i glifi creati da JS.
- Assegnare un proprietario a timeline, listener, observer e proprietà animate. Evitare conflitti CSS/GSAP sullo stesso transform.
- Preferire transform/opacity quando compatibili con il risultato; misurare l'impatto prima di cambiare l'attuale animazione della width.
- Timeline reversibili e interrompibili; misure corrette dopo font, resize e breakpoint. Non creare tween o fare refresh a ogni frame di scroll.
- Gestire `prefers-reduced-motion` anche durante il playback; mantenere contenuto e navigazione utilizzabili senza animazioni.
- Lenis: un solo clock, il ticker GSAP; conversione secondi/millisecondi, cleanup completo, scroll nativo su touch, con reduced motion e come fallback. Chiunque altro muova lo scroll vince. Nessun Lenis aggiunto altrove come effetto collaterale di una modifica estranea.
- ClientRouter è attivo: mantenere navbar e pannello ABOUT persistenti con le loro timeline fra gli swap, con init idempotente su after-swap/page-load e cleanup solo alla sostituzione o HMR. Ciò che appartiene a una pagina (canvas compresi) è una voce di `page-features.ts`: montata sulla pagina nuova, distrutta prima dello swap, isolata dalle altre se fallisce. Prima dello swap applicare tema/lingua al documento in arrivo. Non saltare agli stati finali durante la navigazione normale; rispettare reduced motion.
- Le proprietà scritte a ogni frame (`--about-front-*`, `--about-rule-*`) sono registrate con `inherits: false` e vanno scritte sull'elemento che le consuma o lette con `inherit`: non riportarle a variabili ereditate.

## Verifiche e sviluppo

Lavorare dalla root applicativa. Per il server usare il background già supportato dalla CLI installata:

```sh
npm run dev -- --background
npm run astro -- dev status
npm run astro -- dev logs
npm run astro -- dev stop
```

- Per navbar, pannello, tema o animazioni eseguire `npm run test:e2e` (include la build); per altre modifiche applicative eseguire `npm run build` e `npm run typecheck`. Dopo modifiche ai riferimenti del manifesto Wetware, `npm run check:refs`. La build non è un typecheck; non dichiarare test o verifiche browser non eseguiti.
- Per modifiche visuali/motion verificare, quando disponibile, browser a viewport stretto/largo, entrambi i temi, tastiera, reduced motion, resize e scroll inverso rapido; `playwright-cli`, se installata, può servire per l'ispezione e gli screenshot, ma la suite resta la verifica ripetibile. Per Lenis includere anchor, scroll restoration e regioni annidate.
- Per sole modifiche Markdown/skill controllare struttura, frontmatter, riferimenti e coerenza; una nuova build applicativa non è necessaria.
- Il repository è questa cartella, distinto da quello che risale alla cartella utente: non includere file personali esterni.

## Documentazione

Aggiornare i Markdown quando l'utente lo chiede esplicitamente. Descrivere lo stato corrente, non la cronologia della chat. In quella richiesta controllare anche PROJECT_CONTEXT.md: modificarlo per cambiamenti a file importanti, architettura, dipendenze, GSAP/Lenis, convenzioni o problemi rilevanti. Mantenerlo sintetico, con riferimenti ai file, senza duplicare README e cataloghi.

## Guide ufficiali

Consultare la guida pertinente quando si lavora su quell'area:

- [Routing](https://docs.astro.build/en/guides/routing/)
- [Componenti Astro](https://docs.astro.build/en/basics/astro-components/)
- [Componenti framework](https://docs.astro.build/en/guides/framework-components/)
- [CSS e Tailwind](https://docs.astro.build/en/guides/styling/)
- [Content collections](https://docs.astro.build/en/guides/content-collections/)
- [Internazionalizzazione](https://docs.astro.build/en/guides/internationalization/)
