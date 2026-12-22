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
export type GlassTint = 'neutro' | 'caldo' | 'freddo';
export type WindowShadow = 'morbide' | 'nette' | 'nessuna';
export type Corners = 'squadrati' | 'medi' | 'morbidi';
export type MotionLevel = 'tutto' | 'essenziale' | 'niente';
export type IconStyle = 'vetro' | 'piatto' | 'linea';
export type InactiveWindows = 'normale' | 'tenui' | 'piene';
export type CursorStyle = 'predefinito' | 'accento';
export type SplashLogo = 'predefinito' | 'monogramma' | 'nessuno';
export type WallpaperMotion = 'fermo' | 'lento';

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
  glassTint: GlassTint;
  glassReflect: number;
  reflectFollow: boolean;
  glassGrain: boolean;
  shadows: WindowShadow;
  /* Finestre, scrivania e dock */
  iconSize: IconSize;
  uiScale: UiScale;
  dockSize: DockSize;
  dockLabels: boolean;
  desktopIcons: boolean;
  desktopOrder: string[];
  corners: Corners;
  compactTitle: boolean;
  tabsInWindow: boolean;
  inactiveWindows: InactiveWindows;
  motionLevel: MotionLevel;
  iconStyle: IconStyle;
  dockMagnify: boolean;
  cursorStyle: CursorStyle;
  highContrast: boolean;
  /* Sfondo e avvio */
  wallpaperMotion: WallpaperMotion;
  wallpaperThemeColors: boolean;
  splashColor: string;
  splashLogo: SplashLogo;
  nightAuto: boolean;
  nightStart: number;
  nightEnd: number;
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
  glassTint: 'caldo',
  glassReflect: 55,
  reflectFollow: true,
  glassGrain: false,
  shadows: 'morbide',
  iconSize: 'media',
  uiScale: 'normale',
  dockSize: 'media',
  dockLabels: true,
  desktopIcons: true,
  desktopOrder: [],
  corners: 'morbidi',
  compactTitle: false,
  tabsInWindow: true,
  inactiveWindows: 'normale',
  motionLevel: 'tutto',
  iconStyle: 'vetro',
  dockMagnify: true,
  cursorStyle: 'predefinito',
  highContrast: false,
  wallpaperMotion: 'fermo',
  wallpaperThemeColors: true,
  splashColor: '',
  splashLogo: 'predefinito',
  nightAuto: false,
  nightStart: 21,
  nightEnd: 7,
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
