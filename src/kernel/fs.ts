import { dbGetAll, dbWrite } from './db';
import { KernelError } from './errors';
import { basename, dirname, join, normalize } from './paths';
import type { FsNode } from './types';
import { HOME_DIR } from './version';

export type FsEventKind = 'change' | 'tree';

const listeners = new Set<(path: string, kind: FsEventKind) => void>();
let nodes = new Map<string, FsNode>();

const collator = new Intl.Collator('it', { sensitivity: 'base', numeric: true });

export function onFsEvent(cb: (path: string, kind: FsEventKind) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function emit(path: string, kind: FsEventKind): void {
  for (const cb of [...listeners]) {
    try {
      cb(path, kind);
    } catch (error) {
      console.error(error);
    }
  }
}

function clone(node: FsNode): FsNode {
  return { ...node };
}

export function isReadonlyPath(path: string): boolean {
  const n = normalize(path);
  return n === '/sistema' || n.startsWith('/sistema/');
}

export function isProtectedPath(path: string): boolean {
  const n = normalize(path);
  return n === '/' || n === '/home' || n === HOME_DIR || isReadonlyPath(n);
}

export async function loadFs(): Promise<void> {
  const list = await dbGetAll<FsNode>('fs');
  nodes = new Map(list.map((n) => [n.path, n]));
}

export function hasFs(): boolean {
  return nodes.size > 0;
}

export function snapshotFs(): FsNode[] {
  return [...nodes.values()].map(clone);
}

export async function refreshFs(): Promise<void> {
  await loadFs();
  emit('/', 'tree');
}

function sortNodes(a: FsNode, b: FsNode): number {
  if (a.kind !== b.kind) return a.kind === 'dir' ? -1 : 1;
  return collator.compare(a.path, b.path);
}

function requireNode(path: string): FsNode {
  const node = nodes.get(path);
  if (!node) throw new KernelError('ENOENT', `Percorso non trovato: ${path}`);
  return node;
}

function requireParent(path: string): FsNode {
  const parent = dirname(path);
  const pn = nodes.get(parent);
  if (!pn) throw new KernelError('ENOENT', `Cartella non trovata: ${parent}`);
  if (pn.kind !== 'dir') throw new KernelError('ENOTDIR', `Non è una cartella: ${parent}`);
  return pn;
}

function assertWritable(path: string): void {
  if (isReadonlyPath(path)) throw new KernelError('EACCES', 'Il sistema è di sola lettura.');
}

function subtree(path: string): FsNode[] {
  const prefix = path + '/';
  return [...nodes.values()].filter((n) => n.path === path || n.path.startsWith(prefix));
}

export async function list(path: string): Promise<FsNode[]> {
  const p = normalize(path);
  const node = requireNode(p);
  if (node.kind !== 'dir') throw new KernelError('ENOTDIR', `Non è una cartella: ${p}`);
  const prefix = p === '/' ? '/' : p + '/';
  const out: FsNode[] = [];
  for (const child of nodes.values()) {
    if (child.path === p) continue;
    if (child.path.startsWith(prefix) && !child.path.slice(prefix.length).includes('/')) {
      out.push(clone(child));
    }
  }
  return out.sort(sortNodes);
}

export async function stat(path: string): Promise<FsNode | null> {
  const node = nodes.get(normalize(path));
  return node ? clone(node) : null;
}

export async function exists(path: string): Promise<boolean> {
  return nodes.has(normalize(path));
}

export async function read(path: string): Promise<string> {
  const p = normalize(path);
  const node = requireNode(p);
  if (node.kind !== 'file') throw new KernelError('EISDIR', `È una cartella: ${p}`);
  return node.content ?? '';
}

export async function write(path: string, content: string): Promise<void> {
  const p = normalize(path);
  if (p === '/') throw new KernelError('EISDIR', 'Non posso scrivere sulla radice.');
  assertWritable(p);
  requireParent(p);
  const existing = nodes.get(p);
  if (existing && existing.kind === 'dir') throw new KernelError('EISDIR', `È una cartella: ${p}`);
  const node: FsNode = { path: p, kind: 'file', content, updatedAt: Date.now() };
  await dbWrite(['fs'], (s) => {
    s['fs']!.put(node);
  });
  nodes.set(p, node);
  emit(p, existing ? 'change' : 'tree');
}

export async function append(path: string, content: string): Promise<void> {
  const p = normalize(path);
  assertWritable(p);
  const existing = nodes.get(p);
  if (existing && existing.kind === 'dir') throw new KernelError('EISDIR', `È una cartella: ${p}`);
  if (!existing) {
    await write(p, content);
    return;
  }
  const node: FsNode = { ...existing, content: (existing.content ?? '') + content, updatedAt: Date.now() };
  await dbWrite(['fs'], (s) => {
    s['fs']!.put(node);
  });
  nodes.set(p, node);
  emit(p, 'change');
}

export async function mkdir(path: string): Promise<void> {
  const p = normalize(path);
  if (p === '/') throw new KernelError('EEXIST', 'La radice esiste già.');
  assertWritable(p);
  if (nodes.has(p)) throw new KernelError('EEXIST', `Esiste già: ${p}`);
  requireParent(p);
  const node: FsNode = { path: p, kind: 'dir', updatedAt: Date.now() };
  await dbWrite(['fs'], (s) => {
    s['fs']!.put(node);
  });
  nodes.set(p, node);
  emit(p, 'tree');
}

export async function remove(path: string): Promise<void> {
  const p = normalize(path);
  if (isProtectedPath(p)) throw new KernelError('EACCES', `Non posso eliminare ${p}: è parte del sistema.`);
  requireNode(p);
  const all = subtree(p);
  if (all.some((n) => n.readonly || isReadonlyPath(n.path))) {
    throw new KernelError('EACCES', 'Il sistema è di sola lettura.');
  }
  await dbWrite(['fs'], (s) => {
    const os = s['fs']!;
    for (const n of all) os.delete(n.path);
  });
  for (const n of all) nodes.delete(n.path);
  emit(p, 'tree');
}

export async function move(from: string, to: string): Promise<void> {
  const src = normalize(from);
  let dst = normalize(to);
  if (isProtectedPath(src)) throw new KernelError('EACCES', `Non posso spostare ${src}: è parte del sistema.`);
  const srcNode = requireNode(src);
  const dstBefore = nodes.get(dst);
  if (dstBefore && dstBefore.kind === 'dir') dst = join(dst, basename(src));
  assertWritable(dst);
  if (dst === src) return;
  if (srcNode.kind === 'dir' && dst.startsWith(src + '/')) {
    throw new KernelError('EINVAL', 'Non posso spostare una cartella dentro sé stessa.');
  }
  const moving = subtree(src);
  const movingPaths = new Set(moving.map((n) => n.path));
  const targetExisting = nodes.get(dst);
  if (targetExisting && !movingPaths.has(dst)) {
    if (!(srcNode.kind === 'file' && targetExisting.kind === 'file')) {
      throw new KernelError('EEXIST', `Esiste già: ${dst}`);
    }
  }
  if (dst !== '/') requireParent(dst);
  const now = Date.now();
  const mapped = moving.map((n) => ({
    old: n.path,
    node: { ...n, path: dst + n.path.slice(src.length), updatedAt: now } as FsNode,
  }));
  for (const m of mapped) {
    const ex = nodes.get(m.node.path);
    if (ex && !movingPaths.has(m.node.path) && m.node.path !== dst) {
      throw new KernelError('EEXIST', `Esiste già: ${m.node.path}`);
    }
  }
  const overwritten = targetExisting && !movingPaths.has(dst) ? targetExisting.path : null;
  await dbWrite(['fs'], (s) => {
    const os = s['fs']!;
    for (const m of mapped) os.delete(m.old);
    if (overwritten) os.delete(overwritten);
    for (const m of mapped) os.put(m.node);
  });
  for (const m of mapped) nodes.delete(m.old);
  if (overwritten) nodes.delete(overwritten);
  for (const m of mapped) nodes.set(m.node.path, m.node);
  emit(dst, 'tree');
  emit(src, 'tree');
}

export async function copy(from: string, to: string): Promise<void> {
  const src = normalize(from);
  let dst = normalize(to);
  const srcNode = requireNode(src);
  const dstBefore = nodes.get(dst);
  if (dstBefore && dstBefore.kind === 'dir') dst = join(dst, basename(src));
  assertWritable(dst);
  if (dst === src) throw new KernelError('EINVAL', 'Sorgente e destinazione coincidono.');
  if (srcNode.kind === 'dir' && dst.startsWith(src + '/')) {
    throw new KernelError('EINVAL', 'Non posso copiare una cartella dentro sé stessa.');
  }
  requireParent(dst);
  const targetExisting = nodes.get(dst);
  if (targetExisting && !(srcNode.kind === 'file' && targetExisting.kind === 'file')) {
    throw new KernelError('EEXIST', `Esiste già: ${dst}`);
  }
  const now = Date.now();
  const made: FsNode[] = subtree(src).map((n) => ({
    path: dst + n.path.slice(src.length),
    kind: n.kind,
    ...(n.kind === 'file' ? { content: n.content ?? '' } : {}),
    updatedAt: now,
  }));
  await dbWrite(['fs'], (s) => {
    const os = s['fs']!;
    for (const m of made) os.put(m);
  });
  for (const m of made) nodes.set(m.path, m);
  emit(dst, 'tree');
}
