import { listAvailableApps } from '../apps/registry';
import { searchAll, type SearchGroup, type SearchItem } from '../apps/google/search';
import { kernel } from '../kernel';
import { confirmDialog } from '../ui/components';
import { clear, h } from '../ui/dom';
import { appIcon, icon, type IconName } from '../ui/icons';
import { openApp, openFile } from './shell';

let panel: HTMLElement | null = null;
let isOpen = false;
let searchSeq = 0;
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
      if (target.closest('.tb-start') || target.closest('.tb-search')) return;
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

function searchIcon(item: SearchItem): string {
  const map: Record<string, IconName> = {
    file: 'file',
    note: 'note',
    settings: 'sistema',
    guide: 'info',
  };
  if (item.kind === 'app' && item.action.type === 'app') return appIcon(item.action.id, 26);
  return icon(map[item.kind] ?? 'file', 17);
}

export function openStartMenu(): void {
  if (isOpen) {
    panel?.querySelector<HTMLInputElement>('input')?.focus();
    return;
  }
  if (document.documentElement.classList.contains('mode-tablet')) return;
  isOpen = true;
  const settings = kernel.settings.get();
  const apps = listAvailableApps();

  const grid = h('div', { class: 'start-grid' });
  const search = h('input', {
    type: 'search',
    placeholder: 'Cerca app, file e note',
    'aria-label': 'Cerca applicazioni, file e note',
    autocomplete: 'off',
    spellcheck: false,
  });
  const label = h('div', { class: 'start-label' }, 'Applicazioni');
  const none = h('p', { class: 'start-none', hidden: true }, 'Nessun risultato.');
  const results = h('div', { class: 'start-results', hidden: true });

  const renderApps = (): void => {
    clear(grid);
    const q = search.value.trim().toLowerCase();
    const list = apps.filter(
      (app) =>
        !q ||
        app.name.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q) ||
        (app.category ?? '').toLowerCase().includes(q),
    );
    for (const app of list) {
      grid.appendChild(
        h(
          'button',
          {
            class: 'start-app',
            type: 'button',
            title: app.description,
            onclick: () => {
              closeStartMenu();
              openApp(app.id);
            },
          },
          app.kind === 'web'
            ? h('span', { class: `start-badge${app.pwa ? ' pwa' : ''}` }, app.pwa ? 'PWA' : 'WEB')
            : null,
          h('span', { class: 'start-app-ic', html: appIcon(app.id, 46) }),
          h('span', { class: 'start-app-name' }, app.name),
        ),
      );
    }
    label.textContent = q ? `Applicazioni (${list.length})` : 'Applicazioni';
    label.hidden = q.length > 0 && list.length === 0;
    grid.hidden = list.length === 0;
  };

  const runItem = (item: SearchItem): void => {
    const action = item.action;
    if (action.type === 'settings') {
      closeStartMenu();
      openApp('impostazioni', { view: action.view });
    } else if (action.type === 'file') {
      closeStartMenu();
      void openFile(action.path);
    } else if (action.type === 'guide') {
      closeStartMenu();
      void openFile('/sistema/guida.txt');
    } else if (action.type === 'app') {
      closeStartMenu();
      openApp(action.id);
    }
  };

  const renderGroups = (groups: SearchGroup[]): void => {
    clear(results);
    const interesting = groups.filter((g) => g.kind !== 'app');
    if (!interesting.length) {
      results.hidden = true;
      return;
    }
    results.hidden = false;
    for (const group of interesting) {
      results.appendChild(h('div', { class: 'start-label' }, group.label));
      for (const item of group.items.slice(0, 4)) {
        results.appendChild(
          h(
            'button',
            { class: 'start-result', type: 'button', onclick: () => runItem(item) },
            h('span', { class: 'start-result-ic', html: searchIcon(item) }),
            h(
              'span',
              { class: 'start-result-main' },
              h('span', { class: 'start-result-title' }, item.title),
              item.subtitle ? h('span', { class: 'start-result-sub' }, item.subtitle) : null,
            ),
          ),
        );
      }
    }
  };

  search.addEventListener('input', () => {
    renderApps();
    const q = search.value.trim();
    const hasApps = apps.some(
      (app) =>
        app.name.toLowerCase().includes(q.toLowerCase()) ||
        app.description.toLowerCase().includes(q.toLowerCase()),
    );
    none.hidden = true;
    const mine = ++searchSeq;
    if (q.length < 2) {
      clear(results);
      results.hidden = true;
      none.hidden = q.length === 0 || hasApps;
      return;
    }
    window.setTimeout(() => {
      void searchAll(q)
        .then((groups) => {
          if (mine !== searchSeq || !isOpen) return;
          renderGroups(groups);
          const totalApps = apps.filter(
            (app) =>
              app.name.toLowerCase().includes(q.toLowerCase()) ||
              app.description.toLowerCase().includes(q.toLowerCase()),
          ).length;
          const others = groups
            .filter((g) => g.kind !== 'app')
            .reduce((n, g) => n + Math.min(4, g.items.length), 0);
          none.hidden = totalApps + others > 0;
        })
        .catch(() => undefined);
    }, 160);
  });
  search.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const first =
        grid.querySelector<HTMLButtonElement>('.start-app') ??
        results.querySelector<HTMLButtonElement>('.start-result');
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
      h('kbd', { class: 'start-kbd' }, 'Ctrl K'),
    ),
    label,
    grid,
    none,
    results,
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
              openApp('negozio');
            },
          },
          h('span', { html: icon('download', 16) }),
          'Negozio',
        ),
        h(
          'button',
          {
            class: 'btn',
            type: 'button',
            onclick: () => {
              closeStartMenu();
              openApp('impostazioni');
            },
          },
          h('span', { html: icon('aspetto', 16) }),
          'Impostazioni',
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
  renderApps();
  search.focus();
}

export function toggleStartMenu(): void {
  if (isOpen) closeStartMenu();
  else openStartMenu();
}
