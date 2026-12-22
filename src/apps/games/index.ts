import { kernel } from '../../kernel';
import type { AppContext, AppDefinition, AppInstance, OpenArgs } from '../../system/types';
import { clear, h } from '../../ui/dom';
import { icon } from '../../ui/icons';
import { startBattito } from './battito';
import { startLanterna, type GameView } from './lanterna';

const LANTERNA_ART = `<svg viewBox="0 0 160 96" aria-hidden="true">
  <rect x="16" y="10" width="128" height="76" rx="14" class="art-bg"/>
  <g class="art-grid">
    <line x1="48" y1="18" x2="48" y2="78"/><line x1="80" y1="18" x2="80" y2="78"/>
    <line x1="112" y1="18" x2="112" y2="78"/>
    <line x1="24" y1="38" x2="136" y2="38"/><line x1="24" y1="58" x2="136" y2="58"/>
  </g>
  <polyline points="24,48 64,48 64,28 132,28" class="art-beam-glow"/>
  <polyline points="24,48 64,48 64,28 132,28" class="art-beam"/>
  <line x1="54" y1="58" x2="74" y2="38" class="art-mirror"/>
  <line x1="54" y1="38" x2="74" y2="18" class="art-mirror"/>
  <path d="M108 23l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.6-4.5 2.6 1-5-3.7-3.4 5-.6z" class="art-star"/>
</svg>`;

const BATTITO_ART = `<svg viewBox="0 0 160 96" aria-hidden="true">
  <circle cx="80" cy="48" r="34" class="art-track"/>
  <path d="M 96.3 18.2 A 34 34 0 0 1 113.7 52.4" class="art-arc"/>
  <line x1="80" y1="48" x2="53.4" y2="26.8" class="art-needle"/>
  <circle cx="80" cy="48" r="4.5" class="art-hub"/>
</svg>`;

function mountGames(ctx: AppContext, _args?: OpenArgs): AppInstance {
  const root = h('div', { class: 'app games-app' });
  ctx.win.body.appendChild(root);
  let current: GameView | null = null;
  let seq = 0;

  async function showHub(): Promise<void> {
    const mine = ++seq;
    current?.destroy();
    current = null;
    clear(root);
    let bestB = 0;
    let savedL = 1;
    try {
      bestB = Number(await kernel.kv.get<number>('gioco:battito', 0)) || 0;
    } catch {
      bestB = 0;
    }
    try {
      savedL = Number(await kernel.kv.get<number>('gioco:lanterna', 1)) || 1;
    } catch {
      savedL = 1;
    }
    if (mine !== seq) return;
    savedL = Math.max(1, Math.min(10, savedL));
    root.appendChild(
      h(
        'div',
        { class: 'games-hub' },
        h(
          'header',
          { class: 'hub-head' },
          h('h1', { class: 'hub-title' }, 'Giochi'),
          h('p', { class: 'hub-sub' }, 'Due giochi originali, partite brevi. I record restano salvati.'),
        ),
        h(
          'div',
          { class: 'hub-grid' },
          h(
            'article',
            { class: 'hub-card' },
            h('div', { class: 'hub-art', html: LANTERNA_ART }),
            h('h2', { class: 'hub-name' }, 'Lanterna'),
            h(
              'p',
              { class: 'hub-text' },
              'Inclina gli specchi e accendi il raggio. Deve uscire dal lato giusto dopo aver preso tutte le stelle.',
            ),
            h(
              'div',
              { class: 'hub-record' },
              h('span', { class: 'hub-record-ic', html: icon('spark', 16) }),
              `Livello ${savedL} di 10`,
            ),
            h(
              'button',
              { class: 'btn primary hub-play', type: 'button', onclick: () => startLanternaView() },
              h('span', { html: icon('play', 16) }),
              'Gioca a Lanterna',
            ),
          ),
          h(
            'article',
            { class: 'hub-card' },
            h('div', { class: 'hub-art', html: BATTITO_ART }),
            h('h2', { class: 'hub-name' }, 'Battito'),
            h(
              'p',
              { class: 'hub-text' },
              'Tocca quando l’ago attraversa l’arco acceso. Ogni colpo stringe l’arco e accelera l’ago. Tre errori e la partita finisce.',
            ),
            h(
              'div',
              { class: 'hub-record' },
              h('span', { class: 'hub-record-ic', html: icon('timer', 16) }),
              bestB > 0 ? `Record: ${bestB} punti` : 'Record: nessuno, per ora',
            ),
            h(
              'button',
              { class: 'btn primary hub-play', type: 'button', onclick: () => startBattitoView() },
              h('span', { html: icon('play', 16) }),
              'Gioca a Battito',
            ),
          ),
        ),
      ),
    );
  }

  function startLanternaView(): void {
    seq += 1;
    current?.destroy();
    clear(root);
    current = startLanterna(root, ctx, () => void showHub());
  }

  function startBattitoView(): void {
    seq += 1;
    current?.destroy();
    clear(root);
    current = startBattito(root, ctx, () => void showHub());
  }

  void showHub();

  return {
    onReopen() {
      /* resta sulla vista attuale */
    },
    destroy() {
      current?.destroy();
      current = null;
    },
  };
}

export const gamesApp: AppDefinition = {
  id: 'giochi',
  name: 'Giochi',
  description: 'Lanterna e Battito: due giochi originali.',
  icon: 'giochi',
  size: { w: 920, h: 640 },
  min: { w: 520, h: 440 },
  mount: mountGames,
};
