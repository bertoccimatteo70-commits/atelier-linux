import { getApp, isAppEnabled, listAvailableApps } from '../apps/registry';
import { kernel } from '../kernel';
import { openMenu, type MenuItem } from '../ui/components';
import { h } from '../ui/dom';
import { appIcon, icon } from '../ui/icons';
import { motionMode } from './theme';
import type {
  AppContext,
  AppDefinition,
  AppId,
  AppInstance,
  NotifyOptions,
  OpenArgs,
  WindowHandle,
} from './types';

type WinMode = 'float' | 'max' | 'left' | 'right';

interface TabRec {
  id: string;
  appId: AppId;
  pid: number;
  def: AppDefinition;
  title: string;
  pane: HTMLElement;
  instance: AppInstance | undefined;
  closing: boolean;
}

interface WinRec {
  id: string;
  def: AppDefinition;
  tabs: TabRec[];
  activeTab: string;
  el: HTMLElement;
  bar: HTMLElement;
  barTitle: HTMLElement;
  iconEl: HTMLElement;
  titleText: HTMLElement;
  tabStrip: HTMLElement;
  panes: HTMLElement;
  x: number;
  y: number;
  w: number;
  h: number;
  mode: WinMode;
  minimized: boolean;
  z: number;
  closing: boolean;
  openedAt: number;
}

export interface WinHost {
  openApp(id: AppId, args?: OpenArgs): void;
  openFile(path: string): void;
  notify(opts: NotifyOptions): void;
}

export interface WindowSummary {
  id: string;
  appId: AppId;
  title: string;
  pid: number;
  minimized: boolean;
  active: boolean;
  tabs: number;
  openedAt: number;
}

const wins = new Map<string, WinRec>();
const order: string[] = [];
const listeners = new Set<() => void>();
let host: WinHost | null = null;
let seq = 1;
let zTop = 10;
let tabletMode = false;
let previewEl: HTMLElement | null = null;
let previewLabel: HTMLElement | null = null;
let motionStyle: MotionLevelLite = 'on';
type MotionLevelLite = 'on' | 'essenziale' | 'off';

export function setWindowHost(next: WinHost): void {
  host = next;
}

export function subscribeWindows(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function notifyChange(): void {
  for (const cb of [...listeners]) {
    try {
      cb();
    } catch (error) {
      console.error(error);
    }
  }
}

function container(): HTMLElement {
  return document.getElementById('windows') ?? document.body;
}

function area(): { w: number; h: number } {
  const css = getComputedStyle(document.documentElement);
  const fromVar = parseFloat(css.getPropertyValue('--taskbar-h'));
  const bar = Number.isFinite(fromVar) && fromVar > 0 ? fromVar : 56;
  return { w: window.innerWidth, h: Math.max(200, window.innerHeight - (tabletMode ? 0 : bar)) };
}

export function setTabletMode(on: boolean): void {
  tabletMode = on;
  if (on) hidePreview();
}

export function isTabletActive(): boolean {
  return tabletMode;
}

function activeTabOf(rec: WinRec): TabRec {
  return rec.tabs.find((t) => t.id === rec.activeTab) ?? rec.tabs[0]!;
}

function activeId(): string | null {
  let top: WinRec | null = null;
  for (const w of wins.values()) {
    if (w.minimized || w.closing) continue;
    if (!top || w.z > top.z) top = w;
  }
  return top?.id ?? null;
}

function syncActive(): void {
  const id = activeId();
  for (const w of wins.values()) w.el.classList.toggle('is-active', w.id === id);
}

export function listWindows(): WindowSummary[] {
  const active = activeId();
  return order
    .map((id) => wins.get(id))
    .filter((w): w is WinRec => !!w)
    .map((w) => {
      const tab = activeTabOf(w);
      return {
        id: w.id,
        appId: tab.appId,
        title: tab.title,
        pid: tab.pid,
        minimized: w.minimized,
        active: w.id === active,
        tabs: w.tabs.length,
        openedAt: w.openedAt,
      };
    });
}

export function hasAppWindow(appId: AppId): boolean {
  for (const w of wins.values()) {
    if (!w.closing && w.tabs.some((t) => t.appId === appId && !t.closing)) return true;
  }
  return false;
}

export function getWindowBody(id: string): HTMLElement | null {
  const rec = wins.get(id);
  if (!rec) return null;
  const tab = activeTabOf(rec);
  return tab?.pane ?? null;
}

function applyGeom(rec: WinRec): void {
  rec.el.style.left = `${rec.x}px`;
  rec.el.style.top = `${rec.y}px`;
  rec.el.style.width = `${rec.w}px`;
  rec.el.style.height = `${rec.h}px`;
}

function setMode(rec: WinRec, mode: WinMode): void {
  rec.mode = mode;
  rec.el.classList.toggle('maximized', mode === 'max');
  rec.el.classList.toggle('snap-left', mode === 'left');
  rec.el.classList.toggle('snap-right', mode === 'right');
  const btn = rec.el.querySelector<HTMLElement>('.win-btn-max');
  if (btn) {
    const label = mode === 'float' ? 'Ingrandisci' : 'Ripristina';
    btn.innerHTML = icon(mode === 'float' ? 'maximize' : 'restore', 16);
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
  }
  notifyChange();
}

/* ---------- Animazioni ---------- */

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function targetRectFor(appId: AppId, winId: string): DOMRect | null {
  const byWin = document.querySelector<HTMLElement>(`.tb-app[data-win-id="${winId}"]`);
  const byDock =
    document.querySelector<HTMLElement>(`.dock-app[data-app-id="${appId}"]`) ??
    document.querySelector<HTMLElement>(`.tb-app[data-app-id="${appId}"]`) ??
    document.querySelector<HTMLElement>('.tb-dock, #taskbar');
  const el = byWin ?? byDock;
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width < 2) return null;
  return rect;
}

