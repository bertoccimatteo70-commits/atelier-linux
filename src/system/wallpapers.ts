import type { WallpaperId } from '../kernel/types';

export type WallpaperKey = 'alba' | 'giorno' | 'tramonto' | 'notte';

export const WALLPAPER_OPTIONS: { id: Exclude<WallpaperId, 'custom'>; label: string }[] = [
  { id: 'auto', label: 'Automatico' },
  { id: 'alba', label: 'Alba' },
  { id: 'giorno', label: 'Giorno' },
  { id: 'tramonto', label: 'Tramonto' },
  { id: 'notte', label: 'Notte' },
];

export function wallpaperAt(now: Date): WallpaperKey {
  const hour = now.getHours();
  if (hour >= 5 && hour < 11) return 'alba';
  if (hour >= 11 && hour < 17) return 'giorno';
  if (hour >= 17 && hour < 21) return 'tramonto';
  return 'notte';
}

export function resolveWallpaper(id: WallpaperId, now = new Date()): WallpaperKey {
  if (id === 'auto') return wallpaperAt(now);
  if (id === 'custom') return 'giorno';
  return id;
}

function wrap(inner: string, dark: boolean): string {
  const veil = dark
    ? '<rect width="1600" height="1000" fill="#0B1020" opacity=".46"/><rect width="1600" height="1000" fill="url(#wv-night)" opacity=".5"/>'
    : '';
  const defs = dark
    ? '<defs><linearGradient id="wv-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1730"/><stop offset="1" stop-color="#1b1630" stop-opacity=".2"/></linearGradient></defs>'
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">${defs}${inner}${veil}</svg>`;
}

const ALBA = `
<defs>
  <linearGradient id="wa-sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#F8E3C8"/><stop offset=".55" stop-color="#F3BE95"/><stop offset="1" stop-color="#E3916B"/>
  </linearGradient>
  <radialGradient id="wa-sun" cx=".5" cy=".5" r=".5">
    <stop offset="0" stop-color="#FFF7E4"/><stop offset=".55" stop-color="#FFE4BA"/><stop offset="1" stop-color="#FFD9A0" stop-opacity="0"/>
  </radialGradient>
</defs>
<rect width="1600" height="1000" fill="url(#wa-sky)"/>
<circle cx="1080" cy="560" r="360" fill="url(#wa-sun)"/>
<circle cx="1080" cy="580" r="150" fill="#FFF1D8" opacity=".95"/>
<path d="M-60 380 C 300 330 520 390 700 360" stroke="#FFF1D8" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/>
<path d="M-60 430 C 260 390 440 440 600 420" stroke="#FFF1D8" stroke-width="2" fill="none" opacity=".35" stroke-linecap="round"/>
<path d="M0 640 C 240 560 420 640 640 600 C 880 556 1040 660 1280 610 C 1420 580 1520 600 1600 620 L1600 1000 L0 1000 Z" fill="#D8815F" opacity=".75"/>
<path d="M0 740 C 280 660 520 760 760 720 C 1020 676 1220 780 1600 700 L1600 1000 L0 1000 Z" fill="#B9603F" opacity=".85"/>
<path d="M0 850 C 320 790 640 880 940 830 C 1180 790 1400 850 1600 820 L1600 1000 L0 1000 Z" fill="#7E3E2C"/>
`;

const GIORNO = `
<defs>
  <linearGradient id="wg-sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#BFD8D6"/><stop offset=".6" stop-color="#E6E9DC"/><stop offset="1" stop-color="#F5EEDF"/>
  </linearGradient>
</defs>
<rect width="1600" height="1000" fill="url(#wg-sky)"/>
<circle cx="1240" cy="240" r="120" fill="#FFF3CF" opacity=".9"/>
<circle cx="1240" cy="240" r="210" fill="#FFF3CF" opacity=".25"/>
<g fill="#FFFFFF" opacity=".55">
  <ellipse cx="360" cy="250" rx="150" ry="42"/><ellipse cx="450" cy="225" rx="100" ry="38"/>
  <ellipse cx="1020" cy="360" rx="120" ry="32"/><ellipse cx="1100" cy="345" rx="80" ry="26"/>
</g>
<path d="M0 620 C 260 520 520 600 760 560 C 1040 514 1280 620 1600 560 L1600 1000 L0 1000 Z" fill="#9FBEA6" opacity=".8"/>
<path d="M0 740 C 300 660 560 760 860 710 C 1120 668 1360 750 1600 700 L1600 1000 L0 1000 Z" fill="#6F957F"/>
<path d="M0 860 C 340 800 680 880 1000 840 C 1240 810 1440 860 1600 835 L1600 1000 L0 1000 Z" fill="#456B5C"/>
<path d="M170 620 C 250 560 330 580 380 620 C 430 580 510 560 590 620" stroke="#FFFFFF" stroke-width="3" fill="none" opacity=".4" stroke-linecap="round"/>
`;

