import { beforeEach, describe, expect, it, vi } from 'vitest';
import { kernel } from '../src/kernel';
import { ParseError, parseLine } from '../src/apps/terminal/parser';
import { runCommand, type CmdHooks } from '../src/apps/terminal/commands';
import { bootFresh } from './helpers';

function hooks(overrides: Partial<CmdHooks> = {}): CmdHooks {
  let cwd = '/home/utente';
  return {
    getCwd: () => cwd,
    setCwd: (p) => {
      cwd = p;
    },
    openApp: vi.fn(),
    openFile: vi.fn(),
    clearScreen: vi.fn(),
    listApps: () => [
      { id: 'note', name: 'Note' },
      { id: 'web:esempio', name: 'Esempio' },
    ],
    ...overrides,
  };
}

describe('parser del terminale', () => {
  it('divide comandi, argomenti e virgolette', () => {
    expect(parseLine('echo "ciao mondo" \'a b\'')).toEqual([
      { argv: ['echo', 'ciao mondo', 'a b'], redirect: null },
    ]);
  });

  it('gestisce pipe e ridirezioni', () => {
    const parsed = parseLine('ls | grep -i note > out.txt');
    expect(parsed).toHaveLength(2);
    expect(parsed[0]?.argv).toEqual(['ls']);
    expect(parsed[1]?.argv).toEqual(['grep', '-i', 'note']);
    expect(parsed[1]?.redirect).toEqual({ path: 'out.txt', append: false });
    expect(parseLine('echo x >> log.txt')[0]?.redirect).toEqual({ path: 'log.txt', append: true });
  });

  it('tratta la pipe dentro le virgolette come testo', () => {
    expect(parseLine('echo "a|b"')[0]?.argv).toEqual(['echo', 'a|b']);
  });

  it('segnala errori di sintassi', () => {
    expect(() => parseLine('echo "aperto')).toThrow(ParseError);
    expect(() => parseLine("echo 'aperto")).toThrow(ParseError);
    expect(() => parseLine('echo ciao >')).toThrow(ParseError);
    expect(() => parseLine('|')).toThrow(ParseError);
    expect(() => parseLine('echo a > | wc')).toThrow(ParseError);
  });
});

