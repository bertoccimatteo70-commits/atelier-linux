import { h } from '../ui/dom';
import { icon } from '../ui/icons';

let bar: HTMLElement | null = null;
let waiting: ServiceWorker | null = null;
let reloading = false;

function showBar(worker: ServiceWorker): void {
  if (bar) return;
  waiting = worker;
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

export function initUpdates(): void {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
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
        void reg.update().catch(() => undefined);
      }, 30 * 60 * 1000);
    })
    .catch(() => undefined);
}