function animateToTarget(rec: WinRec, direction: 'min' | 'restore'): Animation | null {
  if (tabletMode) return null;
  const mode = motionMode();
  if (mode === 'off') return null;
  const el = rec.el;
  if (typeof el.animate !== 'function') return null;
  const tab = activeTabOf(rec);
  const target = targetRectFor(tab.appId, rec.id);
  if (!target) return null;
  const from = el.getBoundingClientRect();
  if (from.width < 2) return null;
  const dx = target.left + target.width / 2 - (from.left + from.width / 2);
  const dy = target.top + target.height / 2 - (from.top + from.height / 2);
  const scale = Math.max(0.1, Math.min(0.35, target.width / from.width));
  const frames: Keyframe[] =
    direction === 'min'
      ? [
          { transform: 'translate(0, 0) scale(1)', opacity: 1, borderRadius: '18px' },
          { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: 0.15, borderRadius: '28px' },
        ]
      : [
          { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: 0.15, borderRadius: '28px' },
          { transform: 'translate(0, 0) scale(1)', opacity: 1, borderRadius: '18px' },
        ];
  try {
    return el.animate(frames, {
      duration: direction === 'min' ? 300 : 340,
      easing: direction === 'min' ? 'cubic-bezier(0.5, 0, 0.75, 0.4)' : 'cubic-bezier(0.22, 1.28, 0.36, 1)',
      fill: 'both',
    });
  } catch {
    return null;
  }
}

function runAnimated(rec: WinRec, direction: 'min' | 'restore', after: () => void): void {
  const anim = animateToTarget(rec, direction);
  if (!anim) {
    after();
    return;
  }
  let done = false;
  const finish = (): void => {
    if (done) return;
    done = true;
    try {
      anim.cancel();
    } catch {
      /* ignora */
    }
    after();
  };
  anim.onfinish = finish;
  window.setTimeout(finish, 520);
}

/* ---------- Schede ---------- */

function renderTabStrip(rec: WinRec): void {
  const strip = rec.tabStrip;
  strip.textContent = '';
  const show = rec.tabs.length > 1;
  strip.hidden = !show;
  if (!show) return;
  for (const tab of rec.tabs) {
    if (tab.closing) continue;
    const active = tab.id === rec.activeTab;
    const closeBtn = h('button', {
      class: 'win-tab-close',
      type: 'button',
      'aria-label': `Chiudi scheda ${tab.title}`,
      title: 'Chiudi scheda',
      html: icon('close', 12),
    });
    closeBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      closeTab(rec.id, tab.id);
    });
    const el = h(
      'div',
      {
        class: `win-tab${active ? ' active' : ''}`,
        role: 'tab',
        tabindex: active ? 0 : -1,
        'aria-selected': String(active),
        dataset: { tabId: tab.id },
        title: tab.title,
      },
      h('span', { class: 'win-tab-ic', html: appIcon(tab.def.icon, 16) }),
      h('span', { class: 'win-tab-name' }, tab.title),
      closeBtn,
    );
    el.addEventListener('click', () => activateTab(rec, tab.id));
    el.addEventListener('auxclick', (event) => {
      if (event.button === 1) {
        event.preventDefault();
        closeTab(rec.id, tab.id);
      }
    });
    el.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activateTab(rec, tab.id);
      }
    });
    strip.appendChild(el);
  }
  const plus = h('button', {
    class: 'win-tab-add',
    type: 'button',
    'aria-label': 'Nuova scheda in questa finestra',
    title: 'Nuova scheda',
    html: icon('plus', 15),
  });
  plus.addEventListener('click', (event) => {
    event.stopPropagation();
    openNewTabMenu(rec, plus);
  });
  strip.appendChild(plus);
}

