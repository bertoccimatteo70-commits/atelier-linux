export type NodeKind = 'file' | 'dir';

export interface FsNode {
  path: string;
  kind: NodeKind;
  content?: string;
  updatedAt: number;
  readonly?: boolean;
}

export interface ProcessInfo {
  pid: number;
  appId: string;
  name: string;
  startedAt: number;
}

export type Theme = 'chiaro' | 'scuro' | 'automatico';
export type Accent = 'ambra' | 'salvia' | 'indaco' | 'rosa' | 'personalizzato';
export type WallpaperId = 'auto' | 'alba' | 'giorno' | 'tramonto' | 'notte' | 'custom';
export type UiMode = 'auto' | 'desktop' | 'tablet';
export type IconSize = 'piccola' | 'media' | 'grande';
export type UiScale = 'compatta' | 'normale' | 'grande';
export type DockSize = 'piccola' | 'media' | 'grande';
export type WebOpenMode = 'finestra' | 'scheda';
export type Locale = 'it-IT' | 'en-GB' | 'fr-FR' | 'de-DE';
export type DateFormat = 'breve' | 'lungo' | 'iso';

export interface Settings {
  username: string;
  theme: Theme;
  accent: Accent;
  accentColor: string;
  wallpaper: WallpaperId;
  wallpaperCustom: string;
  sounds: boolean;
  mode: UiMode;
  /* Liquid Glass */
  glass: boolean;
  blur: number;
  transparency: number;
  animations: boolean;
  performance: boolean;
  /* Scrivania, dock e interfaccia */
  iconSize: IconSize;
  uiScale: UiScale;
  dockSize: DockSize;
  dockLabels: boolean;
  desktopIcons: boolean;
  /* Applicazioni web */
  webOpenMode: WebOpenMode;
  disabledApps: string[];
  /* Notifiche */
  toasts: boolean;
  browserNotifications: boolean;
  /* Lingua, data e ora */
  clock24h: boolean;
  showSeconds: boolean;
  dateFormat: DateFormat;
  locale: Locale;
}

export const DEFAULT_SETTINGS: Settings = {
  username: 'utente',
  theme: 'chiaro',
  accent: 'ambra',
  accentColor: '#C05621',
  wallpaper: 'auto',
  wallpaperCustom: '',
  sounds: false,
  mode: 'auto',
  glass: true,
  blur: 22,
  transparency: 32,
  animations: true,
  performance: false,
  iconSize: 'media',
  uiScale: 'normale',
  dockSize: 'media',
  dockLabels: true,
  desktopIcons: true,
  webOpenMode: 'finestra',
  disabledApps: [],
  toasts: true,
  browserNotifications: false,
  clock24h: true,
  showSeconds: false,
  dateFormat: 'breve',
  locale: 'it-IT',
};

/** App di sistema che non si possono disattivare. */
export const CORE_APPS = ['impostazioni', 'negozio'] as const;
