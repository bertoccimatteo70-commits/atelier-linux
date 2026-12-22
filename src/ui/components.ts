import { h } from './dom';
import { icon, type IconName } from './icons';

function overlays(): HTMLElement {
  return document.getElementById('overlays') ?? document.body;
}

function dialogShell(title: string, body: Node, actions: Node[]): { wrap: HTMLElement; box: HTMLElement } {
  const box = h(
    'div',
    { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('h2', { class: 'dialog-title' }, title),
    h('div', { class: 'dialog-body' }, body),
    h('div', { class: 'dialog-actions' }, actions),
  );
  const wrap = h('div', { class: 'dialog-wrap' }, box);
  return { wrap, box };
}

function focusables(root: HTMLElement): HTMLElement[] {
  return [
    ...root.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ];
}

function trapTab(event: KeyboardEvent, root: HTMLElement): void {
  const list = focusables(root);
  const first = list[0];
  const last = list[list.length - 1];
  if (!first || !last) return;
  const active = document.activeElement as HTMLElement | null;
  if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

export interface ConfirmOptions {
  title: string;
  body?: string | Node;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export function confirmDialog(opts: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (value: boolean): void => {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onKey, true);
      wrap.remove();
      resolve(value);
    };
    const cancel = h('button', { class: 'btn', type: 'button', onclick: () => done(false) }, opts.cancelLabel ?? 'Annulla');
    const ok = h(
      'button',
      { class: `btn ${opts.danger ? 'danger' : 'primary'}`, type: 'button', onclick: () => done(true) },
      opts.confirmLabel ?? 'Conferma',
    );
    const body = h(
      'div',
      {},
      typeof opts.body === 'string' ? h('p', { class: 'dialog-text' }, opts.body) : opts.body ?? null,
    );
    const { wrap, box } = dialogShell(opts.title, body, [cancel, ok]);
    wrap.addEventListener('pointerdown', (event) => {
      if (event.target === wrap) done(false);
    });
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        event.preventDefault();
        done(false);
      } else if (event.key === 'Tab') {
        trapTab(event, box);
      }
    };
    document.addEventListener('keydown', onKey, true);
    overlays().appendChild(wrap);
    ok.focus();
  });
}

export interface PromptOptions {
  title: string;
  label?: string;
  value?: string;
  confirmLabel?: string;
  placeholder?: string;
}

export function promptDialog(opts: PromptOptions): Promise<string | null> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (value: string | null): void => {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onKey, true);
      wrap.remove();
      resolve(value);
    };
    const input = h('input', {
      class: 'input',
      type: 'text',
      value: opts.value ?? '',
      placeholder: opts.placeholder ?? '',
      'aria-label': opts.label ?? opts.title,
      autocomplete: 'off',
      spellcheck: false,
    });
    const error = h('p', { class: 'dialog-error', hidden: true });
    const cancel = h('button', { class: 'btn', type: 'button', onclick: () => done(null) }, 'Annulla');
    const ok = h('button', { class: 'btn primary', type: 'button', onclick: () => submit() }, opts.confirmLabel ?? 'Conferma');
    const body = h(
      'div',
      {},
      opts.label ? h('label', { class: 'field-label' }, opts.label) : null,
      input,
      error,
    );
    const { wrap, box } = dialogShell(opts.title, body, [cancel, ok]);
    function submit(): void {
      const value = input.value.trim();
      if (!value) {
        error.textContent = 'Scrivi un nome.';
        error.hidden = false;
        input.focus();
        return;
      }
      done(value);
    }
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        submit();
      }
    });
    wrap.addEventListener('pointerdown', (event) => {
      if (event.target === wrap) done(null);
    });
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        event.preventDefault();
        done(null);
      } else if (event.key === 'Tab') {
        trapTab(event, box);
      }
    };
    document.addEventListener('keydown', onKey, true);
    overlays().appendChild(wrap);
    input.focus();
    input.select();
  });
}

export interface MenuItem {
  label?: string;
  icon?: IconName;
  danger?: boolean;
  disabled?: boolean;
  separator?: boolean;
  action?: () => void;
}