function syncChrome(rec: WinRec): void {
  const tab = activeTabOf(rec);
  if (!tab) return;
  rec.iconEl.innerHTML = appIcon(tab.def.icon, 20);
  rec.titleText.textContent = tab.title;
  rec.el.setAttribute('aria-label', tab.title);
  for (const t of rec.tabs) {
    t.pane.classList.toggle('active', t.id === rec.activeTab);
    const el = rec.tabStrip.querySelector<HTMLElement>(`.win-tab[data-tab-id="${t.id}"]`);
    if (el) {
      el.classList.toggle('active', t.id === rec.activeTab);
      el.setAttribute('aria-selected', String(t.id === rec.activeTab));
      el.tabIndex = t.id === rec.activeTab ? 0 : -1;
    }
  }
  renderTabStrip(rec);
}

export function activateTab(recOrId: string | WinRec, tabId: string): void {
  const rec = typeof recOrId === 'string' ? wins.get(recOrId) : recOrId;
  if (!rec || rec.closing) return;
  const tab = rec.tabs.find((t) => t.id === tabId && !t.closing);
  if (!tab) return;
  if (rec.activeTab === tabId) {
    focusWindow(rec.id);
    return;
  }
  rec.activeTab = tabId;
  syncChrome(rec);
  focusWindow(rec.id);
  const pane = tab.pane;
  const mode = motionMode();
  if (mode !== 'off' && typeof pane.animate === 'function' && !tabletMode) {
    const frames: Keyframe[] =
      mode === 'essenziale'
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: 'translateX(10px) scale(0.992)' },
            { opacity: 1, transform: 'none' },
          ];
    try {
      pane.animate(frames, {
        duration: mode === 'essenziale' ? 120 : 230,
        easing: 'cubic-bezier(0.22, 0.8, 0.28, 1)',
      });
    } catch {
      /* ignora */
    }
    const tabEl = rec.tabStrip.querySelector<HTMLElement>(`.win-tab[data-tab-id="${tabId}"]`);
    if (tabEl && mode === 'on') {
      try {
        tabEl.animate(
          [{ transform: 'scale(0.94)' }, { transform: 'scale(1)' }],
          { duration: 240, easing: 'cubic-bezier(0.34, 1.28, 0.64, 1)' },
        );
      } catch {
        /* ignora */
      }
    }
  }
}

function setTabTitle(rec: WinRec, tab: TabRec, title: string): void {
  tab.title = title;
  const el = rec.tabStrip.querySelector<HTMLElement>(`.win-tab[data-tab-id="${tab.id}"]`);
  const name = el?.querySelector<HTMLElement>('.win-tab-name');
  if (name) name.textContent = title;
  if (el) {
    el.title = title;
    el.querySelector<HTMLElement>('.win-tab-close')?.setAttribute('aria-label', `Chiudi scheda ${title}`);
  }
  if (rec.activeTab === tab.id) {
    rec.titleText.textContent = title;
    rec.el.setAttribute('aria-label', title);
  }
  notifyChange();
}

function addTab(rec: WinRec, def: AppDefinition, args?: OpenArgs, pid?: number, activate = true): TabRec {
  const tabId = `tab-${seq}`;
  seq += 1;
  const procPid = pid ?? kernel.proc.spawn(def.id, def.name).pid;
  const pane = h('div', { class: 'win-body win-pane', dataset: { tabId } });
  rec.panes.appendChild(pane);
  const tab: TabRec = {
    id: tabId,
    appId: def.id,
    pid: procPid,
    def,
    title: def.name,
    pane,
    instance: undefined,
    closing: false,
  };
  rec.tabs.push(tab);
  const handle: WindowHandle = {
    id: rec.id,
    appId: def.id,
    pid: procPid,
    body: pane,
    setTitle: (title: string) => setTabTitle(rec, tab, title),
    close: () => closeTab(rec.id, tabId),
  };
  const ctx: AppContext = {
    win: handle,
    openApp: (appId, a) => host?.openApp(appId, a),
    openFile: (p) => host?.openFile(p),
    notify: (n) => host?.notify(n),
  };
  try {
    tab.instance = def.mount(ctx, args) ?? undefined;
  } catch (error) {
    console.error(error);
    pane.appendChild(
      h(
        'div',
        { class: 'empty' },
        h('div', { class: 'empty-title' }, 'Qualcosa non ha funzionato'),
        h('div', { class: 'empty-text' }, 'Chiudi la scheda e riprova.'),
      ),
    );
  }
  if (activate) rec.activeTab = tabId;
  syncChrome(rec);
  const tabEl = rec.tabStrip.querySelector<HTMLElement>(`.win-tab[data-tab-id="${tabId}"]`);
  if (tabEl && motionMode() === 'on' && typeof tabEl.animate === 'function') {
    try {
      tabEl.animate(
        [
          { opacity: 0, transform: 'translateY(-4px) scale(0.92)', maxWidth: '0px' },
          { opacity: 1, transform: 'none', maxWidth: '240px' },
        ],
        { duration: 240, easing: 'cubic-bezier(0.34, 1.28, 0.64, 1)' },
      );
    } catch {
      /* ignora */
    }
  }
  notifyChange();
  return tab;
}

