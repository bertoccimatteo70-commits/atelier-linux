import { beforeEach, describe, expect, it } from 'vitest';
import { kernel } from '../src/kernel';
import { KernelError } from '../src/kernel/errors';
import { bootFresh } from './helpers';

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  try {
    await promise;
    throw new Error('Doveva fallire');
  } catch (error) {
    expect(error).toBeInstanceOf(KernelError);
    expect((error as KernelError).code).toBe(code);
  }
}

describe('filesystem', () => {
  beforeEach(async () => {
    await bootFresh();
  });

  it('parte con i file di sistema in sola lettura', async () => {
    const root = await kernel.fs.list('/');
    expect(root.map((n) => n.path)).toContain('/home');
    expect(root.map((n) => n.path)).toContain('/sistema');
    const guide = await kernel.fs.read('/sistema/guida.txt');
    expect(guide).toContain('Guida di Atelier Linux');
    expect(await kernel.fs.stat('/non/esiste')).toBeNull();
    expect(await kernel.fs.exists('/home/utente/Note/benvenuto.txt')).toBe(true);
  });

  it('scrive, legge, aggiunge e aggiorna un file', async () => {
    const path = '/home/utente/Documenti/prova.txt';
    await kernel.fs.write(path, 'ciao');
    expect(await kernel.fs.read(path)).toBe('ciao');
    await kernel.fs.append(path, ' mondo');
    expect(await kernel.fs.read(path)).toBe('ciao mondo');
    const node = await kernel.fs.stat(path);
    expect(node?.kind).toBe('file');
    expect(node?.updatedAt).toBeTypeOf('number');
  });

  it('crea cartelle e rifiuta duplicati o genitori mancanti', async () => {
    await kernel.fs.mkdir('/home/utente/Nuova');
    expect((await kernel.fs.stat('/home/utente/Nuova'))?.kind).toBe('dir');
    await expectCode(kernel.fs.mkdir('/home/utente/Nuova'), 'EEXIST');
    await expectCode(kernel.fs.mkdir('/manca/figlia'), 'ENOENT');
    await expectCode(kernel.fs.mkdir('/'), 'EEXIST');
  });

  it('protegge radice, home e sistema', async () => {
    await expectCode(kernel.fs.remove('/'), 'EACCES');
    await expectCode(kernel.fs.remove('/home/utente'), 'EACCES');
    await expectCode(kernel.fs.remove('/sistema'), 'EACCES');
    await expectCode(kernel.fs.write('/sistema/prova.txt', 'x'), 'EACCES');
    await expectCode(kernel.fs.move('/home/utente/Note/benvenuto.txt', '/sistema/x.txt'), 'EACCES');
    await expectCode(kernel.fs.remove('/sistema/guida.txt'), 'EACCES');
  });

  it('segnala errori di tipo', async () => {
    await expectCode(kernel.fs.read('/home/utente/Note'), 'EISDIR');
    await expectCode(kernel.fs.list('/home/utente/Note/benvenuto.txt'), 'ENOTDIR');
    await expectCode(kernel.fs.write('/home/utente/Note/benvenuto.txt/figlio.txt', 'x'), 'ENOTDIR');
    await expectCode(kernel.fs.read('/manca.txt'), 'ENOENT');
    await expectCode(kernel.fs.write('/', 'x'), 'EISDIR');
  });

  it('elimina file e cartelle con tutto il contenuto', async () => {
    await kernel.fs.mkdir('/home/utente/Temp');
    await kernel.fs.write('/home/utente/Temp/a.txt', 'a');
    await kernel.fs.write('/home/utente/Temp/b.txt', 'b');
    await kernel.fs.remove('/home/utente/Temp');
    expect(await kernel.fs.exists('/home/utente/Temp')).toBe(false);
    expect(await kernel.fs.exists('/home/utente/Temp/a.txt')).toBe(false);
  });

  it('sposta file e cartelle, anche sopra un file esistente', async () => {
    await kernel.fs.write('/home/utente/Documenti/a.txt', 'nuovo');
    await kernel.fs.write('/home/utente/Note/b.txt', 'vecchio');
    await kernel.fs.move('/home/utente/Documenti/a.txt', '/home/utente/Note/b.txt');
    expect(await kernel.fs.read('/home/utente/Note/b.txt')).toBe('nuovo');
    expect(await kernel.fs.exists('/home/utente/Documenti/a.txt')).toBe(false);

    await kernel.fs.mkdir('/home/utente/Cartella');
    await kernel.fs.write('/home/utente/Cartella/x.txt', 'x');
    await kernel.fs.move('/home/utente/Cartella', '/home/utente/Documenti');
    expect(await kernel.fs.read('/home/utente/Documenti/Cartella/x.txt')).toBe('x');

    await kernel.fs.mkdir('/home/utente/Altra');
    await expectCode(kernel.fs.move('/home/utente/Altra', '/home/utente/Altra/figlia'), 'EINVAL');
  });

  it('copia file e cartelle in modo ricorsivo', async () => {
    await kernel.fs.mkdir('/home/utente/Origine');
    await kernel.fs.write('/home/utente/Origine/x.txt', 'contenuto');
    await kernel.fs.copy('/home/utente/Origine', '/home/utente/Documenti/Copia');
    expect(await kernel.fs.read('/home/utente/Documenti/Copia/x.txt')).toBe('contenuto');

    await kernel.fs.write('/home/utente/Origine/x.txt', 'modificato');
    expect(await kernel.fs.read('/home/utente/Documenti/Copia/x.txt')).toBe('contenuto');
    await expectCode(kernel.fs.copy('/home/utente/Origine', '/home/utente/Origine/interna'), 'EINVAL');
    await expectCode(kernel.fs.copy('/manca', '/home/utente/x'), 'ENOENT');
  });

  it('emette eventi sui cambiamenti', async () => {
    const events: string[] = [];
    const unsub = kernel.fsEvents.subscribe((path) => events.push(path));
    await kernel.fs.write('/home/utente/Documenti/evento.txt', 'x');
    await kernel.fs.write('/home/utente/Documenti/evento.txt', 'y');
    unsub();
    expect(events).toContain('/home/utente/Documenti/evento.txt');
    expect(events.length).toBeGreaterThanOrEqual(1);
  });
});
