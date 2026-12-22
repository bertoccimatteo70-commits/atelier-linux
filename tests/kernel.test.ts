import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/kernel/types';
import { sanitizeSettings } from '../src/kernel/settings';
import { normalize, resolve, join, dirname, basename, shortPath } from '../src/kernel/paths';
import { KernelError, errorText, isKernelError } from '../src/kernel/errors';
import { accentPalette, contrastText, hexToRgb, luminance, mixHex, normalizeHex } from '../src/system/color';
import { isBackupShape, isLocalSnapshotShape } from '../src/kernel/backup';
import { SYSTEM_VERSION, KERNEL_VERSION } from '../src/kernel/version';

describe('percorsi', () => {
  it('normalizza punti, doppie barre e ..', () => {
    expect(normalize('/home//utente/./Note/../Documenti/')).toBe('/home/utente/Documenti');
    expect(normalize('')).toBe('/');
    expect(normalize('/../../etc')).toBe('/etc');
  });

  it('risolve ~ e percorsi relativi', () => {
    expect(resolve('/home/utente', '~')).toBe('/home/utente');
    expect(resolve('/home/utente', '~/Note')).toBe('/home/utente/Note');
    expect(resolve('/home/utente/Note', '../Documenti/a.txt')).toBe('/home/utente/Documenti/a.txt');
    expect(resolve('/home/utente', '/sistema/guida.txt')).toBe('/sistema/guida.txt');
  });

  it('join, dirname, basename e percorso corto', () => {
    expect(join('/home/utente', 'Note')).toBe('/home/utente/Note');
    expect(dirname('/home/utente/Note/a.txt')).toBe('/home/utente/Note');
    expect(dirname('/')).toBe('/');
    expect(basename('/home/utente/Note/a.txt')).toBe('a.txt');
    expect(basename('/')).toBe('/');
    expect(shortPath('/home/utente')).toBe('~');
    expect(shortPath('/home/utente/Note/a.txt')).toBe('~/Note/a.txt');
    expect(shortPath('/sistema/guida.txt')).toBe('/sistema/guida.txt');
  });
});

describe('impostazioni', () => {
  it('parte dai valori predefiniti con input vuoto', () => {
    const s = sanitizeSettings(undefined);
    expect(s.theme).toBe(DEFAULT_SETTINGS.theme);
    expect(s.disabledApps).toEqual([]);
    expect(s.blur).toBe(DEFAULT_SETTINGS.blur);
  });

  it('accetta le impostazioni della 1.1 e aggiunge i nuovi campi', () => {
    const old = { username: 'anna', theme: 'scuro', accent: 'rosa', wallpaper: 'notte', sounds: true, mode: 'desktop' };
    const s = sanitizeSettings(old as never);
    expect(s.username).toBe('anna');
    expect(s.theme).toBe('scuro');
    expect(s.accent).toBe('rosa');
    expect(s.wallpaper).toBe('notte');
    expect(s.sounds).toBe(true);
    expect(s.mode).toBe('desktop');
    expect(s.glass).toBe(true);
    expect(s.webOpenMode).toBe('finestra');
    expect(s.locale).toBe('it-IT');
  });

  it('corregge valori non validi e limita i numeri', () => {
    const s = sanitizeSettings({
      username: '   ',
      theme: 'arcobaleno',
      accent: 'viola',
      accentColor: 'rosso',
      wallpaper: 'custom',
      wallpaperCustom: 'javascript:alert(1)',
      blur: 500,
      transparency: -20,
      iconSize: 'enorme',
      locale: 'xx-XX',
      disabledApps: ['note', 'impostazioni', 'negozio', 42, 'note', 'web:uno'],
    } as never);
    expect(s.username).toBe('utente');
    expect(s.theme).toBe('chiaro');
    expect(s.accent).toBe('ambra');
    expect(s.accentColor).toBe(DEFAULT_SETTINGS.accentColor);
    expect(s.wallpaper).toBe('auto');
    expect(s.wallpaperCustom).toBe('');
    expect(s.blur).toBe(40);
    expect(s.transparency).toBe(0);
    expect(s.iconSize).toBe('media');
    expect(s.locale).toBe('it-IT');
    expect(s.disabledApps).toEqual(['note', 'web:uno']);
  });

  it('accetta uno sfondo personalizzato solo se è un data URL immagine', () => {
    const ok = sanitizeSettings({ wallpaper: 'custom', wallpaperCustom: 'data:image/jpeg;base64,AAAA' });
    expect(ok.wallpaper).toBe('custom');
    expect(ok.wallpaperCustom).toBe('data:image/jpeg;base64,AAAA');
  });
});

describe('errori', () => {
  it('riconosce KernelError e ricava un testo leggibile', () => {
    const err = new KernelError('ENOENT', 'Percorso non trovato');
    expect(isKernelError(err)).toBe(true);
    expect(isKernelError(new Error('x'))).toBe(false);
    expect(errorText(err)).toBe('Percorso non trovato');
    expect(errorText('guasto')).toBe('guasto');
    expect(errorText(null)).toBe('Errore imprevisto.');
  });
});

describe('colori', () => {
  it('normalizza e converte i colori esadecimali', () => {
    expect(normalizeHex(' #abc123 ')).toBe('#ABC123');
    expect(normalizeHex('blu')).toBeNull();
    expect(hexToRgb('#FF0000')).toEqual({ r: 255, g: 0, b: 0 });
    expect(mixHex('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  });

  it('sceglie testo leggibile e schiarisce i colori scuri nel tema scuro', () => {
    expect(contrastText('#FFFFFF')).toBe('#16120E');
    expect(contrastText('#111111')).toBe('#FFFFFF');
    expect(luminance('#FFFFFF')).toBeGreaterThan(luminance('#000000'));
    const dark = accentPalette('personalizzato', '#1A1A1A', true);
    const light = accentPalette('personalizzato', '#1A1A1A', false);
    expect(luminance(dark.accent)).toBeGreaterThan(luminance(light.accent));
    expect(accentPalette('ambra', '#000000', false).accent).toBe('#C05621');
  });
});

describe('backup: forma dei dati', () => {
  it('riconosce una copia valida e rifiuta il resto', () => {
    const backup = { format: 'atelier-backup', version: 1, exportedAt: 1, fs: [], kv: {} };
    expect(isBackupShape(backup)).toBe(true);
    expect(isBackupShape({ ...backup, version: 2 })).toBe(false);
    expect(isBackupShape({ ...backup, kv: [] })).toBe(false);
    expect(isBackupShape(null)).toBe(false);
    expect(isLocalSnapshotShape({ format: 'atelier-snapshot', version: 1, at: 5, backup })).toBe(true);
    expect(isLocalSnapshotShape({ format: 'atelier-snapshot', version: 1, backup })).toBe(false);
  });
});

describe('versione', () => {
  it('è la 2.0 per sistema e kernel', () => {
    expect(SYSTEM_VERSION).toBe('2.0');
    expect(KERNEL_VERSION).toBe('2.0');
  });
});
