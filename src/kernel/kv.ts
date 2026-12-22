import { dbDelete, dbEntries, dbGet, dbPut } from './db';

export async function kvGet<T>(key: string, fallback: T): Promise<T> {
  const value = await dbGet<unknown>('kv', key);
  return value === undefined ? fallback : (value as T);
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  await dbPut('kv', value, key);
}

export async function kvDelete(key: string): Promise<void> {
  await dbDelete('kv', key);
}

export async function kvGetAll(): Promise<Record<string, unknown>> {
  const entries = await dbEntries<unknown>('kv');
  const out: Record<string, unknown> = {};
  for (const entry of entries) {
    if (typeof entry.key === 'string') out[entry.key] = entry.value;
  }
  return out;
}