function openNewTabMenu(rec: WinRec, anchor: HTMLElement): void {
  const rect = anchor.getBoundingClientRect();
  const items: MenuItem[] = [];
  const openIds = new Set(rec.tabs.filter((t) => !t.closing).map((t) => t.appId));
  for (const app of listAvailableApps()) {
    items.push({
      label: app.name,
      disabled: openIds.has(app.id),
      action: () => {
        const def = getApp(app.id);
        if (def && isAppEnabled(app.id)) addTab(rec, def);
      },
    });
  }
  openMenu(items, rect.left, rect.bottom + 4);
}

export function openTabInActiveWindow(appId: AppId, args?: OpenArgs): boolean {
  const id = activeId();
  const rec = id ? wins.get(id) : null;
  const def = getApp(appId);
  if (!rec || !def || rec.closing || !isAppEnabled(appId)) return false;
  if (!kernel.settings.get().tabsInWindow) return false;
  const existing = rec.tabs.find((t) => t.appId === appId && !t.closing);
  if (existing) {
    activateTab(rec, existing.id);
    return true;
  }
  addTab(rec, def, args);
  return true;
}

/* ---------- Finestra ---------- */

export function openWindow(def: AppDefinition, pid: number, args?: OpenArgs): void {
  if (tabletMode) {
    for (const w of wins.values()) {
      if (!w.minimized && !w.closing) {
        w.minimized = true;
        w.el.classList.add('minimized');
      }
    }
  }
  const A = area();
  const w = Math.min(def.size.w, Math.max(Math.min(def.min.w, A.w - 16), A.w - 32));
  const hgt = Math.min(def.size.h, Math.max(Math.min(def.min.h, A.h - 16), A.h - 32));
  const floatCount = [...wins.values()].filter((x) => x.mode === 'float').length;
  const x = Math.max(8, Math.min(A.w - w - 8, Math.round((A.w - w) / 2) + (floatCount % 6) * 26 - 70));
  const y = Math.max(8, Math.min(A.h - hgt - 8, Math.round((A.h - hgt) / 2) + (floatCount % 5) * 20 - 40));

  const id = `win-${seq}`;
  seq += 1;

  const panes = h('div', { class: 'win-panes' });
  const titleText = h('span', { class: 'win-name' }, def.name);
  const iconEl = h('span', { class: 'win-ic', html: appIcon(def.icon, 20) });
  const btnNewTab = h('button', {
    class: 'win-btn win-newtab',
    type: 'button',
    'aria-label': 'Nuova scheda in questa finestra',
    title: 'Nuova scheda (Ctrl+T)',
    html: icon('plus', 16),
  });
  const btnMin = h('button', {
    class: 'win-btn win-btn-min',
    type: 'button',
    'aria-label': 'Riduci',
    title: 'Riduci',
    html: icon('minimize', 16),
  });
  const btnMax = h('button', {
    class: 'win-btn win-btn-max',
    type: 'button',
    'aria-label': 'Ingrandisci',
    title: 'Ingrandisci',
    html: icon('maximize', 16),
  });
  const btnClose = h('button', {
    class: 'win-btn win-close',
    type: 'button',
    'aria-label': 'Chiudi',
    title: 'Chiudi',
    html: icon('close', 16),
  });
  const barTitle = h('div', { class: 'win-title' }, iconEl, titleText);
  const bar = h(
    'header',
    { class: 'win-bar' },
    barTitle,
    h('div', { class: 'win-bar-right' }, btnNewTab, h('div', { class: 'win-btns' }, btnMin, btnMax, btnClose)),
  );
  const tabStrip = h('div', { class: 'win-tabs', role: 'tablist', 'aria-label': 'Schede della finestra', hidden: true });
  const el = h(
    'section',
    { class: 'win', role: 'dialog', 'aria-label': def.name, tabindex: -1 },
    bar,
    tabStrip,
    panes,
  );
  if (!kernel.settings.get().tabsInWindow) el.classList.add('no-tabs');

  for (const dir of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
    const handle = h('div', { class: `win-rz rz-${dir}`, dataset: { dir } });
    handle.addEventListener('pointerdown', (event) => startResize(event, id, dir));
    el.appendChild(handle);
  }

  const rec: WinRec = {
    id,
    def,
    tabs: [],
    activeTab: '',
    el,
    bar,
    barTitle,
    iconEl,
    titleText,
    tabStrip,
    panes,
    x,
    y,
    w,
    h: hgt,
    mode: 'float',
    minimized: false,
    z: ++zTop,
    closing: false,
    openedAt: Date.now(),
  };
  applyGeom(rec);
  el.style.zIndex = String(rec.z);
  wins.set(id, rec);
  order.push(id);
  container().appendChild(el);

  btnNewTab.addEventListener('click', (event) => {
    event.stopPropagation();
    openNewTabMenu(rec, btnNewTab);
  });
  btnMin.addEventListener('click', (event) => {
    event.stopPropagation();
    minimizeWindow(id);
  });
  btnMax.addEventListener('click', (event) => {
    event.stopPropagation();
    toggleMaximize(id);
  });
  btnClose.addEventListener('click', (event) => {
    event.stopPropagation();
    closeWindow(id);
  });
  bar.addEventListener('pointerdown', (event) => {
    if ((event.target as HTMLElement).closest('.win-btn')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    focusWindow(id);
    startDrag(event, id);
  });
  bar.addEventListener('dblclick', (event) => {
    if ((event.target as HTMLElement).closest('.win-btn')) return;
    toggleMaximize(id);
  });
  el.addEventListener('pointerdown', () => focusWindow(id), true);

  addTab(rec, def, args, pid, true);
  syncActive();
  notifyChange();
  if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
}

export function reopenWindow(appId: AppId, args?: OpenArgs): boolean {
  const rec = order
    .map((id) => wins.get(id))
    .find((w): w is WinRec => !!w && !w.closing && w.tabs.some((t) => t.appId === appId && !t.closing));
  if (!rec) return false;
  const tab = rec.tabs.find((t) => t.appId === appId && !t.closing);
  if (!tab) return false;
  if (rec.activeTab !== tab.id) {
    rec.activeTab = tab.id;
    syncChrome(rec);
  }
  if (tabletMode) focusExclusive(rec.id);
  else focusWindow(rec.id);
  try {
    tab.instance?.onReopen?.(args);
  } catch (error) {
    console.error(error);
  }
  return true;
}

export function focusWindow(id: string): void {
  const rec = wins.get(id);
  if (!rec || rec.closing) return;
  if (rec.minimized) {
    const restore = (): void => {
      rec.minimized = false;
      rec.el.classList.remove('minimized');
      syncActive();
      notifyChange();
    };
    rec.minimized = false;
    rec.el.classList.remove('minimized');
    runAnimated(rec, 'restore', restore);
  }
  rec.z = ++zTop;
  rec.el.style.zIndex = String(rec.z);
  syncActive();
  notifyChange();
}

export function focusExclusive(id: string): void {
  const target = wins.get(id);
  if (!target) return;
  for (const w of wins.values()) {
    if (w.id !== id && !w.minimized) {
      w.minimized = true;
      w.el.classList.add('minimized');
    }
  }
  focusWindow(id);
}

export function onlyActiveVisible(): void {
  if (!tabletMode) return;
  const id = activeId();
  if (id) focusExclusive(id);
}

export function minimizeWindow(id: string): void {
  const rec = wins.get(id);
  if (!rec || rec.minimized || rec.closing) return;
  runAnimated(rec, 'min', () => {
    rec.minimized = true;
    rec.el.classList.add('minimized');
    syncActive();
    notifyChange();
  });
  syncActive();
}

export function minimizeAll(): void {
  for (const w of wins.values()) {
    if (!w.minimized && !w.closing) {
      w.minimized = true;
      w.el.classList.add('minimized');
    }
  }
  syncActive();
  notifyChange();
}

export function toggleFromTaskbar(id: string): void {
  const rec = wins.get(id);
  if (!rec) return;
  if (tabletMode) {
    focusExclusive(id);
    return;
  }
  if (rec.minimized) focusWindow(id);
  else if (activeId() === id) minimizeWindow(id);
  else focusWindow(id);
}

export function closeTab(windowId: string, tabId: string): void {
  const rec = wins.get(windowId);
  if (!rec || rec.closing) return;
  const idx = rec.tabs.findIndex((t) => t.id === tabId && !t.closing);
  if (idx < 0) return;
  const tab = rec.tabs[idx]!;
  if (rec.tabs.filter((t) => !t.closing).length <= 1) {
    closeWindow(windowId);
    return;
  }
  tab.closing = true;
  const wasActive = rec.activeTab === tabId;
  const neighbor = rec.tabs[idx - 1]?.closing ? rec.tabs[idx + 1] : rec.tabs[idx - 1] ?? rec.tabs[idx + 1];
  if (wasActive && neighbor && !neighbor.closing) {
    rec.activeTab = neighbor.id;
    syncChrome(rec);
  }
  const mode = motionMode();
  const pane = tab.pane;
  const tabEl = rec.tabStrip.querySelector<HTMLElement>(`.win-tab[data-tab-id="${tabId}"]`);
  const finalize = (): void => {
    try {
      tab.instance?.destroy?.();
    } catch (error) {
      console.error(error);
    }
    pane.remove();
    tabEl?.remove();
    const at = rec.tabs.indexOf(tab);
    if (at >= 0) rec.tabs.splice(at, 1);
    void kernel.proc.kill(tab.pid).catch(() => undefined);
    if (!wins.has(rec.id)) return;
    syncChrome(rec);
    notifyChange();
  };
  if (mode === 'off' || typeof pane.animate !== 'function') {
    finalize();
    return;
  }
  const duration = mode === 'essenziale' ? 100 : 190;
  let done = false;
  const finish = (): void => {
    if (done) return;
    done = true;
    finalize();
  };
  try {
    const anim = pane.animate(
      mode === 'essenziale'
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { opacity: 1, transform: 'none' },
            { opacity: 0, transform: 'translateX(-12px) scale(0.985)' },
          ],
      { duration, easing: 'cubic-bezier(0.4, 0, 0.7, 0.2)', fill: 'forwards' },
    );
    anim.onfinish = finish;
  } catch {
    /* ignora */
  }
  if (tabEl && mode === 'on' && typeof tabEl.animate === 'function') {
    try {
      tabEl.animate(
        [
          { opacity: 1, transform: 'none', maxWidth: '240px' },
          { opacity: 0, transform: 'scale(0.86)', maxWidth: '0px' },
        ],
        { duration, easing: 'cubic-bezier(0.4, 0, 0.7, 0.2)', fill: 'forwards' },
      );
    } catch {
      /* ignora */
    }
  }
  window.setTimeout(finish, duration + 90);
  notifyChange();
}

