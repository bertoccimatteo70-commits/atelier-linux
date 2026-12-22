import { h } from '../ui/dom';
import { icon } from '../ui/icons';

let bar: HTMLElement | null = null;
let waiting: ServiceWorker | null = null;
let registration: ServiceWorkerRegistration | null = null;
let reloadOnController = false;
let unloading = false;
let lastCheck = 0;

function showBar(worker: ServiceWorker): void {
  waiting = worker;
  if (bar) return;
  const host = document.getElementById('overlays') ?? document.body;
  bar = h(
    'div',
    { class: 'install-bar update-bar', role: 'status' },
    h('span', { class: 'install-ic', html: icon('reset', 20) }),
    h('span', { class: 'install-text' }, 'Nuova versione disponibile'),
    h(
      'button',
      {
        class: 'btn primary install-go',
        type: 'button',
        onclick: () => {
          if (!waiting) return;
          reloadOnController = true;
          waiting.postMessage({ type: 'SKIP_WAITING' });
        },
      },
      'Aggiorna',
    ),
    h('button', {
      class: 'icon-btn install-x',
      type: 'button',
      'aria-label': 'Chiudi avviso di aggiornamento',
      title: 'Chiudi',
      html: icon('close', 16),
      onclick: () => {
        bar?.remove();
        bar = null;
      },
    }),
  );
  host.appendChild(bar);
}

export type UpdateCheck = 'ok' | 'update' | 'unsupported' | 'error';

/** Controlla subito se c'è una nuova versione. Non ricarica nulla da sola. */
export async function checkForUpdates(): Promise<UpdateCheck> {
  if (!('serviceWorker' in navigator)) return 'unsupported';
  const reg = registration ?? (await navigator.serviceWorker.getRegistration().catch(() => undefined));
  if (!reg) return 'unsupported';
  registration = reg;
  try {
    await reg.update();
  } catch {
    return 'error';
  }
  if (reg.waiting) {
    showBar(reg.waiting);
    return 'update';
  }
  return 'ok';
}

export function initUpdates(): void {
  if (!('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD) return;
  const hadController = !!navigator.serviceWorker.controller;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Al primo avvio il nuovo service worker prende il controllo: niente ricarica.
    if (!hadController && !reloadOnController) return;
    if (unloading) return;
    unloading = true;
    location.reload();
  });

  navigator.serviceWorker
    .register('./sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      registration = reg;
      if (reg.waiting) showBar(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            showBar(installing);
          }
        });
      });
      window.setInterval(() => {
        if (document.hidden) return;
        lastCheck = Date.now();
        void reg.update().catch(() => undefined);
      }, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden || Date.now() - lastCheck < 5 * 60 * 1000) return;
        lastCheck = Date.now();
        void reg.update().catch(() => undefined);
      });
    })
    .catch((error) => {
      console.warn('[Atelier] Service worker non registrato:', error);
    });
}
