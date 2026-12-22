import { kernel } from '../kernel';
import type { GlassTint, Settings } from '../kernel/types';
import { accentPalette } from './color';
import { resolveWallpaper, wallpaperSvg } from './wallpapers';
import { icon } from '../ui/icons';

let timer: number | null = null;
let lastWallpaperKey = '';
let media: MediaQueryList | null = null;

const TINTS: Record<GlassTint, { light: [number, number, number]; dark: [number, number, number] }> = {
  neutro: { light: [250, 250, 248], dark: [23, 23, 25] },
  caldo: { light: [252, 249, 244], dark: [27, 24, 21] },
  freddo: { light: [243, 247, 252], dark: [21, 25, 31] },
};

export function hourInNight(hour: number, start: number, end: number): boolean {
  if (start === end) return false;
  if (start > end) return hour >= start || hour < end;
  return hour >= start && hour < end;
}

function resolveTheme(settings: Settings, now = new Date()): 'chiaro' | 'scuro' {
  if (settings.nightAuto && hourInNight(now.getHours(), settings.nightStart, settings.nightEnd)) {
    return 'scuro';
  }
  if (settings.theme === 'automatico') {
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'scuro' : 'chiaro';
  }
  return settings.theme;
}

/** Livello di movimento attivo: 'on' tutto, 'essenziale' solo dissolvenze brevi, 'off' niente. */
export function motionMode(): 'on' | 'essenziale' | 'off' {
  const value = document.documentElement.dataset.motion;
  return value === 'essenziale' || value === 'off' ? value : 'on';
}

function cursorUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 4 3, auto`;
}

function buildCursors(color: string): { def: string; pointer: string } {
  return {
    def: cursorUrl(
      `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 26 26"><path d="M4.5 3.5 20 10.6l-6.7 2.3L9.8 20z" fill="${color}" stroke="#fff" stroke-width="1.9" stroke-linejoin="round"/></svg>`,
    ),
    pointer: cursorUrl(
      `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 26 26"><path d="M9.5 3.5v12.2l3.3-2.6 2.5 6 3-1.2-2.5-5.9h4.4z" fill="${color}" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/><circle cx="5.5" cy="19.5" r="2" fill="${color}" stroke="#fff" stroke-width="1.6"/></svg>`,
    ),
  };
}

function renderWallpaper(settings: Settings, dark: boolean): void {
  const host = document.getElementById('wallpaper');
  if (!host) return;
  const motion = document.documentElement.dataset.motion;
  const custom = settings.wallpaper === 'custom' && settings.wallpaperCustom;
  if (custom) {
    host.classList.add('is-custom');
    host.classList.remove('is-live');
    host.style.backgroundImage = `url("${settings.wallpaperCustom}")`;
    host.innerHTML = '';
    lastWallpaperKey = 'custom';
    return;
  }
  host.classList.remove('is-custom');
  host.style.backgroundImage = '';
  host.classList.toggle('is-live', settings.wallpaperMotion === 'lento' && motion === 'on');
  const key = resolveWallpaper(settings.wallpaper);
  const useDark = dark && settings.wallpaperThemeColors;
  const cacheKey = `${key}:${useDark ? 'dark' : 'light'}`;
  if (cacheKey !== lastWallpaperKey) host.innerHTML = wallpaperSvg(key, useDark);
  lastWallpaperKey = cacheKey;
}

