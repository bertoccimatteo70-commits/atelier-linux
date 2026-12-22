import type { StoreApp } from '../apps/store/catalog';
import { kernel } from '../kernel';
import { registerWebAppIcon, unregisterAppIcon } from '../ui/icons';

export interface InstalledWebApp extends StoreApp {
  id: string;
  installedAt: number;
}

export const WEB_APP_PREFIX = 'web:';
const KV_KEY = 'apps:installate';

let installed: InstalledWebApp[] = [];
const listeners = new Set<() => void>();

export function isWebAppId(appId: string): boolean {
  return appId.startsWith(WEB_APP_PREFIX);
}

export function webAppId(id: string): string {
  return `${WEB_APP_PREFIX}${id}`;
}

export function storeAppId(app: Pick<StoreApp, 'name'>): string {
  const slug = app.name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'app';
}

function safeUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeInstalled(raw: unknown): InstalledWebApp[] {
  if (!Array.isArray(raw)) return [];
  const out: InstalledWebApp[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const name = typeof o['name'] === 'string' ? o['name'].trim().slice(0, 60) : '';
    const url = typeof o['url'] === 'string' ? safeUrl(o['url']) : null;
    if (!name || !url) continue;
    const id =
      typeof o['id'] === 'string' && /^[a-z0-9-]{1,60}$/.test(o['id'])
        ? o['id']
        : storeAppId({ name });
    if (seen.has(id)) continue;
    seen.add(id);
    const app: InstalledWebApp = {
      id,
      name,
      url,
      desc: typeof o['desc'] === 'string' ? o['desc'].slice(0, 200) : '',
      cat: typeof o['cat'] === 'string' ? o['cat'].slice(0, 60) : 'App web',
      pwa: o['pwa'] === true,
      installedAt: typeof o['installedAt'] === 'number' ? o['installedAt'] : Date.now(),
    };
    out.push(app);
    registerWebAppIcon(webAppId(id), app.name, app.cat);
  }
  return out;
}

function emit(): void {
  for (const cb of [...listeners]) {
    try {
      cb();
    } catch (error) {
      console.error(error);
    }
  }
}

export async function loadInstalledApps(): Promise<void> {
  let raw: unknown = [];
  try {
    raw = await kernel.kv.get<unknown>(KV_KEY, []);
  } catch {
    raw = [];
  }
  installed = sanitizeInstalled(raw);
  emit();
}

export function subscribeWebApps(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getInstalledApps(): InstalledWebApp[] {
  return installed.map((a) => ({ ...a }));
}

export function getInstalledByAppId(appId: string): InstalledWebApp | undefined {
  if (!isWebAppId(appId)) return undefined;
  const found = installed.find((a) => webAppId(a.id) === appId);
  return found ? { ...found } : undefined;
}

export function isInstalled(app: Pick<StoreApp, 'name'>): boolean {
  const id = storeAppId(app);
  return installed.some((a) => a.id === id);
}

async function persist(): Promise<void> {
  await kernel.kv.set(KV_KEY, installed);
}

export async function installWebApp(app: StoreApp): Promise<InstalledWebApp> {
  const url = safeUrl(app.url);
  if (!url) throw new Error('Indirizzo dell’app web non valido.');
  const id = storeAppId(app);
  const existing = installed.find((a) => a.id === id);
  if (existing) return { ...existing };
  const entry: InstalledWebApp = {
    id,
    name: app.name.trim().slice(0, 60) || 'App web',
    url,
    desc: app.desc.slice(0, 200),
    cat: app.cat,
    pwa: app.pwa === true,
    installedAt: Date.now(),
  };
  const next = [...installed, entry];
  await kernel.kv.set(KV_KEY, next);
  installed = next;
  registerWebAppIcon(webAppId(id), entry.name, entry.cat);
  emit();
  return { ...entry };
}

export async function uninstallWebApp(id: string): Promise<void> {
  const next = installed.filter((a) => a.id !== id);
  if (next.length === installed.length) return;
  await kernel.kv.set(KV_KEY, next);
  installed = next;
  unregisterAppIcon(webAppId(id));
  emit();
}

/** Rimuove un'app installata partendo dal suo AppId ("web:..."). */
export async function uninstallWebAppByAppId(appId: string): Promise<void> {
  const found = installed.find((a) => webAppId(a.id) === appId);
  if (found) await uninstallWebApp(found.id);
}
