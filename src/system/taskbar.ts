import { listAvailableApps } from '../apps/registry';
import { kernel } from '../kernel';
import { openMenu } from '../ui/components';
import { clear, h } from '../ui/dom';
import { appIcon, icon } from '../ui/icons';
import { formatDateShort, formatTime } from './format';
import { canInstall, promptInstall } from './install';
import { openApp } from './shell';
import { isStartMenuOpen, openStartMenu, subscribeStartMenu, toggleStartMenu } from './startMenu';
import { openRecents } from './tablet';
import { subscribeWebApps } from './webapps';
import {
  closeWindow,
  focusExclusive,
  isTabletActive,
  listWindows,
  minimizeWindow,
  subscribeWindows,
  toggleFromTaskbar,
  toggleMaximize,
} from './windows';

let statusOpen = false;
let statusEl: HTMLElement | null = null;

export function initTaskbar(): void {
  subscribeWindows(() => renderTaskbar());
  let lastKey = '';
  const keyOf = (): string => {
    const s = kernel.settings.get();
    return JSON.stringify([
      s.dockLabels,
      s.disabledApps,
      s.locale,
      s.clock24h,
      s.showSeconds,
      s.dateFormat,
      s.mode,
      s.username,
      s.mode === 'auto' ? window.matchMedia('(pointer: coarse)').matches : false,
    ]);
  };
  lastKey = keyOf();
  kernel.settings.subscribe(() => {
    const next = keyOf();
    if (next !== lastKey) {
      lastKey = next;
      renderTaskbar();
    }
  });
  subscribeWebApps(() => renderTaskbar());
  subscribeStartMenu((open) => {
    document.querySelector('.tb-start')?.classList.toggle('open', open);
  });
  window.addEventListener('online', () => renderTaskbar());
  window.addEventListener('offline', () => renderTaskbar());
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!statusOpen) return;
      const target = event.target as HTMLElement;
      if (!target.closest('.status-pop') && !target.closest('.tb-status')) {
        statusOpen = false;
        statusEl?.classList.remove('open');
      }
    },
    true,
  );
  renderTaskbar();
}

export function renderTaskbar(): void {
  const bar = document.getElementById('taskbar');
  if (!bar) return;
  clear(bar);
  statusOpen = false;
  statusEl = null;
  if (isTabletActive()) {
    renderDock(bar);
    return;
  }
  renderDesktopBar(bar);
}

function renderDock(bar: HTMLElement): void {
  const wins = listWindows();
  const visible = wins.find((w) => !w.minimized);
  const openApps = new Set(wins.map((w) => w.appId));
  const dock = h('div', { class: 'tb-dock', role: 'toolbar', 'aria-label': 'Applicazioni' });
  for (const app of listAvailableApps()) {
    const isOpen = openApps.has(app.id);
    const isActive = visible?.appId === app.id;
    dock.appendChild(
      h('button', {
        class: `dock-app${isOpen ? ' open' : ''}${isActive ? ' active' : ''}${app.kind === 'web' ? ' is-web' : ''}`,
        type: 'button',
        'aria-label': `${app.name}${app.pwa ? ' (PWA)' : app.kind === 'web' ? ' (sito web)' : ''}`,
        title: app.name,
        html: appIcon(app.id, 44),
        onclick: () => {
          const win = listWindows().find((w) => w.appId === app.id);
          if (win) focusExclusive(win.id);
          else openApp(app.id);
        },
      }),
    );
  }
  dock.appendChild(
    h('button', {
      class: 'dock-recents',
      type: 'button',
      'aria-label': 'App recenti',
      title: 'App recenti',
      html: icon('recenti', 24),
      onclick: () => openRecents(),
    }),
  );
  bar.appendChild(dock);
}

