import { kernel } from '../kernel';
import { h } from '../ui/dom';
import { icon } from '../ui/icons';

const GUIDE_KEY = 'sistema:guida-vista';

export async function initOnboarding(): Promise<void> {
  let seen = false;
  try {
    seen = await kernel.kv.get<boolean>(GUIDE_KEY, false);
  } catch {
    seen = false;
  }
  if (seen) return;
  const about = kernel.system.about();
  const host = document.getElementById('overlays') ?? document.body;
  const close = (): void => {
    wrap.remove();
    void kernel.kv.set(GUIDE_KEY, true).catch(() => undefined);
  };
  const steps: [string, string][] = [
    [
      'Installa le tue app',
      'Apri il Negozio: scegli app web e PWA. Compaiono in Start, nella ricerca e sulla scrivania.',
    ],
    ['Scegli il tuo vetro', 'In Impostazioni › Aspetto regoli tema, sfondi, trasparenza, blur e dimensione delle icone.'],
    ['Crea una nota', 'Note salva tutto nel browser, anche senza rete.'],
    ['Salva una copia', 'Da Impostazioni › Backup esporta la copia di sicurezza o crea un punto di ripristino.'],
  ];
  const list = h('div', { class: 'guide-steps' });
  steps.forEach(([title, text], i) => {
    list.appendChild(
      h(
        'div',
        { class: 'guide-step' },
        h('span', { class: 'guide-num' }, String(i + 1)),
        h('span', { class: 'guide-step-main' }, h('strong', {}, title), h('span', {}, text)),
      ),
    );
  });
  const startBtn = h(
    'button',
    { class: 'btn primary', type: 'button', onclick: close },
    'Inizia',
  );
  const box = h(
    'div',
    { class: 'dialog guide-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Benvenuto' },
    h('div', { class: 'guide-mark', html: icon('spark', 26) }),
    h('h2', { class: 'dialog-title' }, `Benvenuto in ${about.name} ${about.version}`),
    h('p', { class: 'dialog-text guide-lead' }, 'Quattro passi per partire. Il resto lo impari strada facendo.'),
    list,
    h('div', { class: 'dialog-actions' }, startBtn),
  );
  const wrap = h('div', { class: 'dialog-wrap' }, box);
  host.appendChild(wrap);
  startBtn.focus();
}
