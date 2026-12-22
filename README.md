# Atelier Linux 2.0

Una distro che vive nel browser: kernel, 8 app di sistema, Negozio con PWA e app web installabili, vetro Liquid Glass, impostazioni complete, dati persistenti e copie esportabili.

Atelier Linux **non è un vero kernel Linux**: è un sistema completo che gira nella scheda o come PWA installata. I file restano in IndexedDB nel browser, non su disco.

## Novità della 2.0

### PWA e applicazioni
- **Negozio**: 93 app web e giochi gratuiti. Premi **Installa** per aggiungerli al sistema, **Disinstalla** per rimuoverli, **Apri in scheda** per provarli.
- **App installate nel sistema**: compaiono nel menu Start, nella ricerca (Ctrl+K e Google interno), sulla scrivania, nella schermata iniziale del tablet e nel dock, con icona, finestra, riduzione a icona, ingrandimento e chiusura.
- **PWA o sito web**: ogni scheda mostra il badge. Una PWA dichiara manifest e service worker; un sito web richiede la rete.
- **Dentro Atelier**: le app web si aprono in una finestra del sistema con barra indirizzo, ricarica e pulsante **Apri in scheda**. Alcuni siti bloccano l'apertura dentro altre pagine: in quel caso il pulsante è sempre pronto. In Impostazioni › PWA e app web puoi scegliere se aprirle dentro Atelier o in una scheda.
- Il browser non permette di installare la PWA di un altro sito al posto del browser: Atelier la aggiunge al sistema e la apre in una finestra quando il sito lo consente.

### Liquid Glass
- Superfici in vetro con sfocatura, trasparenze, riflessi, bordi luminosi e ombre profonde.
- Finestre con barra in vetro, dock flottante, menu Start ridisegnato, icone con sfumature e riflesso.
- Blur, trasparenza e animazioni si regolano da Impostazioni › Aspetto; si possono disattivare con **Effetti vetro** o **Modalità prestazioni** (consigliata su tablet e dispositivi meno potenti).
- Rispetta `prefers-reduced-motion` e imposta il tema automatico in base al sistema.

### Impostazioni (tutte funzionanti)
- **Aspetto**: tema chiaro, scuro o automatico; colore d'accento con preset o color picker; sfondi disegnati a mano o una tua immagine (ridimensionata e salvata nel browser); blur 0–40 px; trasparenza 0–100%; animazioni; modalità prestazioni; dimensione icone e interfaccia.
- **Scrivania e dock**: icone sulla scrivania, dimensione del dock, nomi delle app aperte.
- **Applicazioni**: attiva o disattiva le app di sistema (tranne Impostazioni e Negozio), apri o disinstalla quelle del Negozio.
- **PWA e app web**: modalità di apertura, elenco PWA e siti installati, installazione di Atelier Linux come PWA quando il browser lo permette.
- **Notifiche e permessi**: avvisi a schermo, suoni, notifiche del browser con richiesta di permesso e notifica di prova, memoria persistente.
- **Lingua, data e ora**: lingua di date e numeri (IT, EN, FR, DE), formato 24/12 ore, secondi, formato data breve/lungo/ISO, anteprima dal vivo. I testi dell'interfaccia sono in italiano in questa versione.
- **Spazio e file**: spazio del browser, testo per cartella, dati di impostazioni/app/sfondo/copia locale, file più pesanti da aprire.
- **Backup e ripristino**: esporta e importa copie JSON, punto di ripristino locale creato a mano o automaticamente prima di importare, ripristinare o azzerare.
- **Sistema**: nome utente, modalità automatica/desktop/tablet, riavvio.
- **Info e processi**: versione, kernel, tempo di attività, spazio usato, stato rete e offline, controllo aggiornamenti, monitoraggio processi dal vivo con pulsante Termina.

### Affidabilità
- **Offline**: il service worker generato alla build salva in cache tutti i file della versione (HTML, JS, CSS, font, icone, manifest). Dopo la prima apertura l'app funziona senza rete, anche se il primo caricamento avviene offline dopo l'installazione.
- **Aggiornamenti**: il nuovo service worker resta in attesa; compare «Nuova versione disponibile» e la ricarica parte solo quando premi **Aggiorna**. I dati in IndexedDB non vengono toccati.
- **Errori**: errori non gestiti mostrati con avvisi leggibili; errori di spazio esaurito spiegati; stato rete nella barra e nelle finestre web.
- **Test automatici** (`npm test`) per kernel, filesystem, terminale, backup e app web; CI su push e pull request.

## Installazione su PC (Chrome o Edge)

1. Apri: https://bertoccimatteo70-commits.github.io/atelier-linux/
2. Premi **Installa** nella barra in basso, oppure l'icona **Installa app** nella barra indirizzi, o menu › **Installa Atelier Linux**.
3. Atelier Linux compare tra le app del sistema e si apre in una finestra propria, anche senza rete.

## Installazione su tablet Android (Chrome)

1. Apri lo stesso link con Chrome.
2. Menu (tre puntini) › **Installa app** o **Aggiungi a schermata Home**.

## File dalla release

Dalla release **Atelier Linux 2.0**:

- `atelier-linux-2.0-pwa.zip`: file pronti da servire (per chi preferisce un server locale).
- `atelier-linux-2.0-source.zip`: codice sorgente completo.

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
- `src/system/`: shell, finestre, scrivania, taskbar/dock, menu Start, tema e vetro, wallpapers, notifiche, aggiornamenti, app web installate.
- `src/apps/`: app di sistema e `webapp/` per le app web installate.
- `src/ui/`: componenti, icone e fogli di stile (Liquid Glass in `styles/glass.css`).
- `tests/`: test automatici.
- `.github/make-install.mjs`: genera PWA, service worker con precache completo e pacchetto `pkg/`.
- `.github/workflows/`: `pages.yml`, `release-assets.yml`, `ci.yml`.
