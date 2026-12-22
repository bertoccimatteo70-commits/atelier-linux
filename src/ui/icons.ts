const UI_ICONS = {
  start: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  minimize: '<path d="M6 12h12"/>',
  maximize: '<rect x="5.5" y="5.5" width="13" height="13" rx="2"/>',
  restore: '<rect x="4.5" y="8.5" width="11" height="11" rx="2"/><path d="M8.5 8.5V6a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 19.5 6v8a1.5 1.5 0 0 1-1.5 1.5h-2.5"/>',
  back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  forward: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
  'chevron-down': '<path d="M6 9.5l6 6 6-6"/>',
  'chevron-right': '<path d="M9.5 6l6 6-6 6"/>',
  up: '<path d="M12 19V5M6.5 10.5L12 5l5.5 5.5"/>',
  home: '<path d="M4 11.5L12 4.5l8 7"/><path d="M6.5 10v9.5h11V10"/><path d="M10 19.5v-5h4v5"/>',
  folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  file: '<path d="M6.5 3.5h7l4.5 4.5v11a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M13.5 3.5V8H18"/><path d="M8.5 12.5h7M8.5 16h5"/>',
  note: '<rect x="5.5" y="4" width="13" height="16" rx="2.2"/><path d="M9 9h6M9 12.5h6M9 16h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7"/><path d="M10 11v5.5M14 11v5.5"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  cut: '<circle cx="7" cy="7" r="2.5"/><circle cx="7" cy="17" r="2.5"/><path d="M9 8.5L19.5 18M9 15.5L19.5 6"/>',
  paste: '<rect x="5" y="5" width="14" height="15.5" rx="2"/><rect x="8.5" y="3" width="7" height="3.5" rx="1.2"/>',
  rename: '<path d="M4.5 19.5l.8-4 10-10a1.8 1.8 0 0 1 2.5 0l1.2 1.2a1.8 1.8 0 0 1 0 2.5l-10 10z"/><path d="M13.5 7.5l3 3"/>',
  play: '<path d="M8 5.5l10.5 6.5L8 18.5z"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  reset: '<path d="M5 12a7 7 0 1 0 2.2-5.1"/><path d="M5 4.5v4.5h4.5"/>',
  recenti: '<rect x="4" y="5.5" width="7" height="13" rx="2"/><rect x="13" y="5.5" width="7" height="13" rx="2"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".7" fill="currentColor"/>',
  aspetto: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 1.8-1 1.8-1.8 0-1.6 1.2-2.2 2.5-2.2h1.7a2.5 2.5 0 0 0 2.5-2.5A8.5 8.5 0 0 0 12 3.5z"/><circle cx="7.8" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="10" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="7.5" r="1" fill="currentColor" stroke="none"/>',
  sistema: '<path d="M5 7h7M18 7h1M5 12h1M12 12h7M5 17h10M19 17h0"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  dati: '<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6"/><path d="M5 12v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-6"/>',
  warning: '<path d="M12 4.5l8.5 15h-17z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".7" fill="currentColor"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  sound: '<path d="M4.5 9.5v5h3.2l4.3 3.5V6l-4.3 3.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.8a7.5 7.5 0 0 1 0 10.4"/>',
  download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M5 19.5h14"/>',
  wall: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="8.5" cy="9.8" r="1.5"/><path d="M4.5 16.5l4.5-4 3.5 3 2.5-2 4.5 4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
  moon: '<path d="M19 14.5A8 8 0 0 1 9.5 5 8 8 0 1 0 19 14.5z"/>',
  star: '<path d="M12 4l2.3 5.1 5.5.6-4.1 3.7 1.2 5.4L12 16l-4.9 2.8 1.2-5.4-4.1-3.7 5.5-.6z"/>',
  timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 1.5M9.5 3.5h5M12 3.5v2"/>',
  stopwatch: '<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V9.5M10 3h4M12 3v3.5M18.5 6.5l1.5-1.5"/>',
  spark: '<path d="M12 3.5l1.8 5 5 1.8-5 1.8-1.8 5-1.8-5-5-1.8 5-1.8z"/><path d="M18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.5 3.8 5.4 3.8 8.5s-1.2 6-3.8 8.5c-2.6-2.5-3.8-5.4-3.8-8.5s1.2-6 3.8-8.5z"/>',
  external: '<path d="M13.5 4.5H19.5V10.5"/><path d="M19 5L11 13"/><path d="M18 14v4a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 18V8a1.5 1.5 0 0 1 1.5-1.5h4"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  monitor: '<rect x="3.5" y="4.5" width="17" height="11.5" rx="2.2"/><path d="M9 20h6M12 16v4"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M8 3.5v4M16 3.5v4M4 10h16"/>',
  spazio: '<ellipse cx="12" cy="6.5" rx="7" ry="2.6"/><path d="M5 6.5v11c0 1.5 3.1 2.7 7 2.7s7-1.2 7-2.7v-11"/><path d="M5 12c0 1.5 3.1 2.7 7 2.7s7-1.2 7-2.7"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  activity: '<path d="M3.5 12h4l2.5-6 4 12 2.5-6h4"/>',
  shield: '<path d="M12 3.5l7 2.5v5.5c0 4.2-2.8 7.3-7 9-4.2-1.7-7-4.8-7-9V6z"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M4.5 17l4.8-4.4 3.2 2.8 2.5-2 4.5 3.8"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  wifi: '<path d="M4 9.5a12 12 0 0 1 16 0M7 13a8 8 0 0 1 10 0M10 16.3a3.5 3.5 0 0 1 4 0"/><circle cx="12" cy="19.2" r=".8" fill="currentColor"/>',
  'wifi-off': '<path d="M4 9.5a12 12 0 0 1 5-2.8M15 6.7a12 12 0 0 1 5 2.8M7 13a8 8 0 0 1 3-1.9M14 11.1a8 8 0 0 1 3 1.9M10 16.3a3.5 3.5 0 0 1 4 0"/><path d="M4 4l16 16"/>',
  palette: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 1.8-1 1.8-1.8 0-1.6 1.1-2.2 2.4-2.2h1.7a2.5 2.5 0 0 0 2.5-2.5A8.5 8.5 0 0 0 12 3.5z"/><circle cx="8" cy="10.5" r=".9" fill="currentColor"/><circle cx="11" cy="7.5" r=".9" fill="currentColor"/><circle cx="15" cy="8" r=".9" fill="currentColor"/>',
  archive: '<rect x="3.5" y="4.5" width="17" height="5" rx="1.5"/><path d="M5 9.5v8.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9.5"/><path d="M10 13.5h4"/>',
  dot: '<circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/>',
} as const;

