import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = process.cwd();
const dist = path.join(root, 'dist');
const pkg = path.join(root, 'pkg');

fs.rmSync(pkg, { recursive: true, force: true });
fs.mkdirSync(pkg, { recursive: true });
fs.cpSync(dist, pkg, { recursive: true });

const manifest = {
  name: 'Atelier Linux',
  short_name: 'Atelier',
  description:
    'Una distro Linux che gira nel browser: kernel, 8 app, Negozio, temi, dati persistenti e copie esportabili.',
  lang: 'it',
  id: './',
  start_url: './',
  scope: './',
  display: 'standalone',
  display_override: ['window-controls-overlay', 'standalone'],
  orientation: 'any',
  background_color: '#F6F2EC',
  theme_color: '#F6F2EC',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
fs.writeFileSync(path.join(pkg, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2) + '\n');

const sw = `const CACHE = 'atelier-linux-1.1';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(['./', './index.html'])));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.ok && url.pathname.includes('/assets/')) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
`;
fs.writeFileSync(path.join(pkg, 'sw.js'), sw);

const leggimi = `Atelier Linux 1.1 - installazione da PC e da tablet Android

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

Novita' della versione 1.1
- Negozio: app web e giochi gratuiti da aprire con un tocco.
- Pannello Sistema con processi e spazio usato.
- Terminale: nuovi comandi sysinfo e df.
- Ctrl+K apre il menu di avvio con la ricerca.
- Guida al primo avvio in 3 passi.
- Avviso quando c'e' una nuova versione.

Note
- Per installare l'app, il PC e il tablet devono usare un indirizzo sicuro:
  localhost oppure https.
- Per il PC non serve la rete: basta un server locale.
- I tuoi documenti si salvano dal menu Impostazioni, con "Copia di sicurezza".
`;
fs.writeFileSync(path.join(pkg, 'LEGGIMI.txt'), leggimi);

const index = path.join(pkg, 'index.html');
let html = fs.readFileSync(index, 'utf8');
html = html.replace(
  '</head>',
  '    <link rel="manifest" href="./manifest.webmanifest" />\n    <link rel="apple-touch-icon" href="./icon-192.png" />\n  </head>',
);
html = html.replace(
  '</body>',
  "    <script>\n      if ('serviceWorker' in navigator) {\n        window.addEventListener('load', function () {\n          navigator.serviceWorker.register('./sw.js').catch(function () {});\n        });\n      }\n    </script>\n  </body>",
);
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
      const r = Math.round(0xc0 + (0xff - 0xc0) * glyphA);
      const gr = Math.round(0x56 + (0xff - 0x56) * glyphA);
      const b = Math.round(0x21 + (0xff - 0x21) * glyphA);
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
