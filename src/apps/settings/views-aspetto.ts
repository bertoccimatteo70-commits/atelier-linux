import { kernel } from '../../kernel';
import { errorText } from '../../kernel/errors';
import type {
  Accent,
  Corners,
  CursorStyle,
  GlassTint,
  IconStyle,
  InactiveWindows,
  MotionLevel,
  SplashLogo,
  Theme,
  WallpaperMotion,
  WindowShadow,
} from '../../kernel/types';
import { previewSplash } from '../../system/theme';
import { resolveWallpaper, WALLPAPER_OPTIONS, wallpaperSvg } from '../../system/wallpapers';
import { segmented, switchControl } from '../../ui/components';
import { h } from '../../ui/dom';
import { appIcon, icon } from '../../ui/icons';
import type { SettingsView } from './shared';
import { readWallpaperFile, sliderRow } from './shared';

const ACCENTS: { id: Accent; label: string; light: string; dark: string }[] = [
  { id: 'ambra', label: 'Ambra', light: '#C05621', dark: '#E58B5B' },
  { id: 'salvia', label: 'Salvia', light: '#3F7A5A', dark: '#7DBB96' },
  { id: 'indaco', label: 'Indaco', light: '#4F5BB5', dark: '#9AA6F0' },
  { id: 'rosa', label: 'Rosa', light: '#B34A6B', dark: '#E08AA5' },
];

function inlineToggle(title: string, text: string, checked: boolean, label: string, onChange: (on: boolean) => void): HTMLElement {
  return h(
    'div',
    { class: 'set-inline' },
    h(
      'div',
      { class: 'set-inline-main' },
      h('div', { class: 'set-card-title' }, title),
      h('div', { class: 'set-card-text' }, text),
    ),
    switchControl(checked, label, onChange),
  );
}

function livePreview(): HTMLElement {
  return h(
    'div',
    { class: 'set-live-preview', 'aria-hidden': 'true' },
    h(
      'div',
      { class: 'set-live-desk-icon' },
      h('span', { html: appIcon('note', 42) }),
      'Note',
    ),
    h(
      'div',
      { class: 'set-live-win' },
      h(
        'div',
        { class: 'set-live-win-bar' },
        h('span', { html: appIcon('impostazioni', 19) }),
        h('span', { class: 'set-live-win-title' }, 'Anteprima dal vivo'),
        h('span', { class: 'set-live-win-dots' }, h('span', {}), h('span', {}), h('span', {})),
      ),
      h(
        'div',
        { class: 'set-live-win-body' },
        h('span', { class: 'set-live-line accent' }),
        h('span', { class: 'set-live-line' }),
        h('span', { class: 'set-live-line short' }),
        h('span', { class: 'set-live-line' }),
      ),
    ),
    h(
      'div',
      { class: 'set-live-dock' },
      h('span', { html: appIcon('file', 26) }),
      h('span', { html: appIcon('note', 26) }),
      h('span', { html: appIcon('negozio', 26) }),
    ),
  );
}

