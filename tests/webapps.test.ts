import { beforeEach, describe, expect, it } from 'vitest';
import { kernel } from '../src/kernel';
import { STORE_APPS, STORE_CATEGORIES, searchStore } from '../src/apps/store/catalog';
import {
  getInstalledApps,
  getInstalledByAppId,
  installWebApp,
  isInstalled,
  loadInstalledApps,
  storeAppId,
  uninstallWebApp,
  uninstallWebAppByAppId,
  webAppId,
} from '../src/system/webapps';
import { bootFresh } from './helpers';

describe('catalogo del Negozio', () => {
  it('ha voci complete, URL validi e identificativi unici', () => {
    const ids = new Set<string>();
    for (const app of STORE_APPS) {
      expect(app.name.length).toBeGreaterThan(0);
      expect(app.desc.length).toBeGreaterThan(0);
      expect(STORE_CATEGORIES).toContain(app.cat as (typeof STORE_CATEGORIES)[number]);
      const url = new URL(app.url);
      expect(['https:', 'http:']).toContain(url.protocol);
      const id = storeAppId(app);
      expect(ids.has(id)).toBe(false);
      ids.add(id);
    }
    expect(STORE_APPS.length).toBeGreaterThan(50);
  });

  it('cerca per nome, descrizione e categoria', () => {
    expect(searchStore('lichess', 'Tutte').map((a) => a.name)).toContain('Lichess');
    expect(searchStore('', 'Giochi').every((a) => a.cat === 'Giochi')).toBe(true);
    expect(searchStore('zzzzzz', 'Tutte')).toHaveLength(0);
    expect(searchStore('scacchi', 'Giochi').length).toBeGreaterThan(0);
  });
});

describe('app web installate', () => {
  beforeEach(async () => {
    await bootFresh();
    await loadInstalledApps();
  });

  it('installa, ritrova e disinstalla un app', async () => {
    const app = STORE_APPS.find((a) => a.name === 'Excalidraw')!;
    expect(isInstalled(app)).toBe(false);
    const entry = await installWebApp(app);
    expect(entry.id).toBe('excalidraw');
    expect(entry.pwa).toBe(true);
    expect(getInstalledApps()).toHaveLength(1);
    expect(getInstalledByAppId(webAppId('excalidraw'))?.url).toBe(app.url);
    expect(isInstalled(app)).toBe(true);
    // Una seconda installazione non duplica.
    await installWebApp(app);
    expect(getInstalledApps()).toHaveLength(1);
    await uninstallWebApp('excalidraw');
    expect(getInstalledApps()).toHaveLength(0);
  });

  it('salva le app nel kernel e le ricarica dopo un riavvio', async () => {
    const app = STORE_APPS.find((a) => a.name === '2048')!;
    await installWebApp(app);
    await loadInstalledApps();
    const list = getInstalledApps();
    expect(list).toHaveLength(1);
    expect(list[0]?.name).toBe('2048');
    expect(list[0]?.url).toBe(app.url);
    await uninstallWebAppByAppId(webAppId('2048'));
    expect(getInstalledApps()).toHaveLength(0);
  });

  it('rifiuta indirizzi non sicuri e pulisce dati rotti', async () => {
    await expect(
      installWebApp({ name: 'Cattiva', url: 'javascript:alert(1)', desc: '', cat: 'Giochi' }),
    ).rejects.toThrow();
    await kernel.kv.set('apps:installate', [
      { id: 'buona', name: 'Buona', url: 'https://example.com/', desc: 'ok', cat: 'Giochi' },
      { id: 'rotta', name: 'Rotta', url: 'javascript:alert(1)', desc: '', cat: 'Giochi' },
      { id: 'BAD ID', name: 'Senza url' },
      'stringa',
      { name: 'Senza id', url: 'https://example.org/app', desc: '', cat: 'Giochi', pwa: true },
    ]);
    await loadInstalledApps();
    const list = getInstalledApps();
    expect(list.map((a) => a.name)).toEqual(['Buona', 'Senza id']);
    expect(list[1]?.id).toBe('senza-id');
    expect(list[1]?.pwa).toBe(true);
  });
});
