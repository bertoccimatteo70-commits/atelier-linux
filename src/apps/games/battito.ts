import { kernel } from '../../kernel';
import { playTick } from '../../system/sound';
import type { AppContext } from '../../system/types';
import { clear, h } from '../../ui/dom';
import { icon } from '../../ui/icons';
import type { GameView } from './lanterna';

const NS = 'http://www.w3.org/2000/svg';
const KEY = 'gioco:battito';
const CX = 200;
const CY = 200;
const R = 148;

function polar(angle: number, r: number): [number, number] {
  return [CX + Math.sin(angle) * r, CY - Math.cos(angle) * r];
}

function arcPath(center: number, half: number): string {
  const [x1, y1] = polar(center - half, R);
  const [x2, y2] = polar(center + half, R);
  const large = half * 2 > Math.PI ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

function normAngle(a: number): number {
  let x = (a + Math.PI) % (2 * Math.PI);
  if (x < 0) x += 2 * Math.PI;
  return x - Math.PI;
}

export function startBattito(host: HTMLElement, _ctx: AppContext, onBack: () => void): GameView {
  const root = h('div', { class: 'game battito' });
  host.appendChild(root);

  let playing = false;
  let score = 0;
  let combo = 0;
  let lives = 3;
  let best = 0;
  let newRecord = false;
  let needleAngle = 0;
  let speed = 2.2;
  let arcCenter = 0;
  let arcHalf = 0.55;
  let lastTs = 0;
  let raf = 0;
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
      h('h2', { class: 'game-title' }, 'Battito'),
      h('p', { class: 'game-sub' }, 'Tocca quando l’ago attraversa l’arco acceso.'),
    ),
  );

  const scoreEl = h('strong', {}, '0');
  const comboEl = h('strong', {}, '0');
  const livesEl = h('span', { class: 'b-lives', 'aria-label': 'Vite rimaste: 3' });
  const bestEl = h('strong', {}, '—');
  const hud = h(
    'div',
    { class: 'b-hud' },
    h('div', { class: 'b-hud-item' }, h('span', {}, 'Punti'), scoreEl),
    h('div', { class: 'b-hud-item' }, h('span', {}, 'Serie'), comboEl),
    h('div', { class: 'b-hud-item' }, h('span', {}, 'Vite'), livesEl),
    h('div', { class: 'b-hud-item' }, h('span', {}, 'Record'), bestEl),
  );

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 400 400');
  svg.setAttribute('class', 'b-svg');
  svg.setAttribute('aria-hidden', 'true');
  const make = (tag: string, attrs: Record<string, string>, cls: string): SVGElement => {
    const node = document.createElementNS(NS, tag) as SVGElement;
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    node.setAttribute('class', cls);
    return node;
  };
  const halo = make('circle', { cx: String(CX), cy: String(CY), r: String(R + 34) }, 'b-halo');
  const ring = make('circle', { cx: String(CX), cy: String(CY), r: String(R) }, 'b-ring');
  const arc = make('path', { d: '' }, 'b-arc');
  const pulse = make('circle', { cx: String(CX), cy: String(CY), r: String(R) }, 'b-pulse');
  const needle = make('line', { x1: String(CX), y1: String(CY), x2: String(CX), y2: String(CY - R + 14) }, 'b-needle');
  const hub = make('circle', { cx: String(CX), cy: String(CY), r: '10' }, 'b-hub');
  svg.append(halo, ring, arc, pulse, needle, hub);

  const overlay = h('div', { class: 'battito-overlay' });
  const board = h(
    'div',
    {
      class: 'battito-board',
      tabindex: 0,
      role: 'application',
      'aria-label': 'Area di gioco. Tocca o premi Spazio quando l’ago è nell’arco acceso.',
    },
    h('div', { class: 'battito-board-inner' }, svg, overlay),
  );
  const stage = h(
    'div',
    { class: 'battito-stage' },
    hud,
    board,
    h(
      'p',
      { class: 'battito-hint' },
      'Tocca il cerchio o premi Spazio quando l’ago entra nell’arco acceso.',
    ),
  );
  root.append(head, stage);

  function updateHud(): void {
    scoreEl.textContent = String(score);
    comboEl.textContent = String(combo);
    bestEl.textContent = best > 0 ? String(best) : '—';
    clear(livesEl);
    for (let i = 0; i < 3; i += 1) {
      livesEl.appendChild(h('span', { class: `b-life${i < lives ? '' : ' lost'}` }));
    }
    livesEl.setAttribute('aria-label', `Vite rimaste: ${lives}`);
  }

  function showIdleOverlay(): void {
    clear(overlay);
    overlay.hidden = false;
    overlay.appendChild(
      h(
        'div',
        { class: 'b-overlay-card' },
        h('h3', { class: 'b-overlay-title' }, 'Battito'),
        h(
          'p',
          { class: 'b-overlay-text' },
          'Tocca quando l’ago passa nell’arco acceso. Ogni colpo stringe l’arco e accelera. Hai tre vite.',
        ),
        h(
          'button',
          { class: 'btn primary b-start', type: 'button', onclick: () => startGame() },
          h('span', { html: icon('play', 16) }),
          'Gioca',
        ),
      ),
    );
  }

  function showOverOverlay(): void {
    clear(overlay);
    overlay.hidden = false;
    overlay.appendChild(
      h(
        'div',
        { class: 'b-overlay-card' },
        h('h3', { class: 'b-overlay-title' }, 'Partita finita'),
        h('p', { class: 'b-overlay-score' }, `${score} ${score === 1 ? 'punto' : 'punti'}`),
        h(
          'p',
          { class: 'b-overlay-text' },
          newRecord
            ? `Nuovo record: ${best} ${best === 1 ? 'punto' : 'punti'}!`
            : best > 0
              ? `Record: ${best} ${best === 1 ? 'punto' : 'punti'}.`
              : 'Nessun record, per ora.',
        ),
        h(
          'button',
          { class: 'btn primary b-start', type: 'button', onclick: () => startGame() },
          h('span', { html: icon('reset', 16) }),
          'Rigioca',
        ),
      ),
    );
    overlay.querySelector<HTMLButtonElement>('.b-start')?.focus();
  }

  function randomArc(): void {
    for (let tries = 0; tries < 40; tries += 1) {
      const candidate = Math.random() * Math.PI * 2 - Math.PI;
      if (Math.abs(normAngle(candidate - needleAngle)) > arcHalf + 0.35) {
        arcCenter = candidate;
        break;
      }
    }
    arc.setAttribute('d', arcPath(arcCenter, arcHalf));
  }

  function drawNeedle(): void {
    const [x, y] = polar(needleAngle, R - 14);
    needle.setAttribute('x2', x.toFixed(2));
    needle.setAttribute('y2', y.toFixed(2));
  }

  function flash(cls: 'hit' | 'miss'): void {
    board.classList.remove('hit', 'miss');
    void board.offsetWidth;
    board.classList.add(cls);
    window.setTimeout(() => {
      if (!destroyed) board.classList.remove(cls);
    }, 190);
  }

  function frame(ts: number): void {
    if (!playing || destroyed) return;
    if (lastTs) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      needleAngle = normAngle(needleAngle + speed * dt);
      drawNeedle();
    }
    lastTs = ts;
    raf = requestAnimationFrame(frame);
  }

  function startGame(): void {
    if (destroyed) return;
    playing = true;
    score = 0;
    combo = 0;
    lives = 3;
    newRecord = false;
    needleAngle = Math.random() * Math.PI * 2 - Math.PI;
    speed = 2.2;
    arcHalf = 0.55;
    overlay.hidden = true;
    clear(overlay);
    randomArc();
    drawNeedle();
    updateHud();
    lastTs = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
    board.focus({ preventScroll: true });
  }

  function endGame(): void {
    playing = false;
    cancelAnimationFrame(raf);
    if (score > best) {
      best = score;
      newRecord = true;
      void kernel.kv.set(KEY, best).catch(() => undefined);
    } else {
      newRecord = false;
    }
    updateHud();
    showOverOverlay();
  }

  function tryHit(): void {
    if (!playing) return;
    const diff = Math.abs(normAngle(needleAngle - arcCenter));
    if (diff <= arcHalf) {
      score += 1 + Math.floor(combo / 5);
      combo += 1;
      speed = Math.min(6.5, speed + 0.12);
      arcHalf = Math.max(0.2, arcHalf * 0.962);
      if (kernel.settings.get().sounds) playTick();
      flash('hit');
      updateHud();
      randomArc();
    } else {
      lives -= 1;
      combo = 0;
      flash('miss');
      updateHud();
      if (lives <= 0) endGame();
    }
  }

  board.addEventListener('pointerdown', (event) => {
    if ((event.target as HTMLElement).closest('.b-start, .b-overlay-card')) return;
    event.preventDefault();
    board.focus({ preventScroll: true });
    if (playing) tryHit();
  });

  root.addEventListener('keydown', (event) => {
    if ((event.target as HTMLElement).closest('.game-back')) return;
    if (event.key === ' ' || event.code === 'Space') {
      event.preventDefault();
      if (playing) tryHit();
      else startGame();
    } else if (event.key === 'Enter' && playing) {
      event.preventDefault();
      tryHit();
    }
  });

  board.addEventListener('keydown', (event) => {
    if (event.key === ' ' || event.code === 'Space') {
      event.preventDefault();
      event.stopPropagation();
      if (!playing) return;
      tryHit();
    }
  });

  showIdleOverlay();
  updateHud();
  void kernel.kv
    .get<number>(KEY, 0)
    .then((value) => {
      if (destroyed) return;
      best = typeof value === 'number' && value > 0 ? Math.floor(value) : 0;
      updateHud();
    })
    .catch(() => undefined);

  return {
    destroy() {
      destroyed = true;
      playing = false;
      cancelAnimationFrame(raf);
      root.remove();
    },
  };
}