const TRAMONTO = `
<defs>
  <linearGradient id="wt-sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#5C3B63"/><stop offset=".45" stop-color="#B65A5A"/><stop offset=".8" stop-color="#EE9A5B"/><stop offset="1" stop-color="#F6C07E"/>
  </linearGradient>
  <linearGradient id="wt-sun" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFE9B8"/><stop offset="1" stop-color="#FFB267"/>
  </linearGradient>
</defs>
<rect width="1600" height="1000" fill="url(#wt-sky)"/>
<circle cx="800" cy="660" r="210" fill="url(#wt-sun)" opacity=".95"/>
<rect y="660" width="1600" height="340" fill="#4A2A4C" opacity=".25"/>
<path d="M0 690 C 260 640 520 700 800 680 C 1100 658 1340 710 1600 670 L1600 1000 L0 1000 Z" fill="#4C2C50" opacity=".85"/>
<path d="M0 790 C 320 730 600 810 900 770 C 1180 732 1400 790 1600 760 L1600 1000 L0 1000 Z" fill="#2F1B38"/>
<path d="M240 320 q 22 -18 44 0 q 22 -18 44 0" stroke="#2F1B38" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>
<path d="M1120 260 q 18 -15 36 0 q 18 -15 36 0" stroke="#2F1B38" stroke-width="4" fill="none" stroke-linecap="round" opacity=".55"/>
<path d="M1350 380 q 14 -12 28 0 q 14 -12 28 0" stroke="#2F1B38" stroke-width="3" fill="none" stroke-linecap="round" opacity=".45"/>
`;

const STARS: [number, number, number, number][] = [
  [120, 90, 2.2, 0.9], [260, 200, 1.6, 0.6], [420, 110, 2.6, 0.8], [560, 260, 1.5, 0.5],
  [700, 90, 2, 0.8], [840, 180, 1.4, 0.5], [960, 90, 2.4, 0.9], [1010, 320, 1.6, 0.6],
  [1380, 130, 2.2, 0.8], [1480, 300, 1.8, 0.6], [1320, 460, 1.4, 0.5], [180, 380, 1.8, 0.6],
  [340, 450, 1.4, 0.4], [620, 430, 2, 0.7], [880, 520, 1.4, 0.4], [1500, 90, 1.8, 0.8],
  [80, 250, 1.4, 0.5], [760, 330, 1.3, 0.45], [1160, 100, 1.5, 0.6], [1540, 430, 2, 0.5],
];

const NOTTE = `
<defs>
  <linearGradient id="wn-sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#141A33"/><stop offset=".6" stop-color="#1D2747"/><stop offset="1" stop-color="#2A3558"/>
  </linearGradient>
</defs>
<rect width="1600" height="1000" fill="url(#wn-sky)"/>
<g fill="#F3EBD8" class="wp-stars">
${STARS.map(([x, y, r, o]) => `<circle cx="${x}" cy="${y}" r="${r}" opacity="${o}"/>`).join('')}
</g>
<circle cx="1210" cy="220" r="170" fill="#F3EBD8" opacity=".06"/>
<path d="M1210 220 a 110 110 0 1 0 60 200 a 86 86 0 1 1 -60 -200 z" fill="#F3EBD8" opacity=".92"/>
<path d="M0 720 C 280 640 540 720 820 690 C 1100 660 1360 730 1600 690 L1600 1000 L0 1000 Z" fill="#161D36"/>
<path d="M0 840 C 340 780 660 860 980 820 C 1240 788 1440 840 1600 815 L1600 1000 L0 1000 Z" fill="#0C1122"/>
`;

const WALLPAPERS: Record<WallpaperKey, string> = {
  alba: ALBA,
  giorno: GIORNO,
  tramonto: TRAMONTO,
  notte: NOTTE,
};

/** SVG dello sfondo. Con `dark` restituisce la versione scura dello stesso scenario. */
export function wallpaperSvg(key: WallpaperKey, dark = false): string {
  return wrap(WALLPAPERS[key], dark);
}
