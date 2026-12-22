import { HOME_DIR } from './version';

export function normalize(path: string): string {
  const parts: string[] = [];
  for (const part of path.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      parts.pop();
      continue;
    }
    parts.push(part);
  }
  return '/' + parts.join('/');
}

export function resolve(cwd: string, input: string): string {
  const raw = input.trim();
  if (!raw) return normalize(cwd);
  if (raw === '~') return HOME_DIR;
  if (raw.startsWith('~/')) return normalize(HOME_DIR + '/' + raw.slice(2));
  if (raw.startsWith('/')) return normalize(raw);
  return normalize(normalize(cwd) + '/' + raw);
}

export function join(a: string, b: string): string {
  return normalize(a + '/' + b);
}

export function dirname(path: string): string {
  const n = normalize(path);
  if (n === '/') return '/';
  const i = n.lastIndexOf('/');
  return i <= 0 ? '/' : n.slice(0, i);
}

export function basename(path: string): string {
  const n = normalize(path);
  if (n === '/') return '/';
  return n.slice(n.lastIndexOf('/') + 1);
}

/** Percorso corto per il prompt: ~ per la home, ~/... per le sottocartelle. */
export function shortPath(path: string): string {
  const n = normalize(path);
  if (n === HOME_DIR) return '~';
  if (n.startsWith(HOME_DIR + '/')) return '~' + n.slice(HOME_DIR.length);
  return n;
}
