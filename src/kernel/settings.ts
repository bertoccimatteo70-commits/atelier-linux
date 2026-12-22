import { kvGet, kvSet } from './kv';
import type {
  Accent,
  DateFormat,
  DockSize,
  IconSize,
  Locale,
  Settings,
  Theme,
  UiMode,
  UiScale,
  WallpaperId,
  WebOpenMode,
} from './types';
import { CORE_APPS, DEFAULT_SETTINGS } from './types';

const THEMES: Theme[] = ['chiaro', 'scuro', 'automatico'];
const ACCENTS: Accent[] = ['ambra', 'salvia', 'indaco', 'rosa', 'personalizzato'];
const WALLPAPERS: WallpaperId[] = ['auto', 'alba', 'giorno', 'tramonto', 'notte', 'custom'];
const MODES: UiMode[] = ['auto', 'desktop', 'tablet'];
const ICON_SIZES: IconSize[] = ['piccola', 'media', 'grande'];
const UI_SCALES: UiScale[] = ['compatta', 'normale', 'grande'];
const DOCK_SIZES: DockSize[] = ['piccola', 'media', 'grande'];
const WEB_OPEN_MODES: WebOpenMode[] = ['finestra', 'scheda'];
const LOCALES: Locale[] = ['it-IT', 'en-GB', 'fr-FR', 'de-DE'];
const DATE_FORMATS: DateFormat[] = ['breve', 'lungo', 'iso'];

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const CUSTOM_WALLPAPER_MAX = 4_000_000;

let current: Settings = { ...DEFAULT_SETTINGS };
const listeners = new Set<(settings: Settings) => void>();

function oneOf<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return list.includes(value as T) ? (value as T) : fallback;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function cleanDisabledApps(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !item || item.length > 120) continue;
    if ((CORE_APPS as readonly string[]).includes(item)) continue;
    if (!out.includes(item)) out.push(item);
    if (out.length >= 200) break;
  }
  return out;
}

export function sanitizeSettings(input: Partial<Settings> | null | undefined): Settings {
  const base: Settings = { ...DEFAULT_SETTINGS, disabledApps: [] };
  if (!input || typeof input !== 'object') return base;
  const username =
    typeof input.username === 'string' ? input.username.trim().slice(0, 20) : base.username;
  const accentColor =
    typeof input.accentColor === 'string' && HEX_COLOR.test(input.accentColor)
      ? input.accentColor.toUpperCase()
      : base.accentColor;
  const wallpaper = oneOf(WALLPAPERS, input.wallpaper, base.wallpaper);
  const wallpaperCustom =
    typeof input.wallpaperCustom === 'string' &&
    input.wallpaperCustom.startsWith('data:image/') &&
    input.wallpaperCustom.length <= CUSTOM_WALLPAPER_MAX
      ? input.wallpaperCustom
      : '';
  return {
    username: username || base.username,
    theme: oneOf(THEMES, input.theme, base.theme),
    accent: oneOf(ACCENTS, input.accent, base.accent),
    accentColor,
    wallpaper: wallpaper === 'custom' && !wallpaperCustom ? base.wallpaper : wallpaper,
    wallpaperCustom,
    sounds: bool(input.sounds, base.sounds),
    mode: oneOf(MODES, input.mode, base.mode),
    glass: bool(input.glass, base.glass),
    blur: clampNumber(input.blur, 0, 40, base.blur),
    transparency: clampNumber(input.transparency, 0, 100, base.transparency),
    animations: bool(input.animations, base.animations),
    performance: bool(input.performance, base.performance),
    iconSize: oneOf(ICON_SIZES, input.iconSize, base.iconSize),
    uiScale: oneOf(UI_SCALES, input.uiScale, base.uiScale),
    dockSize: oneOf(DOCK_SIZES, input.dockSize, base.dockSize),
    dockLabels: bool(input.dockLabels, base.dockLabels),
    desktopIcons: bool(input.desktopIcons, base.desktopIcons),
    webOpenMode: oneOf(WEB_OPEN_MODES, input.webOpenMode, base.webOpenMode),
    disabledApps: cleanDisabledApps(input.disabledApps),
    toasts: bool(input.toasts, base.toasts),
    browserNotifications: bool(input.browserNotifications, base.browserNotifications),
    clock24h: bool(input.clock24h, base.clock24h),
    showSeconds: bool(input.showSeconds, base.showSeconds),
    dateFormat: oneOf(DATE_FORMATS, input.dateFormat, base.dateFormat),
    locale: oneOf(LOCALES, input.locale, base.locale),
  };
}

export function setSettingsFrom(input: unknown): void {
  current = sanitizeSettings(input as Partial<Settings>);
}

export function resetSettingsMemory(): void {
  current = { ...DEFAULT_SETTINGS, disabledApps: [] };
}

export function getSettings(): Settings {
  return { ...current, disabledApps: [...current.disabledApps] };
}

export function subscribeSettings(cb: (settings: Settings) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export async function loadSettings(): Promise<void> {
  const stored = await kvGet<Partial<Settings> | undefined>('settings', undefined);
  current = sanitizeSettings(stored);
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = sanitizeSettings({ ...current, ...patch });
  await kvSet('settings', next);
  current = next;
  for (const cb of [...listeners]) {
    try {
      cb(getSettings());
    } catch (error) {
      console.error(error);
    }
  }
  return getSettings();
}
