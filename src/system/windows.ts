import { kernel } from '../kernel';
import { h } from '../ui/dom';
import { appIcon, icon } from '../ui/icons';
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

interface WinRec {
  id: string;
  appId: AppId;
  pid: number;
  def: AppDefinition;
  title: string;
  el: HTMLElement;
  body: HTMLElement;
  instance: AppInstance | undefined;
  x: number;
  y: number;
  w: number;
  h: number;
  mode: WinMode;
  minimized: boolean;
  z: number;
  closing: boolean;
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
}

const wins = new Map<string, WinRec>();
const order: string[] = [];
const listeners = new Set<() => void>();
let host: WinHost | null = null;
let seq = 1;
let zTop = 10;
let tabletMode = false;
let previewEl: HTMLElement | null = null;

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
    .map((w) => ({
      id: w.id,
      appId: w.appId,
      title: w.title,
      pid: w.pid,
      minimized: w.minimized,
      active: w.id === active,
    }));
}

export function hasAppWindow(appId: AppId): boolean {
  for (const w of wins.values()) if (w.appId === appId && !w.closing) return true;
  return false;
}

export function getWindowBody(id: string): HTMLElement | null {
  return wins.get(id)?.body ?? null;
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

  const body = h('div', { class: 'win-body' });
  const titleText = h('span', { class: 'win-name' }, def.name);
  const iconEl = h('span', { class: 'win-ic', html: appIcon(def.icon, 20) });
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
  const bar = h(
    'header',
    { class: 'win-bar' },
    h('div', { class: 'win-title' }, iconEl, titleText),
    h('div', { class: 'win-btns' }, btnMin, btnMax, btnClose),
  );
  const el = h('section', { class: 'win', role: 'dialog', 'aria-label': def.name, tabindex: -1 }, bar, body);

  for (const dir of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
    const handle = h('div', { class: `win-rz rz-${dir}`, dataset: { dir } });
    handle.addEventListener('pointerdown', (event) => startResize(event, id, dir));
    el.appendChild(handle);
  }

  const rec: WinRec = {
    id,
    appId: def.id,
    pid,
    def,
    title: def.name,
    el,
    body,
    instance: undefined,
    x,
    y,
    w,
    h: hgt,
    mode: 'float',
    minimized: false,
    z: ++zTop,
    closing: false,
  };
  applyGeom(rec);
  el.style.zIndex = String(rec.z);
  wins.set(id, rec);
  order.push(id);
  container().appendChild(el);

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

  const handle: WindowHandle = {
    id,
    appId: def.id,
    pid,
    body,
    setTitle: (title: string) => {
      rec.title = title;
      titleText.textContent = title;
      el.setAttribute('aria-label', title);
      notifyChange();
    },
    close: () => closeWindow(id),
  };
  const ctx: AppContext = {
    win: handle,
    openApp: (appId, a) => host?.openApp(appId, a),
    openFile: (p) => host?.openFile(p),
    notify: (n) => host?.notify(n),
  };

  try {
    rec.instance = def.mount(ctx, args) ?? undefined;
  } catch (error) {
    console.error(error);
    body.appendChild(
      h(
        'div',
        { class: 'empty' },
        h('div', { class: 'empty-title' }, 'Qualcosa non ha funzionato'),
        h('div', { class: 'empty-text' }, 'Chiudi la finestra e riprova.'),
      ),
    );
  }

  syncActive();
  notifyChange();
  if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
}

export function reopenWindow(appId: AppId, args?: OpenArgs): boolean {
  const rec = order
    .map((id) => wins.get(id))
    .find((w): w is WinRec => !!w && w.appId === appId && !w.closing);
  if (!rec) return false;
  if (tabletMode) focusExclusive(rec.id);
  else focusWindow(rec.id);
  try {
    rec.instance?.onReopen?.(args);
  } catch (error) {
    console.error(error);
  }
  return true;
}

export function focusWindow(id: string): void {
  const rec = wins.get(id);
  if (!rec || rec.closing) return;
  if (rec.minimized) {
    rec.minimized = false;
    rec.el.classList.remove('minimized');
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
  if (!rec || rec.minimized) return;
  rec.minimized = true;
  rec.el.classList.add('minimized');
  syncActive();
  notifyChange();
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

export function closeWindow(id: string): void {
  const rec = wins.get(id);
  if (!rec || rec.closing) return;
  rec.closing = true;
  try {
    rec.instance?.destroy?.();
  } catch (error) {
    console.error(error);
  }
  wins.delete(id);
  const idx = order.indexOf(id);
  if (idx >= 0) order.splice(idx, 1);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) rec.el.remove();
  else {
    rec.el.classList.add('closing');
    window.setTimeout(() => rec.el.remove(), 150);
  }
  void kernel.proc.kill(rec.pid).catch(() => undefined);
  syncActive();
  notifyChange();
}

export function closeWindowByPid(pid: number): void {
  for (const w of [...wins.values()]) {
    if (w.pid === pid && !w.closing) closeWindow(w.id);
  }
}

export function toggleMaximize(id: string): void {
  const rec = wins.get(id);
  if (!rec || tabletMode) return;
  setMode(rec, rec.mode === 'float' ? 'max' : 'float');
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
    previewEl = h('div', { class: 'snap-preview' });
    container().appendChild(previewEl);
  }
  return previewEl;
}

function hidePreview(): void {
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
  p.style.display = 'block';
  p.style.left = `${rect.l}px`;
  p.style.top = `${rect.t}px`;
  p.style.width = `${rect.w}px`;
  p.style.height = `${rect.h}px`;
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
}
