import type { Accent } from '../kernel/types';

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

const HEX = /^#?([0-9a-fA-F]{6})$/;

export function normalizeHex(input: string): string | null {
  const m = HEX.exec(input.trim());
  return m ? `#${m[1]!.toUpperCase()}` : null;
}

export function hexToRgb(hex: string): Rgb {
  const n = normalizeHex(hex) ?? '#C05621';
  return {
    r: parseInt(n.slice(1, 3), 16),
    g: parseInt(n.slice(3, 5), 16),
    b: parseInt(n.slice(5, 7), 16),
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const part = (v: number): string =>
    Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`.toUpperCase();
}

export function mixHex(a: string, b: string, ratio: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  const t = Math.max(0, Math.min(1, ratio));
  return rgbToHex({
    r: x.r + (y.r - x.r) * t,
    g: x.g + (y.g - x.g) * t,
    b: x.b + (y.b - x.b) * t,
  });
}

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastText(bg: string): string {
  return luminance(bg) > 0.42 ? '#16120E' : '#FFFFFF';
}

export interface AccentPalette {
  accent: string;
  strong: string;
  contrast: string;
}

const PRESETS: Record<Exclude<Accent, 'personalizzato'>, { light: string; dark: string }> = {
  ambra: { light: '#C05621', dark: '#E58B5B' },
  salvia: { light: '#3F7A5A', dark: '#7DBB96' },
  indaco: { light: '#4F5BB5', dark: '#9AA6F0' },
  rosa: { light: '#B34A6B', dark: '#E08AA5' },
};

export function accentPalette(accent: Accent, custom: string, dark: boolean): AccentPalette {
  let base: string;
  if (accent === 'personalizzato') {
    base = normalizeHex(custom) ?? '#C05621';
    if (dark) {
      if (luminance(base) < 0.42) base = mixHex(base, '#FFFFFF', 0.34);
    } else if (luminance(base) > 0.62) {
      base = mixHex(base, '#000000', 0.3);
    }
  } else {
    base = PRESETS[accent][dark ? 'dark' : 'light'];
  }
  const strong = dark ? mixHex(base, '#FFFFFF', 0.2) : mixHex(base, '#000000', 0.16);
  return { accent: base, strong, contrast: contrastText(base) };
}
