const DB_NAME = 'atelier-linux';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function friendlyDbError(error: unknown, fallback: string): Error {
  const name =
    error && typeof error === 'object' && 'name' in error
      ? String((error as { name?: unknown }).name ?? '')
      : '';
  if (name === 'QuotaExceededError') {
    return new Error('Spazio esaurito: il browser non ha più spazio per salvare i dati.');
  }
  if (name === 'InvalidStateError' || name === 'AbortError') {
    return new Error('Salvataggio interrotto: riprova.');
  }
  if (error instanceof Error && error.message) return new Error(`${fallback} ${error.message}`);
  return new Error(fallback);
}

export function openDb(): Promise<IDBDatabase> {
  if (!('indexedDB' in globalThis)) {
    return Promise.reject(new Error('Questo browser non permette di salvare i dati (IndexedDB non disponibile).'));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      reject(error);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('fs')) db.createObjectStore('fs', { keyPath: 'path' });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Impossibile aprire i dati.'));
    req.onblocked = () => reject(new Error('I dati sono bloccati da un’altra scheda.'));
  });
  return dbPromise;
}

export async function dbGet<T>(store: string, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, 'readonly').objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function dbGetAll<T>(store: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, 'readonly').objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

export async function dbEntries<T>(store: string): Promise<{ key: IDBValidKey; value: T }[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const out: { key: IDBValidKey; value: T }[] = [];
    const req = db.transaction(store, 'readonly').objectStore(store).openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        out.push({ key: cursor.key, value: cursor.value as T });
        cursor.continue();
      } else {
        resolve(out);
      }
    };
    req.onerror = () => reject(req.error);
  });
}

export async function dbWrite(
  stores: string[],
  fn: (stores: Record<string, IDBObjectStore>) => void,
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite');
    const map: Record<string, IDBObjectStore> = {};
    for (const name of stores) map[name] = tx.objectStore(name);
    try {
      fn(map);
    } catch (error) {
      try {
        tx.abort();
      } catch {
        /* ignore */
      }
      reject(error);
      return;
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(friendlyDbError(tx.error, 'Salvataggio non riuscito.'));
    tx.onabort = () => reject(friendlyDbError(tx.error, 'Salvataggio interrotto.'));
  });
}

export async function dbPut(store: string, value: unknown, key?: IDBValidKey): Promise<void> {
  await dbWrite([store], (s) => {
    const os = s[store]!;
    if (key === undefined) os.put(value);
    else os.put(value, key);
  });
}

export async function dbDelete(store: string, key: IDBValidKey): Promise<void> {
  await dbWrite([store], (s) => {
    s[store]!.delete(key);
  });
}
