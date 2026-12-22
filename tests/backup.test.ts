import { beforeEach, describe, expect, it } from 'vitest';
import { kernel } from '../src/kernel';
import { isBackupShape, validateNodes } from '../src/kernel/backup';
import { KernelError } from '../src/kernel/errors';
import { bootFresh } from './helpers';

describe('backup e ripristino', () => {
  beforeEach(async () => {
    await bootFresh();
  });

  it('esporta file, impostazioni e app senza includere il punto di ripristino', async () => {
    await kernel.fs.write('/home/utente/Note/test.txt', 'contenuto');
    await kernel.settings.update({ username: 'marco', blur: 12 });
    await kernel.createLocalSnapshot();
    const backup = await kernel.exportAll();
    expect(isBackupShape(backup)).toBe(true);
    expect(backup.format).toBe('atelier-backup');
    expect(backup.fs.some((n) => n.path === '/home/utente/Note/test.txt')).toBe(true);
    expect(backup.kv['settings']).toMatchObject({ username: 'marco', blur: 12 });
    expect(backup.kv['backup:snapshot']).toBeUndefined();
  });

  it('importa una copia e salva lo stato precedente come punto locale', async () => {
    await kernel.fs.write('/home/utente/Note/prima.txt', 'prima');
    const backup = await kernel.exportAll();
    await kernel.fs.remove('/home/utente/Note/prima.txt');
    await kernel.fs.write('/home/utente/Note/dopo.txt', 'dopo');
    await kernel.importAll(JSON.parse(JSON.stringify(backup)));
    expect(await kernel.fs.exists('/home/utente/Note/prima.txt')).toBe(true);
    expect(await kernel.fs.exists('/home/utente/Note/dopo.txt')).toBe(false);
    const snap = await kernel.getLocalSnapshot();
    expect(snap).not.toBeNull();
    expect(snap?.backup.fs.some((n) => n.path.endsWith('dopo.txt'))).toBe(true);
  });

  it('rifiuta copie non valide', async () => {
    await expect(kernel.importAll({ format: 'altro', version: 1, fs: [], kv: {} })).rejects.toBeInstanceOf(
      KernelError,
    );
    await expect(kernel.importAll(null)).rejects.toBeInstanceOf(KernelError);
    await expect(kernel.importAll('testo')).rejects.toBeInstanceOf(KernelError);
  });

  it('crea, ripristina ed elimina il punto di ripristino locale', async () => {
    await kernel.fs.write('/home/utente/Note/uno.txt', 'uno');
    const snap = await kernel.createLocalSnapshot();
    expect(snap.at).toBeTypeOf('number');
    await kernel.fs.write('/home/utente/Note/uno.txt', 'cambiato');
    await kernel.fs.write('/home/utente/Note/due.txt', 'due');
    await kernel.restoreLocalSnapshot();
    expect(await kernel.fs.read('/home/utente/Note/uno.txt')).toBe('uno');
    expect(await kernel.fs.exists('/home/utente/Note/due.txt')).toBe(false);
    // Dopo il ripristino resta un punto con lo stato precedente al ripristino.
    const after = await kernel.getLocalSnapshot();
    expect(after?.backup.fs.some((n) => n.path.endsWith('due.txt'))).toBe(true);
    await kernel.deleteLocalSnapshot();
    expect(await kernel.getLocalSnapshot()).toBeNull();
    await expect(kernel.restoreLocalSnapshot()).rejects.toBeInstanceOf(KernelError);
  });

  it('azzera tutto ma conserva un punto per tornare indietro', async () => {
    await kernel.fs.write('/home/utente/Note/mia.txt', 'mia');
    await kernel.settings.update({ username: 'giulia' });
    await kernel.resetAll();
    expect(await kernel.fs.exists('/home/utente/Note/mia.txt')).toBe(false);
    expect(kernel.settings.get().username).toBe('utente');
    const snap = await kernel.getLocalSnapshot();
    expect(snap?.backup.fs.some((n) => n.path.endsWith('mia.txt'))).toBe(true);
    await kernel.restoreLocalSnapshot();
    expect(await kernel.fs.read('/home/utente/Note/mia.txt')).toBe('mia');
    expect(kernel.settings.get().username).toBe('giulia');
  });

  it('valida i nodi importati: ignora voci rotte, crea le cartelle mancanti e protegge /sistema', () => {
    const nodes = validateNodes([
      { path: '/home/utente/Documenti/a/b.txt', kind: 'file', content: 'ok' },
      { path: 'senza-slash', kind: 'file', content: 'x' },
      { path: '/home/utente/rotto.txt', kind: 'file' },
      { path: '/x', kind: 'strano' },
      { path: '/home/utente/cartella', kind: 'dir' },
      { path: '/home/utente/Documenti/z.txt', kind: 'file', content: 5 },
      null,
    ]);
    const paths = nodes.map((n) => n.path);
    expect(paths).toContain('/home/utente/Documenti/a/b.txt');
    expect(paths).toContain('/home/utente/Documenti/a');
    expect(paths).toContain('/home/utente');
    expect(paths).toContain('/');
    expect(paths).toContain('/home/utente/cartella');
    expect(paths).not.toContain('/home/utente/rotto.txt');
    expect(paths).not.toContain('/x');
    expect(paths.some((p) => p.startsWith('/sistema/'))).toBe(true);
    expect(nodes.find((n) => n.path === '/sistema/guida.txt')?.readonly).toBe(true);
  });
});
