import { getSettings } from '../../kernel/settings';
import { segmented } from '../../ui/components';
import { clear, h } from '../../ui/dom';
import { icon } from '../../ui/icons';
import type { AppContext, AppDefinition, AppInstance, OpenArgs } from '../../system/types';

const NS = 'http://www.w3.org/2000/svg';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function fmtTimer(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hh = Math.floor(total / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  if (hh > 0) return `${hh}:${pad2(mm)}:${pad2(ss)}`;
  return `${pad2(mm)}:${pad2(ss)}`;
}

function fmtStopwatch(ms: number): string {
  const cs = Math.floor(Math.max(0, ms) / 10);
  const cc = cs % 100;
  const totalSec = Math.floor(cs / 100);
  const mm = Math.floor(totalSec / 60);
  const ss = totalSec % 60;
  return `${pad2(mm)}:${pad2(ss)}.${pad2(cc)}`;
}

function analogSvg(): string {
  let ticks = '';
  for (let i = 0; i < 12; i += 1) {
    const a = (i * 30 * Math.PI) / 180;
    const r1 = i % 3 === 0 ? 74 : 80;
    const r2 = 86;
    const x1 = (100 + Math.sin(a) * r1).toFixed(1);
    const y1 = (100 - Math.cos(a) * r1).toFixed(1);
    const x2 = (100 + Math.sin(a) * r2).toFixed(1);
    const y2 = (100 - Math.cos(a) * r2).toFixed(1);
    ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="clock-tick${i % 3 === 0 ? ' major' : ''}"/>`;
  }
  return `<svg viewBox="0 0 200 200" class="clock-face" aria-hidden="true">
    <circle cx="100" cy="100" r="94" class="clock-rim"/>
    <circle cx="100" cy="100" r="86" class="clock-dial"/>
    ${ticks}
    <g class="clock-hand hand-hour"><line x1="100" y1="108" x2="100" y2="56"/></g>
    <g class="clock-hand hand-min"><line x1="100" y1="112" x2="100" y2="34"/></g>
    <g class="clock-hand hand-sec"><line x1="100" y1="118" x2="100" y2="26"/></g>
    <circle cx="100" cy="100" r="5" class="clock-hub"/>
  </svg>`;
}

function mountClock(ctx: AppContext, _args?: OpenArgs): AppInstance {
  const root = h('div', { class: 'app clock-app' });
  ctx.win.body.appendChild(root);

  const tabBar = h('div', { class: 'clock-tabs' });
  const body = h('div', { class: 'clock-body' });
  root.append(tabBar, body);

  let tab: 'ora' | 'timer' | 'crono' = 'ora';
  let clockTimer: number | null = null;
  let swInterval: number | null = null;
  let timerInterval: number | null = null;
  let timerUi: { timeEl: HTMLElement; prog: SVGCircleElement; circ: number; wrap: HTMLElement } | null =
    null;

  // Timer
  let timerTotal = 5 * 60 * 1000;
  let timerRemaining = timerTotal;
  let timerEnd = 0;
  let timerRunning = false;
  let timerFinished = false;

  // Cronometro
  let swRunning = false;
  let swElapsed = 0;
  let swStart = 0;
  let swLaps: number[] = [];

  function clearViewTimers(): void {
    if (clockTimer !== null) {
      window.clearInterval(clockTimer);
      clockTimer = null;
    }
    if (swInterval !== null) {
      window.clearInterval(swInterval);
      swInterval = null;
    }
    timerUi = null;
  }

  function stopTimerTicker(): void {
    if (timerInterval !== null) {
      window.clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function updateTimerUi(): void {
    if (!timerUi) return;
    const rem = Math.max(0, timerEnd - Date.now());
    timerUi.timeEl.textContent = fmtTimer(rem);
    const frac = timerTotal > 0 ? Math.max(0, Math.min(1, rem / timerTotal)) : 0;
    timerUi.prog.style.strokeDashoffset = String(timerUi.circ * (1 - frac));
  }

  function finishTimer(): void {
    timerRunning = false;
    timerFinished = true;
    timerRemaining = 0;
    stopTimerTicker();
    ctx.notify({
      title: 'Timer concluso',
      body:
        timerTotal >= 60000
          ? (() => {
              const mins = Math.round(timerTotal / 60000);
              return `Il timer da ${mins} ${mins === 1 ? 'minuto' : 'minuti'} è scaduto.`;
            })()
          : 'Il timer è scaduto.',
      tone: 'success',
      icon: 'timer',
      sound: true,
      timeout: 10000,
      appId: 'orologio',
      action: { label: 'Apri', run: () => ctx.openApp('orologio') },
    });
    if (tab === 'timer') renderTab();
  }

  function startTimer(): void {
    if (timerRunning || timerRemaining <= 0) return;
    timerFinished = false;
    timerEnd = Date.now() + timerRemaining;
    timerRunning = true;
    stopTimerTicker();
    timerInterval = window.setInterval(() => {
      if (!timerRunning) return;
      const rem = timerEnd - Date.now();
      if (rem <= 0) finishTimer();
      else {
        timerRemaining = rem;
        updateTimerUi();
      }
    }, 150);
    renderTab();
  }

  function pauseTimer(): void {
    if (!timerRunning) return;
    timerRemaining = Math.max(0, timerEnd - Date.now());
    timerRunning = false;
    stopTimerTicker();
    renderTab();
  }

  function resetTimer(): void {
    stopTimerTicker();
    timerRunning = false;
    timerFinished = false;
    timerRemaining = timerTotal;
    renderTab();
  }

  function setPreset(minutes: number): void {
    stopTimerTicker();
    timerRunning = false;
    timerFinished = false;
    timerTotal = minutes * 60 * 1000;
    timerRemaining = timerTotal;
    renderTab();
  }

  function swNow(): number {
    return swRunning ? swElapsed + (Date.now() - swStart) : swElapsed;
  }

  function swStartTicker(): void {
    if (swInterval !== null) window.clearInterval(swInterval);
    const display = body.querySelector<HTMLElement>('.sw-time');
    swInterval = window.setInterval(() => {
      if (display) display.textContent = fmtStopwatch(swNow());
    }, 50);
  }

  function renderTab(): void {
    clearViewTimers();
    clear(tabBar);
    tabBar.appendChild(
      segmented<'ora' | 'timer' | 'crono'>(
        [
          { value: 'ora', label: 'Ora' },
          { value: 'timer', label: 'Timer' },
          { value: 'crono', label: 'Cronometro' },
        ],
        tab,
        (value) => {
          tab = value;
          renderTab();
        },
        'Sezioni dell’orologio',
      ),
    );
    clear(body);
    if (tab === 'ora') renderOra();
    else if (tab === 'timer') renderTimer();
    else renderCrono();
  }

  function renderOra(): void {
    const timeEl = h('div', { class: 'clock-digital' }, '');
    const dateEl = h('div', { class: 'clock-dateline' }, '');
    const analog = h('div', { class: 'clock-analog', html: analogSvg() });
    body.appendChild(
      h(
        'div',
        { class: 'clock-now' },
        analog,
        h(
          'div',
          { class: 'clock-now-text' },
          timeEl,
          dateEl,
          h('p', { class: 'clock-hint' }, 'Ora locale di questo dispositivo.'),
        ),
      ),
    );
    const hourHand = analog.querySelector('.hand-hour');
    const minHand = analog.querySelector('.hand-min');
    const secHand = analog.querySelector('.hand-sec');
    let fmtKey = '';
    let timeFmt = new Intl.DateTimeFormat('it-IT', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    let dateFmt = new Intl.DateTimeFormat('it-IT', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const tick = (): void => {
      const d = new Date();
      const cfg = getSettings();
      const key = `${cfg.locale}|${cfg.clock24h}|${cfg.showSeconds}`;
      if (key !== fmtKey) {
        fmtKey = key;
        timeFmt = new Intl.DateTimeFormat(cfg.locale, {
          hour: '2-digit',
          minute: '2-digit',
          ...(cfg.showSeconds ? { second: '2-digit' } : {}),
          hour12: !cfg.clock24h,
        });
        dateFmt = new Intl.DateTimeFormat(cfg.locale, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        });
      }
      timeEl.textContent = timeFmt.format(d);
      const ds = dateFmt.format(d);
      dateEl.textContent = ds.charAt(0).toUpperCase() + ds.slice(1);
      const hDeg = (d.getHours() % 12) * 30 + d.getMinutes() * 0.5 + d.getSeconds() * (0.5 / 60);
      const mDeg = d.getMinutes() * 6 + d.getSeconds() * 0.1;
      const sDeg = d.getSeconds() * 6 + d.getMilliseconds() * 0.006;
      hourHand?.setAttribute('transform', `rotate(${hDeg} 100 100)`);
      minHand?.setAttribute('transform', `rotate(${mDeg} 100 100)`);
      secHand?.setAttribute('transform', `rotate(${sDeg} 100 100)`);
    };
    tick();
    clockTimer = window.setInterval(tick, 200);
  }

  function renderTimer(): void {
    const radius = 96;
    const circ = 2 * Math.PI * radius;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 220 220');
    svg.setAttribute('class', 'timer-svg');
    svg.setAttribute('aria-hidden', 'true');
    const track = document.createElementNS(NS, 'circle');
    track.setAttribute('cx', '110');
    track.setAttribute('cy', '110');
    track.setAttribute('r', String(radius));
    track.setAttribute('class', 'timer-track');
    svg.appendChild(track);
    const prog = document.createElementNS(NS, 'circle');
    prog.setAttribute('cx', '110');
    prog.setAttribute('cy', '110');
    prog.setAttribute('r', String(radius));
    prog.setAttribute('class', 'timer-prog');
    prog.style.strokeDasharray = String(circ);
    svg.appendChild(prog);

    const shown = timerRunning ? Math.max(0, timerEnd - Date.now()) : timerRemaining;
    const timeEl = h('div', { class: 'timer-time' }, fmtTimer(shown));
    const ring = h('div', { class: 'timer-ring' }, svg, timeEl);
    timerUi = { timeEl, prog, circ, wrap: ring };
    const frac = timerTotal > 0 ? Math.max(0, Math.min(1, shown / timerTotal)) : 0;
    prog.style.strokeDashoffset = String(circ * (1 - frac));

    const wrap = h('div', { class: 'timer-wrap' }, ring);
    if (timerFinished) wrap.appendChild(h('p', { class: 'timer-note done' }, 'Tempo scaduto.'));
    else if (timerRunning) wrap.appendChild(h('p', { class: 'timer-note' }, 'Il timer sta scorrendo.'));
    else if (timerRemaining < timerTotal && timerRemaining > 0) {
      wrap.appendChild(h('p', { class: 'timer-note' }, 'In pausa.'));
    }

    const controls = h('div', { class: 'timer-controls' });
    if (timerRunning) {
      controls.appendChild(
        h(
          'button',
          { class: 'btn', type: 'button', onclick: () => pauseTimer() },
          h('span', { html: icon('pause', 16) }),
          'Pausa',
        ),
      );
      controls.appendChild(
        h(
          'button',
          { class: 'btn', type: 'button', onclick: () => resetTimer() },
          h('span', { html: icon('reset', 16) }),
          'Azzera',
        ),
      );
    } else if (timerRemaining > 0 && timerRemaining < timerTotal) {
      controls.appendChild(
        h(
          'button',
          { class: 'btn primary', type: 'button', onclick: () => startTimer() },
          h('span', { html: icon('play', 16) }),
          'Riprendi',
        ),
      );
      controls.appendChild(
        h(
          'button',
          { class: 'btn', type: 'button', onclick: () => resetTimer() },
          h('span', { html: icon('reset', 16) }),
          'Azzera',
        ),
      );
    } else {
      controls.appendChild(
        h(
          'button',
          {
            class: 'btn primary',
            type: 'button',
            disabled: timerRemaining <= 0,
            onclick: () => startTimer(),
          },
          h('span', { html: icon('play', 16) }),
          'Avvia',
        ),
      );
      controls.appendChild(
        h(
          'button',
          {
            class: 'btn',
            type: 'button',
            disabled: timerRemaining === timerTotal && timerRemaining > 0,
            onclick: () => resetTimer(),
          },
          h('span', { html: icon('reset', 16) }),
          'Azzera',
        ),
      );
    }
    wrap.appendChild(controls);

    const presets = h('div', { class: 'timer-presets', role: 'group', 'aria-label': 'Scelte rapide' });
    for (const min of [1, 5, 10, 25]) {
      presets.appendChild(
        h(
          'button',
          {
            class: `timer-preset${timerTotal === min * 60000 ? ' active' : ''}`,
            type: 'button',
            onclick: () => setPreset(min),
          },
          `${min} min`,
        ),
      );
    }
    const minInput = h('input', {
      class: 'input timer-num',
      type: 'number',
      min: '0',
      max: '180',
      value: String(Math.floor(timerTotal / 60000)),
      'aria-label': 'Minuti',
    });
    const secInput = h('input', {
      class: 'input timer-num',
      type: 'number',
      min: '0',
      max: '59',
      value: String(Math.floor((timerTotal % 60000) / 1000)),
      'aria-label': 'Secondi',
    });
    const custom = h(
      'div',
      { class: 'timer-custom' },
      h('label', { class: 'timer-custom-field' }, h('span', {}, 'Min'), minInput),
      h('label', { class: 'timer-custom-field' }, h('span', {}, 'Sec'), secInput),
      h(
        'button',
        {
          class: 'btn',
          type: 'button',
          onclick: () => {
            const m = Math.max(0, Math.min(180, Math.floor(Number(minInput.value) || 0)));
            const sc = Math.max(0, Math.min(59, Math.floor(Number(secInput.value) || 0)));
            const totalMs = (m * 60 + sc) * 1000;
            if (totalMs <= 0) return;
            stopTimerTicker();
            timerRunning = false;
            timerFinished = false;
            timerTotal = totalMs;
            timerRemaining = totalMs;
            renderTab();
          },
        },
        'Imposta',
      ),
    );

    body.append(
      wrap,
      h('div', { class: 'timer-extra' }, presets, custom),
    );
    if (timerRunning) updateTimerUi();
  }

  function renderCrono(): void {
    const timeEl = h('div', { class: 'sw-time' }, fmtStopwatch(swNow()));
    const controls = h('div', { class: 'sw-controls' });
    controls.append(
      h(
        'button',
        {
          class: 'btn',
          type: 'button',
          disabled: !swRunning,
          onclick: () => {
            if (!swRunning) return;
            swLaps.push(swNow());
            renderTab();
          },
        },
        'Giro',
      ),
      h(
        'button',
        {
          class: `btn ${swRunning ? '' : 'primary'}`,
          type: 'button',
          onclick: () => {
            if (swRunning) {
              swElapsed = swNow();
              swRunning = false;
            } else {
              swStart = Date.now();
              swRunning = true;
            }
            renderTab();
          },
        },
        h('span', { html: icon(swRunning ? 'pause' : 'play', 16) }),
        swRunning ? 'Pausa' : swElapsed > 0 ? 'Riprendi' : 'Avvia',
      ),
      h(
        'button',
        {
          class: 'btn',
          type: 'button',
          disabled: !swRunning && swElapsed === 0 && swLaps.length === 0,
          onclick: () => {
            swRunning = false;
            swElapsed = 0;
            swLaps = [];
            renderTab();
          },
        },
        h('span', { html: icon('reset', 16) }),
        'Azzera',
      ),
    );

    const lapsBox = h('div', { class: 'sw-laps', 'aria-label': 'Giri' });
    if (!swLaps.length) {
      lapsBox.appendChild(h('p', { class: 'sw-laps-empty' }, 'Premi “Giro” mentre il cronometro corre per segnare un tempo.'));
    } else {
      for (let i = swLaps.length - 1; i >= 0; i -= 1) {
        const total = swLaps[i]!;
        const prev = i > 0 ? swLaps[i - 1]! : 0;
        lapsBox.appendChild(
          h(
            'div',
            { class: 'sw-lap' },
            h('span', { class: 'sw-lap-n' }, `Giro ${i + 1}`),
            h('span', { class: 'sw-lap-part' }, fmtStopwatch(total - prev)),
            h('span', { class: 'sw-lap-total' }, fmtStopwatch(total)),
          ),
        );
      }
    }

    body.append(h('div', { class: 'sw-wrap' }, timeEl, controls, lapsBox));
    if (swRunning) swStartTicker();
  }

  renderTab();

  return {
    onReopen() {
      renderTab();
    },
    destroy() {
      clearViewTimers();
      stopTimerTicker();
    },
  };
}

export const clockApp: AppDefinition = {
  id: 'orologio',
  name: 'Orologio',
  description: 'Ora, timer e cronometro.',
  icon: 'orologio',
  size: { w: 560, h: 600 },
  min: { w: 400, h: 460 },
  mount: mountClock,
};