export function closeWindow(id: string): void {
  const rec = wins.get(id);
  if (!rec || rec.closing) return;
  rec.closing = true;
  for (const tab of rec.tabs) {
    try {
      tab.instance?.destroy?.();
    } catch (error) {
      console.error(error);
    }
    void kernel.proc.kill(tab.pid).catch(() => undefined);
  }
  wins.delete(id);
  const idx = order.indexOf(id);
  if (idx >= 0) order.splice(idx, 1);
  const mode = motionMode();
  if (mode === 'off' || rec.el.classList.contains('minimized')) {
    rec.el.remove();
  } else {
    rec.el.classList.add('closing');
    window.setTimeout(() => rec.el.remove(), 190);
  }
  syncActive();
  notifyChange();
}

export function closeWindowByPid(pid: number): void {
  for (const w of [...wins.values()]) {
    const tab = w.tabs.find((t) => t.pid === pid && !t.closing);
    if (tab) {
      if (w.tabs.filter((t) => !t.closing).length <= 1) closeWindow(w.id);
      else closeTab(w.id, tab.id);
    }
  }
}

export function toggleMaximize(id: string): void {
  const rec = wins.get(id);
  if (!rec || tabletMode) return;
  setMode(rec, rec.mode === 'float' ? 'max' : 'float');
  if (motionMode() === 'on' && typeof rec.el.animate === 'function') {
    try {
      rec.el.animate([{ transform: 'scale(0.97)' }, { transform: 'scale(1)' }], {
        duration: 220,
        easing: 'cubic-bezier(0.34, 1.28, 0.64, 1)',
      });
    } catch {
      /* ignora */
    }
  }
}

