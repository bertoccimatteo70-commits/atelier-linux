let ctx: AudioContext | null = null;

function ensureContext(): AudioContext | null {
  if (ctx) return ctx;
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

export function initSound(): void {
  const unlock = (): void => {
    const c = ensureContext();
    if (c && c.state === 'suspended') void c.resume().catch(() => undefined);
  };
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  window.addEventListener('keydown', unlock, { capture: true });
}

function tone(
  freq: number,
  start: number,
  duration: number,
  gainValue: number,
  type: OscillatorType = 'sine',
): void {
  const c = ctx;
  if (!c) return;
  try {
    const t0 = c.currentTime + start;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainValue, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  } catch {
    /* audio non disponibile */
  }
}

export function playNotify(): void {
  tone(660, 0, 0.14, 0.05);
  tone(880, 0.1, 0.16, 0.04);
}

export function playAlarm(): void {
  for (let i = 0; i < 3; i += 1) {
    tone(880, i * 0.28, 0.14, 0.08, 'triangle');
    tone(1175, i * 0.28 + 0.13, 0.16, 0.06, 'triangle');
  }
}

export function playTick(): void {
  tone(520, 0, 0.05, 0.03);
}
