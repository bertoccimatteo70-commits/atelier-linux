import { emptyState } from '../../ui/components';
import { clear, h } from '../../ui/dom';
import { appIcon, icon, type IconName } from '../../ui/icons';
import type { AppContext, AppDefinition, AppInstance, OpenArgs } from '../../system/types';
import { searchAll, type SearchAction, type SearchItem } from './search';

function itemIcon(item: SearchItem): string {
  if (item.kind === 'app' && item.action.type === 'app') return appIcon(item.action.id, 32);
  const map: Record<string, IconName> = {
    file: 'file',
    note: 'file',
    settings: 'sistema',
    guide: 'info',
  };
  return icon(map[item.kind] ?? 'file', 18);
}

function mountGoogle(ctx: AppContext, args?: OpenArgs): AppInstance {
  const root = h('div', { class: 'app google-app' });
  ctx.win.body.appendChild(root);

  const input = h('input', {
    class: 'g-input',
    type: 'search',
    placeholder: 'Cerca in Atelier…',
    'aria-label': 'Cerca in Atelier',
    autocomplete: 'off',
    spellcheck: false,
  });
  const form = h(
    'form',
    { class: 'g-form', role: 'search' },
    h('span', { class: 'g-form-ic', html: icon('search', 20) }),
    input,
    h('button', { class: 'btn primary g-submit', type: 'submit' }, 'Cerca'),
  );
  const head = h(
    'header',
    { class: 'g-head' },
    h(
      'div',
      { class: 'g-brand' },
      h('span', { class: 'g-brand-mark', html: appIcon('google', 42) }),
      h(
        'div',
        {},
        h('h1', { class: 'g-title' }, 'Google'),
        h('p', { class: 'g-tagline' }, 'Cerca solo dentro Atelier. Nessuna rete.'),
      ),
    ),
    form,
  );
  const results = h('div', { class: 'g-results' });
  root.append(head, results);

  let timer: number | null = null;
  let seq = 0;

  function runAction(action: SearchAction): void {
    if (action.type === 'app') ctx.openApp(action.id);
    else if (action.type === 'file') ctx.openFile(action.path);
    else if (action.type === 'settings') ctx.openApp('impostazioni', { view: action.view });
    else ctx.openFile('/sistema/guida.txt');
  }

  function renderHome(): void {
    clear(results);
    const hints = ['note', 'sfondo', 'timer', 'specchi', 'esporta copia', 'finestre'];
    results.appendChild(
      h(
        'div',
        { class: 'g-hints' },
        h('p', { class: 'g-hints-title' }, 'Prova a cercare'),
        h(
          'div',
          { class: 'g-chips' },
          hints.map((t) =>
            h(
              'button',
              {
                class: 'g-chip',
                type: 'button',
                onclick: () => {
                  input.value = t;
                  void runSearch(t);
                  input.focus();
                },
              },
              t,
            ),
          ),
        ),
        h(
          'p',
          { class: 'g-hints-note' },
          'Cerca nel nome e nel contenuto di file e note, nelle applicazioni, nelle impostazioni e nella guida.',
        ),
      ),
    );
  }

  async function runSearch(query: string): Promise<void> {
    const mine = ++seq;
    const q = query.trim();
    if (!q) {
      renderHome();
      return;
    }
    const groups = await searchAll(q);
    if (mine !== seq) return;
    clear(results);
    if (!groups.length) {
      results.appendChild(
        emptyState({
          icon: 'search',
          title: 'Nessun risultato',
          text: `Non ho trovato niente per “${q}”. Prova con il nome di un’app, di un file o di un argomento.`,
          action: {
            label: 'Pulisci la ricerca',
            icon: 'close',
            run: () => {
              input.value = '';
              renderHome();
              input.focus();
            },
          },
        }),
      );
      return;
    }
    results.appendChild(h('p', { class: 'g-summary' }, `Risultati per “${q}”`));
    for (const g of groups) {
      const sec = h('section', { class: 'g-group' }, h('h2', { class: 'g-group-title' }, g.label));
      for (const item of g.items) {
        sec.appendChild(
          h(
            'button',
            { class: 'g-result', type: 'button', onclick: () => runAction(item.action) },
            h('span', {
              class: `g-result-ic${item.kind === 'app' ? ' app' : ''}`,
              html: itemIcon(item),
            }),
            h(
              'span',
              { class: 'g-result-main' },
              h('span', { class: 'g-result-title' }, item.title),
              item.subtitle ? h('span', { class: 'g-result-sub' }, item.subtitle) : null,
              item.snippet ? h('span', { class: 'g-result-snip' }, item.snippet) : null,
            ),
          ),
        );
      }
      results.appendChild(sec);
    }
  }

  function schedule(): void {
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = null;
      void runSearch(input.value);
    }, 180);
  }

  input.addEventListener('input', schedule);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
    void runSearch(input.value);
  });

  if (args?.query) {
    input.value = args.query;
    void runSearch(args.query);
  } else {
    renderHome();
  }
  input.focus();

  return {
    onReopen(nextArgs?: OpenArgs) {
      if (nextArgs?.query) {
        input.value = nextArgs.query;
        void runSearch(nextArgs.query);
      }
      input.focus();
      input.select();
    },
    destroy() {
      if (timer !== null) window.clearTimeout(timer);
    },
  };
}

export const googleApp: AppDefinition = {
  id: 'google',
  name: 'Google',
  description: 'Cerca app, file, note, impostazioni e guida.',
  icon: 'google',
  size: { w: 780, h: 580 },
  min: { w: 480, h: 400 },
  mount: mountGoogle,
};
