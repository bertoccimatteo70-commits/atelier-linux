import { kernel } from '../../kernel';
import { errorText } from '../../kernel/errors';
import type { Accent, Settings, Theme, UiMode } from '../../kernel/types';
import { formatUptime } from '../../system/format';
import type { AppContext, AppDefinition, AppInstance, OpenArgs } from '../../system/types';
import { resolveWallpaper, WALLPAPER_OPTIONS, wallpaperSvg } from '../../system/wallpapers';
import { confirmDialog, segmented, switchControl } from '../../ui/components';
import { clear, h } from '../../ui/dom';
import { icon, type IconName } from '../../ui/icons';

const SECTIONS: { id: string; label: string; ic: IconName }[] = [
  { id: 'aspetto', label: 'Aspetto', ic: 'aspetto' },
  { id: 'sistema', label: 'Sistema', ic: 'sistema' },
  { id: 'dati', label: 'Dati', ic: 'dati' },
  { id: 'informazioni', label: 'Informazioni', ic: 'info' },
];

const ACCENTS: { id: Accent; label: string; color: string }[] = [
  { id: 'ambra', label: 'Ambra', color: '#C05621' },
  { id: 'salvia', label: 'Salvia', color: '#3F7A5A' },
  { id: 'indaco', label: 'Indaco', color: '#4F5BB5' },
  { id: 'rosa', label: 'Rosa', color: '#B34A6B' },
];

