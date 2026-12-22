import type { AppContext, AppDefinition, AppInstance } from '../../system/types';
import { webAppId, type InstalledWebApp } from '../../system/webapps';
import { h } from '../../ui/dom';
import { icon } from '../../ui/icons';

/** Apre un indirizzo in una nuova scheda. Restituisce false se il browser blocca la finestra. */
export function openExternalUrl(url: string): boolean {
  let win: Window | null = null;
  try {
    win = window.open(url, '_blank');
  } catch {
    win = null;
  }
  if (!win) return false;
  try {
    win.opener = null;
  } catch {
    /* la nuova finestra potrebbe essere già chiusa */
  }
  return true;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function mountWebApp(ctx: AppContext, app: InstalledWebApp): AppInstance {
  const root = h('div', { class: 'app webapp' });
  ctx.win.body.appendChild(root);

  const frame = h('iframe', {
    class: 'webapp-frame',
    src: app.url,
    title: app.name,
    sandbox:
      'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-presentation',
    allow: 'autoplay; fullscreen; clipboard-read; clipboard-write',
    referrerpolicy: 'no-referrer',
    loading: 'eager',
  });

  const openInTab = (): void => {
    const ok = openExternalUrl(app.url);
    ctx.notify({
      title: ok ? 'Aperto in una scheda' : 'Scheda bloccata',
      body: ok
        ? `${app.name} si apre in una nuova scheda del browser.`
        : 'Il browser ha bloccato la nuova scheda. Consentile e riprova.',
      tone: ok ? 'info' : 'error',
      icon: ok ? 'external' : 'warning',
      timeout: ok ? 2600 : 4500,
    });
  };

  const reloadBtn = h('button', {
    class: 'webapp-btn',
    type: 'button',
    'aria-label': 'Ricarica',
    title: 'Ricarica',
    html: icon('reset', 17),
    onclick: () => {
      try {
        frame.src = app.url;
      } catch {
        /* ignora */
      }
    },
  });

  const externalBtn = h(
    'button',
    { class: 'webapp-btn webapp-external', type: 'button', title: 'Apri nel browser', onclick: openInTab },
    h('span', { html: icon('external', 16) }),
    h('span', { class: 'webapp-btn-label' }, 'Apri in scheda'),
  );

  const badge = h(
    'span',
    { class: `webapp-badge${app.pwa ? ' pwa' : ''}`, title: app.pwa ? 'PWA: ha un manifest e funziona come app' : 'Sito web: non dichiara un manifest PWA' },
    app.pwa ? 'PWA' : 'Sito web',
  );

  const bar = h(
    'div',
    { class: 'webapp-bar' },
    reloadBtn,
    h(
      'div',
      { class: 'webapp-addr', title: app.url },
      h('span', { class: 'webapp-addr-ic', html: icon('globe', 15) }),
      h('span', { class: 'webapp-addr-text' }, hostOf(app.url)),
      badge,
    ),
    externalBtn,
  );

  const note = h(
    'div',
    { class: 'webapp-note', role: 'note' },
    h('span', { class: 'webapp-note-ic', html: icon('info', 15) }),
    h(
      'span',
      { class: 'webapp-note-text' },
      app.pwa
        ? 'PWA: di solito funziona anche offline. Se la pagina resta vuota, il sito blocca l’apertura dentro Atelier: usa «Apri in scheda».'
        : 'Sito web. Alcuni siti non si aprono dentro Atelier: se la pagina resta vuota, usa «Apri in scheda».',
    ),
    h(
      'button',
      {
        class: 'webapp-note-x',
        type: 'button',
        'aria-label': 'Chiudi avviso',
        html: icon('close', 14),
        onclick: () => note.remove(),
      },
    ),
  );

  const offline = h(
    'div',
    { class: 'webapp-offline', hidden: true },
    h('span', { html: icon('wifi-off', 15) }),
    h('span', {}, app.pwa
      ? 'Sei offline. Se la PWA ha già una copia locale, si apre lo stesso.'
      : 'Sei offline: questo sito web richiede la rete.'),
  );

  const updateOnline = (): void => {
    offline.hidden = navigator.onLine !== false;
  };
  updateOnline();
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);

  root.append(bar, offline, note, frame);
  ctx.win.setTitle(`${app.name} (${app.pwa ? 'PWA' : 'sito web'})`);

  return {
    onReopen() {
      root.focus({ preventScroll: true });
    },
    destroy() {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
      try {
        frame.src = 'about:blank';
      } catch {
        /* ignora */
      }
    },
  };
}

export function webAppDefinition(app: InstalledWebApp): AppDefinition {
  const id = webAppId(app.id);
  return {
    id,
    name: app.name,
    description: app.desc || (app.pwa ? 'PWA installata' : 'Sito web installato'),
    icon: id,
    kind: 'web',
    pwa: app.pwa,
    url: app.url,
    category: app.cat,
    size: { w: 1060, h: 700 },
    min: { w: 420, h: 340 },
    mount: (ctx) => mountWebApp(ctx, app),
  };
}
