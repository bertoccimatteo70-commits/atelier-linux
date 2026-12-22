import { kernel } from '../kernel';
import { h } from '../ui/dom';
import { appIcon, icon } from '../ui/icons';
import { playAlarm, playNotify } from './sound';
import type { NotifyOptions } from './types';

function host(): HTMLElement {
  const el = document.getElementById('notifications');
  if (!el) throw new Error('Contenitore notifiche mancante');
  return el;
}

function browserNotify(opts: NotifyOptions): void {
  try {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission !== 'granted') return;
    if (!document.hidden) return;
    const n = new Notification(opts.title, { body: opts.body ?? '', tag: 'atelier-linux' });
    n.onclick = () => {
      window.focus();
      opts.action?.run();
      n.close();
    };
  } catch {
    /* notifiche del browser non disponibili */
  }
}

export function notify(opts: NotifyOptions): void {
  const settings = kernel.settings.get();
  if (opts.sound) playAlarm();
  else if (settings.sounds) playNotify();
  if (settings.browserNotifications) browserNotify(opts);
  if (!settings.toasts && opts.tone !== 'error') return;
  const timeout = opts.timeout ?? 4500;

  let gone = false;
  let timer: number | null = null;

  const toast = h(
    'div',
    { class: `toast tone-${opts.tone ?? 'info'}`, role: 'status' },
    h('div', {
      class: 'toast-ic',
      html: opts.appId ? appIcon(opts.appId, 28) : icon(opts.icon ?? 'info', 20),
    }),
    h(
      'div',
      { class: 'toast-main' },
      h('div', { class: 'toast-title' }, opts.title),
      opts.body ? h('div', { class: 'toast-body' }, opts.body) : null,
      opts.action
        ? h(
            'button',
            {
              class: 'toast-act',
              type: 'button',
              onclick: () => {
                dismiss();
                opts.action?.run();
              },
            },
            opts.action.label,
          )
        : null,
    ),
    h('button', {
      class: 'toast-x',
      type: 'button',
      'aria-label': 'Chiudi avviso',
      html: icon('close', 14),
      onclick: () => dismiss(),
    }),
  );

  function dismiss(): void {
    if (gone) return;
    gone = true;
    if (timer !== null) window.clearTimeout(timer);
    toast.classList.add('out');
    window.setTimeout(() => toast.remove(), 200);
  }

  if (timeout > 0) timer = window.setTimeout(dismiss, timeout);
  host().prepend(toast);
  while (host().children.length > 4) host().lastElementChild?.remove();
}
