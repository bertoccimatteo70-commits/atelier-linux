import type { AppContext, AppDefinition, AppInstance } from '../../system/types';
import { emptyState } from '../../ui/components';
import { clear, h } from '../../ui/dom';
import { icon } from '../../ui/icons';
import { STORE_APPS, STORE_CATEGORIES, searchStore, type StoreApp } from './catalog';

function mountStore(ctx: AppContext): AppInstance {
  const root = h('div', { class: 'app store-app' });
  ctx.win.body.appendChild(root);

  let query = '';
  let category = 'Tutte';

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
  for (const cat of STORE_CATEGORIES) {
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

  const head = h(
    'header',
    { class: 'store-head' },
    h(
      'div',
      { class: 'store-title-row' },
      h('div', { class: 'store-mark', html: icon('download', 22) }),
      h(
        'div',
        {},
        h('h2', { class: 'store-title' }, 'Negozio'),
        h('p', { class: 'store-sub' }, 'App web e giochi gratuiti da aprire in una scheda o finestra.'),
      ),
    ),
    h('div', { class: 'store-bar' }, searchInput, h('span', { class: 'store-count-wrap' }, countEl)),
    chips,
  );
  root.append(head, list);

  function syncChips(): void {
    for (const [cat, btn] of chipButtons) {
      const active = cat === category;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  function openAppItem(app: StoreApp): void {
    const win = window.open(app.url, '_blank', 'noopener,noreferrer');
    if (!win) {
      ctx.notify({
        title: 'Finestra bloccata',
        body: 'Il browser ha bloccato la nuova scheda. Consentile o apri il link dal pulsante.',
        tone: 'error',
        icon: 'warning',
      });
    }
  }

  function renderList(): void {
    syncChips();
    clear(list);
    const items = searchStore(query, category);
    countEl.textContent = items.length === 1 ? '1 app' : `${items.length} app`;
    if (!items.length) {
      list.appendChild(
        emptyState({
          icon: 'search',
          title: 'Nessuna app trovata',
          text: 'Prova un altro nome o cambia categoria.',
        }),
      );
      return;
    }
    for (const app of items) {
      const card = h(
        'button',
        {
          class: 'store-card',
          type: 'button',
          title: `Apri ${app.name}`,
          onclick: () => openAppItem(app),
        },
        h(
          'span',
          { class: 'store-card-top' },
          h('span', { class: 'store-card-name' }, app.name),
          app.pwa ? h('span', { class: 'store-badge' }, 'PWA') : null,
        ),
        h('span', { class: 'store-card-desc' }, app.desc),
        h(
          'span',
          { class: 'store-card-foot' },
          h('span', { class: 'store-card-cat' }, app.cat),
          h('span', { class: 'store-open', html: icon('forward', 16) }),
        ),
      );
      list.appendChild(card);
    }
    ctx.win.setTitle(`Negozio (${STORE_APPS.length})`);
  }

  syncChips();
  renderList();

  return {
    onReopen() {
      searchInput.focus();
    },
  };
}

export const storeApp: AppDefinition = {
  id: 'negozio',
  name: 'Negozio',
  description: 'App web e giochi gratuiti da aprire con un tocco.',
  icon: 'negozio',
  size: { w: 780, h: 560 },
  min: { w: 420, h: 360 },
  mount: mountStore,
};
