import { getApp, listAvailableApps } from '../apps/registry';
import { openExternalUrl } from '../apps/webapp';
import { kernel } from '../kernel';
import type { WallpaperId } from '../kernel/types';
import { openMenu, onLongPress, type MenuItem } from '../ui/components';
import { clear, h } from '../ui/dom';
import { appIcon } from '../ui/icons';
import { notify } from './notifications';
import { openApp } from './shell';
import { subscribeWebApps } from './webapps';
import { WALLPAPER_OPTIONS } from './wallpapers';
import { isTabletActive } from './windows';

let lastPointer = 'mouse';

export function initDesktop(): void {
  const desk = document.getElementById('desktop');
  if (!desk) return;
  desk.addEventListener(
    'pointerdown',
    (event) => {
      lastPointer = event.pointerType || 'mouse';
    },
    true,
  );
  desk.addEventListener('contextmenu', (event) => {
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea')) return;
    event.preventDefault();
    const appBtn = target.closest<HTMLElement>('.desk-app');
    if (appBtn?.dataset.appId) openIconMenu(appBtn.dataset.appId, event.clientX, event.clientY);
    else if (!isTabletActive()) openDesktopMenu(event.clientX, event.clientY);
  });
  onLongPress(desk, (x, y) => {
    if (isTabletActive()) openDesktopMenu(x, y);
  });
  let lastKey = '';
  const keyOf = (): string => {
    const s = kernel.settings.get();
    return JSON.stringify([s.desktopIcons, s.disabledApps]);
  };
  lastKey = keyOf();
  kernel.settings.subscribe(() => {
    const next = keyOf();
    if (next !== lastKey) {
      lastKey = next;
      renderDesktopHome();
    }
  });
  subscribeWebApps(() => renderDesktopHome());
  renderDesktopHome();
}

export function renderDesktopHome(): void {
  const desk = document.getElementById('desktop');
  if (!desk) return;
  clear(desk);
  const tablet = isTabletActive();
  desk.classList.toggle('home', tablet);
  const apps = listAvailableApps();
  if (tablet) {
    renderTabletHome(desk, apps);
    return;
  }
  if (!kernel.settings.get().desktopIcons) return;

  const wrap = h('div', {
    class: 'desk-icons',
    role: 'list',
    'aria-label': 'Applicazioni sulla scrivania',
  });
  for (const app of apps) {
    const badge =
      app.kind === 'web'
        ? h('span', { class: `desk-badge${app.pwa ? ' pwa' : ''}` }, app.pwa ? 'PWA' : 'WEB')
        : null;
    const btn = h(
      'button',
      {
        class: 'desk-app',
        type: 'button',
        role: 'listitem',
        'aria-label': `Apri ${app.name}`,
        title: `${app.name} — doppio clic per aprire`,
        dataset: { appId: app.id },
      },
      h('span', { class: 'desk-ic' }, h('span', { class: 'desk-ic-in', html: appIcon(app.id, 52) })),
      h('span', { class: 'desk-name' }, app.name),
      badge,
    );
    btn.addEventListener('dblclick', () => openApp(app.id));
    btn.addEventListener('click', (event) => {
      if (lastPointer !== 'mouse') {
        openApp(app.id);
        return;
      }
      if (event.detail === 1) {
        desk.querySelectorAll('.desk-app.selected').forEach((el) => el.classList.remove('selected'));
        btn.classList.add('selected');
      }
    });
    btn.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openApp(app.id);
      }
    });
    wrap.appendChild(btn);
  }
  desk.appendChild(wrap);
}

function renderTabletHome(desk: HTMLElement, apps: ReturnType<typeof listAvailableApps>): void {
  const settings = kernel.settings.get();
  desk.appendChild(
    h(
      'div',
      { class: 'home-wrap' },
      h(
        'div',
        { class: 'home-head' },
        h('h1', { class: 'home-title' }, 'Atelier Linux'),
        h('p', { class: 'home-sub' }, `Ciao, ${settings.username}. Scegli un’applicazione.`),
      ),
      h(
        'div',
        { class: 'home-grid' },
        apps.map((app) =>
          h(
            'button',
            {
              class: 'home-app',
              type: 'button',
              'aria-label': `Apri ${app.name}`,
              onclick: () => openApp(app.id),
            },
            app.kind === 'web'
              ? h('span', { class: `home-badge${app.pwa ? ' pwa' : ''}` }, app.pwa ? 'PWA' : 'WEB')
              : null,
            h('span', { class: 'home-app-ic', html: appIcon(app.id, 56) }),
            h('span', { class: 'home-app-name' }, app.name),
          ),
        ),
      ),
    ),
  );
}

function openIconMenu(appId: string, x: number, y: number): void {
  const app = getApp(appId);
  if (!app) return;
  const items: MenuItem[] = [
    { label: 'Apri', icon: 'play', action: () => openApp(app.id) },
  ];
  if (app.kind === 'web' && app.url) {
    items.push({
      label: 'Apri in scheda',
      icon: 'external',
      action: () => {
        if (!openExternalUrl(app.url!)) {
          notify({
            title: 'Scheda bloccata',
            body: 'Il browser ha bloccato la nuova scheda. Consentile e riprova.',
            tone: 'error',
            icon: 'warning',
          });
        }
      },
    });
  }
  items.push(
    { separator: true },
    {
      label: app.kind === 'web' ? 'Gestisci app web' : 'Impostazioni app',
      icon: 'sistema',
      action: () => {
        openApp('impostazioni', { view: app.kind === 'web' ? 'web' : 'applicazioni' });
      },
    },
  );
  openMenu(items, x, y);
}

function openDesktopMenu(x: number, y: number): void {
  const settings = kernel.settings.get();
  const current = settings.wallpaper;
  const ids = WALLPAPER_OPTIONS.map((o) => o.id);
  const idx = ids.indexOf(current as Exclude<WallpaperId, 'custom'>);
  const nextId = ids[(idx + 1) % ids.length] ?? 'auto';
  const nextLabel = WALLPAPER_OPTIONS.find((o) => o.id === nextId)?.label ?? '';
  openMenu(
    [
      { label: 'Negozio', icon: 'download', action: () => openApp('negozio') },
      { label: 'Apri Note', icon: 'note', action: () => openApp('note') },
      { label: 'Apri File', icon: 'folder', action: () => openApp('file') },
      {
        label: `Cambia sfondo (${nextLabel})`,
        icon: 'wall',
        action: () => {
          void kernel.settings.update({ wallpaper: nextId }).catch((error: unknown) => {
            notify({
              title: 'Sfondo non cambiato',
              body: error instanceof Error ? error.message : 'Riprova.',
              tone: 'error',
              icon: 'warning',
            });
          });
        },
      },
      { separator: true },
      { label: 'Impostazioni', icon: 'aspetto', action: () => openApp('impostazioni') },
    ],
    x,
    y,
  );
}

