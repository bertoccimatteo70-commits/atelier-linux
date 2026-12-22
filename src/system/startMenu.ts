import { APP_LIST } from '../apps/registry';
import { kernel } from '../kernel';
import { confirmDialog } from '../ui/components';
import { clear, h } from '../ui/dom';
import { appIcon, icon } from '../ui/icons';
import { openApp } from './shell';

let panel: HTMLElement | null = null;
let isOpen = false;
const listeners = new Set<(open: boolean) => void>();

export function subscribeStartMenu(cb: (open: boolean) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function emit(): void {
  for (const cb of [...listeners]) cb(isOpen);
}

export function isStartMenuOpen(): boolean {
  return isOpen;
}

export function initStartMenu(): void {
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!isOpen) return;
      const target = event.target as HTMLElement;
      if (panel && panel.contains(target)) return;
      if (target.closest('.tb-start')) return;
      closeStartMenu();
    },
    true,
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (isOpen && event.key === 'Escape') {
        event.stopPropagation();
        closeStartMenu();
      }
    },
    true,
  );
}

export function closeStartMenu(): void {
  if (!isOpen) return;
  isOpen = false;
  panel?.remove();
  panel = null;
  emit();
}

export function openStartMenu(): void {
  if (isOpen) return;
  if (document.documentElement.classList.contains('mode-tablet')) return;
  isOpen = true;
  const settings = kernel.settings.get();

  const grid = h('div', { class: 'start-grid' });
  const search = h('input', {
    type: 'search',
    placeholder: 'Cerca applicazioni',
    'aria-label': 'Cerca applicazioni',
    autocomplete: 'off',
    spellcheck: false,
  });
  const none = h('p', { class: 'start-none', hidden: true }, 'Nessuna applicazione trovata.');

  const renderApps = (): void => {
    clear(grid);
    const q = search.value.trim().toLowerCase();
    const list = APP_LIST.filter(
      (app) =>
        !q || app.name.toLowerCase().includes(q) || app.description.toLowerCase().includes(q),
    );
    for (const app of list) {
      grid.appendChild(
        h(
          'button',
          {
            class: 'start-app',
            type: 'button',
            onclick: () => {
              closeStartMenu();
              openApp(app.id);
            },
          },
          h('span', { class: 'start-app-ic', html: appIcon(app.icon, 46) }),
          h('span', { class: 'start-app-name' }, app.name),
        ),
      );
    }
    none.hidden = list.length > 0;
  };
  renderApps();
  search.addEventListener('input', renderApps);
  search.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const first = grid.querySelector<HTMLButtonElement>('.start-app');
      first?.click();
    }
  });

  const reboot = async (): Promise<void> => {
    closeStartMenu();
    const ok = await confirmDialog({
      title: 'Riavviare il sistema?',
      body: 'Le finestre aperte si chiuderanno. File e impostazioni restano.',
      confirmLabel: 'Riavvia',
    });
    if (ok) location.reload();
  };

  panel = h(
    'div',
    { class: 'start', role: 'dialog', 'aria-label': 'Menu di avvio' },
    h(
      'div',
      { class: 'start-search' },
      h('span', { class: 'start-search-ic', html: icon('search', 18) }),
      search,
    ),
    h('div', { class: 'start-label' }, 'Applicazioni'),
    grid,
    none,
    h(
      'div',
      { class: 'start-foot' },
      h(
        'div',
        { class: 'start-user' },
        h('span', { class: 'start-user-ic', html: icon('user', 17) }),
        h('span', {}, settings.username),
      ),
      h(
        'div',
        { class: 'start-foot-actions' },
        h(
          'button',
          {
            class: 'btn',
            type: 'button',
            onclick: () => {
              closeStartMenu();
              openApp('impostazioni', { view: 'informazioni' });
            },
          },
          h('span', { html: icon('info', 16) }),
          'Informazioni',
        ),
        h(
          'button',
          { class: 'btn', type: 'button', onclick: () => void reboot() },
          h('span', { html: icon('reset', 16) }),
          'Riavvia',
        ),
      ),
    ),
  );
  (document.getElementById('overlays') ?? document.body).appendChild(panel);
  emit();
  search.focus();
}

export function toggleStartMenu(): void {
  if (isOpen) closeStartMenu();
  else openStartMenu();
}
