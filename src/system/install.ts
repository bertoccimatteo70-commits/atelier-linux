import { h } from '../ui/dom';
import { icon } from '../ui/icons';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
let bar: HTMLElement | null = null;

function removeBar(): void {
  bar?.remove();
  bar = null;
}

async function install(): Promise<void> {
  const event = deferred;
  if (!event) return;
  removeBar();
  deferred = null;
  try {
    await event.prompt();
    await event.userChoice;
  } catch {
    /* installazione non disponibile */
  }
}

function showBar(): void {
  if (bar || !deferred) return;
  const host = document.getElementById('overlays') ?? document.body;
  bar = h(
    'div',
    { class: 'install-bar', role: 'region', 'aria-label': 'Installa applicazione' },
    h('span', { class: 'install-ic', html: icon('download', 20) }),
    h('span', { class: 'install-text' }, 'Installa Atelier Linux sul tuo PC'),
    h(
      'button',
      { class: 'btn primary install-go', type: 'button', onclick: () => void install() },
      'Installa',
    ),
    h('button', {
      class: 'icon-btn install-x',
      type: 'button',
      'aria-label': 'Chiudi invito di installazione',
      title: 'Chiudi',
      html: icon('close', 16),
      onclick: () => removeBar(),
    }),
  );
  host.appendChild(bar);
}

export function initInstall(): void {
  if (window.matchMedia('(display-mode: standalone)').matches) return;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    showBar();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    removeBar();
  });
}
