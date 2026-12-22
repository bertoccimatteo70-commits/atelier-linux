import { kernel } from '../../kernel';
import type { AppContext } from '../../system/types';
import { clear, h } from '../../ui/dom';
import { icon } from '../../ui/icons';
import { GRID, LANTERNA_LEVELS, type LanternaLevel, type MirrorOrient } from './lanterna-levels';

type Dir = 'E' | 'S' | 'W' | 'N';

const VEC: Record<Dir, [number, number]> = { E: [0, 1], S: [1, 0], W: [0, -1], N: [-1, 0] };
const REFLECT: Record<MirrorOrient, Record<Dir, Dir>> = {
  '/': { E: 'N', N: 'E', W: 'S', S: 'W' },
  '\\': { E: 'S', S: 'E', W: 'N', N: 'W' },
};

export interface LanternaSim {
  win: boolean;
  reason: 'win' | 'missing' | 'exit' | 'blocked' | 'edge' | 'loop';
  path: [number, number][];
  starsHit: number;
  starsTotal: number;
}

export function simulateLevel(level: LanternaLevel, orients: MirrorOrient[]): LanternaSim {
  const walls = new Set(level.walls.map(([r, c]) => `${r},${c}`));
  const mirrors = new Map<string, MirrorOrient>();
  level.mirrors.forEach(([r, c], i) => {
    mirrors.set(`${r},${c}`, orients[i] ?? '/');
  });
  const stars = new Set(level.stars.map(([r, c]) => `${r},${c}`));
  let r = level.entryRow;
  let c = -1;
  let dir: Dir = 'E';
  const seen = new Set<string>();
  let starsHit = 0;
  const path: [number, number][] = [[-0.03, level.entryRow + 0.5]];

  const stop = (reason: LanternaSim['reason'], win = false): LanternaSim => ({
    win,
    reason,
    path,
    starsHit,
    starsTotal: stars.size,
  });

  for (let step = 0; step < 300; step += 1) {
    const [dr, dc] = VEC[dir];
    const nr = r + dr;
    const nc = c + dc;
    if (nc > GRID - 1 && dir === 'E') {
      path.push([GRID + 0.03, r + 0.5]);
      const win = r === level.exitRow && starsHit === stars.size;
      if (win) return stop('win', true);
      return stop(r === level.exitRow ? 'missing' : 'exit');
    }
    if (nr < 0 || nr >= GRID || nc < 0 || nc >= GRID) {
      path.push([c + 0.5 + dc * 0.5, r + 0.5 + dr * 0.5]);
      return stop('edge');
    }
    const key = `${nr},${nc}`;
    if (walls.has(key)) {
      path.push([c + 0.5 + dc * 0.5, r + 0.5 + dr * 0.5]);
      return stop('blocked');
    }
    if (seen.has(`${key}${dir}`)) return stop('loop');
    seen.add(`${key}${dir}`);
    r = nr;
    c = nc;
    path.push([c + 0.5, r + 0.5]);
    if (stars.has(key)) starsHit += 1;
    const mirror = mirrors.get(key);
    if (mirror) dir = REFLECT[mirror][dir];
  }
  return stop('loop');
}

export interface GameView {
  destroy(): void;
}

const KEY = 'gioco:lanterna';
const LEVEL_COUNT = LANTERNA_LEVELS.length;
const NS = 'http://www.w3.org/2000/svg';

