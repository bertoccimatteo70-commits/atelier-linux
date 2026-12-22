import { kernel } from '../../kernel';
import { errorText } from '../../kernel/errors';
import type { Accent, Theme } from '../../kernel/types';
import { resolveWallpaper, WALLPAPER_OPTIONS, wallpaperSvg } from '../../system/wallpapers';
import { segmented, switchControl } from '../../ui/components';
import { h } from '../../ui/dom';
import { icon } from '../../ui/icons';
import type { SettingsView } from './shared';
import { readWallpaperFile, sliderRow } from './shared';

const ACCENTS: { id: Accent; label: string; light: string; dark: string }[] = [
  { id: 'ambra', label: 'Ambra', light: '#C05621', dark: '#E58B5B' },
  { id: 'salvia', label: 'Salvia', light: '#3F7A5A', dark: '#7DBB96' },
  { id: 'indaco', label: 'Indaco', light: '#4F5BB5', dark: '#9AA6F0' },
  { id: 'rosa', label: 'Rosa', light: '#B34A6B', dark: '#E08AA5' },
];

export function renderAspetto(v: SettingsView): void {
  const s = kernel.settings.get();
  const dark = document.documentElement.dataset.theme === 'scuro';
  const fileInput = h('input', {
    type: 'file',
    accept: 'image/*',
    class: 'set-file-input',
    'aria-hidden': 'true',
    tabindex: '-1',
  });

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
          onclick: () => void v.setSettings({ wallpaper: opt.id }),
        },
        h('span', { class: 'wall-prev', html: wallpaperSvg(resolveWallpaper(opt.id)) }),
        h('span', { class: 'wall-name' }, opt.label),
      ),
    );
  }
  if (s.wallpaperCustom) {
    const active = s.wallpaper === 'custom';
    wallGrid.appendChild(
      h(
        'button',
        {
          class: `wall-card${active ? ' active' : ''}`,
          type: 'button',
          'aria-pressed': String(active),
          'aria-label': 'Sfondo personalizzato',
          onclick: () => void v.setSettings({ wallpaper: 'custom' }),
        },
        h('span', {
          class: 'wall-prev wall-prev-custom',
          style: { backgroundImage: `url("${s.wallpaperCustom}")` },
        }),
        h('span', { class: 'wall-name' }, 'Tua immagine'),
      ),
    );
  }
  wallGrid.appendChild(
    h(
      'button',
      {
        class: 'wall-card wall-upload',
        type: 'button',
        'aria-label': 'Carica uno sfondo personalizzato',
        onclick: () => fileInput.click(),
      },
      h(
        'span',
        { class: 'wall-prev wall-prev-upload' },
        h('span', { class: 'wall-upload-ic', html: icon('image', 24) }),
      ),
      h('span', { class: 'wall-name' }, 'Carica immagine'),
    ),
  );

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    void readWallpaperFile(file)
      .then((dataUrl) =>
        v.setSettings({ wallpaper: 'custom', wallpaperCustom: dataUrl }).then(() => dataUrl),
      )
      .then((dataUrl) => {
        const now = kernel.settings.get();
        if (now.wallpaper === 'custom' && now.wallpaperCustom === dataUrl) {
          v.notify('Sfondo impostato', 'La tua immagine è attiva. La salvo anche nel backup.', 'success');
        }
      })
      .catch((error: unknown) => {
        v.notify('Sfondo non caricato', errorText(error), 'error');
      });
  });

  const removeWall = s.wallpaperCustom
    ? h(
        'button',
        {
          class: 'btn ghost set-small-btn',
          type: 'button',
          onclick: () => void v.setSettings({ wallpaper: 'auto', wallpaperCustom: '' }),
        },
        h('span', { html: icon('trash', 15) }),
        'Rimuovi la tua immagine',
      )
    : null;

  const themeCtl = segmented<Theme>(
    [
      { value: 'chiaro', label: 'Chiaro' },
      { value: 'scuro', label: 'Scuro' },
      { value: 'automatico', label: 'Automatico' },
    ],
    s.theme,
    (value) => void v.setSettings({ theme: value }),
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
          onclick: () => void v.setSettings({ accent: acc.id }),
        },
        h('span', { class: 'accent-dot', style: { background: dark ? acc.dark : acc.light } }),
        h('span', { class: 'accent-name' }, acc.label),
      ),
    );
  }

  const colorInput = h('input', {
    class: 'set-color',
    type: 'color',
    value: s.accentColor,
    'aria-label': 'Colore personalizzato',
    title: 'Scegli un colore',
  });
  colorInput.addEventListener('input', () => {
    void v.updateLive({ accent: 'personalizzato', accentColor: colorInput.value.toUpperCase() });
  });
  colorInput.addEventListener('change', () => {
    void v.setSettings({ accent: 'personalizzato', accentColor: colorInput.value.toUpperCase() });
  });
  accentRow.append(
    h(
      'button',
      {
        class: `accent-swatch accent-custom${s.accent === 'personalizzato' ? ' active' : ''}`,
        type: 'button',
        'aria-pressed': String(s.accent === 'personalizzato'),
        onclick: () => void v.setSettings({ accent: 'personalizzato' }),
      },
      h('span', { class: 'accent-dot', style: { background: s.accentColor } }),
      h('span', { class: 'accent-name' }, 'Tuo colore'),
    ),
    colorInput,
  );

  const glassOn = s.glass && !s.performance;
  const glassCtl = h(
    'div',
    { class: 'set-stack' },
    h(
      'div',
      { class: 'set-inline' },
      h(
        'div',
        { class: 'set-inline-main' },
        h('div', { class: 'set-card-title' }, 'Effetti vetro'),
        h(
          'div',
          { class: 'set-card-text' },
          'Superfici trasparenti con sfocatura, riflessi e bordi luminosi. Spegnili per un aspetto più sobrio.',
        ),
      ),
      switchControl(s.glass, 'Effetti vetro', (value) => void v.setSettings({ glass: value })),
    ),
    sliderRow({
      label: 'Sfocatura (blur)',
      value: s.blur,
      min: 0,
      max: 40,
      step: 1,
      format: (n) => `${n} px`,
      disabled: !glassOn,
      hint: 'Più alta = vetro più morbido. 22 px è il valore consigliato.',
      onInput: (n) => void v.updateLive({ blur: n }),
      onCommit: () => v.render(),
    }),
    sliderRow({
      label: 'Trasparenza',
      value: s.transparency,
      min: 0,
      max: 100,
      step: 1,
      format: (n) => `${n}%`,
      disabled: !glassOn,
      hint: '0% superfici piene, 100% vetro molto trasparente. Su schermi luminosi meglio stare sotto il 50%.',
      onInput: (n) => void v.updateLive({ transparency: n }),
      onCommit: () => v.render(),
    }),
    h(
      'div',
      { class: 'set-inline' },
      h(
        'div',
        { class: 'set-inline-main' },
        h('div', { class: 'set-card-title' }, 'Animazioni'),
        h('div', { class: 'set-card-text' }, 'Movimento di finestre, menu e dock.'),
      ),
      switchControl(s.animations, 'Animazioni', (value) => void v.setSettings({ animations: value })),
    ),
    h(
      'div',
      { class: 'set-inline' },
      h(
        'div',
        { class: 'set-inline-main' },
        h('div', { class: 'set-card-title' }, 'Modalità prestazioni'),
        h(
          'div',
          { class: 'set-card-text' },
          'Spegne blur, ombre pesanti e animazioni. Consigliata su tablet e dispositivi meno potenti.',
        ),
      ),
      switchControl(s.performance, 'Modalità prestazioni', (value) =>
        void v.setSettings({ performance: value }),
      ),
    ),
  );

  const iconSizeCtl = segmented(
    [
      { value: 'piccola', label: 'Piccola' },
      { value: 'media', label: 'Media' },
      { value: 'grande', label: 'Grande' },
    ] as const,
    s.iconSize,
    (value) => void v.setSettings({ iconSize: value }),
    'Dimensione icone',
  );
  const uiScaleCtl = segmented(
    [
      { value: 'compatta', label: 'Compatta' },
      { value: 'normale', label: 'Normale' },
      { value: 'grande', label: 'Grande' },
    ] as const,
    s.uiScale,
    (value) => void v.setSettings({ uiScale: value }),
    'Dimensione interfaccia',
  );

  v.main.append(
    v.head('Aspetto', 'Tema, colori, sfondi e il vetro Liquid Glass. Ogni scelta si vede subito.'),
    h(
      'div',
      { class: 'set-cards' },
      v.card('Sfondo', 'Automatico sceglie in base all’ora del giorno. Puoi anche usare una tua foto.', h('div', { class: 'set-wall-wrap' }, wallGrid, removeWall, fileInput), true),
      v.card('Tema', 'Chiaro, scuro o automatico (segue il tema del dispositivo).', themeCtl),
      v.card('Colore d’accento', 'Pulsanti, linee attive e riflessi. Scegli un preset o il tuo colore.', accentRow, true),
      v.card('Liquid Glass', 'Regola gli effetti o disattivali del tutto.', glassCtl, true),
      v.card(
        'Dimensioni',
        'Icone di scrivania, Start e dock; dimensione di testi e controlli dell’interfaccia.',
        h('div', { class: 'set-seg-stack' }, iconSizeCtl, uiScaleCtl),
        true,
      ),
    ),
  );
}

