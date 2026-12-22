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

export type Theme = 'chiaro' | 'scuro';
export type Accent = 'ambra' | 'salvia' | 'indaco' | 'rosa';
export type WallpaperId = 'auto' | 'alba' | 'giorno' | 'tramonto' | 'notte';
export type UiMode = 'auto' | 'desktop' | 'tablet';

export interface Settings {
  username: string;
  theme: Theme;
  accent: Accent;
  wallpaper: WallpaperId;
  sounds: boolean;
  mode: UiMode;
}

export const DEFAULT_SETTINGS: Settings = {
  username: 'utente',
  theme: 'chiaro',
  accent: 'ambra',
  wallpaper: 'auto',
  sounds: false,
  mode: 'auto',
};