export function startLanterna(host: HTMLElement, _ctx: AppContext, onBack: () => void): GameView {
  if (import.meta.env.DEV) {
    LANTERNA_LEVELS.forEach((lv, i) => {
      if (!simulateLevel(lv, lv.solution).win) {
        console.warn(`Lanterna: il livello ${i + 1} non è risolto dalla sua soluzione.`);
      }
    });
  }

  const root = h('div', { class: 'game lanterna' });
  host.appendChild(root);

  let levelIndex = 0;
  let orients: MirrorOrient[] = [];
  let beam: LanternaSim | null = null;
  let won = false;
  let destroyed = false;

  const head = h('header', { class: 'game-head' });
  head.append(
    h('button', {
      class: 'icon-btn game-back',
      type: 'button',
      'aria-label': 'Torna ai giochi',
      title: 'Torna ai giochi',
      html: icon('back', 20),
      onclick: () => onBack(),
    }),
    h(
      'div',
      { class: 'game-head-text' },
      h('h2', { class: 'game-title' }, 'Lanterna'),
      h('p', { class: 'game-sub' }, ''),
    ),
  );
  const subEl = head.querySelector<HTMLElement>('.game-sub')!;

  const gridEl = h('div', { class: 'lanterna-grid', role: 'group', 'aria-label': 'Griglia di gioco' });
  const beamHost = h('div', { class: 'lanterna-beam' });
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${GRID} ${GRID}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const glow = document.createElementNS(NS, 'polyline');
  glow.setAttribute('class', 'beam-glow');
  const beamLine = document.createElementNS(NS, 'polyline');
  beamLine.setAttribute('class', 'beam-line');
  svg.append(glow, beamLine);
  beamHost.appendChild(svg);
  const gridWrap = h('div', { class: 'lanterna-grid-wrap' }, gridEl, beamHost);

  const msgEl = h('div', { class: 'lanterna-msg', role: 'status' }, '');
  const fireBtn = h('button', { class: 'btn primary lanterna-fire', type: 'button' }, 'Accendi');
  const panel = h(
    'div',
    { class: 'lanterna-panel' },
    msgEl,
    fireBtn,
    h(
      'p',
      { class: 'lanterna-help' },
      'Tocca uno specchio per inclinarlo. Il raggio entra da sinistra, raccoglie le stelle ed esce a destra.',
    ),
  );
  const winOverlay = h('div', { class: 'win-overlay', hidden: true });
  const stage = h('div', { class: 'lanterna-stage' }, gridWrap, panel, winOverlay);
  root.append(head, stage);

  function fillBeam(): void {
    if (!beam) {
      beamLine.setAttribute('points', '');
      glow.setAttribute('points', '');
      gridWrap.classList.remove('fired');
      return;
    }
    const pts = beam.path.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
    beamLine.setAttribute('points', pts);
    glow.setAttribute('points', pts);
    gridWrap.classList.add('fired');
  }

  function renderBoard(): void {
    const level = LANTERNA_LEVELS[levelIndex]!;
    const wallSet = new Set(level.walls.map(([r, c]) => `${r},${c}`));
    const starSet = new Set(level.stars.map(([r, c]) => `${r},${c}`));
    const mirrorIndex = new Map<string, number>();
    level.mirrors.forEach(([r, c], i) => mirrorIndex.set(`${r},${c}`, i));
    clear(gridEl);
    for (let r = 0; r < GRID; r += 1) {
      for (let c = 0; c < GRID; c += 1) {
        const key = `${r},${c}`;
        const cell = h('div', { class: 'lcell' });
        if (wallSet.has(key)) {
          cell.classList.add('wall');
        } else if (mirrorIndex.has(key)) {
          const idx = mirrorIndex.get(key)!;
          const ori: MirrorOrient = orients[idx] ?? '/';
          const btn = h('button', {
            class: 'lmirror',
            type: 'button',
            'aria-label': `Specchio, riga ${r + 1}, colonna ${c + 1}. Premi per inclinarlo.`,
            dataset: { idx: String(idx) },
          });
          btn.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true"><line x1="9" y1="${ori === '/' ? 31 : 9}" x2="31" y2="${ori === '/' ? 9 : 31}"/></svg>`;
          btn.addEventListener('click', () => rotateMirror(idx));
          cell.appendChild(btn);
        } else if (starSet.has(key)) {
          cell.classList.add('star');
          cell.innerHTML = `<span class="lstar" aria-hidden="true">${icon('star', 20)}</span>`;
        }
        gridEl.appendChild(cell);
      }
    }
    fillBeam();
    subEl.textContent = `Livello ${levelIndex + 1} di ${LEVEL_COUNT}`;
    fireBtn.textContent = beam ? 'Spegni' : 'Accendi';
  }

  function rotateMirror(idx: number): void {
    if (won || destroyed) return;
    orients[idx] = orients[idx] === '/' ? '\\' : '/';
    beam = null;
    msgEl.textContent = '';
    msgEl.className = 'lanterna-msg';
    renderBoard();
    gridEl.querySelector<HTMLButtonElement>(`.lmirror[data-idx="${idx}"]`)?.focus();
  }

  function fire(): void {
    if (won || destroyed) return;
    const level = LANTERNA_LEVELS[levelIndex]!;
    beam = simulateLevel(level, orients);
    renderBoard();
    if (beam.win) {
      void handleWin();
      return;
    }
    const missing = beam.starsTotal - beam.starsHit;
    const texts: Record<string, string> = {
      exit: 'Il raggio esce dal lato sbagliato.',
      missing: missing === 1 ? 'Manca 1 stella.' : `Mancano ${missing} stelle.`,
      blocked: 'Il raggio sbatte contro un muro.',
      edge: 'Il raggio esce dal bordo.',
      loop: 'Il raggio gira in tondo.',
      win: '',
    };
    msgEl.textContent = texts[beam.reason] ?? 'Il raggio non arriva all’uscita.';
    msgEl.className = 'lanterna-msg bad';
  }

  fireBtn.addEventListener('click', () => {
    if (won) return;
    if (beam) {
      beam = null;
      msgEl.textContent = '';
      msgEl.className = 'lanterna-msg';
      renderBoard();
      return;
    }
    fire();
  });

  function loadLevel(idx: number): void {
    levelIndex = Math.max(0, Math.min(LEVEL_COUNT - 1, idx));
    const level = LANTERNA_LEVELS[levelIndex]!;
    orients = level.mirrors.map(() => '/');
    beam = null;
    won = false;
    winOverlay.hidden = true;
    clear(winOverlay);
    msgEl.textContent = '';
    msgEl.className = 'lanterna-msg';
    renderBoard();
  }

  async function handleWin(): Promise<void> {
    won = true;
    msgEl.textContent = 'Luce giusta!';
    msgEl.className = 'lanterna-msg good';
    const nextNum = Math.min(LEVEL_COUNT, levelIndex + 2);
    try {
      const saved = await kernel.kv.get<number>(KEY, 1);
      if (nextNum > saved) await kernel.kv.set(KEY, nextNum);
    } catch {
      /* ignora */
    }
    if (destroyed) return;
    const last = levelIndex === LEVEL_COUNT - 1;
    const actions = h('div', { class: 'win-actions' });
    if (!last) {
      actions.appendChild(
        h('button', { class: 'btn primary', type: 'button', onclick: () => loadLevel(levelIndex + 1) }, 'Prossimo livello'),
      );
    } else {
      actions.appendChild(
        h(
          'button',
          {
            class: 'btn primary',
            type: 'button',
            onclick: () => {
              void kernel.kv.set(KEY, 1).catch(() => undefined);
              loadLevel(0);
            },
          },
          'Rigioca dal primo',
        ),
      );
    }
    actions.appendChild(h('button', { class: 'btn', type: 'button', onclick: () => onBack() }, 'Torna ai giochi'));
    winOverlay.append(
      h(
        'div',
        { class: 'win-card', role: 'dialog', 'aria-label': 'Livello superato' },
        h('div', { class: 'win-badge', html: icon('check', 26) }),
        h('h3', { class: 'win-title' }, last ? 'Hai completato Lanterna!' : `Livello ${levelIndex + 1} superato!`),
        h(
          'p',
          { class: 'win-text' },
          last
            ? 'Tutti e dieci i livelli sono risolti. Puoi rigiocare quando vuoi.'
            : beam
              ? `Stelle raccolte: ${beam.starsHit} su ${beam.starsTotal}.`
              : '',
        ),
        actions,
      ),
    );
    winOverlay.hidden = false;
    winOverlay.querySelector<HTMLButtonElement>('.btn.primary')?.focus();
  }

  loadLevel(0);
  void (async () => {
    let saved = 1;
    try {
      saved = await kernel.kv.get<number>(KEY, 1);
    } catch {
      saved = 1;
    }
    if (destroyed) return;
    const target = Math.max(0, Math.min(LEVEL_COUNT - 1, (Number(saved) || 1) - 1));
    if (target !== 0) loadLevel(target);
  })();

  return {
    destroy() {
      destroyed = true;
      root.remove();
    },
  };
}