export type IconName = keyof typeof UI_ICONS;

export function icon(name: IconName, size = 20): string {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UI_ICONS[name]}</svg>`;
}

export const APP_ICON_NAMES = [
  'file',
  'note',
  'impostazioni',
  'google',
  'orologio',
  'giochi',
  'terminale',
  'negozio',
] as const;

export type AppIconName = (typeof APP_ICON_NAMES)[number];

const APP_META: Record<AppIconName, { bg: string; bg2: string; fg: string; body: string }> = {
  file: {
    bg: '#C9581F',
    bg2: '#E9924B',
    fg: '#FFF8F0',
    body: '<path d="M12.5 17.5a3 3 0 0 1 3-3h5.2l2.3 3H32a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H15.5a3 3 0 0 1-3-3z"/>',
  },
  note: {
    bg: '#357A58',
    bg2: '#6BB58B',
    fg: '#F4FCF7',
    body: '<rect x="14" y="12.5" width="20" height="24" rx="4"/><path d="M19 20h10M19 25.5h10M19 31h6"/>',
  },
  impostazioni: {
    bg: '#4A5563',
    bg2: '#8492A3',
    fg: '#F6F8FA',
    body: '<circle cx="24" cy="24.5" r="5.5"/><path d="M24 11.5v4.5M24 33v4.5M11.5 24.5H16M32 24.5h4.5M15.2 15.7l3.2 3.2M29.6 30.1l3.2 3.2M32.8 15.7l-3.2 3.2M18.4 30.1l-3.2 3.2"/>',
  },
  google: {
    bg: '#4353B8',
    bg2: '#7E8CE6',
    fg: '#F4F5FF',
    body: '<circle cx="22.5" cy="22.5" r="8"/><path d="M28.5 28.5L35 35"/>',
  },
  orologio: {
    bg: '#B23F63',
    bg2: '#E57B9C',
    fg: '#FFF3F7',
    body: '<circle cx="24" cy="24" r="12"/><path d="M24 17v7.5l5 3"/>',
  },
  giochi: {
    bg: '#6E4AA0',
    bg2: '#A680D6',
    fg: '#F8F3FF',
    body: '<rect x="12" y="14" width="16" height="16" rx="4"/><rect x="21" y="19" width="15" height="15" rx="4"/><circle cx="28.5" cy="26.5" r="1.5" fill="currentColor" stroke="none"/>',
  },
  terminale: {
    bg: '#26221E',
    bg2: '#51483F',
    fg: '#F6F0E7',
    body: '<rect x="10" y="13" width="28" height="22" rx="5"/><path d="M16 21l4.5 3.5L16 28M24 28.5h7"/>',
  },
  negozio: {
    bg: '#0E6F68',
    bg2: '#3FAFA0',
    fg: '#EFFFFC',
    body: '<path d="M13 18h22l-2 17H15z"/><path d="M18.5 18a5.5 5.5 0 0 1 11 0"/>',
  },
};

const CATEGORY_GRADIENTS: Record<string, [string, string]> = {
  Produttività: ['#C9581F', '#ED9C55'],
  'Note e lettura': ['#2F7354', '#66B489'],
  'Mappe e meteo': ['#1C6B77', '#41A9AE'],
  'Musica e video': ['#68399B', '#AE74DE'],
  Giochi: ['#A6345F', '#E2749A'],
  'Scuola e strumenti': ['#3A4AA3', '#7C8BE0'],
  'App web': ['#45505E', '#8B98A9'],
};

function webGlyph(name: string): string {
  const words = name
    .replace(/\.(com|it|org|net|io|app|games|game|online)$/i, '')
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (words.length >= 2) return (words[0]![0]! + words[1]![0]!).toUpperCase();
  const single = (words[0] ?? name).replace(/[^a-zA-Z0-9]/g, '');
  return (single || 'W').slice(0, 2).toUpperCase();
}

export function currentIconStyle(): 'vetro' | 'piatto' | 'linea' {
  const value = typeof document !== 'undefined' ? document.documentElement.dataset.iconStyle : 'vetro';
  return value === 'piatto' || value === 'linea' ? value : 'vetro';
}

export function webAppIcon(name: string, category: string, size = 32): string {
  const [c1, c2] = CATEGORY_GRADIENTS[category] ?? CATEGORY_GRADIENTS['App web']!;
  const style = currentIconStyle();
  const gid = `gw-${category.replace(/[^a-z]/gi, '')}-${webGlyph(name)}-${style}`;
  const glyph = webGlyph(name);
  const fontSize = glyph.length > 1 ? 17 : 21;
  const text = (fill: string): string =>
    `<text x="24" y="25" text-anchor="middle" dominant-baseline="central" font-family="Manrope, system-ui, sans-serif" font-size="${fontSize}" font-weight="800" fill="${fill}" letter-spacing="${glyph.length > 1 ? '-0.5' : '0'}">${glyph}</text>`;
  if (style === 'piatto') {
    return `<svg class="app-svg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="12" fill="${c1}"/><rect x="2.75" y="2.75" width="42.5" height="42.5" rx="11.4" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2"/>${text('#fff')}</svg>`;
  }
  if (style === 'linea') {
    return `<svg class="app-svg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="13" fill="${c1}" fill-opacity=".13"/><rect x="3.2" y="3.2" width="41.6" height="41.6" rx="12" fill="none" stroke="${c1}" stroke-width="2.4"/>${text(c1)}</svg>`;
  }
  return `<svg class="app-svg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect x="2" y="2" width="44" height="44" rx="13" fill="url(#${gid})"/><path d="M5 16c5-7 13-10 22-9 8 .8 13 4 16 9v8C39 14 29 8.5 16 10 10.5 10.6 7 12.5 5 16z" fill="#fff" opacity=".14"/><rect x="2.75" y="2.75" width="42.5" height="42.5" rx="12.3" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1.3"/>${text('#fff')}</svg>`;
}

