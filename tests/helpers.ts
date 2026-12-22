import 'fake-indexeddb/auto';

/** Avvia il kernel su IndexedDB finto e riporta il sistema ai dati iniziali. */
export async function bootFresh(): Promise<void> {
  const { kernel } = await import('../src/kernel');
  await kernel.boot();
  await kernel.resetAll();
}