export function renderScrivania(v: SettingsView): void {
  const s = kernel.settings.get();

  const iconsCtl = switchControl(s.desktopIcons, 'Icone sulla scrivania', (value) =>
    void v.setSettings({ desktopIcons: value }),
  );
  const dockSizeCtl = segmented(
    [
      { value: 'piccola', label: 'Piccola' },
      { value: 'media', label: 'Media' },
      { value: 'grande', label: 'Grande' },
    ] as const,
    s.dockSize,
    (value) => void v.setSettings({ dockSize: value }),
    'Dimensione dock',
  );
  const labelsCtl = switchControl(s.dockLabels, 'Nomi delle app aperte', (value) =>
    void v.setSettings({ dockLabels: value }),
  );

  v.main.append(
    v.head('Scrivania e dock', 'Personalizza la scrivania e la barra delle applicazioni.'),
    h(
      'div',
      { class: 'set-cards' },
      v.card(
        'Icone sulla scrivania',
        'Mostra sulla scrivania tutte le app attive, comprese quelle installate dal Negozio. Doppio clic per aprire; tieni premuto o clic destro per il menu.',
        iconsCtl,
      ),
      v.card(
        'Dimensione del dock',
        'Grandezza delle icone e della barra in basso, su desktop e su tablet.',
        dockSizeCtl,
      ),
      v.card(
        'Nomi nella barra',
        'Accanto all’icona delle finestre aperte mostra il titolo. Spegnilo per una barra più compatta.',
        labelsCtl,
      ),
      v.card(
        'Anteprima',
        'La barra in basso mostra le finestre aperte; il dock del tablet mostra tutte le app attive.',
        h(
          'div',
          { class: 'set-preview-bar', 'aria-hidden': 'true' },
          h('span', { class: 'set-preview-pill', html: icon('start', 18) }),
          'Cerca',
          h('span', { class: 'set-preview-sep' }),
          h('span', { class: 'set-preview-app', html: icon('folder', 16) }),
          h('span', { class: 'set-preview-app active', html: icon('note', 16) }),
          h('span', { class: 'set-preview-sep' }),
          h('span', { class: 'set-preview-clock' }, '10:24'),
        ),
        true,
      ),
    ),
  );
}
