import type { IconName, AppIconName } from '../ui/icons';

export type AppId =
  | 'file'
  | 'note'
  | 'impostazioni'
  | 'google'
  | 'orologio'
  | 'giochi'
  | 'terminale'
  | 'negozio';

export interface OpenArgs {
  file?: string;
  query?: string;
  view?: string;
  level?: number;
}

export interface NotifyOptions {
  title: string;
  body?: string;
  tone?: 'info' | 'success' | 'error';
  appId?: AppId;
  icon?: IconName;
  timeout?: number;
  sound?: boolean;
  action?: { label: string; run: () => void };
}

export interface WindowHandle {
  id: string;
  appId: AppId;
  pid: number;
  body: HTMLElement;
  setTitle(title: string): void;
  close(): void;
}

export interface AppContext {
  win: WindowHandle;
  openApp(id: AppId, args?: OpenArgs): void;
  openFile(path: string): void;
  notify(opts: NotifyOptions): void;
}

export interface AppInstance {
  onReopen?(args?: OpenArgs): void;
  destroy?(): void;
}

export interface AppDefinition {
  id: AppId;
  name: string;
  description: string;
  icon: AppIconName;
  size: { w: number; h: number };
  min: { w: number; h: number };
  mount(ctx: AppContext, args?: OpenArgs): AppInstance | void;
}