export function openMenu(items: MenuItem[], x: number, y: number): () => void {
  const menu = h('div', { class: 'menu', role: 'menu' });
  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('blur', close);
    window.removeEventListener('resize', close);
    menu.remove();
  };
  const buttons: HTMLButtonElement[] = [];
  for (const item of items) {
    if (item.separator) {
      menu.appendChild(h('div', { class: 'menu-sep', role: 'separator' }));
      continue;
    }
    const btn = h(
      'button',
      {
        class: `menu-item${item.danger ? ' danger' : ''}`,
        type: 'button',
        role: 'menuitem',
        disabled: item.disabled ?? false,
        onclick: () => {
          if (item.disabled) return;
          close();
          item.action?.();
        },
      },
      item.icon ? h('span', { class: 'menu-ic', html: icon(item.icon, 18) }) : null,
      h('span', { class: 'menu-label' }, item.label ?? ''),
    );
    buttons.push(btn);
    menu.appendChild(btn);
  }
  overlays().appendChild(menu);
  const rect = menu.getBoundingClientRect();
  const px = Math.min(Math.max(8, x), Math.max(8, window.innerWidth - rect.width - 8));
  const py = Math.min(Math.max(8, y), Math.max(8, window.innerHeight - rect.height - 8));
  menu.style.left = `${px}px`;
  menu.style.top = `${py}px`;
  const onDown = (event: PointerEvent): void => {
    if (!menu.contains(event.target as Node)) close();
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      close();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const enabled = buttons.filter((b) => !b.disabled);
      if (!enabled.length) return;
      const idx = enabled.indexOf(document.activeElement as HTMLButtonElement);
      const next =
        event.key === 'ArrowDown'
          ? (idx + 1 + enabled.length) % enabled.length
          : (idx - 1 + enabled.length) % enabled.length;
      enabled[next]?.focus();
    }
  };
  document.addEventListener('pointerdown', onDown, true);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('blur', close);
  window.addEventListener('resize', close);
  buttons.find((b) => !b.disabled)?.focus();
  return close;
}

export function onLongPress(el: HTMLElement, handler: (x: number, y: number) => void): () => void {
  let timer: number | null = null;
  let startX = 0;
  let startY = 0;
  let fired = false;
  const clearTimer = (): void => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  };
  const onDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    startX = event.clientX;
    startY = event.clientY;
    fired = false;
    clearTimer();
    timer = window.setTimeout(() => {
      fired = true;
      handler(startX, startY);
    }, 520);
  };
  const onMove = (event: PointerEvent): void => {
    if (timer !== null && Math.hypot(event.clientX - startX, event.clientY - startY) > 10) clearTimer();
  };
  const onUp = (): void => clearTimer();
  const onClick = (event: MouseEvent): void => {
    if (fired) {
      event.preventDefault();
      event.stopPropagation();
      fired = false;
    }
  };
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.addEventListener('pointerleave', onUp);
  el.addEventListener('click', onClick, true);
  return () => {
    clearTimer();
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onUp);
    el.removeEventListener('pointerleave', onUp);
    el.removeEventListener('click', onClick, true);
  };
}

export function iconButton(iconName: IconName, label: string, onClick: () => void, cls = ''): HTMLButtonElement {
  return h('button', {
    class: `icon-btn ${cls}`.trim(),
    type: 'button',
    'aria-label': label,
    title: label,
    html: icon(iconName, 18),
    onclick: onClick,
  });
}

export function switchControl(checked: boolean, label: string, onChange: (value: boolean) => void): HTMLElement {
  return h(
    'button',
    {
      class: `switch${checked ? ' on' : ''}`,
      type: 'button',
      role: 'switch',
      'aria-checked': String(checked),
      'aria-label': label,
      onclick: () => onChange(!checked),
    },
    h('span', { class: 'switch-knob' }),
  );
}

export function segmented<T extends string>(
  options: { value: T; label: string }[],
  value: T,
  onChange: (value: T) => void,
  label = '',
): HTMLElement {
  const wrap = h('div', { class: 'segmented', role: 'group', 'aria-label': label });
  for (const opt of options) {
    const active = opt.value === value;
    wrap.appendChild(
      h(
        'button',
        {
          class: `seg-btn${active ? ' active' : ''}`,
          type: 'button',
          'aria-pressed': String(active),
          onclick: () => onChange(opt.value),
        },
        opt.label,
      ),
    );
  }
  return wrap;
}

export function emptyState(opts: {
  icon?: IconName;
  title: string;
  text?: string;
  action?: { label: string; icon?: IconName; run: () => void };
}): HTMLElement {
  return h(
    'div',
    { class: 'empty' },
    opts.icon ? h('div', { class: 'empty-ic', html: icon(opts.icon, 26) }) : null,
    h('div', { class: 'empty-title' }, opts.title),
    opts.text ? h('div', { class: 'empty-text' }, opts.text) : null,
    opts.action
      ? h(
          'button',
          { class: 'btn primary', type: 'button', onclick: opts.action.run },
          opts.action.icon ? h('span', { html: icon(opts.action.icon, 16) }) : null,
          opts.action.label,
        )
      : null,
  );
}
