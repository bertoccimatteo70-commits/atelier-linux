import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = process.cwd();
const dist = path.join(root, 'dist');
const pkg = path.join(root, 'pkg');
const pkgJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = String(pkgJson.version);
const shortVersion = version.replace(/\.0$/, '');

fs.rmSync(pkg, { recursive: true, force: true });
fs.mkdirSync(pkg, { recursive: true });
fs.cpSync(dist, pkg, { recursive: true });

const manifest = {
  name: 'Atelier Linux',
  short_name: 'Atelier',
  description:
    `Atelier Linux ${shortVersion}: distro nel browser con kernel, Negozio, PWA, vetro Liquid Glass, impostazioni complete e dati persistenti.`,
  lang: 'it',
  dir: 'ltr',
  id: './',
  start_url: './',
  scope: './',
  display: 'standalone',
  display_override: ['window-controls-overlay', 'standalone'],
  orientation: 'any',
  background_color: '#F5F0E8',
  theme_color: '#F5F0E8',
  categories: ['productivity', 'utilities', 'entertainment'],
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
fs.writeFileSync(path.join(pkg, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2) + '\n');

const leggimi = `Atelier Linux ${shortVersion} - installazione da PC e da tablet Android

Questi file sono la versione installabile a mano. L'app funziona senza rete
dopo la prima apertura: i dati restano nel browser.

Modo piu' semplice: apri https://bertoccimatteo70-commits.github.io/atelier-linux/
con Chrome o Edge e premi il pulsante "Installa".

1) Installazione da PC (Windows, macOS o Linux) con Chrome o Edge
   - Metti la cartella con questi file in un posto fisso.
   - Apri un terminale dentro la cartella e avvia un server:
       python3 -m http.server 8080
     oppure, se hai Node:
       npx serve -l 8080 .
   - Apri http://localhost:8080 nel browser.
   - Nella barra indirizzi premi l'icona "Installa app" (o menu, poi
     "Installa Atelier Linux").
   - L'app compare nel menu Start e si apre in una finestra propria.

2) Installazione su tablet Android con Chrome
   - Metti i file su un indirizzo web HTTPS (per esempio GitHub Pages,
     Netlify, Cloudflare Pages o un tuo server).
   - Apri l'indirizzo con Chrome.
   - Menu (tre puntini), poi "Installa app" o "Aggiungi a schermata Home".
   - L'icona "Atelier" compare nella schermata Home e si apre a tutto schermo.

Novita' della versione ${shortVersion}
- Schede nella stessa finestra: piu' app in un'unica finestra, con scheda attiva,
  pulsante +, Ctrl+T e Ctrl+W e menu per scegliere l'app. Apertura e chiusura
  animate come su macOS, con riduzione verso l'icona nella barra e ritorno.
- Barra delle app in basso ridisegnata: ingrandimento dinamico che segue il
  puntatore, rimbalzo all'apertura, alone sull'app attiva, contatore di schede,
  riflesso al tocco e suggerimenti flottanti.
- Liquid Glass avanzato: tinta neutro/caldo/freddo, intensita' del riflesso,
  riflesso che segue il mouse, granulosita', ombre e angoli regolabili,
  barra del titolo compatta e finestre inattive.
- Sfondo animato leggero, colori dello sfondo legati al tema, alto contrasto,
  stile icone vetro/piatto/linea, cursore con accento.
- Icone della scrivania trascinabili con ordine salvato.
- Modalita' notte automatica (fascia oraria regolabile, predefinita 21-7),
  movimento a 3 livelli e schermata di avvio personalizzata con logo e colore.
- Restano tutte le funzioni della 2.0: Negozio con PWA e app web, app web
  dentro Atelier, impostazioni complete, backup, offline affidabile e terminale.

Note
- Per installare l'app, il PC e il tablet devono usare un indirizzo sicuro:
  localhost oppure https.
- Per il PC non serve la rete: basta un server locale.
- I tuoi documenti si salvano da Impostazioni > Backup e ripristino.
- Una PWA di un altro sito non puo' essere installata al posto del browser:
  Atelier la aggiunge al sistema e la apre in una finestra quando il sito lo
  permette.
`;
fs.writeFileSync(path.join(pkg, 'LEGGIMI.txt'), leggimi);

const index = path.join(pkg, 'index.html');
let html = fs.readFileSync(index, 'utf8');
if (!html.includes('manifest.webmanifest')) {
  html = html.replace(
    '</head>',
    '    <link rel="manifest" href="./manifest.webmanifest" />\n    <link rel="apple-touch-icon" href="./icon-192.png" />\n    <meta name="mobile-web-app-capable" content="yes" />\n    <meta name="apple-mobile-web-app-capable" content="yes" />\n    <meta name="apple-mobile-web-app-status-bar-style" content="default" />\n  </head>',
  );
}
fs.writeFileSync(index, html);

function crc32(buf) {
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n += 1) {
    let c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function icon(size, maskable) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const inset = maskable ? 0.0 : 0.035;
  const radius = maskable ? 0.0 : 0.21;
  const glyphScale = maskable ? 0.82 : 1;
  const seg = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  };
  const glyphPoints = [
    [0.29, 0.71, 0.5, 0.27],
    [0.5, 0.27, 0.71, 0.71],
  ];
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const half = 0.5 - inset;
      const qx = Math.max(Math.abs(u - 0.5) - (half - radius), 0);
      const qy = Math.max(Math.abs(v - 0.5) - (half - radius), 0);
      const dRect = Math.hypot(qx, qy) - radius;
      const bgA = radius === 0 ? 1 : Math.max(0, Math.min(1, 0.5 - dRect * size));
      const gu = (u - 0.5) / glyphScale + 0.5;
      const gv = (v - 0.5) / glyphScale + 0.5;
      let d = Math.min(
        seg(gu, gv, glyphPoints[0][0], glyphPoints[0][1], glyphPoints[0][2], glyphPoints[0][3]),
        seg(gu, gv, glyphPoints[1][0], glyphPoints[1][1], glyphPoints[1][2], glyphPoints[1][3]),
      );
      d = Math.min(d, Math.hypot(gu - 0.5, gv - 0.63) - 0.055);
      const stroke = 0.048;
      const glyphA = Math.max(0, Math.min(1, (stroke - d) * size + 0.5));
      // Sfumatura diagonale calda, in tono con il vetro di Atelier.
      const sheen = Math.max(0, Math.min(1, 0.5 + (v - 0.5) * 0.45 - (u - 0.5) * 0.12));
      const baseR = Math.round(0xb7 + (0xea - 0xb7) * sheen);
      const baseG = Math.round(0x49 + (0x8a - 0x49) * sheen);
      const baseB = Math.round(0x1b + (0x3f - 0x1b) * sheen);
      const r = Math.round(baseR + (0xff - baseR) * glyphA);
      const gr = Math.round(baseG + (0xff - baseG) * glyphA);
      const b = Math.round(baseB + (0xff - baseB) * glyphA);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r;
      raw[o + 1] = gr;
      raw[o + 2] = b;
      raw[o + 3] = Math.round(bgA * 255);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.writeFileSync(path.join(pkg, 'icon-192.png'), icon(192, false));
fs.writeFileSync(path.join(pkg, 'icon-512.png'), icon(512, false));
fs.writeFileSync(path.join(pkg, 'icon-maskable-512.png'), icon(512, true));

/* Elenco completo degli asset da salvare in cache per l'offline. */
function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

const files = walk(pkg)
  .filter((file) => path.basename(file) !== 'sw.js')
  .map((file) => path.relative(pkg, file).split(path.sep).join('/'))
  .sort();
const precache = ['./', ...files.map((f) => (f === 'index.html' ? './index.html' : `./${f}`))];
const uniquePrecache = [...new Set(precache)];

const hash = crypto.createHash('sha256');
for (const rel of uniquePrecache) {
  if (rel === './') continue;
  const file = path.join(pkg, rel.slice(2));
  hash.update(rel);
  hash.update(fs.readFileSync(file));
}
const cacheName = `atelier-linux-${version}-${hash.digest('hex').slice(0, 8)}`;

const sw = `/* Atelier Linux ${version} - service worker generato dalla build */
const VERSION = '${version}';
const CACHE = '${cacheName}';
const PRECACHE = ${JSON.stringify(uniquePrecache, null, 2)};
const scopeUrl = (p) => new URL(p, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE.map(scopeUrl)))
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
  if (data.type === 'GET_VERSION' && event.source) {
    event.source.postMessage({ type: 'VERSION', version: VERSION, cache: CACHE });
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('atelier-linux-') && k !== CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const scopePath = new URL('./', self.registration.scope).pathname;
  if (!url.pathname.startsWith(scopePath)) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const res = await fetch(req);
          if (res && res.ok) {
            cache.put(scopeUrl('./index.html'), res.clone());
          }
          return res;
        } catch (error) {
          const cached =
            (await cache.match(scopeUrl('./index.html'))) || (await cache.match(scopeUrl('./')));
          if (cached) return cached;
          return new Response('Atelier Linux non è disponibile senza rete.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      })()
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type === 'basic') {
          cache.put(req, res.clone());
        }
        return res;
      } catch (error) {
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })()
  );
});
`;
fs.writeFileSync(path.join(pkg, 'sw.js'), sw);
console.log(`pkg pronto: ${uniquePrecache.length} file in cache (${cacheName})`);