export function snapWindow(id: string, side: 'left' | 'right' | 'max'): void {
  const rec = wins.get(id);
  if (!rec || tabletMode) return;
  const next: WinMode =
    side === 'max' ? (rec.mode === 'max' ? 'float' : 'max') : rec.mode === side ? 'float' : side;
  setMode(rec, next);
}

function preview(): HTMLElement {
  if (!previewEl) {
    previewEl = h('div', { class: 'snap-preview' }, (previewLabel = h('span', { class: 'snap-label' })));
    container().appendChild(previewEl);
  }
  return previewEl;
}

function hidePreview(): void {
  previewEl?.classList.remove('show');
  previewEl?.style.setProperty('display', 'none');
}

function showPreview(zone: 'max' | 'left' | 'right'): void {
  const A = area();
  const p = preview();
  const rect =
    zone === 'max'
      ? { l: 0, t: 0, w: A.w, h: A.h }
      : zone === 'left'
        ? { l: 0, t: 0, w: Math.floor(A.w / 2), h: A.h }
        : { l: Math.floor(A.w / 2), t: 0, w: Math.ceil(A.w / 2), h: A.h };
  p.style.display = 'flex';
  p.style.left = `${rect.l}px`;
  p.style.top = `${rect.t}px`;
  p.style.width = `${rect.w}px`;
  p.style.height = `${rect.h}px`;
  if (previewLabel) {
    previewLabel.textContent =
      zone === 'max' ? 'Schermo intero' : zone === 'left' ? 'Metà sinistra' : 'Metà destra';
  }
  requestAnimationFrame(() => p.classList.add('show'));
}