const dynamicIcons = new Map<string, (size: number) => string>();
const webIconSpecs = new Map<string, { name: string; category: string }>();

export function registerWebAppIcon(appId: string, name: string, category: string): void {
  webIconSpecs.set(appId, { name, category });
  dynamicIcons.set(appId, (size) => webAppIcon(name, category, size));
}

export function registerAppIcon(id: string, render: (size: number) => string): void {
  dynamicIcons.set(id, render);
}

export function unregisterAppIcon(id: string): void {
  dynamicIcons.delete(id);
  webIconSpecs.delete(id);
}

export function appIcon(name: string, size = 32): string {
  const meta = APP_META[name as AppIconName];
  if (!meta) {
    const render = dynamicIcons.get(name);
    if (render) return render(size);
    return webAppIcon(name, 'App web', size);
  }
  const style = currentIconStyle();
  const gid = `g-${name}-${style}`;
  const glyph = `<g fill="none" stroke="${style === 'vetro' ? meta.fg : style === 'piatto' ? '#fff' : meta.bg}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${meta.body}</g>`;
  if (style === 'piatto') {
    return `<svg class="app-svg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="12" fill="${meta.bg}"/><rect x="2.75" y="2.75" width="42.5" height="42.5" rx="11.4" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.2"/>${glyph}</svg>`;
  }
  if (style === 'linea') {
    return `<svg class="app-svg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="13" fill="${meta.bg}" fill-opacity=".13"/><rect x="3.2" y="3.2" width="41.6" height="41.6" rx="12" fill="none" stroke="${meta.bg}" stroke-width="2.4"/>${glyph}</svg>`;
  }
  return `<svg class="app-svg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${meta.bg}"/><stop offset="1" stop-color="${meta.bg2}"/></linearGradient></defs><rect x="2" y="2" width="44" height="44" rx="13" fill="url(#${gid})"/><path d="M5 16c5-7 13-10 22-9 8 .8 13 4 16 9v8C39 14 29 8.5 16 10 10.5 10.6 7 12.5 5 16z" fill="#fff" opacity=".16"/><rect x="2.75" y="2.75" width="42.5" height="42.5" rx="12.3" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.3"/>${glyph}</svg>`;
}
