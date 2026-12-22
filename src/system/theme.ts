import { kernel } from '../kernel';
import type { Settings } from '../kernel/types';
import { resolveWallpaper, wallpaperSvg } from './wallpapers';

let timer: number | null = null;
let lastKey = '';

function renderWallpaper(settings: Settings): void {
  const key = resolveWallpaper(settings.wallpaper);
  const host = document.getElementById('wallpaper');
  if (host) host.innerHTML = wallpaperSvg(key);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', settings.theme === 'scuro' ? '#14110E' : '#F6F2EC');
  lastKey = key;
}

export function applyTheme(settings: Settings): void {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.accent = settings.accent;
  renderWallpaper(settings);
}

export function initTheme(): void {
  applyTheme(kernel.settings.get());
  kernel.settings.subscribe((settings) => applyTheme(settings));
  if (timer !== null) window.clearInterval(timer);
  timer = window.setInterval(() => {
    const settings = kernel.settings.get();
    if (settings.wallpaper === 'auto' && resolveWallpaper(settings.wallpaper) !== lastKey) {
      renderWallpaper(settings);
    }
  }, 30000);
}