function renderDesktopBar(bar: HTMLElement): void {
  const settings = kernel.settings.get();
  const startBtn = h('button', {
    class: `tb-start${isStartMenuOpen() ? ' open' : ''}`,
    type: 'button',
    'aria-label': 'Menu di avvio',
    title: 'Avvia (Ctrl+K)',
    html: icon('start', 22),
    onclick: () => toggleStartMenu(),
  });
  const searchBtn = h(
    'button',
    {
      class: 'tb-search',
      type: 'button',
      'aria-label': 'Cerca in Atelier',
      title: 'Cerca app, file e note (Ctrl+K)',
      onclick: () => openStartMenu(),
    },
    h('span', { class: 'tb-search-ic', html: icon('search', 16) }),
    h('span', { class: 'tb-search-label' }, 'Cerca'),
  );

  const center = h('div', { class: 'tb-center tb-apps', role: 'group', 'aria-label': 'Finestre aperte' });
  const wins = listWindows();
  for (const w of wins) {
    const btn = h(
      'button',
      {
        class: `tb-app${w.active ? ' active' : ''}${w.minimized ? '' : ' open'}${settings.dockLabels ? ' labeled' : ''}`,
        type: 'button',
        'aria-label': w.title,
        title: w.title,
      },
      h('span', { class: 'tb-app-ic', html: appIcon(w.appId, 26) }),
      settings.dockLabels ? h('span', { class: 'tb-app-name' }, w.title) : null,
    );
    btn.addEventListener('click', () => toggleFromTaskbar(w.id));
    btn.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      openMenu(
        [
          {
            label: w.active ? 'Riduci' : 'Porta in primo piano',
            icon: w.active ? 'minimize' : 'maximize',
            action: () => {
              if (w.active) minimizeWindow(w.id);
              else toggleFromTaskbar(w.id);
            },
          },
          { label: 'Ingrandisci / ripristina', icon: 'maximize', action: () => toggleMaximize(w.id) },
          { separator: true },
          { label: 'Chiudi finestra', icon: 'close', danger: true, action: () => closeWindow(w.id) },
        ],
        event.clientX,
        event.clientY,
      );
    });
    center.appendChild(btn);
  }
  if (!wins.length) {
    center.appendChild(h('span', { class: 'tb-empty' }, 'Nessuna app aperta'));
  }

  const now = new Date();
  const clock = h(
    'button',
    {
      class: 'tb-clock',
      type: 'button',
      'aria-label': 'Apri Orologio',
      title: 'Orologio',
      onclick: () => openApp('orologio'),
    },
    h('span', { class: 'tb-time', dataset: { liveTime: '' } }, formatTime(now)),
    h('span', { class: 'tb-date', dataset: { liveDate: '' } }, formatDateShort(now)),
  );

  const online = navigator.onLine !== false;
  const about = kernel.system.about();
  const modeLabel =
    settings.mode === 'auto' ? 'Automatica' : settings.mode === 'desktop' ? 'Desktop' : 'Tablet';
  const installBtn = canInstall()
    ? h(
        'button',
        {
          class: 'btn primary status-install',
          type: 'button',
          onclick: () => {
            statusOpen = false;
            pop.classList.remove('open');
            void promptInstall();
          },
        },
        h('span', { html: icon('download', 16) }),
        'Installa app',
      )
    : null;
  const pop = h(
    'div',
    { class: 'status-pop', role: 'status' },
    h(
      'div',
      { class: 'status-row' },
      h('span', { class: 'status-avatar', html: icon('user', 18) }),
      h(
        'div',
        {},
        h('div', { class: 'status-name' }, settings.username),
        h('div', { class: 'status-sub' }, `${about.name} ${about.version}`),
      ),
    ),
    h(
      'div',
      { class: 'status-line' },
      h('span', {}, 'Modalità'),
      h('strong', {}, modeLabel),
    ),
    h(
      'div',
      { class: 'status-line' },
      h('span', {}, 'Rete'),
      h('strong', { class: online ? 'ok' : 'off' }, online ? 'Connesso' : 'Offline'),
    ),
    h(
      'div',
      { class: 'status-line' },
      h('span', {}, 'Dati'),
      h('strong', {}, 'In questo browser'),
    ),
    installBtn,
    h(
      'button',
      {
        class: 'btn',
        type: 'button',
        onclick: () => {
          statusOpen = false;
          pop.classList.remove('open');
          openApp('impostazioni', { view: 'informazioni' });
        },
      },
      h('span', { html: icon('sistema', 16) }),
      'Informazioni',
    ),
  );
  statusEl = pop;
  const statusBtn = h(
    'button',
    {
      class: 'tb-status',
      type: 'button',
      'aria-label': online ? 'Stato del sistema: connesso' : 'Stato del sistema: offline',
      title: online ? 'Connesso' : 'Offline',
      html: online
        ? '<span class="tb-dot"></span>'
        : `<span class="tb-dot offline"></span><span class="tb-net-off">${icon('wifi-off', 15)}</span>`,
      onclick: () => {
        statusOpen = !statusOpen;
        pop.classList.toggle('open', statusOpen);
      },
    },
  );

  bar.append(
    h('div', { class: 'tb-left' }, startBtn, searchBtn),
    center,
    h('div', { class: 'tb-right' }, clock, statusBtn, pop),
  );
}

