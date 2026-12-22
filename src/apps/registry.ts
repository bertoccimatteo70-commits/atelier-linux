import type { AppDefinition, AppId } from '../system/types';
import { clockApp } from './clock';
import { filesApp } from './files';
import { gamesApp } from './games';
import { googleApp } from './google';
import { noteApp } from './note';
import { settingsApp } from './settings';
import { storeApp } from './store';
import { terminalApp } from './terminal';

export const APP_LIST: AppDefinition[] = [
  filesApp,
  noteApp,
  settingsApp,
  googleApp,
  clockApp,
  gamesApp,
  terminalApp,
  storeApp,
];

export const APPS: Record<AppId, AppDefinition> = {
  file: filesApp,
  note: noteApp,
  impostazioni: settingsApp,
  google: googleApp,
  orologio: clockApp,
  giochi: gamesApp,
  terminale: terminalApp,
  negozio: storeApp,
};
