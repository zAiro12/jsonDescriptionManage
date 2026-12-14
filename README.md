# JSON Description Manager

<p align="center">
  <strong>Un editor visuale per configurazioni DAB e descrizioni Markdown nei file JSON.</strong>
  <br />
  Importa, organizza, modifica in Markdown e scarica il JSON aggiornato.
</p>

<p align="center">
  <img alt="Vue" src="https://img.shields.io/badge/Vue-3-42b883?logo=vue.js&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white" />
  <img alt="CodeMirror" src="https://img.shields.io/badge/Editor-CodeMirror%206-1f6feb" />
  <img alt="Browser only" src="https://img.shields.io/badge/Execution-Browser--only-6284bb" />
</p>

---

## Versione online e download dell'estensione

- **Web App:** [Apri JSON Description Manager](https://zairo12.github.io/jsonDescriptionManage/)
- **Installa l'estensione VS Code:** [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=zairo12.json-description-manager)
- **Download manuale VSIX:** [Scarica l'ultima versione](https://github.com/zAiro12/jsonDescriptionManage/releases/latest/download/json-description-manager.vsix)
- **Codice sorgente:** [GitHub](https://github.com/zAiro12/jsonDescriptionManage)

### Versione 0.4.3

- Metadati SEO, dati strutturati e anteprima dedicata per la condivisione dei link.
- Nuova icona per la Web App e per i dispositivi Apple.

### Versione 0.4.1

- Riconoscimento automatico e validazione offline dei meta-schemi JSON Schema ufficiali supportati.
- Blocco del download per schemi non validi e validazione disponibile nell'editor VS Code.

### Versione 0.4.0

- I file JSON con uno schema non DAB si aprono senza errori DAB non pertinenti; gli errori restano visibili quando si attivano le funzionalità DAB.

### Versione 0.3.0

- Caricamento dinamico della versione DAB indicata da `$schema`, con gestione esplicita degli errori.
- Ricerca dei campi nell'albero e supporto a `data-source.description`.
- Editor completo della configurazione DAB: runtime, connessione, entità, permessi, proprietà e array.
- Inserimento manuale e importazione dei campi, conservando i metadati esistenti.
- Parametri a livello entità nel profilo di compatibilità richiesto.
- Descrizioni Markdown, creazione guidata dei campi mancanti e contrasto migliorato.
- Importazione tramite drag and drop e rimozione del workspace locale nella Web app.

Una volta pubblicata nel Marketplace, installa l'estensione da lì: VS Code la aggiorna automaticamente quando sono disponibili nuove versioni, se l'aggiornamento automatico delle estensioni è attivo. Chi l'ha installata tramite VSIX dovrà passare al Marketplace una sola volta. Il download VSIX resta disponibile come alternativa manuale; il pacchetto include sia l'extension host sia l'interfaccia aggiornata.

La Web App viene pubblicata automaticamente su GitHub Pages a ogni push su `main`. Per abilitarla la prima volta, apri **Settings → Pages** nel repository e seleziona **GitHub Actions** come sorgente di pubblicazione.
Il workflow verifica la disponibilità dell'artifact prima del deploy, riprovando in caso di ritardo; ogni tentativo della stessa esecuzione usa un nome distinto per evitare duplicati.

Il workflow **Package VS Code Extension** crea il VSIX e pubblica o aggiorna la release `v<versione di package.json>` a ogni push su `main`. Quando la versione in `package.json` cambia, pubblica anche sul Marketplace tramite GitHub Actions OIDC. Per abilitarlo, accedi a [Publisher Management](https://marketplace.visualstudio.com/manage), apri il publisher `zairo12` (oppure crealo con questo ID) e configura **Trusted Publishing** per il repository `zAiro12/jsonDescriptionManage` e il workflow `release-extension.yml`, senza environment GitHub. Non serve creare né salvare un PAT. Il workflow supporta anche i tag che iniziano con `v` per le release GitHub; la pubblicazione sul Marketplace avviene dal branch `main` al cambio di versione oppure tramite esecuzione manuale del workflow su `main`, solo per una versione non ancora pubblicata.

Prima di un nuovo rilascio, aggiornare la versione con npm e pubblicare il commit:

```bash
npm version 0.4.3 --no-git-tag-version --ignore-scripts
npm test
npm run build:all
# Creare il commit delle modifiche, quindi:
git push origin main
```

Usare una versione nuova per i rilasci successivi. Dopo il completamento del workflow, verificare la release, il tag e l'asset `json-description-manager.vsix`; se configurata, verificare anche la pubblicazione sul Marketplace. Il solo push non garantisce il completamento della pubblicazione.

## Panoramica

**JSON Description Manager** è una single-page application (SPA) realizzata con Vue. È pensata per modificare in modo pratico tutte le proprietà chiamate `description` presenti in un file JSON, anche quando si trovano a livelli profondi di oggetti e array.
La scheda **Configurazione DAB** permette inoltre di modificare l'intero documento: connessione, runtime, entità, campi, parametri, permessi e altre proprietà.

L'interfaccia separa la navigazione della struttura dall'area di scrittura: a sinistra trovi l'albero delle descrizioni, a destra l'editor Markdown. Il layout è progettato per restare all'interno della finestra del browser, senza lo scroll dell'intera pagina.

L'applicazione lavora interamente nel browser: il file non viene inviato a un backend.

## Funzionalità

### Importazione e ricerca delle descrizioni

- Importa un file `.json` dal computer.
- Nella schermata iniziale puoi anche trascinare e rilasciare un singolo file `.json`.
- Un file non valido mostra un errore senza sostituire il documento già caricato.
- Analizza ricorsivamente oggetti e array.
- Individua le proprietà `description` il cui valore è una stringa.
- Ignora le proprietà `description` che non contengono stringhe.
- Nella scheda Descrizioni mantiene gli altri campi del JSON senza modificarli.

### Navigazione ad albero

- Mostra la gerarchia di oggetti e array che contengono descrizioni.
- Distingue i contenitori dalle singole proprietà `description`.
- Permette di espandere e comprimere i nodi.
- Filtra i campi per nome o percorso, senza distinguere maiuscole e minuscole; i rami corrispondenti vengono aperti temporaneamente.
- Mostra il numero di descrizioni contenute in ciascun ramo.
- Evidenzia la descrizione selezionata e ne mostra il percorso completo.
- Consente di ridimensionare il pannello laterale trascinando il divisore, come in VS Code.
- Un doppio clic sul divisore ripristina la larghezza predefinita.
- Per campi e parametri mostra anche il nome accanto all'indice dell'array.

### Editor completo della configurazione DAB

Dopo l'importazione, apri **Configurazione DAB** per modificare anche la struttura e i valori del documento:

- Stringhe, numeri, booleani, valori null, oggetti e array, con selettori per le enumerazioni.
- Aggiunta delle proprietà suggerite dal profilo schema attivo, incluse quelle inizialmente assenti.
- Creazione e rinomina delle entità e delle altre proprietà con nomi dinamici.
- Aggiunta, eliminazione e riordino degli elementi degli array.
- Conferma prima di eliminare un valore o sostituirlo cambiandone il tipo.

Le modifiche ai campi testuali e numerici vengono applicate quando lasci il controllo. I valori numerici non validi mostrano un errore e non sostituiscono il valore precedente. Le descrizioni possono essere rifinite con CodeMirror tornando alla scheda **Descrizioni**.

In **Aggiungi o importa campi di un'entità**, seleziona l'entità e incolla i nomi delle colonne (uno per riga, oppure separati da virgole o punto e virgola). Puoi anche importare un JSON contenente:

- Un array di oggetti campo con `name`.
- Un oggetto con un array `fields`.
- Una configurazione DAB con `entities.<stesso nome>.fields`.

L'importazione unisce i campi per nome: aggiunge i campi e i metadati mancanti, senza sovrascrivere valori già presenti. I nomi duplicati o i formati non validi vengono segnalati senza modificare il documento. Se esistono `source.key-fields`, i nuovi campi ricevono il corrispondente valore `primary-key`; la proprietà originaria non viene eliminata automaticamente.

Il profilo dell'editor deriva dallo schema DAB indicato dal documento, ma **i nuovi parametri vengono creati in `entities.<nome>.parameters`** quando previsti dallo schema originale, per compatibilità con il formato richiesto. Lo schema ufficiale li colloca invece in `source.parameters`. I parametri preesistenti restano nella posizione originale. L'app non migra automaticamente le proprietà deprecate e non garantisce la conformità completa allo schema ufficiale.

I nomi delle colonne devono essere inseriti o importati: l'app non si collega al database e non li può ricavare dal solo schema di configurazione. Il profilo locale si può rigenerare dallo schema originale con `node scripts/generate-dab-editor-schema.mjs <percorso-schema-2.1.7>`.

### Creazione delle descrizioni per Data API builder

Il comando **DAB schema** nel pannello di navigazione abilita la creazione delle descrizioni previste dal profilo attivo. Si attiva automaticamente se il documento contiene un `$schema` DAB riconoscibile; per configurazioni senza riferimento allo schema, attivalo manualmente.

Per un URL ufficiale di release DAB, l'app scarica lo schema sorgente dal tag corrispondente su `raw.githubusercontent.com` (l'asset di release non è accessibile dai browser tramite CORS). Per `releases/latest/download` consulta anche l'API pubblica GitHub per individuare il tag. Sono supportati riferimenti ufficiali versionati e allo schema `main`; URL diversi o schemi non disponibili producono un errore quando si attivano le funzionalità DAB, con un pulsante per riprovare, senza usare silenziosamente un'altra versione. I riferimenti non DAB non impediscono di modificare normalmente le descrizioni del JSON. Senza `$schema` viene usato il profilo locale 2.1.7. Il JSON e i valori di configurazione non vengono inviati.

La gerarchia mostra **Aggiungi description** solo negli oggetti già presenti supportati dal profilo dell'editor:

- Sorgente dati: `data-source` (estensione di compatibilità dell'editor, non prevista dallo schema DAB ufficiale).
- Configurazione MCP globale: `runtime.mcp`.
- Singole entità: `entities.<nome>`.
- Campi delle entità: `entities.<nome>.fields[]`.
- Parametri nel formato array richiesto: `entities.<nome>.parameters[]`.
- Parametri preesistenti nel formato dello schema ufficiale: `entities.<nome>.source.parameters[]`.

Premendo **Aggiungi description** viene inserita una stringa vuota e si apre l'editor Markdown per scriverla. Le voci da aggiungere non contano come descrizioni esistenti e non modificano il JSON finché non vengono attivate. Non vengono creati contenitori mancanti né sostituite proprietà `description` già presenti, nemmeno se non testuali.

Oltre alle posizioni previste dalla versione caricata, restano disponibili le eccezioni di compatibilità descritte sopra. Se lo schema non è disponibile, le descrizioni esistenti restano modificabili, ma i suggerimenti dello schema sono disabilitati. Non viene validata l'intera configurazione DAB. La funzione è disponibile anche nell'estensione VS Code; nella Web app la scelta e i campi creati vengono salvati nel workspace locale.

### Editor Markdown

L'editor è basato su **CodeMirror 6** e include:

| Strumento | Markdown inserito |
|---|---|
| Titolo 1, 2 e 3 | `#`, `##`, `###` |
| Grassetto | `**testo**` |
| Corsivo | `*testo*` |
| Barrato | `~~testo~~` |
| Codice in linea | `` `codice` `` |
| Elenco puntato | `- elemento` |
| Elenco numerato | `1. elemento` |
| Citazione | `> citazione` |
| Link | `[testo](url)` |
| Blocco codice | blocco delimitato da tre backtick |
| Separatore | `---` |

Sono inoltre disponibili:

- **A capo automatico (soft wrap):** le righe lunghe si adattano alla larghezza dell'editor senza inserire nuovi caratteri nel testo.
- Numerazione delle righe.
- Tema scuro e tema chiaro per l'editor.
- Indicazione del numero di caratteri e righe.
- Anteprima del testo Markdown sorgente della descrizione selezionata.

> La toolbar inserisce sintassi Markdown nel testo. Non applica stili tipografici direttamente al JSON.

### Tema e identità visiva

L'interfaccia riprende la palette Lodestar:

| Colore | HEX | Utilizzo |
|---|---|---|
| Anthracite | `#3c3c3b` | Testi e superfici scure |
| Midnight Blue | `#01468a` | Azioni e interazioni |
| Glaucous | `#6284bb` | Elementi secondari |
| Frost Grey | `#f2f2f2` | Sfondi e testi su tema scuro |
| Gunmetal | `#2a3142` | Superfici e testo scuri |
| Deep Pink | `#ff168e` | Accenti ed evidenziazioni |

Il tema scuro è quello predefinito. È possibile passare al tema chiaro dal comando nella barra superiore.
I frammenti di codice nei messaggi senza contenuto usano testo e sfondo coordinati al tema per mantenere un contrasto leggibile.

La tipografia usa Futura PT quando disponibile, con fallback su Aptos e Arial.

### Layout a pagina fissa

- L'applicazione occupa l'altezza della finestra.
- Header e barra delle azioni rimangono visibili.
- La navigazione ha uno scroll indipendente.
- Anche l'editor gestisce il proprio scorrimento.
- Il pannello laterale è ridimensionabile.
- Il layout si adatta anche agli schermi più piccoli.

### Salvataggio automatico locale

Le modifiche vengono salvate automaticamente nel `localStorage` del browser. Al successivo accesso dalla stessa origine vengono ripristinati:

- Il JSON caricato e tutte le descrizioni modificate.
- Il nome del file.
- La descrizione selezionata.
- Il tema attivo.
- La larghezza del pannello laterale.
- Lo stato espanso o compresso delle cartelle.

Nella parte superiore dell'interfaccia è mostrato lo stato del salvataggio.

Il pulsante **Rimuovi file** nella barra principale cancella immediatamente il JSON dalla memoria locale e torna alla schermata iniziale, anche dopo un ricaricamento. Tema e preferenze vengono mantenuti. Il file originale sul disco non viene eliminato; esporta prima eventuali modifiche che vuoi conservare.

**Importante:** il salvataggio è locale al browser e all'origine del sito. Non è una copia di backup del file sul disco e non sincronizza i dati tra browser o dispositivi. Cancellando i dati del sito dal browser, il workspace memorizzato può essere perso. Per conservare una copia indipendente, usa **Valida e scarica**.

### Validazione ed esportazione

Quando selezioni **Valida e scarica**, l'applicazione:

1. Serializza il contenuto aggiornato con indentazione.
2. Rilegge il risultato con `JSON.parse`.
3. Per uno schema JSON con meta-schema ufficiale, verifica la conformità.
4. Se la validazione riesce, avvia il download.
5. Genera un file con suffisso `-edited.json`.

Per i file che dichiarano un meta-schema ufficiale JSON Schema, la validazione controlla anche la struttura dello schema prima del download. Sono riconosciuti automaticamente Draft-04, Draft-06, Draft-07, 2019-09 e 2020-12; i meta-schemi ufficiali non supportati vengono segnalati e bloccano il download. I controlli avvengono offline e non verificano la disponibilità dei `$ref` esterni. Per gli altri JSON la validazione resta sintattica: non verifica la conformità a uno schema esterno.

Nell'estensione VS Code il pulsante **Validate schema** segnala gli errori, ma il salvataggio tramite VS Code rimane sotto il controllo dell'editor e non viene bloccato.

---

## Installazione

### Requisiti

- Node.js **22.18.0 o superiore nella serie 22**, oppure **24.12.0 o superiore**.
- npm.
- Git (per clonare il repository).

Verifica le versioni installate:

```bash
node --version
npm --version
```

### Clona il repository

```bash
git clone https://github.com/zAiro12/jsonDescriptionManage.git
cd jsonDescriptionManage
```

### Installa le dipendenze

```bash
npm install
```

### Avvia l'ambiente di sviluppo

```bash
npm run dev
```

Vite mostrerà nel terminale l'indirizzo locale da aprire nel browser.

---

## Comandi disponibili

| Comando | Descrizione |
|---|---|
| `npm run dev` | Avvia il server di sviluppo Vite |
| `npm run start` | Alias per avviare Vite |
| `npm run build` | Esegue il controllo dei tipi e crea la build di produzione |
| `npm run build-only` | Crea la build senza eseguire prima il controllo dei tipi |
| `npm run type-check` | Controlla i tipi TypeScript e i componenti Vue |
| `npm test` | Verifica regole DAB, profilo schema e importazione dei campi |
| `npm run preview` | Serve localmente la build di produzione |
| `npm run lint` | Esegue Oxlint ed ESLint con correzione automatica |
| `npm run format` | Formatta i file nella cartella `src/` |

Per creare e visualizzare la build:

```bash
npm run build
npm run preview
```

---

## Utilizzo

1. Avvia l'applicazione e seleziona **Importa JSON**.
2. Scegli un file JSON dal computer oppure trascinalo nella schermata iniziale.
3. Usa **Configurazione DAB** per modificare la configurazione e creare o importare campi e parametri; torna a **Descrizioni** per documentarli.
4. Seleziona una voce `description`.
5. Modifica il contenuto nell'editor. Puoi digitare Markdown oppure utilizzare i pulsanti della toolbar.
6. Le modifiche vengono salvate automaticamente nel browser.
7. Premi **Valida e scarica** per generare il nuovo file JSON.

Puoi cambiare descrizione in qualsiasi momento: le modifiche apportate alle altre voci rimangono nel documento in lavorazione.

## Procedura per le modifiche

- Eseguire solo le modifiche autorizzate dall'utente e i controlli pertinenti.
- Per ogni modifica sostanziale, aggiornare sempre sia `README.md` sia `agent.md`.
- Terminare ogni richiesta che modifica il repository con commit e push delle sole modifiche pertinenti, salvo indicazioni diverse dell'utente.
- Dopo il commit, verificare il push sul remoto e la completezza della documentazione. Se manca un aggiornamento alle guide, pubblicarlo con un nuovo commit e push, senza riscrivere la cronologia.
- Nel riepilogo indicare il commit pubblicato e gli eventuali impedimenti; non dichiarare un push riuscito senza averlo verificato.

---

## Struttura del progetto

```text
jsonDescriptionManage/
├── public/
├── src/
│   ├── App.vue                 # Layout, workspace, editor e gestione JSON
│   ├── DescriptionTreeNode.vue # Nodo ricorsivo della navigazione ad albero
│   ├── JsonConfigEditor.vue    # Editor completo e importazione dei campi
│   ├── JsonConfigNode.vue      # Controlli ricorsivi per proprietà e valori
│   ├── configSchema.ts         # Risoluzione locale del profilo schema
│   ├── dabEditorSchema.json    # Profilo DAB 2.1.7 compatibile con il formato richiesto
│   ├── loadDabSchema.ts        # Caricamento degli schemi DAB ufficiali
│   ├── jsonConfig.ts           # Tipi JSON e unione dei campi
│   ├── main.ts                # Bootstrap dell'applicazione Vue
│   └── style.css              # Stili globali
├── index.html
├── package.json
├── tsconfig.app.json
└── vite.config.ts
```

### Tecnologie principali

- **Vue 3** — interfaccia e stato reattivo.
- **TypeScript** — tipizzazione di dati JSON e componenti.
- **Vite** — sviluppo e build.
- **CodeMirror 6** — editor di testo.
- **`vue-codemirror`** — integrazione di CodeMirror in Vue.
- **`@codemirror/lang-markdown`** — linguaggio Markdown.
- **`@codemirror/view`** — viste, selezioni e a capo automatico dell'editor.
- **`@codemirror/theme-one-dark`** — tema scuro di CodeMirror.
- **`localStorage`** — persistenza del workspace nel browser.

---

## Privacy e dati

- Il JSON viene letto localmente dal browser.
- Non è previsto un backend per caricare o salvare i file.
- Il workspace viene memorizzato nel `localStorage` dell'origine corrente.
- Il download viene generato nel browser tramite un `Blob`.

Evita di usare la persistenza locale come unico archivio per file importanti: esporta periodicamente una copia aggiornata.
Le configurazioni possono contenere stringhe di connessione e credenziali: evita segreti in chiaro e usa **Rimuovi file** per cancellare la copia memorizzata nel browser.

---

## Limiti attuali

- La scheda Descrizioni modifica solo le proprietà chiamate esattamente `description` con valore stringa; la scheda Configurazione DAB permette di modificare il documento completo.
- La creazione guidata usa lo schema DAB attivo e le posizioni di compatibilità; i riferimenti esterni diversi dagli URL ufficiali supportati non vengono scaricati.
- Per gli schemi JSON con meta-schema ufficiale supportato, **Valida e scarica** verifica anche la struttura rispetto al meta-schema; per gli altri file controlla soltanto la sintassi JSON.
- Non è previsto il salvataggio automatico del file direttamente sul percorso originale del computer: l'output viene scaricato come nuovo file.
- Le preferenze e il workspace non vengono sincronizzati tra dispositivi.
- L'anteprima disponibile nell'editor mostra il sorgente Markdown, non un rendering HTML formattato.

---

## Repository

[github.com/zAiro12/jsonDescriptionManage](https://github.com/zAiro12/jsonDescriptionManage)


---

## Estensione per Visual Studio Code

Il repository include anche una prima implementazione dell'estensione **JSON Description Manager**. Usa la stessa interfaccia Vue della versione browser, ospitata in un Webview, mentre VS Code gestisce il documento JSON aperto.

### Requisiti aggiuntivi

- Visual Studio Code 1.90 o successivo.
- Le dipendenze npm installate nella cartella principale.

### Avvio in modalità sviluppo

```bash
npm install
npm run build:all
```

Apri la cartella del repository in VS Code, vai su **Run and Debug** e avvia **Run JSON Description Manager Extension** (oppure premi `F5`). Nella finestra di sviluppo apri un file JSON e seleziona **JSON Description Manager** come editor.

### Salvataggio

- Le modifiche vengono applicate al documento gestito da VS Code.
- `Ctrl+S` su Windows/Linux e `Cmd+S` su macOS usano il normale salvataggio di VS Code.
- Non viene usato `localStorage`.
- Nell'estensione non sono previsti download o file esportati separati.

La build dell'interfaccia viene generata in `dist/`; il bundle dell'estensione viene generato in `dist-extension/`.