export function applyTheme(settings: Settings): void {
  const root = document.documentElement;
  const now = new Date();
  const resolved = resolveTheme(settings, now);
  const dark = resolved === 'scuro';
  root.dataset.theme = resolved;
  root.dataset.accent = settings.accent;
  root.dataset.themeChoice = settings.theme;
  const palette = accentPalette(settings.accent, settings.accentColor, dark);
  root.style.setProperty('--accent', palette.accent);
  root.style.setProperty('--accent-strong', palette.strong);
  root.style.setProperty('--accent-contrast', palette.contrast);

  const contrast = settings.highContrast;
  const perf = settings.performance;
  const glassOn = settings.glass && !perf && !contrast;
  const blur = glassOn ? settings.blur : 0;
  const alpha = glassOn ? Math.max(0.36, 0.96 - (settings.transparency / 100) * 0.56) : 1;
  root.style.setProperty('--glass-blur', `${blur}px`);
  root.style.setProperty('--glass-alpha', alpha.toFixed(3));
  root.style.setProperty('--glass-sat', perf ? '1' : '1.5');
  root.dataset.glass = glassOn ? 'on' : 'off';
  root.dataset.perf = perf ? 'on' : 'off';
  root.dataset.contrast = contrast ? 'alto' : 'normale';

  /* Tinta, riflesso e granulosità del vetro */
  const tint = TINTS[settings.glassTint];
  const rgb = dark ? tint.dark : tint.light;
  root.style.setProperty('--glass-rgb', rgb.join(', '));
  const r = settings.glassReflect / 100;
  const reflectOn = glassOn && settings.reflectFollow;
  root.style.setProperty('--reflect-alpha', reflectOn ? (0.08 + 0.22 * r).toFixed(3) : '0');
  root.style.setProperty('--reflect-follow', reflectOn ? '1' : '0');
  const borderAlpha = contrast ? 0.85 : glassOn ? (dark ? 0.1 + 0.34 * r : 0.16 + 0.46 * r) : dark ? 0.3 : 0.34;
  root.style.setProperty(
    '--glass-border',
    contrast
      ? dark
        ? 'rgba(255, 255, 255, 0.75)'
        : 'rgba(20, 16, 12, 0.72)'
      : `rgba(255, 255, 255, ${borderAlpha.toFixed(3)})`,
  );
  const hi = glassOn ? 0.14 + 0.68 * r : 0.2;
  root.style.setProperty(
    '--glass-hi',
    `inset 0 1px 0 rgba(255, 255, 255, ${(dark ? hi * 0.45 : hi).toFixed(3)}), inset 0 0 0 1px rgba(255, 255, 255, ${(dark ? 0.04 + 0.08 * r : 0.08 + 0.14 * r).toFixed(3)}), inset 0 -1px 0 rgba(255, 255, 255, ${(dark ? hi * 0.15 : hi * 0.32).toFixed(3)})`,
  );
  root.dataset.grain = glassOn && settings.glassGrain ? 'on' : 'off';
  root.dataset.glassReflect = settings.glassReflect >= 70 ? 'alto' : settings.glassReflect <= 25 ? 'basso' : 'medio';

  /* Movimento */
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const level = perf || contrast ? 'essenziale' : settings.motionLevel;
  root.dataset.motion =
    settings.motionLevel === 'niente' || reduced
      ? 'off'
      : level === 'essenziale'
        ? 'essenziale'
        : 'on';

  /* Finestre, icone e cursori */
  root.dataset.shadow = contrast ? 'nette' : settings.shadows;
  root.dataset.corners = settings.corners;
  root.dataset.titlebar = settings.compactTitle ? 'compatta' : 'normale';
  root.dataset.inactive = settings.inactiveWindows;
  root.dataset.iconStyle = settings.iconStyle;
  root.dataset.iconSize = settings.iconSize;
  root.dataset.uiScale = settings.uiScale;
  root.dataset.dockSize = settings.dockSize;
  root.dataset.cursor = settings.cursorStyle;
  root.dataset.dockMagnify = settings.dockMagnify && settings.motionLevel !== 'niente' ? 'on' : 'off';
  if (settings.cursorStyle === 'accento') {
    const cursors = buildCursors(glassOn ? palette.accent : dark ? '#f4eee5' : '#1c1814');
    root.style.setProperty('--cursor-default', cursors.def);
    root.style.setProperty('--cursor-pointer', cursors.pointer);
  } else {
    root.style.removeProperty('--cursor-default');
    root.style.removeProperty('--cursor-pointer');
  }

  renderWallpaper(settings, dark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#12100E' : '#F5F0E8');
}

function refreshAuto(): void {
  const settings = kernel.settings.get();
  applyTheme(settings);
}

/* ---------- Schermata di avvio ---------- */
function splashMark(settings: Settings, accent: string, contrast: string): string {
  if (settings.splashLogo === 'nessuno') return '';
  if (settings.splashLogo === 'monogramma') {
    return `<svg class="boot-logo" width="76" height="76" viewBox="0 0 76 76" aria-hidden="true"><rect x="2" y="2" width="72" height="72" rx="22" fill="${accent}"/><path d="M22 55 38 21l16 34" fill="none" stroke="${contrast}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="38" cy="49" r="4.6" fill="${contrast}"/></svg>`;
  }
  return `<span class="boot-logo boot-logo-default">${icon('spark', 40)}</span>`;
}

export function applySplash(settings: Settings): void {
  const boot = document.getElementById('boot');
  if (!boot) return;
  const dark = resolveTheme(settings) === 'scuro';
  const palette = accentPalette(settings.accent, settings.accentColor, dark);
  boot.style.background = settings.splashColor
    ? `radial-gradient(120% 90% at 20% 10%, color-mix(in srgb, ${settings.splashColor} 86%, white) 0%, ${settings.splashColor} 55%, color-mix(in srgb, ${settings.splashColor} 82%, black) 100%)`
    : '';
  boot.dataset.splash = settings.splashColor ? 'custom' : 'auto';
  boot.style.setProperty('--boot-accent', palette.accent);
  boot.style.setProperty('--boot-contrast', palette.contrast);
  const mark = boot.querySelector<HTMLElement>('#boot-mark');
  if (mark) {
    const html = splashMark(settings, palette.accent, palette.contrast);
    mark.innerHTML = html;
    mark.hidden = !html;
  }
  const name = boot.querySelector<HTMLElement>('#boot-name');
  if (name) name.textContent = 'Atelier Linux';
}

/** Mostra per un attimo la schermata di avvio con le impostazioni attuali. */
export function previewSplash(settings: Settings): void {
  document.querySelector('.boot-preview')?.remove();
  const dark = resolveTheme(settings) === 'scuro';
  const palette = accentPalette(settings.accent, settings.accentColor, dark);
  const el = document.createElement('div');
  el.className = 'boot-preview';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-label', 'Prova della schermata di avvio');
  if (settings.splashColor) {
    el.style.background = `radial-gradient(120% 90% at 20% 10%, color-mix(in srgb, ${settings.splashColor} 86%, white) 0%, ${settings.splashColor} 55%, color-mix(in srgb, ${settings.splashColor} 82%, black) 100%)`;
  } else if (dark) {
    el.style.background = 'radial-gradient(120% 90% at 20% 10%, #2a231c 0%, #17130f 55%, #0d0b09 100%)';
    el.style.color = '#f1e7d9';
  }
  el.innerHTML = `<div class="boot-inner"><div class="boot-mark">${splashMark(settings, palette.accent, palette.contrast)}</div><div class="boot-name">Atelier Linux</div><div class="boot-bar"></div></div>`;
  document.body.appendChild(el);
  window.setTimeout(() => {
    el.classList.add('leaving');
    window.setTimeout(() => el.remove(), 320);
  }, 1150);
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
