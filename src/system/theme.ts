import { kernel } from '../kernel';
import type { Settings } from '../kernel/types';
import { accentPalette } from './color';
import { resolveWallpaper, wallpaperSvg } from './wallpapers';

let timer: number | null = null;
let lastWallpaperKey = '';
let media: MediaQueryList | null = null;

function resolveTheme(settings: Settings): 'chiaro' | 'scuro' {
  if (settings.theme === 'automatico') {
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'scuro' : 'chiaro';
  }
  return settings.theme;
}

function renderWallpaper(settings: Settings): void {
  const host = document.getElementById('wallpaper');
  if (!host) return;
  if (settings.wallpaper === 'custom' && settings.wallpaperCustom) {
    host.classList.add('is-custom');
    host.style.backgroundImage = `url("${settings.wallpaperCustom}")`;
    host.innerHTML = '';
    lastWallpaperKey = 'custom';
    return;
  }
  host.classList.remove('is-custom');
  host.style.backgroundImage = '';
  const key = resolveWallpaper(settings.wallpaper);
  if (key !== lastWallpaperKey) host.innerHTML = wallpaperSvg(key);
  lastWallpaperKey = key;
}

export function applyTheme(settings: Settings): void {
  const root = document.documentElement;
  const resolved = resolveTheme(settings);
  const dark = resolved === 'scuro';
  root.dataset.theme = resolved;
  root.dataset.accent = settings.accent;
  root.dataset.themeChoice = settings.theme;
  const palette = accentPalette(settings.accent, settings.accentColor, dark);
  root.style.setProperty('--accent', palette.accent);
  root.style.setProperty('--accent-strong', palette.strong);
  root.style.setProperty('--accent-contrast', palette.contrast);

  const perf = settings.performance;
  const glassOn = settings.glass && !perf;
  const blur = glassOn ? settings.blur : 0;
  const alpha = glassOn ? Math.max(0.36, 0.96 - (settings.transparency / 100) * 0.56) : 0.98;
  root.style.setProperty('--glass-blur', `${blur}px`);
  root.style.setProperty('--glass-alpha', alpha.toFixed(3));
  root.style.setProperty('--glass-sat', perf ? '1' : '1.5');
  root.dataset.glass = glassOn ? 'on' : 'off';
  root.dataset.perf = perf ? 'on' : 'off';
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  root.dataset.motion = settings.animations && !perf && !reduced ? 'on' : 'off';
  root.dataset.iconSize = settings.iconSize;
  root.dataset.uiScale = settings.uiScale;
  root.dataset.dockSize = settings.dockSize;

  renderWallpaper(settings);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#12100E' : '#F5F0E8');
}

function refreshAuto(): void {
  const settings = kernel.settings.get();
  if (settings.theme === 'automatico') applyTheme(settings);
  if (settings.wallpaper === 'auto' && resolveWallpaper('auto') !== lastWallpaperKey) {
    renderWallpaper(settings);
    lastWallpaperKey = resolveWallpaper('auto');
  }
}

export function initTheme(): void {
  applyTheme(kernel.settings.get());
  kernel.settings.subscribe((settings) => applyTheme(settings));
  if (media) media.removeEventListener('change', refreshAuto);
  media = window.matchMedia?.('(prefers-color-scheme: dark)') ?? null;
  media?.addEventListener('change', refreshAuto);
  if (timer !== null) window.clearInterval(timer);
  timer = window.setInterval(refreshAuto, 30000);
}
