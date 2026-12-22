# Atelier Linux 2.1

Una distro che vive nel browser: kernel, 8 app di sistema, Negozio con PWA e app web installabili, vetro Liquid Glass avanzato, finestre a schede animate, dock dinamico, impostazioni complete, dati persistenti e copie esportabili.

Atelier Linux **non è un vero kernel Linux**: è un sistema completo che gira nella scheda o come PWA installata. I file restano in IndexedDB nel browser, non su disco.

## Novità della 2.1

### Schede e finestre animate
- **Schede nella stessa finestra**: ogni finestra può tenere più app in schede separate. Barra delle schede con icona, titolo, chiusura, pulsante **+** e menu per scegliere l'app. `Ctrl+T` aggiunge una scheda, `Ctrl+W` chiude quella attiva. Si può disattivare da Impostazioni › Aspetto.
- **Apertura e chiusura come su macOS**: le finestre entrano con una scala elastica, escono in dissolvenza e, quando si riducono o si ripristinano, volano verso l'icona nella barra o nel dock. Il contenuto delle schede entra e esce con una transizione laterale.
- **Finestre inattive**: normali, tenui (più trasparenti) o piene (barra senza vetro).
- **Barra del titolo compatta**, angoli squadrati/medi/morbidi, ombre morbide/nette/nessuna.

### Barra delle app e dock dinamici
- **Ingrandimento dinamico**: le icone si ingrandiscono e si sollevano seguendo il puntatore, con effetto vicino/lontano. Regolabile da Impostazioni › Scrivania e dock.
- **Animazioni**: rimbalzo all'apertura di un'app, alone luminoso sull'app attiva, impulso degli indicatori, riflesso al tocco, comparsa del contatore di schede, suggerimenti flottanti con il nome dell'app.
- Su tablet il dock in basso resta con tutte le app attive, badge e animazioni.

### Liquid Glass avanzato
- **Tinta del vetro**: neutro, caldo o freddo.
- **Intensità del riflesso** 0–100% e **riflesso che segue il mouse** sulla finestra.
- **Granulosità** leggera sul vetro.
- Tutto regolabile o disattivabile, con **modalità prestazioni** e **movimento a 3 livelli** (tutto, essenziale, niente).

### Aspetto e scrivania
- **Sfondo animato leggero** (fermo o lento) e **colori dello sfondo legati al tema** (versione chiara e scura per ogni sfondo).
- **Schermata di avvio personalizzata**: logo predefinito, monogramma o nessuno, colore a scelta e pulsante **Prova schermata di avvio**.
- **Icone della scrivania trascinabili**: trascina un'icona per cambiarne l'ordine; la disposizione resta salvata. Pulsante **Riordina** per tornare all'ordine predefinito.
- **Stile icone**: vetro, piatto o linea.
- **Cursore del sistema** con colore d'accento, **sfondo ad alto contrasto**, **modalità notte automatica** con fascia oraria regolabile (predefinita 21–7).
- **Menu contestuali ridisegnati** e **anteprima dal vivo** nella sezione Aspetto.

### Dalla versione 2.0 (ancora presente)
- **Negozio**: 93 app web e giochi gratuiti; installa, disinstalla, apri in scheda. Le app installate compaiono in Start, ricerca, scrivania, schermata iniziale del tablet e dock.
- **App web dentro Atelier** quando il sito lo consente, con pulsante **Apri in scheda** sempre pronto e badge PWA o Sito web.
- **Impostazioni complete**: aspetto, scrivania e dock, applicazioni, PWA e app web, notifiche e permessi, lingua/data/ora, spazio e file, backup e ripristino con punto locale, sistema, informazioni e processi.
- **Affidabilità**: service worker con cache completa di tutti gli asset, aggiornamenti senza perdita di dati, test automatici, gestione errori, uso offline.

## Installazione su PC (Chrome o Edge)

1. Apri: https://bertoccimatteo70-commits.github.io/atelier-linux/
2. Premi **Installa** nella barra in basso, oppure l'icona **Installa app** nella barra indirizzi, o menu › **Installa Atelier Linux**.
3. Atelier Linux compare tra le app del sistema e si apre in una finestra propria, anche senza rete.

## Installazione su tablet Android (Chrome)

1. Apri lo stesso link con Chrome.
2. Menu (tre puntini) › **Installa app** o **Aggiungi a schermata Home**.

## File dalla release

Dalla release **Atelier Linux 2.1**:

- `atelier-linux-2.1-pwa.zip`: file pronti da servire (per chi preferisce un server locale).
- `atelier-linux-2.1-source.zip`: codice sorgente completo.

## Sviluppo

```bash
npm install
npm run dev       # server locale su http://localhost:3000
npm run typecheck # controllo TypeScript (src e test)
npm test          # test automatici (Vitest + IndexedDB finto)
npm run build     # build in dist/
node .github/make-install.mjs  # prepara pkg/ con manifest, icone, service worker e LEGGIMI
```

Per provare la versione offline servire `pkg/` con un server locale (per esempio `python3 -m http.server 8080 --directory pkg`) e aprire `http://localhost:8080`.

## Struttura

- `src/kernel/`: kernel, filesystem in IndexedDB, percorsi, processi, impostazioni, backup e ripristino.
- `src/system/`: shell, finestre a schede, scrivania, taskbar/dock, menu Start, tema e vetro, wallpapers, notifiche, aggiornamenti, app web installate.
- `src/apps/`: app di sistema e `webapp/` per le app web installate.
- `src/ui/`: componenti, icone e fogli di stile (Liquid Glass in `styles/glass.css`, extra 2.1 in `styles/extras.css`).
- `tests/`: test automatici.
- `.github/make-install.mjs`: genera PWA, service worker con precache completo e pacchetto `pkg/`.
- `.github/workflows/`: `pages.yml`, `release-assets.yml`, `ci.yml`.
