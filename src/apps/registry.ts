import { kernel } from '../kernel';
import { CORE_APPS } from '../kernel/types';
import { getInstalledApps, getInstalledByAppId, isWebAppId } from '../system/webapps';
import type { AppDefinition, AppId } from '../system/types';
import { clockApp } from './clock';
import { filesApp } from './files';
import { gamesApp } from './games';
import { googleApp } from './google';
import { noteApp } from './note';
import { settingsApp } from './settings';
import { storeApp } from './store';
import { terminalApp } from './terminal';
import { webAppDefinition } from './webapp';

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

export const APPS: Record<string, AppDefinition> = {
  file: filesApp,
  note: noteApp,
  impostazioni: settingsApp,
  google: googleApp,
  orologio: clockApp,
  giochi: gamesApp,
  terminale: terminalApp,
  negozio: storeApp,
};

export function isCoreApp(appId: AppId): boolean {
  return (CORE_APPS as readonly string[]).includes(appId);
}

/** Definizione di un'app di sistema o di un'app web installata. */
export function getApp(appId: AppId): AppDefinition | null {
  const builtin = APPS[appId];
  if (builtin) return builtin;
  if (isWebAppId(appId)) {
    const installed = getInstalledByAppId(appId);
    if (installed) return webAppDefinition(installed);
  }
  return null;
}

/** True se l'app esiste ed è attiva (non disattivata dalle Impostazioni). */
export function isAppEnabled(appId: AppId): boolean {
  if (isCoreApp(appId)) return true;
  return !kernel.settings.get().disabledApps.includes(appId);
}

/** App visibili nel menu Start, nella ricerca, sulla scrivania e nel dock. */
export function listAvailableApps(opts: { includeDisabled?: boolean } = {}): AppDefinition[] {
  const disabled = new Set(kernel.settings.get().disabledApps);
  const out: AppDefinition[] = [];
  for (const app of APP_LIST) {
    if (isCoreApp(app.id) || opts.includeDisabled || !disabled.has(app.id)) out.push(app);
  }
  for (const installed of getInstalledApps()) {
    const def = webAppDefinition(installed);
    if (opts.includeDisabled || !disabled.has(def.id)) out.push(def);
  }
  return out;
}

/** Tutte le app gestibili: di sistema (anche disattivate) e web installate. */
export function listManagedApps(): AppDefinition[] {
  return listAvailableApps({ includeDisabled: true });
}
