# Atelier Linux 1.0

Una distro Linux che gira nel browser: kernel, 7 app, temi, dati persistenti e copie esportabili.

## Installazione

Scarica gli archivi dalla release **Atelier Linux 1.0**.

- `atelier-linux-1.0-pwa.zip`: i file da installare.
- `atelier-linux-1.0-source.zip`: codice sorgente completo.

### PC (Chrome o Edge)

1. Scompatta `atelier-linux-1.0-pwa.zip` in una cartella fissa.
2. Apri un terminale nella cartella e avvia `python3 -m http.server 8080` (oppure `npx serve -l 8080 .`).
3. Apri `http://localhost:8080` nel browser.
4. Nella barra indirizzi premi **Installa app** (o menu > **Installa Atelier Linux**).

### Tablet Android (Chrome)

1. Metti i file scompattati su un indirizzo HTTPS (GitHub Pages, Netlify, Cloudflare Pages o un tuo server).
2. Apri l'indirizzo con Chrome.
3. Menu (tre puntini) > **Installa app** o **Aggiungi a schermata Home**.

Dopo la prima apertura l'app funziona senza rete e i dati restano nel browser.
