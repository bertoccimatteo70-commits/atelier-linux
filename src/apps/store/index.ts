import { errorText } from '../../kernel/errors';
import type { AppContext, AppDefinition, AppInstance } from '../../system/types';
import {
  getInstalledApps,
  installWebApp,
  storeAppId,
  subscribeWebApps,
  uninstallWebApp,
  webAppId,
  type InstalledWebApp,
} from '../../system/webapps';
import { confirmDialog, emptyState } from '../../ui/components';
import { clear, h } from '../../ui/dom';
import { icon, webAppIcon } from '../../ui/icons';
import { openExternalUrl } from '../webapp';
import { STORE_APPS, STORE_CATEGORIES, searchStore, type StoreApp } from './catalog';

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function mountStore(ctx: AppContext): AppInstance {
  const root = h('div', { class: 'app store-app' });
  ctx.win.body.appendChild(root);

  let query = '';
  let category = 'Tutte';
  let destroyed = false;

  const searchInput = h('input', {
    class: 'input store-search',
    type: 'search',
    placeholder: 'Cerca nel negozio',
    'aria-label': 'Cerca nel negozio',
    autocomplete: 'off',
    spellcheck: false,
  });
  searchInput.addEventListener('input', () => {
    query = searchInput.value;
    renderList();
  });

  const chips = h('div', { class: 'store-chips', role: 'group', 'aria-label': 'Categorie' });
  const chipButtons = new Map<string, HTMLButtonElement>();
  const chipList = ['Tutte', 'Installate', ...STORE_CATEGORIES.slice(1)];
  for (const cat of chipList) {
    const btn = h(
      'button',
      {
        class: 'store-chip',
        type: 'button',
        'aria-pressed': 'false',
        onclick: () => {
          category = cat;
          syncChips();
          renderList();
        },
      },
      cat,
    );
    chipButtons.set(cat, btn);
    chips.appendChild(btn);
  }

  const countEl = h('p', { class: 'store-count' }, '');
  const list = h('div', { class: 'store-grid' });

  const infoNote = h(
    'div',
    { class: 'store-info' },
    h('span', { class: 'store-info-ic', html: icon('info', 15) }),
    h(
      'span',
      {},
      'Le PWA hanno un manifest e possono funzionare offline. I siti web richiedono la rete. Installa un’app per ritrovarla in Start, nella ricerca, sulla scrivania e nel dock.',
    ),
  );

  const head = h(
    'header',
    { class: 'store-head' },
    h(
      'div',
      { class: 'store-title-row' },
      h('div', { class: 'store-mark', html: icon('download', 22) }),
      h(
        'div',
        { class: 'store-title-main' },
        h('h2', { class: 'store-title' }, 'Negozio'),
        h('p', { class: 'store-sub' }, 'App web, PWA e giochi gratuiti. Installa, apri e disinstalla.'),
      ),
    ),
    h('div', { class: 'store-bar' }, searchInput, h('span', { class: 'store-count-wrap' }, countEl)),
    chips,
    infoNote,
  );
  root.append(head, list);

  function syncChips(): void {
    for (const [cat, btn] of chipButtons) {
      const active = cat === category;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  function openExternal(app: StoreApp): void {
    if (!openExternalUrl(app.url)) {
      ctx.notify({
        title: 'Scheda bloccata',
        body: 'Il browser ha bloccato la nuova scheda. Consentile e riprova.',
        tone: 'error',
        icon: 'warning',
      });
    }
  }

  async function installItem(app: StoreApp): Promise<void> {
    try {
      await installWebApp(app);
      ctx.notify({
        title: `${app.name} installata`,
        body: 'Ora è nel menu Start, nella ricerca, sulla scrivania e nel dock.',
        tone: 'success',
        icon: 'check',
      });
      renderList();
    } catch (error) {
      ctx.notify({
        title: 'Installazione non riuscita',
        body: errorText(error),
        tone: 'error',
        icon: 'warning',
      });
    }
  }

  async function uninstallItem(app: StoreApp | InstalledWebApp): Promise<void> {
    const id = 'installedAt' in app ? app.id : storeAppId(app);
    const ok = await confirmDialog({
      title: `Disinstallare ${app.name}?`,
      body: 'L’app sparisce da Start, ricerca, scrivania e dock. I dati del sito restano nel browser del sito.',
      confirmLabel: 'Disinstalla',
      danger: true,
    });
    if (!ok) return;
    try {
      await uninstallWebApp(id);
      ctx.notify({
        title: `${app.name} disinstallata`,
        body: 'Puoi installarla di nuovo quando vuoi.',
        tone: 'success',
        icon: 'trash',
      });
      renderList();
    } catch (error) {
      ctx.notify({
        title: 'Disinstallazione non riuscita',
        body: errorText(error),
        tone: 'error',
        icon: 'warning',
      });
    }
  }

  function makeCard(app: StoreApp, installed: boolean): HTMLElement {
    const id = storeAppId(app);
    const typeLabel = app.pwa ? 'PWA' : 'Sito web';
    const actions = h('div', { class: 'store-actions' });
    if (installed) {
      actions.append(
        h(
          'button',
          {
            class: 'btn primary store-btn',
            type: 'button',
            title: 'Apri dentro Atelier (o nella scheda, secondo le Impostazioni)',
            onclick: () => ctx.openApp(webAppId(id)),
          },
          h('span', { html: icon('play', 13) }),
          'Apri',
        ),
        h(
          'button',
          {
            class: 'btn store-btn store-uninstall',
            type: 'button',
            onclick: () => void uninstallItem(app),
          },
          h('span', { html: icon('trash', 13) }),
          'Disinstalla',
        ),
      );
    } else {
      actions.append(
        h(
          'button',
          {
            class: 'btn primary store-btn',
            type: 'button',
            onclick: () => void installItem(app),
          },
          h('span', { html: icon('download', 13) }),
          'Installa',
        ),
      );
    }
    actions.append(
      h('button', {
        class: 'icon-btn store-ext',
        type: 'button',
        'aria-label': `Apri ${app.name} in una scheda`,
        title: 'Apri in una scheda del browser',
        html: icon('external', 16),
        onclick: () => openExternal(app),
      }),
    );

    return h(
      'article',
      { class: `store-card${installed ? ' installed' : ''}`, dataset: { appId: id } },
      h(
        'div',
        { class: 'store-card-head' },
        h('span', { class: 'store-card-ic', html: webAppIcon(app.name, app.cat, 40) }),
        h(
          'div',
          { class: 'store-card-titlewrap' },
          h('h3', { class: 'store-card-name' }, app.name),
          h(
            'div',
            { class: 'store-card-meta' },
            h('span', { class: `store-type${app.pwa ? ' pwa' : ''}` }, typeLabel),
            h('span', { class: 'store-card-cat' }, app.cat),
            installed
              ? h(
                  'span',
                  { class: 'store-installed' },
                  h('span', { html: icon('check', 12) }),
                  'Installata',
                )
              : null,
          ),
        ),
      ),
      h('p', { class: 'store-card-desc' }, app.desc),
      h(
        'div',
        { class: 'store-card-foot' },
        h('span', { class: 'store-card-host', title: app.url }, hostOf(app.url)),
        actions,
      ),
    );
  }

  function renderList(): void {
    if (destroyed) return;
    syncChips();
    clear(list);
    const installedApps = installedList();
    let items: StoreApp[];
    if (category === 'Installate') {
      const q = query.trim().toLowerCase();
      items = installedApps.filter(
        (app) =>
          !q ||
          app.name.toLowerCase().includes(q) ||
          app.desc.toLowerCase().includes(q) ||
          app.cat.toLowerCase().includes(q),
      );
    } else {
      items = searchStore(query, category);
    }
    const installedIds = new Set(installedApps.map((a) => a.id));
    const installedCount = installedApps.length;
    countEl.textContent = `${items.length === 1 ? '1 app' : `${items.length} app`} · ${installedCount} ${
      installedCount === 1 ? 'installata' : 'installate'
    }`;
    ctx.win.setTitle(`Negozio (${STORE_APPS.length})`);
    if (!items.length) {
      list.appendChild(
        emptyState({
          icon: category === 'Installate' ? 'download' : 'search',
          title: category === 'Installate' ? 'Nessuna app installata' : 'Nessuna app trovata',
          text:
            category === 'Installate'
              ? 'Scegli un’app dal Negozio e premi Installa. Comparirà qui, in Start e sulla scrivania.'
              : 'Prova un altro nome o cambia categoria.',
        }),
      );
      return;
    }
    for (const app of items) {
      const id = 'installedAt' in app ? (app as InstalledWebApp).id : storeAppId(app);
      list.appendChild(makeCard(app, installedIds.has(id)));
    }
  }

  function installedList(): InstalledWebApp[] {
    return getInstalledApps();
  }

  const unsub = subscribeWebApps(() => renderList());
  syncChips();
  renderList();

  return {
    onReopen() {
      searchInput.focus();
    },
    destroy() {
      destroyed = true;
      unsub();
    },
  };
}

export const storeApp: AppDefinition = {
  id: 'negozio',
  name: 'Negozio',
  description: 'Installa, apri e disinstalla PWA, app web e giochi.',
  icon: 'negozio',
  size: { w: 860, h: 620 },
  min: { w: 460, h: 380 },
  mount: mountStore,
};
