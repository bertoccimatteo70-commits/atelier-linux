import { dbWrite } from './db';
import { KernelError } from './errors';
import { loadFs, isReadonlyPath, refreshFs, snapshotFs } from './fs';
import { kvDelete, kvGet, kvGetAll, kvSet } from './kv';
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

export interface LocalSnapshot {
  format: 'atelier-snapshot';
  version: 1;
  at: number;
  backup: Backup;
}

export const SNAPSHOT_KEY = 'backup:snapshot';

export async function exportAll(): Promise<Backup> {
  const kv = await kvGetAll();
  delete kv[SNAPSHOT_KEY];
  return {
    format: 'atelier-backup',
    version: 1,
    exportedAt: Date.now(),
    fs: snapshotFs(),
    kv,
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

export function isLocalSnapshotShape(data: unknown): data is LocalSnapshot {
  if (!data || typeof data !== 'object') return false;
  const o = data as Record<string, unknown>;
  return (
    o['format'] === 'atelier-snapshot' &&
    o['version'] === 1 &&
    typeof o['at'] === 'number' &&
    isBackupShape(o['backup'])
  );
}

export function validateNodes(raw: unknown[]): FsNode[] {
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

function cleanKv(raw: Record<string, unknown>): Record<string, unknown> {
  const kv: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key === SNAPSHOT_KEY) continue;
    kv[key] = value;
  }
  return kv;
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

async function saveSnapshot(backup: Backup): Promise<void> {
  const snap: LocalSnapshot = {
    format: 'atelier-snapshot',
    version: 1,
    at: Date.now(),
    backup,
  };
  await kvSet(SNAPSHOT_KEY, snap);
}

export async function createLocalSnapshot(): Promise<LocalSnapshot> {
  const backup = await exportAll();
  await saveSnapshot(backup);
  const stored = await kvGet<LocalSnapshot | null>(SNAPSHOT_KEY, null);
  return stored ?? {
    format: 'atelier-snapshot',
    version: 1,
    at: Date.now(),
    backup,
  };
}

export async function getLocalSnapshot(): Promise<LocalSnapshot | null> {
  const raw = await kvGet<unknown>(SNAPSHOT_KEY, null);
  return isLocalSnapshotShape(raw) ? raw : null;
}

export async function deleteLocalSnapshot(): Promise<void> {
  await kvDelete(SNAPSHOT_KEY);
}

export async function importAll(data: unknown): Promise<void> {
  if (!isBackupShape(data)) {
    throw new KernelError('EINVAL', 'Il file non è una copia valida di Atelier Linux.');
  }
  const before = await exportAll();
  const nodes = validateNodes(data.fs);
  const kv = cleanKv(data.kv);
  await writeAll(nodes, kv);
  await saveSnapshot(before);
}

export async function restoreLocalSnapshot(): Promise<void> {
  const snap = await getLocalSnapshot();
  if (!snap) {
    throw new KernelError('ENOENT', 'Non c’è una copia locale da ripristinare.');
  }
  const before = await exportAll();
  const nodes = validateNodes(snap.backup.fs);
  const kv = cleanKv(snap.backup.kv);
  await writeAll(nodes, kv);
  await saveSnapshot(before);
}

export async function resetAll(): Promise<void> {
  const before = await exportAll();
  await writeAll(validateNodes(seedFs()), {});
  await saveSnapshot(before);
}
