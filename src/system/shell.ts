import { APPS } from '../apps/registry';
import { kernel } from '../kernel';
import { errorText } from '../kernel/errors';
import { initDesktop } from './desktop';
import { formatTime } from './format';
import { notify } from './notifications';
import { initSound } from './sound';
import { closeStartMenu, initStartMenu, isStartMenuOpen, toggleStartMenu } from './startMenu';
import { applyMode, initTablet, isTabletActive } from './tablet';
import { initTaskbar } from './taskbar';
import { initTheme } from './theme';
import type { AppId, NotifyOptions, OpenArgs } from './types';
import {
  closeWindowByPid,
  focusExclusive,
  hasAppWindow,
  initWindows,
  listWindows,
  openWindow,
  reopenWindow,
  setWindowHost,
} from './windows';

function shellNotify(opts: NotifyOptions): void {
  notify(opts);
}

export function openApp(appId: AppId, args?: OpenArgs): void {
  const def = APPS[appId];
  if (!def) {
    shellNotify({
      title: 'Applicazione non trovata',
      body: `Non esiste l’applicazione “${appId}”.`,
      tone: 'error',
      icon: 'warning',
    });
    return;
  }
  if (hasAppWindow(appId)) {
    const win = listWindows().find((w) => w.appId === appId);
    reopenWindow(appId, args);
    if (isTabletActive() && win) focusExclusive(win.id);
    return;
  }
  const proc = kernel.proc.spawn(def.id, def.name);
  openWindow(def, proc.pid, args);
}

export async function openFile(path: string): Promise<void> {
  try {
    const node = await kernel.fs.stat(path);
    if (!node) {
      shellNotify({ title: 'File non trovato', body: path, tone: 'error', icon: 'warning' });
      return;
    }
    if (node.kind === 'dir') openApp('file', { file: path });
    else openApp('note', { file: path });
  } catch (error) {
    shellNotify({
      title: 'Impossibile aprire il file',
      body: errorText(error),
      tone: 'error',
      icon: 'warning',
    });
  }
}

export function initShell(): void {
  const shellEl = document.getElementById('shell');
  if (!shellEl) return;
  shellEl.hidden = false;

  initSound();
  initTheme();
  initWindows();
  setWindowHost({
    openApp,
    openFile: (path) => {
      void openFile(path);
    },
    notify: shellNotify,
  });
  kernel.proc.onExit((pid) => closeWindowByPid(pid));

  initDesktop();
  initTaskbar();
  initStartMenu();
  initTablet();
  kernel.settings.subscribe(() => applyMode());

  document.addEventListener('contextmenu', (event) => {
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, .selectable')) return;
    event.preventDefault();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isStartMenuOpen()) closeStartMenu();
    if (
      (event.ctrlKey || event.metaKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLowerCase() === 'k' &&
      !document.querySelector('.dialog-wrap')
    ) {
      event.preventDefault();
      toggleStartMenu();
    }
  });

  window.setInterval(() => {
    const text = formatTime();
    document.querySelectorAll<HTMLElement>('[data-live-time]').forEach((el) => {
      el.textContent = text;
    });
  }, 5000);
}
