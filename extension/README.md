# JSON Description Manager for VS Code

L'estensione apre i file `.json` con un editor visuale dedicato, basato sull'interfaccia Vue del progetto.

## Installazione e aggiornamenti

Dopo la prima pubblicazione, l'estensione sarà disponibile nel [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=zairo12.json-description-manager). Installandola dal Marketplace, VS Code riceve automaticamente gli aggiornamenti quando sono disponibili, se gli aggiornamenti automatici sono attivi. Chi usa il pacchetto `.vsix` può continuare ad aggiornarlo manualmente oppure passare una sola volta all'installazione dal Marketplace.

Il pacchetto `.vsix` resta disponibile nelle [release GitHub](https://github.com/zAiro12/jsonDescriptionManage/releases).

## Sviluppo

Dalla cartella principale del repository:

```bash
npm install
npm run build:all
```

Apri il repository in VS Code, premi `F5` e scegli un file JSON. Se richiesto, seleziona **JSON Description Manager** dal menu degli editor.

## Comportamento

- Il documento aperto è gestito da VS Code tramite un `CustomTextEditorProvider`.
- Le modifiche dell'interfaccia vengono applicate al documento VS Code.
- `Ctrl+S` / `Cmd+S` usa il normale salvataggio di VS Code.
- Il JSON viene validato prima che le modifiche siano applicate.
- L'estensione non usa `localStorage` e non genera file di esportazione.

La build Vue deve essere presente in `dist/`; il bundle dell'estensione viene generato in `dist-extension/`.