describe('comandi del terminale', () => {
  beforeEach(async () => {
    await bootFresh();
  });

  it('help, echo, pwd, whoami, uname e comandi sconosciuti', async () => {
    const h = hooks();
    const help = await runCommand(['help'], '', h);
    expect(help.out).toContain('sysinfo');
    expect((await runCommand(['echo', '-n', 'ciao'], '', h)).out).toBe('ciao');
    expect((await runCommand(['echo', 'a', 'b'], '', h)).out).toBe('a b\n');
    expect((await runCommand(['pwd'], '', h)).out).toBe('/home/utente\n');
    expect((await runCommand(['whoami'], '', h)).out).toBe('utente\n');
    expect((await runCommand(['uname'], '', h)).out).toContain('Atelier Linux 2.0');
    expect((await runCommand(['sconosciuto'], '', h)).err).toContain('Comando non trovato');
    expect((await runCommand([], '', h)).out).toBe('');
  });

  it('ls, cd, mkdir, touch e cat lavorano sugli stessi file', async () => {
    const h = hooks();
    expect((await runCommand(['mkdir', 'Prova'], '', h)).err).toBe('');
    expect((await runCommand(['touch', 'Prova/vuoto.txt'], '', h)).err).toBe('');
    expect((await runCommand(['ls'], '', h)).out).toContain('Prova/');
    expect((await runCommand(['cd', 'Prova'], '', h)).err).toBe('');
    expect(h.getCwd()).toBe('/home/utente/Prova');
    expect((await runCommand(['pwd'], '', h)).out).toBe('/home/utente/Prova\n');
    expect((await runCommand(['cd', 'manca'], '', h)).err).toContain('non esiste');
    expect((await runCommand(['cd', 'vuoto.txt'], '', h)).err).toContain('non è una cartella');
    expect((await runCommand(['cat', 'vuoto.txt'], '', h)).out).toBe('');
    await kernel.fs.write('/home/utente/Prova/vuoto.txt', 'riga1\nriga2');
    expect((await runCommand(['cat', 'vuoto.txt'], '', h)).out).toBe('riga1\nriga2');
    expect((await runCommand(['cat'], 'stdin', h)).out).toBe('stdin');
  });

  it('rm, mv e cp rispettano le regole del filesystem', async () => {
    const h = hooks();
    await kernel.fs.write('/home/utente/a.txt', 'A');
    await kernel.fs.write('/home/utente/b.txt', 'B');
    expect((await runCommand(['cp', 'a.txt', 'copia.txt'], '', h)).err).toBe('');
    expect(await kernel.fs.read('/home/utente/copia.txt')).toBe('A');
    expect((await runCommand(['mv', 'copia.txt', 'mossa.txt'], '', h)).err).toBe('');
    expect(await kernel.fs.exists('/home/utente/copia.txt')).toBe(false);
    expect(await kernel.fs.read('/home/utente/mossa.txt')).toBe('A');
    expect((await runCommand(['rm', 'mossa.txt'], '', h)).err).toBe('');
    expect(await kernel.fs.exists('/home/utente/mossa.txt')).toBe(false);
    expect((await runCommand(['rm', '-r', '/home/utente'], '', h)).err).toContain('parte del sistema');
    await kernel.fs.mkdir('/home/utente/Area');
    expect((await runCommand(['rm', 'Area'], '', h)).err).toContain('cartella');
    expect((await runCommand(['rm', '-r', 'Area'], '', h)).err).toBe('');
    expect((await runCommand(['mv', 'a.txt'], '', h)).err).toContain('sorgente e destinazione');
  });

  it('grep, wc, head, tail e sort leggono file e stdin', async () => {
    const h = hooks();
    await kernel.fs.write('/home/utente/f.txt', 'mela\nBanana\nciliegia\nbanana\n');
    expect((await runCommand(['grep', '-i', '-n', 'banana', 'f.txt'], '', h)).out).toBe('2:Banana\n4:banana\n');
    expect((await runCommand(['wc', '-l', 'f.txt'], '', h)).out.trim()).toBe('4 f.txt');
    expect((await runCommand(['head', '-n', '2', 'f.txt'], '', h)).out).toBe('mela\nBanana\n');
    expect((await runCommand(['tail', '-n', '1', 'f.txt'], '', h)).out).toBe('banana\n');
    expect((await runCommand(['sort', '-r', 'f.txt'], '', h)).out).toBe('mela\nciliegia\nBanana\nbanana\n');
    expect((await runCommand(['grep', 'x'], 'x1\nx2\ny', h)).out).toBe('x1\nx2\n');
    expect((await runCommand(['grep'], '', h)).err).toContain('manca il testo');
  });

  it('ps, kill, sysinfo, df e date', async () => {
    const h = hooks();
    const about = kernel.system.about();
    expect(about.version).toBe('2.0');
    expect((await runCommand(['ps'], '', h)).out).toContain('COMANDO');
    const sysinfo = await runCommand(['sysinfo'], '', h);
    expect(sysinfo.out).toContain('Atelier Linux 2.0');
    expect(sysinfo.out).toMatch(/Attività:\s+\d+h \d+m \d+s/);
    const df = await runCommand(['df'], '', h);
    expect(df.out).toContain('File:');
    expect(df.out).toContain('Testo salvato:');
    const proc = kernel.proc.spawn('note', 'Note');
    expect((await runCommand(['ps'], '', h)).out).toContain('Note');
    expect((await runCommand(['kill', '99999'], '', h)).err).toContain('Nessun processo');
    expect((await runCommand(['kill', '0'], '', h)).err).toContain('kernel');
    expect((await runCommand(['kill', String(proc.pid)], '', h)).err).toBe('');
    expect((await runCommand(['kill', 'x'], '', h)).err).toContain('non valido');
    expect((await runCommand(['date'], '', h)).out.length).toBeGreaterThan(10);
  });

  it('open apre app (anche web) e file, clear pulisce lo schermo', async () => {
    const h = hooks();
    const openApp = h.openApp as unknown as ReturnType<typeof vi.fn>;
    const openFile = h.openFile as unknown as ReturnType<typeof vi.fn>;
    expect((await runCommand(['open', 'note'], '', h)).out).toContain('Note');
    expect(openApp).toHaveBeenCalledWith('note');
    expect((await runCommand(['open', 'esempio'], '', h)).out).toContain('Esempio');
    expect(openApp).toHaveBeenCalledWith('web:esempio');
    expect((await runCommand(['open', '/sistema/guida.txt'], '', h)).out).toContain('guida.txt');
    expect(openFile).toHaveBeenCalledWith('/sistema/guida.txt');
    expect((await runCommand(['open', 'inesistente'], '', h)).err).toContain('non è un’app né un file');
    expect((await runCommand(['open'], '', h)).err).toContain('manca l’app');
    await runCommand(['clear'], '', h);
    expect(h.clearScreen).toHaveBeenCalled();
  });
});
