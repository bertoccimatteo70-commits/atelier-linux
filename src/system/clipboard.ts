export interface ClipItem {
  path: string;
  mode: 'copy' | 'cut';
}

let item: ClipItem | null = null;
const listeners = new Set<(item: ClipItem | null) => void>();

export function getClipboard(): ClipItem | null {
  return item;
}

export function setClipboard(next: ClipItem | null): void {
  item = next;
  for (const cb of [...listeners]) {
    try {
      cb(item);
    } catch (error) {
      console.error(error);
    }
  }
}

export function subscribeClipboard(cb: (item: ClipItem | null) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