export function renderAspetto(v: SettingsView): void {
  const s = kernel.settings.get();
  const dark = document.documentElement.dataset.theme === 'scuro';
  const glassOn = s.glass && !s.performance && !s.highContrast;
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
        h('span', {
          class: 'wall-prev',
          html: wallpaperSvg(resolveWallpaper(opt.id), dark && s.wallpaperThemeColors),
        }),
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

  /* Sfondo animato e colori legati al tema */
  const wallpaperMotionCtl = segmented<WallpaperMotion>(
    [
      { value: 'fermo', label: 'Fermo' },
      { value: 'lento', label: 'Lento' },
    ],
    s.wallpaperMotion,
    (value) => void v.setSettings({ wallpaperMotion: value }),
    'Movimento dello sfondo',
  );
  const wallpaperThemeCtl = inlineToggle(
    'Colori dello sfondo legati al tema',
    'Ogni sfondo ha una versione chiara e una scura: sceglie da solo quella giusta.',
    s.wallpaperThemeColors,
    'Colori dello sfondo legati al tema',
    (on) => void v.setSettings({ wallpaperThemeColors: on }),
  );

  /* Tema, notte e contrasto */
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
  const hourOptions = (selected: number): HTMLOptionElement[] =>
    Array.from({ length: 24 }, (_, i) =>
      h('option', { value: String(i), selected: i === selected }, `${String(i).padStart(2, '0')}:00`),
    );
  const nightStartSel = h('select', { class: 'input set-select', 'aria-label': 'Inizio modalità notte' }, hourOptions(s.nightStart));
  nightStartSel.addEventListener('change', () => {
    void v.setSettings({ nightStart: Number(nightStartSel.value) });
  });
  const nightEndSel = h('select', { class: 'input set-select', 'aria-label': 'Fine modalità notte' }, hourOptions(s.nightEnd));
  nightEndSel.addEventListener('change', () => {
    void v.setSettings({ nightEnd: Number(nightEndSel.value) });
  });
  const nightCtl = h(
    'div',
    { class: 'set-stack' },
    inlineToggle(
      'Modalità notte automatica',
      `Tema scuro da solo nella fascia oraria scelta (ora ${String(s.nightStart).padStart(2, '0')}:00–${String(s.nightEnd).padStart(2, '0')}:00).`,
      s.nightAuto,
      'Modalità notte automatica',
      (on) => void v.setSettings({ nightAuto: on }),
    ),
    h('div', { class: 'set-hours' }, 'Dalle', nightStartSel, 'alle', nightEndSel),
    inlineToggle(
      'Sfondo ad alto contrasto',
      'Testi più netti, bordi spessi e niente trasparenze. Utile se vedi poco.',
      s.highContrast,
      'Sfondo ad alto contrasto',
      (on) => void v.setSettings({ highContrast: on }),
    ),
  );

  /* Accento */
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

  /* Liquid Glass */
  const glassTintCtl = segmented<GlassTint>(
    [
      { value: 'neutro', label: 'Neutro' },
      { value: 'caldo', label: 'Caldo' },
      { value: 'freddo', label: 'Freddo' },
    ],
    s.glassTint,
    (value) => void v.setSettings({ glassTint: value }),
    'Tinta del vetro',
  );
  const glassCtl = h(
    'div',
    { class: 'set-stack' },
    inlineToggle(
      'Effetti vetro',
      'Superfici trasparenti con sfocatura, riflessi e bordi luminosi. Spegnili per un aspetto più sobrio.',
      s.glass,
      'Effetti vetro',
      (value) => void v.setSettings({ glass: value }),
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
    sliderRow({
      label: 'Intensità del riflesso',
      value: s.glassReflect,
      min: 0,
      max: 100,
      step: 1,
      format: (n) => `${n}%`,
      disabled: !glassOn,
      hint: 'Forza del bordo luminoso e del riflesso sulle superfici.',
      onInput: (n) => void v.updateLive({ glassReflect: n }),
      onCommit: () => v.render(),
    }),
    h(
      'div',
      { class: 'set-inline' },
      h(
        'div',
        { class: 'set-inline-main' },
        h('div', { class: 'set-card-title' }, 'Tinta del vetro'),
        h('div', { class: 'set-card-text' }, 'Neutro, caldo o freddo: cambia il colore di base delle superfici.'),
      ),
      glassTintCtl,
    ),
    inlineToggle(
      'Riflesso che segue il mouse',
      'Una luce morbida scorre sul bordo della finestra sotto il puntatore.',
      s.reflectFollow,
      'Riflesso che segue il mouse',
      (on) => void v.setSettings({ reflectFollow: on }),
    ),
    inlineToggle(
      'Granulosità',
      'Un velo leggerissimo di rumore sul vetro, per un effetto più naturale.',
      s.glassGrain,
      'Granulosità del vetro',
      (on) => void v.setSettings({ glassGrain: on }),
    ),
  );

  /* Finestre */
  const cornersCtl = segmented<Corners>(
    [
      { value: 'squadrati', label: 'Squadrati' },
      { value: 'medi', label: 'Medi' },
      { value: 'morbidi', label: 'Morbidi' },
    ],
    s.corners,
    (value) => void v.setSettings({ corners: value }),
    'Angoli delle finestre',
  );
  const shadowsCtl = segmented<WindowShadow>(
    [
      { value: 'morbide', label: 'Morbide' },
      { value: 'nette', label: 'Nette' },
      { value: 'nessuna', label: 'Nessuna' },
    ],
    s.shadows,
    (value) => void v.setSettings({ shadows: value }),
    'Ombre delle finestre',
  );
  const inactiveCtl = segmented<InactiveWindows>(
    [
      { value: 'normale', label: 'Normali' },
      { value: 'tenui', label: 'Tenui' },
      { value: 'piene', label: 'Piene' },
    ],
    s.inactiveWindows,
    (value) => void v.setSettings({ inactiveWindows: value }),
    'Finestre inattive',
  );
  const windowsCtl = h(
    'div',
    { class: 'set-stack' },
    h(
      'div',
      { class: 'set-seg-stack' },
      h('div', { class: 'set-field-label' }, 'Angoli delle finestre'),
      cornersCtl,
      h('div', { class: 'set-field-label' }, 'Ombre'),
      shadowsCtl,
      h('div', { class: 'set-field-label' }, 'Finestre inattive'),
      inactiveCtl,
    ),
    inlineToggle(
      'Barra del titolo compatta',
      'Solo icona e pulsanti: più spazio per il contenuto.',
      s.compactTitle,
      'Barra del titolo compatta',
      (on) => void v.setSettings({ compactTitle: on }),
    ),
    inlineToggle(
      'Schede nella stessa finestra',
      'Più app nella stessa finestra, come nel browser. Usa «+» o Ctrl+T per aggiungere una scheda.',
      s.tabsInWindow,
      'Schede nella stessa finestra',
      (on) => void v.setSettings({ tabsInWindow: on }),
    ),
  );

  /* Icone, movimento, cursore, avvio */
  const iconStyleCtl = segmented<IconStyle>(
    [
      { value: 'vetro', label: 'Vetro' },
      { value: 'piatto', label: 'Piatto' },
      { value: 'linea', label: 'Linea' },
    ],
    s.iconStyle,
    (value) => void v.setSettings({ iconStyle: value }),
    'Stile delle icone',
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
  const motionCtl = segmented<MotionLevel>(
    [
      { value: 'tutto', label: 'Tutto' },
      { value: 'essenziale', label: 'Essenziale' },
      { value: 'niente', label: 'Niente' },
    ],
    s.motionLevel,
    (value) => void v.setSettings({ motionLevel: value, animations: value !== 'niente' }),
    'Riduzione del movimento',
  );
  const cursorCtl = segmented<CursorStyle>(
    [
      { value: 'predefinito', label: 'Predefinito' },
      { value: 'accento', label: 'Accento' },
    ],
    s.cursorStyle,
    (value) => void v.setSettings({ cursorStyle: value }),
    'Cursore del sistema',
  );
  const motionCtlBox = h(
    'div',
    { class: 'set-stack' },
    h(
      'div',
      { class: 'set-seg-stack' },
      h('div', { class: 'set-field-label' }, 'Riduzione del movimento: Tutto, solo dissolvenze brevi, niente'),
      motionCtl,
    ),
    inlineToggle(
      'Modalità prestazioni',
      'Spegne blur, ombre pesanti e animazioni. Consigliata su tablet e dispositivi meno potenti.',
      s.performance,
      'Modalità prestazioni',
      (value) => void v.setSettings({ performance: value }),
    ),
  );

  const splashLogoRow = segmented<SplashLogo>(
    [
      { value: 'predefinito', label: 'Predefinito' },
      { value: 'monogramma', label: 'Monogramma' },
      { value: 'nessuno', label: 'Nessuno' },
    ],
    s.splashLogo,
    (value) => void v.setSettings({ splashLogo: value }),
    'Logo della schermata di avvio',
  );
  const splashColorInput = h('input', {
    class: 'set-color',
    type: 'color',
    value: s.splashColor || (dark ? '#17130F' : '#F3DCC0'),
    'aria-label': 'Colore della schermata di avvio',
    title: 'Colore della schermata di avvio',
  });
  splashColorInput.addEventListener('input', () => {
    void v.updateLive({ splashColor: splashColorInput.value.toUpperCase() });
  });
  splashColorInput.addEventListener('change', () => {
    void v.setSettings({ splashColor: splashColorInput.value.toUpperCase() });
  });
  const splashCtl = h(
    'div',
    { class: 'set-stack' },
    h('div', { class: 'set-seg-stack' }, h('div', { class: 'set-field-label' }, 'Logo'), splashLogoRow),
    h(
      'div',
      { class: 'set-color-row' },
      h('div', { class: 'set-field-label' }, 'Colore di sfondo'),
      splashColorInput,
      h(
        'button',
        {
          class: 'btn set-small-btn',
          type: 'button',
          onclick: () => void v.setSettings({ splashColor: '' }),
        },
        'Automatico',
      ),
      h(
        'button',
        {
          class: 'btn primary set-small-btn',
          type: 'button',
          onclick: () => previewSplash(kernel.settings.get()),
        },
        h('span', { html: icon('play', 13) }),
        'Prova schermata di avvio',
      ),
    ),
  );

  v.main.append(
    v.head('Aspetto', 'Tema, colori, sfondi, vetro Liquid Glass e finestre. Ogni scelta si vede subito.'),
    livePreview(),
    h(
      'div',
      { class: 'set-cards' },
      v.card(
        'Sfondo',
        'Automatico sceglie in base all’ora del giorno. Puoi anche usare una tua foto.',
        h('div', { class: 'set-stack' }, h('div', { class: 'set-wall-wrap' }, wallGrid, removeWall, fileInput)),
        true,
      ),
      v.card(
        'Sfondo in movimento',
        'Movimento molto lento delle sfumature e dei colori. Scegli «Fermo» per non consumare batteria.',
        h(
          'div',
          { class: 'set-stack' },
          h('div', { class: 'set-inline' }, h('div', { class: 'set-inline-main' }, h('div', { class: 'set-card-title' }, 'Movimento'), h('div', { class: 'set-card-text' }, 'Fermo oppure lento.')), wallpaperMotionCtl),
          wallpaperThemeCtl,
        ),
        true,
      ),
      v.card(
        'Tema, notte e contrasto',
        'Chiaro, scuro o automatico. La modalità notte forza il tema scuro nella fascia oraria scelta.',
        h('div', { class: 'set-stack' }, h('div', { class: 'set-seg-stack' }, h('div', { class: 'set-field-label' }, 'Tema'), themeCtl), nightCtl),
        true,
      ),
      v.card('Colore d’accento', 'Pulsanti, linee attive e riflessi. Scegli un preset o il tuo colore.', accentRow, true),
      v.card('Liquid Glass', 'Tinta, riflesso, granulosità, sfocatura e trasparenza del vetro.', glassCtl, true),
      v.card('Finestre', 'Angoli, ombre, barra del titolo, schede e finestre inattive.', windowsCtl, true),
      v.card(
        'Icone',
        'Stile e dimensione delle icone di scrivania, Start e dock.',
        h('div', { class: 'set-seg-stack' }, h('div', { class: 'set-field-label' }, 'Stile'), iconStyleCtl, h('div', { class: 'set-field-label' }, 'Dimensione'), iconSizeCtl),
        true,
      ),
      v.card('Movimento e prestazioni', 'Quanto movimento mostrare e la modalità prestazioni per tablet.', motionCtlBox, true),
      v.card(
        'Interfaccia e cursore',
        'Dimensione di testi e controlli, e cursore del sistema.',
        h('div', { class: 'set-seg-stack' }, h('div', { class: 'set-field-label' }, 'Dimensione interfaccia'), uiScaleCtl, h('div', { class: 'set-field-label' }, 'Cursore'), cursorCtl),
        true,
      ),
      v.card(
        'Schermata di avvio',
        'Scegli logo e colore della schermata che appare mentre Atelier parte. «Prova» la mostra per un attimo.',
        splashCtl,
        true,
      ),
    ),
  );
}

export function renderScrivania(v: SettingsView): void {
  const s = kernel.settings.get();

  const iconsCtl = h(
    'div',
    { class: 'set-inline-actions' },
    switchControl(s.desktopIcons, 'Icone sulla scrivania', (value) =>
      void v.setSettings({ desktopIcons: value }),
    ),
    s.desktopOrder.length
      ? h(
          'button',
          {
            class: 'btn set-small-btn',
            type: 'button',
            title: 'Rimette le icone nell’ordine predefinito',
            onclick: () => void v.setSettings({ desktopOrder: [] }),
          },
          h('span', { html: icon('reset', 14) }),
          'Riordina',
        )
      : null,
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
  const magnifyCtl = h(
    'div',
    { class: 'set-inline-actions' },
    switchControl(s.dockMagnify, 'Ingrandimento dinamico delle icone', (value) =>
      void v.setSettings({ dockMagnify: value }),
    ),
    h(
      'button',
      {
        class: 'btn set-small-btn',
        type: 'button',
        onclick: () => {
          v.notify('Barra in movimento', 'Passa il mouse sulle icone della barra in basso: si ingrandiscono e si sollevano.', 'info');
        },
      },
      h('span', { html: icon('spark', 14) }),
      'Come si usa',
    ),
  );

  v.main.append(
    v.head('Scrivania e dock', 'Personalizza la scrivania, le icone e la barra delle applicazioni.'),
    h(
      'div',
      { class: 'set-cards' },
      v.card(
        'Icone sulla scrivania',
        'Mostra tutte le app attive, comprese quelle installate dal Negozio. Trascina un’icona per cambiarne l’ordine: la disposizione resta salvata. Doppio clic per aprire; clic destro per il menu.',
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
        'Barra dinamica',
        'Le icone si ingrandiscono e si sollevano seguendo il puntatore. All’apertura di un’app rimbalzano, e comparano un segno luminoso quando è attiva.',
        magnifyCtl,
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
