import { kernel } from '../../kernel';
import { errorText } from '../../kernel/errors';
import type { Settings } from '../../kernel/types';
import type { AppContext } from '../../system/types';
import { formatBytes } from '../../system/format';
import { h } from '../../ui/dom';
import { icon } from '../../ui/icons';

export interface SettingsView {
  ctx: AppContext;
  main: HTMLElement;
  head(title: string, sub?: string): HTMLElement;
  card(title: string, text: string | null, control?: Node | null, stack?: boolean): HTMLElement;
  setSettings(patch: Partial<Settings>): Promise<void>;
  updateLive(patch: Partial<Settings>): Promise<void>;
  render(view?: string): void;
  notify(title: string, body?: string, tone?: 'info' | 'success' | 'error'): void;
  cleanup(fn: () => void): void;
  isActive(): boolean;
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function row(
  leading: Node | null,
  title: string,
  text?: string | null,
  trailing?: Node | null,
): HTMLElement {
  return h(
    'div',
    { class: 'set-row' },
    leading ? h('div', { class: 'set-row-ic' }, leading) : null,
    h(
      'div',
      { class: 'set-row-main' },
      h('div', { class: 'set-row-title' }, title),
      text ? h('div', { class: 'set-row-sub' }, text) : null,
    ),
    trailing ? h('div', { class: 'set-row-actions' }, trailing) : null,
  );
}

export interface SliderOptions {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (value: number) => string;
  disabled?: boolean;
  hint?: string;
  onInput: (value: number) => void;
  onCommit?: (value: number) => void;
}

export function sliderRow(opts: SliderOptions): HTMLElement {
  const fmt = opts.format ?? ((v: number) => String(v));
  const valueEl = h('span', { class: 'set-slider-val' }, fmt(opts.value));
  const input = h('input', {
    class: 'set-range',
    type: 'range',
    min: String(opts.min),
    max: String(opts.max),
    step: String(opts.step ?? 1),
    value: String(opts.value),
    disabled: opts.disabled ?? false,
    'aria-label': opts.label,
  });
  input.style.setProperty('--fill', `${((opts.value - opts.min) / Math.max(1, opts.max - opts.min)) * 100}%`);
  input.addEventListener('input', () => {
    const v = Number(input.value);
    valueEl.textContent = fmt(v);
    input.style.setProperty('--fill', `${((v - opts.min) / Math.max(1, opts.max - opts.min)) * 100}%`);
    opts.onInput(v);
  });
  input.addEventListener('change', () => {
    const v = Number(input.value);
    opts.onCommit?.(v);
  });
  return h(
    'div',
    { class: `set-slider${opts.disabled ? ' is-disabled' : ''}` },
    h(
      'div',
      { class: 'set-slider-head' },
      h('span', { class: 'set-slider-label' }, opts.label),
      valueEl,
    ),
    input,
    opts.hint ? h('div', { class: 'set-slider-hint' }, opts.hint) : null,
  );
}

export async function exportBackup(ctx: AppContext): Promise<void> {
  try {
    const data = await kernel.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const now = new Date();
    const name = `atelier-linux-copia-${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}.json`;
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2500);
    ctx.notify({
      title: 'Copia esportata',
      body: `Scaricato ${name}.`,
      tone: 'success',
      icon: 'download',
    });
  } catch (error) {
    ctx.notify({
      title: 'Esportazione non riuscita',
      body: errorText(error),
      tone: 'error',
      icon: 'warning',
    });
  }
}

/** Ridimensiona l'immagine e la converte in JPEG per non pesare troppo sullo spazio salvato. */
export async function readWallpaperFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Scegli un file immagine (JPG, PNG, WEBP).');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('L’immagine è troppo grande: il limite è 12 MB.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Non riesco a leggere il file.'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Immagine non valida.'));
    image.src = dataUrl;
  });
  const maxW = 1920;
  const maxH = 1200;
  const scale = Math.min(1, maxW / img.width, maxH / img.height);
  const w = Math.max(1, Math.round(img.width * scale));
  const hgt = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = hgt;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Il browser non permette di preparare l’immagine.');
  g.drawImage(img, 0, 0, w, hgt);
  const out = canvas.toDataURL('image/jpeg', 0.82);
  if (out.length > 3_800_000) {
    throw new Error('L’immagine resta troppo pesante dopo la conversione. Provane una più piccola.');
  }
  return out;
}

export function statTile(label: string, value: string, hint?: string): HTMLElement {
  return h(
    'div',
    { class: 'set-stat' },
    h('div', { class: 'set-stat-label' }, label),
    h('div', { class: 'set-stat-value' }, value),
    hint ? h('div', { class: 'set-stat-hint' }, hint) : null,
  );
}

export function badge(text: string, cls = ''): HTMLElement {
  return h('span', { class: `set-badge ${cls}`.trim() }, text);
}

export function asyncNote(text: string): HTMLElement {
  return h('div', { class: 'set-note' }, h('span', { html: icon('info', 15) }), h('span', {}, text));
}

export { formatBytes, h, icon };
