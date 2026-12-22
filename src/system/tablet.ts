import { kernel } from '../kernel';
import type { UiMode } from '../kernel/types';
import { emptyState } from '../ui/components';
import { clear, h } from '../ui/dom';
import { appIcon, icon } from '../ui/icons';
import { renderDesktopHome } from './desktop';
import { formatDateShort, formatTime } from './format';
import { closeStartMenu } from './startMenu';
import { renderTaskbar } from './taskbar';
import {
  closeWindow,
  focusExclusive,
  getWindowBody,
  listWindows,
  minimizeAll,
  onlyActiveVisible,
  setTabletMode,
  subscribeWindows,
  type WindowSummary,
} from './windows';

let tablet = false;
let recentsOpen = false;

export function resolveTablet(mode: UiMode): boolean {
  if (mode === 'tablet') return true;
  if (mode === 'desktop') return false;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const touch = navigator.maxTouchPoints > 0;
  const short = Math.min(window.innerWidth, window.innerHeight);
  return coarse || (touch && short <= 1024);
}

export function isTabletActive(): boolean {
  return tablet;
}

export function initTablet(): void {
  const onViewportChange = (): void => {
    if (resolveTablet(kernel.settings.get().mode) !== tablet) applyMode();
  };
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('orientationchange', () => window.setTimeout(onViewportChange, 150));
  subscribeWindows(() => {
    if (tablet) {
      renderStrip();
      if (recentsOpen) renderRecents();
    }
  });
  renderStrip();
  applyMode();

  let tracking = false;
  let startY = 0;
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!tablet) return;
      if (event.clientY >= window.innerHeight - 24) {
        tracking = true;
        startY = event.clientY;
      }
    },
    true,
  );
  document.addEventListener(
    'pointermove',
    (event) => {
      if (!tracking) return;
      if (startY - event.clientY > 70) {
        tracking = false;
        openRecents();
      }
    },
    true,
  );
  document.addEventListener('pointerup', () => { tracking = false; }, true);
  document.addEventListener('pointercancel', () => { tracking = false; }, true);
}

export function applyMode(): void {
  const next = resolveTablet(kernel.settings.get().mode);
  tablet = next;
  document.documentElement.classList.toggle('mode-tablet', tablet);
  document.getElementById('shell')?.classList.toggle('mode-tablet', tablet);
  setTabletMode(tablet);
  if (tablet) {
    closeStartMenu();
    onlyActiveVisible();
  } else {
    closeRecents();
  }
  renderDesktopHome();
  renderStrip();
  renderTaskbar();
  if (recentsOpen) renderRecents();
}

function renderStrip(): void {
  const strip = document.getElementById('topstrip');
  if (!strip) return;
  clear(strip);
  if (!tablet) return;
  const settings = kernel.settings.get();
  const now = new Date();
  strip.append(
    h(
      'div',
      { class: 'strip-left' },
      h('span', { class: 'strip-time', dataset: { liveTime: '' } }, formatTime(now)),
      h('span', { class: 'strip-date' }, formatDateShort(now)),
    ),
    h(
      'div',
      { class: 'strip-mid' },
      h(
        'span',
        { class: 'strip-status' },
        h('span', { class: 'strip-dot' }),
        `${settings.username} · Locale`,
      ),
    ),
    h('button', {
      class: 'strip-home',
      type: 'button',
      'aria-label': 'Torna alla schermata iniziale',
      title: 'Schermata iniziale',
      html: icon('home', 22),
      onclick: () => goHome(),
    }),
  );
}

export function goHome(): void {
  closeRecents();
  minimizeAll();
}

export function openRecents(): void {
  if (!tablet) return;
  recentsOpen = true;
  renderRecents();
  const el = document.getElementById('recents');
  if (el) el.hidden = false;
}

export function closeRecents(): void {
  if (!recentsOpen) return;
  recentsOpen = false;
  const el = document.getElementById('recents');
  if (el) {
    el.hidden = true;
    clear(el);
  }
}