function startDrag(event: PointerEvent, id: string): void {
  if (tabletMode) return;
  const rec = wins.get(id);
  if (!rec || rec.closing) return;
  const bar = event.currentTarget as HTMLElement;
  event.preventDefault();

  if (rec.mode !== 'float') {
    const A = area();
    const ratio = Math.min(1, Math.max(0, event.clientX / Math.max(1, A.w)));
    rec.x = Math.max(-(rec.w - 120), Math.min(A.w - 120, Math.round(event.clientX - rec.w * ratio)));
    rec.y = Math.max(0, Math.min(A.h - 40, Math.round(event.clientY - 18)));
    setMode(rec, 'float');
    applyGeom(rec);
  }

  const offX = event.clientX - rec.x;
  const offY = event.clientY - rec.y;
  const pointerId = event.pointerId;
  try {
    bar.setPointerCapture(pointerId);
  } catch {
    /* ignore */
  }
  let zone: 'max' | 'left' | 'right' | null = null;

  const onMove = (ev: PointerEvent): void => {
    if (ev.pointerId !== pointerId) return;
    const A = area();
    const nx = Math.round(ev.clientX - offX);
    const ny = Math.round(ev.clientY - offY);
    rec.x = Math.max(-(rec.w - 120), Math.min(A.w - 120, nx));
    rec.y = Math.max(4, Math.min(A.h - 38, ny));
    rec.el.style.left = `${rec.x}px`;
    rec.el.style.top = `${rec.y}px`;
    zone = ev.clientY <= 6 ? 'max' : ev.clientX <= 6 ? 'left' : ev.clientX >= A.w - 6 ? 'right' : null;
    if (zone) showPreview(zone);
    else hidePreview();
  };
  const finish = (apply: boolean): void => {
    bar.removeEventListener('pointermove', onMove);
    bar.removeEventListener('pointerup', onUp);
    bar.removeEventListener('pointercancel', onCancel);
    try {
      bar.releasePointerCapture(pointerId);
    } catch {
      /* ignore */
    }
    hidePreview();
    if (apply && zone) snapWindow(id, zone);
  };
  const onUp = (ev: PointerEvent): void => {
    if (ev.pointerId !== pointerId) return;
    finish(true);
  };
  const onCancel = (ev: PointerEvent): void => {
    if (ev.pointerId !== pointerId) return;
    finish(false);
  };
  bar.addEventListener('pointermove', onMove);
  bar.addEventListener('pointerup', onUp);
  bar.addEventListener('pointercancel', onCancel);
}

