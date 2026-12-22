import { getApp, isAppEnabled } from '../apps/registry';
import { openExternalUrl } from '../apps/webapp';
import { kernel } from '../kernel';
import { errorText } from '../kernel/errors';
import { initDesktop } from './desktop';
import { initErrorHandling } from './errors';
import { formatDateShort, formatTime } from './format';
import { notify } from './notifications';
import { initSound } from './sound';
import { closeStartMenu, initStartMenu, isStartMenuOpen, toggleStartMenu } from './startMenu';
import { applyMode, initTablet, isTabletActive } from './tablet';
import { initTaskbar } from './taskbar';
import { initTheme } from './theme';
import type { AppId, NotifyOptions, OpenArgs } from './types';
import { subscribeWebApps } from './webapps';
import {
  closeWindow,
  closeWindowByPid,
  focusExclusive,
  hasAppWindow,
  initWindowShortcuts,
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
  const def = getApp(appId);
  if (!def) {
    shellNotify({
      title: 'Applicazione non trovata',
      body: `Non esiste l’applicazione “${appId}”.`,
      tone: 'error',
      icon: 'warning',
    });
    return;
  }
  if (!isAppEnabled(appId)) {
    shellNotify({
      title: `${def.name} è disattivata`,
      body: 'Puoi riattivarla da Impostazioni › Applicazioni.',
      tone: 'error',
      icon: 'warning',
      action: {
        label: 'Riattiva',
        run: () => {
          const disabled = kernel.settings.get().disabledApps.filter((id) => id !== appId);
          void kernel.settings
            .update({ disabledApps: disabled })
            .then(() => openApp(appId, args))
            .catch((error: unknown) => {
              shellNotify({
                title: 'Non riesco a riattivare l’app',
                body: errorText(error),
                tone: 'error',
                icon: 'warning',
              });
            });
        },
      },
    });
    return;
  }
  if (def.kind === 'web' && def.url && kernel.settings.get().webOpenMode === 'scheda') {
    if (!openExternalUrl(def.url)) {
      shellNotify({
        title: 'Scheda bloccata',
        body: 'Il browser ha bloccato la nuova scheda. Consentile e riprova.',
        tone: 'error',
        icon: 'warning',
      });
    }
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

function closeUnavailableWindows(): void {
  for (const w of listWindows()) {
    if (!getApp(w.appId) || !isAppEnabled(w.appId)) closeWindow(w.id);
  }
}

export function initShell(): void {
  const shellEl = document.getElementById('shell');
  if (!shellEl) return;
  shellEl.hidden = false;
  initErrorHandling();

  initSound();
  initTheme();
  initWindows();
  initWindowShortcuts();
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
  let lastMode = kernel.settings.get().mode;
  let lastDisabled = JSON.stringify(kernel.settings.get().disabledApps);
  kernel.settings.subscribe((settings) => {
    if (settings.mode !== lastMode) {
      lastMode = settings.mode;
      applyMode();
    }
    const disabled = JSON.stringify(settings.disabledApps);
    if (disabled !== lastDisabled) {
      lastDisabled = disabled;
      closeUnavailableWindows();
    }
  });
  subscribeWebApps(() => closeUnavailableWindows());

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
    const now = new Date();
    const text = formatTime(now);
    document.querySelectorAll<HTMLElement>('[data-live-time]').forEach((el) => {
      el.textContent = text;
    });
    const dateText = formatDateShort(now);
    document.querySelectorAll<HTMLElement>('[data-live-date]').forEach((el) => {
      el.textContent = dateText;
    });
  }, 1000);
}
