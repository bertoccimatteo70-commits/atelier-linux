import { dbWrite } from './db';
import { KernelError } from './errors';
import { loadFs, isReadonlyPath, refreshFs, snapshotFs } from './fs';
import { kvGetAll } from './kv';
import { dirname, normalize } from './paths';
import { seedFs } from './seed';
import { loadSettings } from './settings';
import type { FsNode } from './types';
import { DOCS_DIR, HOME_DIR, NOTES_DIR, SYSTEM_DIR } from './version';

export interface Backup {
  format: 'atelier-backup';
  version: 1;
  exportedAt: number;
  fs: FsNode[];
  kv: Record<string, unknown>;
}

export async function exportAll(): Promise<Backup> {
  return {
    format: 'atelier-backup',
    version: 1,
    exportedAt: Date.now(),
    fs: snapshotFs(),
    kv: await kvGetAll(),
  };
}

export function isBackupShape(data: unknown): data is Backup {
  if (!data || typeof data !== 'object') return false;
  const o = data as Record<string, unknown>;
  return (
    o['format'] === 'atelier-backup' &&
    o['version'] === 1 &&
    Array.isArray(o['fs']) &&
    !!o['kv'] &&
    typeof o['kv'] === 'object' &&
    !Array.isArray(o['kv'])
  );
}

function validateNodes(raw: unknown[]): FsNode[] {
  const map = new Map<string, FsNode>();
  const t = Date.now();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    if (typeof o['path'] !== 'string' || !o['path'].startsWith('/')) continue;
    const path = normalize(o['path']);
    const kind = o['kind'] === 'dir' ? 'dir' : o['kind'] === 'file' ? 'file' : null;
    if (!kind) continue;
    if (kind === 'file' && typeof o['content'] !== 'string') continue;
    map.set(path, {
      path,
      kind,
      ...(kind === 'file' ? { content: o['content'] as string } : {}),
      updatedAt: typeof o['updatedAt'] === 'number' ? o['updatedAt'] : t,
      ...(isReadonlyPath(path) ? { readonly: true } : {}),
    });
  }
  const ensureDir = (p: string): void => {
    if (!map.has(p)) map.set(p, { path: p, kind: 'dir', updatedAt: t });
  };
  ensureDir('/');
  ensureDir('/home');
  ensureDir(HOME_DIR);
  ensureDir(DOCS_DIR);
  ensureDir(NOTES_DIR);
  ensureDir(SYSTEM_DIR);
  const hasSystemFile = [...map.values()].some(
    (n) => n.path.startsWith(SYSTEM_DIR + '/') && n.kind === 'file',
  );
  if (!hasSystemFile) {
    for (const n of seedFs(t).filter((x) => x.path.startsWith(SYSTEM_DIR + '/'))) {
      map.set(n.path, { ...n, readonly: true });
    }
  }
  for (const p of [...map.keys()]) {
    let d = dirname(p);
    while (d !== '/' && !map.has(d)) {
      map.set(d, { path: d, kind: 'dir', updatedAt: t });
      d = dirname(d);
    }
  }
  return [...map.values()];
}

async function writeAll(nodes: FsNode[], kv: Record<string, unknown>): Promise<void> {
  await dbWrite(['fs', 'kv'], (s) => {
    const fsStore = s['fs']!;
    const kvStore = s['kv']!;
    fsStore.clear();
    kvStore.clear();
    for (const n of nodes) fsStore.put(n);
    for (const [key, value] of Object.entries(kv)) kvStore.put(value, key);
  });
  await refreshFs();
  await loadSettings();
}

export async function importAll(data: unknown): Promise<void> {
  if (!isBackupShape(data)) {
    throw new KernelError('EINVAL', 'Il file non è una copia valida di Atelier Linux.');
  }
  const nodes = validateNodes(data.fs);
  const kv: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data.kv)) kv[key] = value;
  await writeAll(nodes, kv);
  await loadFs();
}

export async function resetAll(): Promise<void> {
  await writeAll(seedFs(), {});
}
