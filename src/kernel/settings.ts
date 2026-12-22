import { kvGet, kvSet } from './kv';
import type { Accent, Settings, Theme, UiMode, WallpaperId } from './types';
import { DEFAULT_SETTINGS } from './types';

const THEMES: Theme[] = ['chiaro', 'scuro'];
const ACCENTS: Accent[] = ['ambra', 'salvia', 'indaco', 'rosa'];
const WALLPAPERS: WallpaperId[] = ['auto', 'alba', 'giorno', 'tramonto', 'notte'];
const MODES: UiMode[] = ['auto', 'desktop', 'tablet'];

let current: Settings = { ...DEFAULT_SETTINGS };
const listeners = new Set<(settings: Settings) => void>();

export function sanitizeSettings(input: Partial<Settings> | null | undefined): Settings {
  const base: Settings = { ...DEFAULT_SETTINGS };
  if (!input || typeof input !== 'object') return base;
  const username =
    typeof input.username === 'string' ? input.username.trim().slice(0, 20) : base.username;
  const theme = THEMES.includes(input.theme as Theme) ? (input.theme as Theme) : base.theme;
  const accent = ACCENTS.includes(input.accent as Accent) ? (input.accent as Accent) : base.accent;
  const wallpaper = WALLPAPERS.includes(input.wallpaper as WallpaperId)
    ? (input.wallpaper as WallpaperId)
    : base.wallpaper;
  const mode = MODES.includes(input.mode as UiMode) ? (input.mode as UiMode) : base.mode;
  return {
    username: username || base.username,
    theme,
    accent,
    wallpaper,
    sounds: typeof input.sounds === 'boolean' ? input.sounds : base.sounds,
    mode,
  };
}

export function setSettingsFrom(input: unknown): void {
  current = sanitizeSettings(input as Partial<Settings>);
}

export function getSettings(): Settings {
  return { ...current };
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
      cb({ ...next });
    } catch (error) {
      console.error(error);
    }
  }
  return { ...next };
}