function isBackupLike(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  const o = data as Record<string, unknown>;
  return (
    o['format'] === 'atelier-backup' &&
    o['version'] === 1 &&
    Array.isArray(o['fs']) &&
    !!o['kv'] &&
    typeof o['kv'] === 'object'
  );
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function mountSettings(ctx: AppContext, args?: OpenArgs): AppInstance {
  const root = h('div', { class: 'app settings-app' });
  ctx.win.body.appendChild(root);

  const nav = h('aside', { class: 'set-nav', 'aria-label': 'Sezioni delle impostazioni' });
  nav.appendChild(h('div', { class: 'set-nav-title' }, 'Impostazioni'));
  const navBtns = new Map<string, HTMLButtonElement>();
  for (const sec of SECTIONS) {
    const btn = h(
      'button',
      {
        class: 'set-nav-btn',
        type: 'button',
        dataset: { view: sec.id },
        onclick: () => render(sec.id),
      },
      h('span', { class: 'set-nav-ic', html: icon(sec.ic, 18) }),
      h('span', {}, sec.label),
    );
    navBtns.set(sec.id, btn);
    nav.appendChild(btn);
  }
  const main = h('section', { class: 'set-main' });
  root.append(nav, main);

  let currentView = 'aspetto';

  function render(view: string): void {
    const sec = SECTIONS.find((s) => s.id === view) ?? SECTIONS[0]!;
    currentView = sec.id;
    for (const [id, btn] of navBtns) {
      btn.classList.toggle('active', id === sec.id);
      btn.setAttribute('aria-current', id === sec.id ? 'page' : 'false');
    }
    clear(main);
    main.scrollTop = 0;
    if (sec.id === 'aspetto') renderAspetto();
    else if (sec.id === 'sistema') renderSistema();
    else if (sec.id === 'dati') renderDati();
    else renderInfo();
  }

  function head(title: string, sub?: string): HTMLElement {
    return h(
      'header',
      { class: 'set-head' },
      h('h1', { class: 'set-title' }, title),
      sub ? h('p', { class: 'set-sub' }, sub) : null,
    );
  }

  function card(title: string, text: string | null, control?: Node | null, stack = false): HTMLElement {
    return h(
      'div',
      { class: `set-card${stack ? ' stack' : ''}` },
      h(
        'div',
        { class: 'set-card-main' },
        h('div', { class: 'set-card-title' }, title),
        text ? h('div', { class: 'set-card-text' }, text) : null,
      ),
      control ? h('div', { class: 'set-card-ctl' }, control) : null,
    );
  }

  async function setSettings(patch: Partial<Settings>): Promise<void> {
    await kernel.settings.update(patch);
    render(currentView);
  }

  async function renderAspetto(): Promise<void> {
    const s = kernel.settings.get();
    const wallGrid = h('div', { class: 'set-walls' });
    for (const opt of WALLPAPER_OPTIONS) {
      const active = s.wallpaper === opt.id;
      wallGrid.appendChild(
        h(
          'button',
          {
            class: `wall-card${active ? ' active' : ''}`,
            type: 'button',
            'aria-pressed': String(active),
            'aria-label': `Sfondo ${opt.label}`,
            onclick: () => void setSettings({ wallpaper: opt.id }),
          },
          h('span', { class: 'wall-prev', html: wallpaperSvg(resolveWallpaper(opt.id)) }),
          h('span', { class: 'wall-name' }, opt.label),
        ),
      );
    }

    const themeCtl = segmented<Theme>(
      [
        { value: 'chiaro', label: 'Chiaro' },
        { value: 'scuro', label: 'Scuro' },
      ],
      s.theme,
      (value) => void setSettings({ theme: value }),
      'Tema',
    );

    const accentRow = h('div', { class: 'set-accents', role: 'group', 'aria-label': 'Colore d’accento' });
    for (const acc of ACCENTS) {
      const active = s.accent === acc.id;
      accentRow.appendChild(
        h(
          'button',
          {
            class: `accent-swatch${active ? ' active' : ''}`,
            type: 'button',
            'aria-pressed': String(active),
            'aria-label': `Accento ${acc.label}`,
            title: acc.label,
            onclick: () => void setSettings({ accent: acc.id }),
          },
          h('span', { class: 'accent-dot', style: { background: acc.color } }),
          h('span', { class: 'accent-name' }, acc.label),
        ),
      );
    }

    main.append(
      head('Aspetto', 'Sfondo, tema e colore d’accento. Ogni scelta si vede subito.'),
      h('div', { class: 'set-cards' },
        card('Sfondo', 'Automatico sceglie in base all’ora del giorno.', wallGrid, true),
        card('Tema', 'Chiaro per il giorno, scuro per la sera.', themeCtl),
        card('Colore d’accento', 'Pulsanti, linee attive e riflessi.', accentRow, true),
      ),
    );
  }

  function renderSistema(): void {
    const s = kernel.settings.get();
    const nameInput = h('input', {
      class: 'input set-name',
      type: 'text',
      value: s.username,
      maxlength: '20',
      'aria-label': 'Nome utente',
      autocomplete: 'off',
      spellcheck: false,
    });
    nameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') nameInput.blur();
    });
    nameInput.addEventListener('change', () => {
      const value = nameInput.value.trim();
      if (/^[a-zA-Z0-9._-]{1,20}$/.test(value)) {
        void setSettings({ username: value });
      } else {
        ctx.notify({
          title: 'Nome non valido',
          body: 'Usa da 1 a 20 caratteri tra lettere, numeri, punto, trattino e trattino basso.',
          tone: 'error',
          icon: 'warning',
        });
        nameInput.value = kernel.settings.get().username;
      }
    });

    const soundsCtl = switchControl(s.sounds, 'Suoni di sistema', (value) => {
      void setSettings({ sounds: value });
    });

    const tabletNow =
      document.documentElement.classList.contains('mode-tablet') ||
      document.getElementById('shell')?.classList.contains('mode-tablet');
    const modeCtl = segmented<UiMode>(
      [
        { value: 'auto', label: 'Automatica' },
        { value: 'desktop', label: 'Desktop' },
        { value: 'tablet', label: 'Tablet' },
      ],
      s.mode,
      (value) => void setSettings({ mode: value }),
      'Modalità',
    );

    main.append(
      head('Sistema', 'Nome, suoni e modo di usare il sistema.'),
      h('div', { class: 'set-cards' },
        card('Nome utente', 'Compare nel terminale, nel menu di avvio e nella schermata iniziale.', nameInput),
        card('Suoni di sistema', 'Un suono breve per gli avvisi. La sveglia del timer suona comunque.', soundsCtl),
        card(
          'Modalità',
          `Automatica sceglie da sola. In uso ora: ${tabletNow ? 'Tablet' : 'Desktop'}.`,
          modeCtl,
        ),
      ),
    );
  }

  async function doExport(): Promise<void> {
    try {
      const data = await kernel.exportAll();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const now = new Date();
      const name = `atelier-linux-copia-${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}.json`;
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2500);
      ctx.notify({
        title: 'Copia esportata',
        body: `Scaricato ${name}.`,
        tone: 'success',
        icon: 'download',
      });
    } catch (error) {
      ctx.notify({
        title: 'Esportazione non riuscita',
        body: errorText(error),
        tone: 'error',
        icon: 'warning',
      });
    }
  }

  async function doImport(file: File): Promise<void> {
    try {
      if (file.size > 10 * 1024 * 1024) {
        ctx.notify({
          title: 'File troppo grande',
          body: 'Una copia di Atelier Linux pesa molto meno di 10 MB.',
          tone: 'error',
          icon: 'warning',
        });
        return;
      }
      const text = await file.text();
      let data: unknown;
      try {
        data = JSON.parse(text);
      } catch {
        ctx.notify({
          title: 'Copia non valida',
          body: 'Il file non è una copia di Atelier Linux.',
          tone: 'error',
          icon: 'warning',
        });
        return;
      }
      if (!isBackupLike(data)) {
        ctx.notify({
          title: 'Copia non valida',
          body: 'Il file non è una copia di Atelier Linux.',
          tone: 'error',
          icon: 'warning',
        });
        return;
      }
      const ok = await confirmDialog({
        title: 'Importare la copia?',
        body: 'Tutti i file, le note e le impostazioni attuali saranno sostituiti con quelli della copia. Il sistema si riavvierà.',
        confirmLabel: 'Importa',
        danger: true,
      });
      if (!ok) return;
      await kernel.importAll(data);
      ctx.notify({
        title: 'Copia importata',
        body: 'Il sistema si riavvia…',
        tone: 'success',
        icon: 'check',
        timeout: 1500,
      });
      window.setTimeout(() => location.reload(), 700);
    } catch (error) {
      ctx.notify({
        title: 'Importazione non riuscita',
        body: errorText(error),
        tone: 'error',
        icon: 'warning',
      });
    }
  }

  async function doReset(): Promise<void> {
    const ok = await confirmDialog({
      title: 'Cancellare tutto?',
      body: 'File, note e impostazioni torneranno come all’inizio. L’operazione non si può annullare. Il sistema si riavvierà.',
      confirmLabel: 'Cancella tutto',
      danger: true,
    });
    if (!ok) return;
    try {
      await kernel.resetAll();
      ctx.notify({
        title: 'Sistema ripristinato',
        body: 'Il sistema si riavvia…',
        tone: 'success',
        icon: 'check',
        timeout: 1500,
      });
      window.setTimeout(() => location.reload(), 700);
    } catch (error) {
      ctx.notify({
        title: 'Ripristino non riuscito',
        body: errorText(error),
        tone: 'error',
        icon: 'warning',
      });
    }
  }

  function renderDati(): void {
    const fileInput = h('input', {
      type: 'file',
      accept: 'application/json,.json',
      class: 'set-file-input',
      'aria-hidden': 'true',
      tabindex: '-1',
    });
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (file) void doImport(file);
    });

    const exportBtn = h(
      'button',
      { class: 'btn primary', type: 'button', onclick: () => void doExport() },
      h('span', { html: icon('download', 16) }),
      'Esporta copia',
    );
    const importBtn = h(
      'button',
      { class: 'btn', type: 'button', onclick: () => fileInput.click() },
      h('span', { html: icon('upload', 16) }),
      'Scegli file…',
    );
    const resetBtn = h(
      'button',
      { class: 'btn danger', type: 'button', onclick: () => void doReset() },
      h('span', { html: icon('trash', 16) }),
      'Cancella tutto',
    );

    main.append(
      head('Dati', 'I dati restano in questo browser. Le copie sono il modo per portarli con te.'),
      h('div', { class: 'set-cards' },
        card(
          'Esporta copia',
          'Scarica un file con tutti i file, le note, le impostazioni e i record.',
          exportBtn,
        ),
        card(
          'Importa copia',
          'Sostituisce i dati attuali con quelli di una copia esportata prima.',
          h('div', { class: 'set-btn-row' }, importBtn, fileInput),
        ),
        card(
          'Cancella tutto',
          'Riporta il sistema ai dati di partenza: benvenuto, guida e impostazioni predefinite.',
          resetBtn,
        ),
      ),
      h('p', { class: 'set-foot-note' }, 'Niente esce da questo browser. Nessun server, nessun account.'),
    );
  }

  function renderInfo(): void {
    const about = kernel.system.about();
    const s = kernel.settings.get();
    const rows: [string, string][] = [
      ['Nome', about.name],
      ['Versione', about.version],
      ['Kernel', about.kernel],
      ['Rilascio', about.release],
      ['Utente', s.username],
      ['Tempo di attività', formatUptime(kernel.system.uptime())],
      ['Processi attivi', String(kernel.proc.list().length)],
      ['Spazio usato', '—'],
    ];
    const table = h('div', { class: 'set-about-rows' });
    let storageValue: HTMLElement | null = null;
    for (const [label, value] of rows) {
      const valEl = h('span', { class: 'set-about-value' }, value);
      if (label === 'Spazio usato') storageValue = valEl;
      table.appendChild(
        h(
          'div',
          { class: 'set-about-row' },
          h('span', { class: 'set-about-label' }, label),
          valEl,
        ),
      );
    }
    if (storageValue && navigator.storage?.estimate) {
      void navigator.storage
        .estimate()
        .then((est) => {
          if (!storageValue || est.usage === undefined) return;
          const mb = (n: number): string => (n / (1024 * 1024)).toFixed(1);
          storageValue.textContent = est.quota
            ? `${mb(est.usage)} MB di ${mb(est.quota)} MB`
            : `${mb(est.usage)} MB`;
        })
        .catch(() => undefined);
    }
    main.append(
      head('Informazioni'),
      h(
        'div',
        { class: 'set-about' },
        h('div', { class: 'set-about-mark', html: '<svg width="64" height="64" viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="14" fill="var(--accent)"/><g fill="none" stroke="var(--accent-contrast)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13 30c6-11 16-11 22 0"/><path d="M16 30h16"/><circle cx="24" cy="18" r="3.4"/></g></svg>' }),
        h('h2', { class: 'set-about-name' }, `${about.name} ${about.version}`),
        h('p', { class: 'set-about-tag' }, `Una distro fatta a mano che vive nel browser.`),
      ),
      h('div', { class: 'set-cards' }, h('div', { class: 'set-card stack' }, table)),
      h(
        'p',
        { class: 'set-foot-note' },
        'I file e le impostazioni restano salvati in questo browser. Fai una copia da Dati per non perderli.',
      ),
    );
  }

  render(args?.view ?? 'aspetto');

  return {
    onReopen(nextArgs?: OpenArgs) {
      if (nextArgs?.view) render(nextArgs.view);
    },
  };
}

export const settingsApp: AppDefinition = {
  id: 'impostazioni',
  name: 'Impostazioni',
  description: 'Aspetto, sistema, dati e informazioni.',
  icon: 'impostazioni',
  size: { w: 880, h: 600 },
  min: { w: 560, h: 420 },
  mount: mountSettings,
};
