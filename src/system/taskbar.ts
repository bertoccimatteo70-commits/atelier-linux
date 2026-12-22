import { APP_LIST } from '../apps/registry';
import { kernel } from '../kernel';
import { openMenu } from '../ui/components';
import { clear, h } from '../ui/dom';
import { appIcon, icon } from '../ui/icons';
import { formatDateShort, formatTime } from './format';
import { openApp } from './shell';
import { isStartMenuOpen, subscribeStartMenu, toggleStartMenu } from './startMenu';
import { openRecents } from './tablet';
import {
  closeWindow,
  focusExclusive,
  isTabletActive,
  listWindows,
  subscribeWindows,
  toggleFromTaskbar,
} from './windows';

let statusOpen = false;
let statusEl: HTMLElement | null = null;

export function initTaskbar(): void {
  subscribeWindows(() => renderTaskbar());
  kernel.settings.subscribe(() => renderTaskbar());
  subscribeStartMenu((open) => {
    document.querySelector('.tb-start')?.classList.toggle('open', open);
  });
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
  for (const app of APP_LIST) {
    const isOpen = openApps.has(app.id);
    const isActive = visible?.appId === app.id;
    dock.appendChild(
      h('button', {
        class: `dock-app${isOpen ? ' open' : ''}${isActive ? ' active' : ''}`,
        type: 'button',
        'aria-label': app.name,
        title: app.name,
        html: appIcon(app.icon, 40),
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
  const startBtn = h('button', {
    class: `tb-start${isStartMenuOpen() ? ' open' : ''}`,
    type: 'button',
    'aria-label': 'Menu di avvio',
    title: 'Avvia',
    html: icon('start', 22),
    onclick: () => toggleStartMenu(),
  });
  const searchBtn = h(
    'button',
    {
      class: 'tb-search',
      type: 'button',
      'aria-label': 'Cerca in Atelier',
      onclick: () => openApp('google'),
    },
    h('span', { class: 'tb-search-ic', html: icon('search', 16) }),
    h('span', { class: 'tb-search-label' }, 'Cerca in Atelier'),
  );

  const appBtns = h('div', { class: 'tb-apps' });
  for (const w of listWindows()) {
    const btn = h('button', {
      class: `tb-app${w.active ? ' active' : ''}${w.minimized ? '' : ' open'}`,
      type: 'button',
      'aria-label': w.title,
      title: w.title,
      html: appIcon(w.appId, 26),
      onclick: () => toggleFromTaskbar(w.id),
    });
    btn.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      openMenu(
        [{ label: 'Chiudi finestra', icon: 'close', action: () => closeWindow(w.id) }],
        event.clientX,
        event.clientY,
      );
    });
    appBtns.appendChild(btn);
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
    h('span', { class: 'tb-date' }, formatDateShort(now)),
  );

  const settings = kernel.settings.get();
  const about = kernel.system.about();
  const modeLabel =
    settings.mode === 'auto' ? 'Automatica' : settings.mode === 'desktop' ? 'Desktop' : 'Tablet';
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
      h('span', {}, 'Dati'),
      h('strong', {}, 'In questo browser'),
    ),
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
      'Informazioni',
    ),
  );
  statusEl = pop;
  const statusBtn = h('button', {
    class: 'tb-status',
    type: 'button',
    'aria-label': 'Stato del sistema',
    title: 'Stato',
    html: '<span class="tb-dot"></span>',
    onclick: () => {
      statusOpen = !statusOpen;
      pop.classList.toggle('open', statusOpen);
    },
  });

  bar.append(
    h('div', { class: 'tb-left' }),
    h('div', { class: 'tb-center' }, startBtn, searchBtn, appBtns),
    h('div', { class: 'tb-right' }, clock, statusBtn, pop),
  );
}
