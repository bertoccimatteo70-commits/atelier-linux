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
import { motionMode } from './theme';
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

function resetMagnify(bar: HTMLElement): void {
  bar.querySelectorAll<HTMLElement>('.tb-app, .dock-app').forEach((el) => {
    el.style.removeProperty('--mag');
    el.style.removeProperty('--lift');
  });
}

function installMagnify(bar: HTMLElement): void {
  let raf = 0;
  let lastX: number | null = null;
  const apply = (): void => {
    raf = 0;
    if (lastX === null) return;
    const s = kernel.settings.get();
    if (!s.dockMagnify || motionMode() !== 'on' || !window.matchMedia('(hover: hover)').matches) {
      resetMagnify(bar);
      return;
    }
    const buttons = [...bar.querySelectorAll<HTMLElement>('.tb-app, .dock-app')];
    for (const btn of buttons) {
      const rect = btn.getBoundingClientRect();
      const center = rect.left + rect.width / 2;
      const dist = Math.abs(lastX - center);
      const reach = Math.max(70, rect.width * 2.2);
      const influence = Math.max(0, 1 - dist / reach);
      const scale = 1 + influence * influence * 0.24;
      btn.style.setProperty('--mag', scale.toFixed(3));
      btn.style.setProperty('--lift', `${(influence * 9).toFixed(2)}px`);
    }
  };
  bar.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return;
      lastX = event.clientX;
      if (!raf) raf = requestAnimationFrame(apply);
    },
    { passive: true },
  );
  bar.addEventListener('pointerleave', () => {
    lastX = null;
    resetMagnify(bar);
  });
  bar.addEventListener('pointercancel', () => {
    lastX = null;
    resetMagnify(bar);
  });
}

function installRipple(bar: HTMLElement): void {
  bar.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const btn = (event.target as HTMLElement).closest<HTMLElement>('.tb-app, .dock-app, .dock-recents');
    if (!btn || motionMode() === 'off') return;
    const rect = btn.getBoundingClientRect();
    const r = Math.max(rect.width, rect.height) * 0.75;
    const dot = h('span', {
      class: 'dock-ripple',
      style: {
        left: `${event.clientX - rect.left}px`,
        top: `${event.clientY - rect.top}px`,
        width: `${r * 2}px`,
        height: `${r * 2}px`,
      },
    });
    btn.appendChild(dot);
    window.setTimeout(() => dot.remove(), 520);
  });
}

function installTooltip(bar: HTMLElement): void {
  let tip: HTMLElement | null = null;
  const hide = (): void => {
    tip?.classList.remove('show');
  };
  const show = (btn: HTMLElement): void => {
    const label = btn.getAttribute('aria-label') || btn.title;
    if (!label) return;
    if (!tip) {
      tip = h('div', { class: 'dock-tip-pop', 'aria-hidden': 'true' });
      document.body.appendChild(tip);
    }
    tip.textContent = label;
    const rect = btn.getBoundingClientRect();
    tip.style.left = `${rect.left + rect.width / 2}px`;
    tip.style.top = `${rect.top}px`;
    tip.classList.add('show');
  };
  bar.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'touch') return;
    const btn = (event.target as HTMLElement).closest<HTMLElement>('.dock-app, .tb-app');
    if (btn) show(btn);
  });
  bar.addEventListener('pointerout', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLElement>('.dock-app, .tb-app');
    if (btn && !btn.contains(event.relatedTarget as Node | null)) hide();
  });
  bar.addEventListener('pointerdown', hide);
  bar.addEventListener('focusout', hide);
}

export function initTaskbar(): void {
  const bar = document.getElementById('taskbar');
  if (bar) {
    installMagnify(bar);
    installRipple(bar);
    installTooltip(bar);
  }
  subscribeWindows(() => renderTaskbar());
  let lastKey = '';
  const keyOf = (): string => {
    const s = kernel.settings.get();
    return JSON.stringify([
      s.dockLabels,
      s.iconStyle,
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
  const now = Date.now();
  const dock = h('div', { class: 'tb-dock', role: 'toolbar', 'aria-label': 'Applicazioni' });
  for (const app of listAvailableApps()) {
    const isOpen = openApps.has(app.id);
    const isActive = visible?.appId === app.id;
    const appWins = wins.filter((w) => w.appId === app.id);
    const fresh = appWins.some((w) => now - w.openedAt < 750);
    const tabCount = appWins.reduce((n, w) => n + w.tabs, 0);
    dock.appendChild(
      h(
        'button',
        {
          class: `dock-app${isOpen ? ' open' : ''}${isActive ? ' active' : ''}${fresh ? ' fresh' : ''}${app.kind === 'web' ? ' is-web' : ''}`,
          type: 'button',
          'aria-label': `${app.name}${app.pwa ? ' (PWA)' : app.kind === 'web' ? ' (sito web)' : ''}`,
          title: app.name,
          dataset: { appId: app.id },
          onclick: () => {
            const win = listWindows().find((w) => w.appId === app.id);
            if (win) focusExclusive(win.id);
            else openApp(app.id);
          },
        },
        appIcon(app.id, 44),
        tabCount > 1 ? h('span', { class: 'dock-count', 'aria-hidden': 'true' }, String(tabCount)) : null,
      ),
    );
  }
  dock.appendChild(
    h(
      'button',
      {
        class: 'dock-recents',
        type: 'button',
        'aria-label': 'App recenti',
        title: 'App recenti',
        onclick: () => openRecents(),
      },
      h('span', { html: icon('recenti', 24) }),
    ),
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
  const now = Date.now();
  for (const w of wins) {
    const fresh = now - w.openedAt < 750;
    const btn = h(
      'button',
      {
        class: `tb-app${w.active ? ' active' : ''}${w.minimized ? '' : ' open'}${settings.dockLabels ? ' labeled' : ''}${fresh ? ' fresh' : ''}`,
        type: 'button',
        'aria-label': w.title,
        title: w.tabs > 1 ? `${w.title} · ${w.tabs} schede` : w.title,
        dataset: { winId: w.id, appId: w.appId },
      },
      h('span', { class: 'tb-app-ic', html: appIcon(w.appId, 26) }),
      settings.dockLabels ? h('span', { class: 'tb-app-name' }, w.title) : null,
      w.tabs > 1 ? h('span', { class: 'tb-app-count' }, String(w.tabs)) : null,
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

  const nowDate = new Date();
  const clock = h(
    'button',
    {
      class: 'tb-clock',
      type: 'button',
      'aria-label': 'Apri Orologio',
      title: 'Orologio',
      onclick: () => openApp('orologio'),
    },
    h('span', { class: 'tb-time', dataset: { liveTime: '' } }, formatTime(nowDate)),
    h('span', { class: 'tb-date', dataset: { liveDate: '' } }, formatDateShort(nowDate)),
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
