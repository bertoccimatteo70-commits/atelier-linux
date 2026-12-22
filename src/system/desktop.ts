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
    return JSON.stringify([s.desktopIcons, s.disabledApps, s.iconStyle]);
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
  const settings = kernel.settings.get();
  if (!settings.desktopIcons) return;
  const order = settings.desktopOrder;
  const rank = (id: string): number => {
    const at = order.indexOf(id);
    return at < 0 ? 999 : at;
  };
  const sortedApps = apps
    .map((app, i) => ({ app, i }))
    .sort((a, b) => rank(a.app.id) - rank(b.app.id) || a.i - b.i)
    .map((x) => x.app);

  const wrap = h('div', {
    class: 'desk-icons',
    role: 'list',
    'aria-label': 'Applicazioni sulla scrivania',
  });
  for (const app of sortedApps) {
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
  installIconDrag(wrap);
}

/** Trascina le icone per cambiarne l'ordine; la disposizione viene salvata nelle impostazioni. */
function installIconDrag(wrap: HTMLElement): void {
  let suppressClick = false;
  wrap.addEventListener(
    'click',
    (event) => {
      if (!suppressClick) return;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );
  wrap.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const btn = (event.target as HTMLElement).closest<HTMLElement>('.desk-app');
    if (!btn || !wrap.contains(btn)) return;
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    let dragging = false;
    let ghost: HTMLElement | null = null;
    let changed = false;
    const originalOrder = [...wrap.querySelectorAll<HTMLElement>('.desk-app')].map(
      (b) => b.dataset.appId ?? '',
    );

    const moveGhost = (x: number, y: number): void => {
      if (!ghost) return;
      ghost.style.left = `${x}px`;
      ghost.style.top = `${y}px`;
    };
    const onMove = (ev: PointerEvent): void => {
      if (ev.pointerId !== pointerId) return;
      if (!dragging) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 8) return;
        dragging = true;
        suppressClick = true;
        const rect = btn.getBoundingClientRect();
        ghost = btn.cloneNode(true) as HTMLElement;
        ghost.classList.add('desk-ghost');
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        document.body.appendChild(ghost);
        btn.classList.add('dragging');
        wrap.classList.add('is-dragging');
      }
      ev.preventDefault();
      moveGhost(ev.clientX, ev.clientY);
      const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('.desk-app');
      if (under && under !== btn && wrap.contains(under)) {
        const rect = under.getBoundingClientRect();
        const after = ev.clientX > rect.left + rect.width / 2 || ev.clientY > rect.top + rect.height / 2;
        if (after) under.after(btn);
        else under.before(btn);
        changed = true;
      }
    };
    const finish = (ev: PointerEvent): void => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', finish, true);
      window.removeEventListener('pointercancel', finish, true);
      ghost?.remove();
      ghost = null;
      btn.classList.remove('dragging');
      wrap.classList.remove('is-dragging');
      if (dragging) {
        window.setTimeout(() => {
          suppressClick = false;
        }, 80);
      }
      const nextOrder = [...wrap.querySelectorAll<HTMLElement>('.desk-app')].map(
        (b) => b.dataset.appId ?? '',
      );
      if (changed && nextOrder.join('|') !== originalOrder.join('|')) {
        void kernel.settings.update({ desktopOrder: nextOrder }).catch(() => undefined);
      }
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', finish, true);
    window.addEventListener('pointercancel', finish, true);
  });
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