function startResize(event: PointerEvent, id: string, dir: string): void {
  if (tabletMode) return;
  const rec = wins.get(id);
  if (!rec || rec.closing || rec.mode !== 'float') return;
  event.preventDefault();
  event.stopPropagation();
  focusWindow(id);
  const handle = event.currentTarget as HTMLElement;
  const pointerId = event.pointerId;
  try {
    handle.setPointerCapture(pointerId);
  } catch {
    /* ignore */
  }
  const sx = event.clientX;
  const sy = event.clientY;
  const startRect = { x: rec.x, y: rec.y, w: rec.w, h: rec.h };
  const minW = Math.min(rec.def.min.w, Math.max(280, window.innerWidth - 16));
  const minH = Math.min(rec.def.min.h, Math.max(200, window.innerHeight - 80));

  const onMove = (ev: PointerEvent): void => {
    if (ev.pointerId !== pointerId) return;
    const A = area();
    const dx = ev.clientX - sx;
    const dy = ev.clientY - sy;
    let x = startRect.x;
    let y = startRect.y;
    let w = startRect.w;
    let hgt = startRect.h;
    if (dir.includes('e')) w = Math.max(minW, Math.min(A.w - x, startRect.w + dx));
    if (dir.includes('s')) hgt = Math.max(minH, Math.min(A.h - y, startRect.h + dy));
    if (dir.includes('w')) {
      const nw = Math.max(minW, Math.min(startRect.x + startRect.w, startRect.w - dx));
      x = startRect.x + startRect.w - nw;
      w = nw;
    }
    if (dir.includes('n')) {
      const nh = Math.max(minH, Math.min(startRect.y + startRect.h, startRect.h - dy));
      y = startRect.y + startRect.h - nh;
      hgt = nh;
    }
    rec.x = x;
    rec.y = y;
    rec.w = w;
    rec.h = hgt;
    applyGeom(rec);
  };
  const end = (ev: PointerEvent): void => {
    if (ev.pointerId !== pointerId) return;
    handle.removeEventListener('pointermove', onMove);
    handle.removeEventListener('pointerup', end);
    handle.removeEventListener('pointercancel', end);
    try {
      handle.releasePointerCapture(pointerId);
    } catch {
      /* ignore */
    }
  };
  handle.addEventListener('pointermove', onMove);
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
}

function refreshIcons(): void {
  for (const rec of wins.values()) {
    rec.iconEl.innerHTML = appIcon(activeTabOf(rec).def.icon, 20);
    renderTabStrip(rec);
  }
}

export function initWindows(): void {
  window.addEventListener('resize', () => {
    const A = area();
    for (const rec of wins.values()) {
      if (rec.mode !== 'float') continue;
      rec.x = Math.max(-(rec.w - 120), Math.min(A.w - 120, rec.x));
      rec.y = Math.max(0, Math.min(Math.max(0, A.h - 38), rec.y));
      applyGeom(rec);
    }
  });

  let lastIconStyle = kernel.settings.get().iconStyle;
  let lastTabs = kernel.settings.get().tabsInWindow;
  kernel.settings.subscribe((s) => {
    if (s.iconStyle !== lastIconStyle) {
      lastIconStyle = s.iconStyle;
      refreshIcons();
    }
    if (s.tabsInWindow !== lastTabs) {
      lastTabs = s.tabsInWindow;
      for (const rec of wins.values()) rec.el.classList.toggle('no-tabs', !s.tabsInWindow);
    }
  });

  /* Luce che segue il puntatore sui bordi delle finestre */
  let raf = 0;
  let lastEvent: PointerEvent | null = null;
  const applyGlare = (): void => {
    raf = 0;
    const ev = lastEvent;
    if (!ev) return;
    motionStyle = motionMode();
    if (motionStyle === 'off') return;
    const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>('.win');
    if (!target) return;
    document.querySelectorAll<HTMLElement>('.win.glare').forEach((el) => {
      if (el !== target) el.classList.remove('glare');
    });
    const rect = target.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    target.classList.add('glare');
    target.style.setProperty('--gx', `${(((ev.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
    target.style.setProperty('--gy', `${(((ev.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
  };
  document.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return;
      lastEvent = event;
      if (!raf) raf = requestAnimationFrame(applyGlare);
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => {
    document.querySelectorAll<HTMLElement>('.win.glare').forEach((el) => el.classList.remove('glare'));
  });
}

/* Ctrl+T apre una nuova scheda nella finestra attiva; Ctrl+W chiude la scheda attiva. */
export function initWindowShortcuts(): void {
  document.addEventListener(
    'keydown',
    (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      const key = event.key.toLowerCase();
      const id = activeId();
      const rec = id ? wins.get(id) : null;
      if (!rec || rec.closing) return;
      const typing = (event.target as HTMLElement | null)?.closest('input, textarea, [contenteditable="true"]');
      if (typing) return;
      if (key === 't' && kernel.settings.get().tabsInWindow) {
        event.preventDefault();
        openNewTabMenu(rec, rec.el.querySelector<HTMLElement>('.win-newtab') ?? rec.el);
      } else if (key === 'w') {
        event.preventDefault();
        const tab = activeTabOf(rec);
        if (tab) closeTab(rec.id, tab.id);
      }
    },
    true,
  );
}