function renderRecents(): void {
  const el = document.getElementById('recents');
  if (!el) return;
  clear(el);
  if (!recentsOpen) return;
  const wins = listWindows();
  const panel = h('div', { class: 'recents-panel', role: 'dialog', 'aria-label': 'App recenti' });
  panel.appendChild(
    h(
      'div',
      { class: 'recents-head' },
      h('h2', { class: 'recents-title' }, 'App recenti'),
      h(
        'div',
        { class: 'recents-head-actions' },
        h(
          'button',
          {
            class: 'btn',
            type: 'button',
            onclick: () => {
              goHome();
              closeRecents();
            },
          },
          h('span', { html: icon('home', 16) }),
          'Schermata iniziale',
        ),
        h('button', {
          class: 'icon-btn',
          type: 'button',
          'aria-label': 'Chiudi app recenti',
          html: icon('close', 18),
          onclick: () => closeRecents(),
        }),
      ),
    ),
  );
  if (!wins.length) {
    panel.appendChild(
      emptyState({
        icon: 'recenti',
        title: 'Nessuna app aperta',
        text: 'Le app aperte compaiono qui per passare dall’una all’altra in un tocco.',
      }),
    );
  } else {
    const strip = h('div', { class: 'recents-strip' });
    for (const w of wins) strip.appendChild(renderCard(w));
    panel.appendChild(strip);
  }
  const backdrop = h('div', { class: 'recents-backdrop' });
  backdrop.addEventListener('pointerdown', () => closeRecents());
  el.append(backdrop, panel);
}

function renderCard(w: WindowSummary): HTMLElement {
  const preview = h('div', { class: 'recent-preview' });
  const body = getWindowBody(w.id);
  if (body) {
    try {
      const rect = body.getBoundingClientRect();
      if (rect.width > 20 && rect.height > 20) {
        const clone = body.cloneNode(true) as HTMLElement;
      clone.classList.add('recent-clone');
      clone.removeAttribute('id');
      clone.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
        const scale = Math.min(224 / Math.max(1, rect.width), 150 / Math.max(1, rect.height));
        clone.style.width = `${rect.width}px`;
        clone.style.height = `${rect.height}px`;
        clone.style.transform = `scale(${scale})`;
        preview.appendChild(clone);
      }
    } catch {
      /* anteprima non disponibile */
    }
  }
  if (!preview.firstChild) {
    preview.appendChild(h('div', { class: 'recent-fallback', html: appIcon(w.appId, 56) }));
  }

  let swiped = false;
  const openIt = (): void => {
    closeRecents();
    focusExclusive(w.id);
  };
  const card = h(
    'div',
    { class: 'recent-card', role: 'button', tabindex: 0, 'aria-label': `Apri ${w.title}` },
    preview,
    h(
      'div',
      { class: 'recent-headrow' },
      h('span', { class: 'recent-ic', html: appIcon(w.appId, 26) }),
      h('span', { class: 'recent-title' }, w.title),
      h('button', {
        class: 'recent-close',
        type: 'button',
        'aria-label': `Chiudi ${w.title}`,
        title: 'Chiudi',
        html: icon('close', 16),
      }),
    ),
  );
  card.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('.recent-close')) return;
    if (swiped) {
      swiped = false;
      return;
    }
    openIt();
  });
  card.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openIt();
    }
  });
  card.querySelector('.recent-close')?.addEventListener('click', (event) => {
    event.stopPropagation();
    closeWindow(w.id);
  });

  let startY = 0;
  let tracking = false;
  card.addEventListener('pointerdown', (event) => {
    if ((event.target as HTMLElement).closest('.recent-close')) return;
    tracking = true;
    startY = event.clientY;
  });
  card.addEventListener('pointermove', (event) => {
    if (!tracking) return;
    if (startY - event.clientY > 60) {
      tracking = false;
      swiped = true;
      closeWindow(w.id);
    }
  });
  card.addEventListener('pointerup', () => { tracking = false; });
  card.addEventListener('pointercancel', () => { tracking = false; });
  return card;
}
