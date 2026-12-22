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

/** True se il browser permette di installare Atelier Linux come PWA. */
export function canInstall(): boolean {
  return deferred !== null;
}

export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/** Mostra la richiesta di installazione del browser. Restituisce l'esito. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = deferred;
  if (!event) return 'unavailable';
  removeBar();
  deferred = null;
  try {
    await event.prompt();
    const choice = await event.userChoice;
    return choice.outcome;
  } catch {
    return 'dismissed';
  }
}

function showBar(): void {
  if (bar || !deferred || isStandalone()) return;
  const host = document.getElementById('overlays') ?? document.body;
  bar = h(
    'div',
    { class: 'install-bar', role: 'region', 'aria-label': 'Installa applicazione' },
    h('span', { class: 'install-ic', html: icon('download', 20) }),
    h('span', { class: 'install-text' }, 'Installa Atelier Linux sul tuo dispositivo'),
    h(
      'button',
      { class: 'btn primary install-go', type: 'button', onclick: () => void promptInstall() },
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
  if (isStandalone()) return;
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
