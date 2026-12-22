import { getApp, listAvailableApps } from '../../apps/registry';
import { kernel } from '../../kernel';
import { errorText } from '../../kernel/errors';
import type { DateFormat, Locale, UiMode } from '../../kernel/types';
import {
  formatBytes,
  formatDateShort,
  formatDateTime,
  formatTime,
  formatUptime,
} from '../../system/format';
import { playNotify } from '../../system/sound';
import { checkForUpdates } from '../../system/updates';
import { confirmDialog, segmented, switchControl } from '../../ui/components';
import { h } from '../../ui/dom';
import { appIcon, icon } from '../../ui/icons';
import type { SettingsView } from './shared';
import { badge, statTile } from './shared';

function permissionLabel(): string {
  if (typeof Notification === 'undefined') return 'Non supportate da questo browser';
  if (Notification.permission === 'granted') return 'Concesse';
  if (Notification.permission === 'denied') return 'Negate dal browser';
  return 'Da chiedere';
}

export function renderNotifiche(v: SettingsView): void {
  const s = kernel.settings.get();
  const supported = typeof Notification !== 'undefined';

  async function toggleBrowserNotify(enabled: boolean): Promise<void> {
    if (!supported) {
      v.notify('Notifiche non supportate', 'Questo browser non offre le notifiche di sistema.', 'error');
      return;
    }
    if (!enabled) {
      await v.setSettings({ browserNotifications: false });
      return;
    }
    if (Notification.permission === 'denied') {
      v.notify(
        'Permesso negato',
        'Riattiva le notifiche per questo sito dalle impostazioni del browser, poi riprova.',
        'error',
      );
      return;
    }
    if (Notification.permission === 'default') {
      const result = await Notification.requestPermission().catch(() => 'denied' as const);
      if (result !== 'granted') {
        v.notify('Permesso non concesso', 'Senza permesso non posso mostrare notifiche di sistema.', 'info');
        await v.setSettings({ browserNotifications: false });
        return;
      }
    }
    await v.setSettings({ browserNotifications: true });
    v.notify('Notifiche attive', 'Le notifiche arrivano anche quando Atelier è in secondo piano.', 'success');
  }

  const toastsCtl = switchControl(s.toasts, 'Avvisi a schermo', (value) =>
    void v.setSettings({ toasts: value }),
  );
  const soundsCtl = switchControl(s.sounds, 'Suoni di sistema', (value) =>
    void v.setSettings({ sounds: value }),
  );
  const browserCtl = switchControl(s.browserNotifications, 'Notifiche del browser', (value) => {
    void toggleBrowserNotify(value);
  });

  const testSound = h(
    'button',
    {
      class: 'btn set-small-btn',
      type: 'button',
      onclick: () => {
        playNotify();
        v.notify('Prova suono', 'Questo è il suono degli avvisi.', 'info');
      },
    },
    h('span', { html: icon('sound', 15) }),
    'Prova suono',
  );

  const testNotify = h(
    'button',
    {
      class: 'btn set-small-btn',
      type: 'button',
      onclick: () => {
        if (!supported || Notification.permission !== 'granted') {
          v.notify('Permesso necessario', 'Attiva prima «Notifiche del browser» e concedi il permesso.', 'info');
          return;
        }
        try {
          new Notification('Atelier Linux', { body: 'Le notifiche di sistema funzionano.' });
          v.notify('Notifica inviata', 'Se non la vedi, controlla le impostazioni di sistema.', 'success');
        } catch (error) {
          v.notify('Notifica non inviata', errorText(error), 'error');
        }
      },
    },
    h('span', { html: icon('bell', 15) }),
    'Prova notifica',
  );

  const storageStatus = h('div', { class: 'set-row-sub' }, 'Controllo dello spazio persistente…');
  const storageBtn = h(
    'button',
    {
      class: 'btn set-small-btn',
      type: 'button',
      onclick: () => {
        void (async () => {
          try {
            if (!navigator.storage?.persist) {
              v.notify('Non disponibile', 'Questo browser non offre la memoria persistente.', 'info');
              return;
            }
            const ok = await navigator.storage.persist();
            v.notify(
              ok ? 'Memoria protetta' : 'Memoria non protetta',
              ok
                ? 'Il browser non cancellerà i dati di Atelier per liberare spazio.'
                : 'Il browser ha rifiutato. Prova a installare l’app o a usarla più spesso.',
              ok ? 'success' : 'info',
            );
            v.render();
          } catch (error) {
            v.notify('Richiesta non riuscita', errorText(error), 'error');
          }
        })();
      },
    },
    h('span', { html: icon('shield', 15) }),
    'Chiedi memoria persistente',
  );
  if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
    void navigator.storage
      .persisted()
      .then((ok) => {
        if (!v.isActive()) return;
        storageStatus.textContent = ok
          ? 'Memoria persistente attiva: il browser protegge i dati dallo svuotamento automatico.'
          : 'Memoria persistente non attiva: il browser potrebbe liberare spazio se manca spazio sul dispositivo.';
        if (ok) storageBtn.hidden = true;
      })
      .catch(() => {
        storageStatus.textContent = 'Stato della memoria persistente non disponibile.';
      });
  } else {
    storageStatus.textContent = 'Questo browser non offre la memoria persistente.';
    storageBtn.hidden = true;
  }

  v.main.append(
    v.head('Notifiche e permessi', 'Decidi come Atelier ti avvisa e controlla i permessi del browser.'),
    h(
      'div',
      { class: 'set-cards' },
      v.card(
        'Avvisi a schermo',
        'Piccoli avvisi in alto a destra per conferme ed errori. Gli errori restano visibili anche se li spegni.',
        toastsCtl,
      ),
      v.card(
        'Suoni',
        'Suono breve per gli avvisi. La sveglia del timer suona sempre.',
        h('div', { class: 'set-inline-actions' }, soundsCtl, testSound),
      ),
      v.card(
        'Notifiche del browser',
        'Avvisi di sistema quando Atelier è in secondo piano (per esempio a fine timer). Il browser chiede il permesso.',
        browserCtl,
      ),
      v.card(
        'Permessi',
        'Stato dei permessi usati da Atelier in questo browser.',
        h(
          'div',
          { class: 'set-rows' },
          h(
            'div',
            { class: 'set-row' },
            h('span', { class: 'set-row-ic', html: icon('bell', 18) }),
            h(
              'div',
              { class: 'set-row-main' },
              h('div', { class: 'set-row-title' }, 'Notifiche di sistema'),
              h('div', { class: 'set-row-sub' }, `Stato: ${permissionLabel()}`),
            ),
            h('div', { class: 'set-row-actions' }, testNotify),
          ),
          h(
            'div',
            { class: 'set-row' },
            h('span', { class: 'set-row-ic', html: icon('shield', 18) }),
            h(
              'div',
              { class: 'set-row-main' },
              h('div', { class: 'set-row-title' }, 'Memoria persistente'),
              storageStatus,
            ),
            h('div', { class: 'set-row-actions' }, storageBtn),
          ),
        ),
        true,
      ),
    ),
  );
}

export function renderTempo(v: SettingsView): void {
  const s = kernel.settings.get();
  const now = new Date();

  const localeSelect = h(
    'select',
    { class: 'input set-select', 'aria-label': 'Lingua di date e ora' },
    ([
      ['it-IT', 'Italiano'],
      ['en-GB', 'English (UK)'],
      ['fr-FR', 'Français'],
      ['de-DE', 'Deutsch'],
    ] as [Locale, string][]).map(([value, label]) =>
      h('option', { value, selected: s.locale === value }, label),
    ),
  );
  localeSelect.addEventListener('change', () => {
    void v.setSettings({ locale: localeSelect.value as Locale });
  });

  const clockCtl = switchControl(s.clock24h, 'Formato 24 ore', (value) =>
    void v.setSettings({ clock24h: value }),
  );
  const secondsCtl = switchControl(s.showSeconds, 'Mostra i secondi', (value) =>
    void v.setSettings({ showSeconds: value }),
  );
  const dateCtl = segmented<DateFormat>(
    [
      { value: 'breve', label: 'Breve' },
      { value: 'lungo', label: 'Lungo' },
      { value: 'iso', label: 'ISO' },
    ],
    s.dateFormat,
    (value) => void v.setSettings({ dateFormat: value }),
    'Formato data',
  );

  const preview = h(
    'div',
    { class: 'set-preview-time' },
    h('div', { class: 'set-preview-time-main' }, formatTime(now)),
    h('div', { class: 'set-preview-time-row' }, formatDateShort(now)),
    h('div', { class: 'set-preview-time-row' }, formatDateTime(now)),
  );

  v.main.append(
    v.head('Lingua, data e ora', 'Formato di date, orari e numeri, e orologio della barra.'),
    h(
      'div',
      { class: 'set-cards' },
      v.card(
        'Lingua di date e ora',
        'Cambia il modo di scrivere date, orari e numeri. I testi dell’interfaccia sono in italiano in questa versione.',
        localeSelect,
      ),
      v.card('Orologio', 'Formato dell’ora nella barra e nell’orologio.', h('div', { class: 'set-seg-stack' }, clockCtl, secondsCtl), true),
      v.card('Formato data', 'Breve: lun 22 dic. Lungo: 22 dicembre 2026. ISO: 2026-12-22.', dateCtl),
      v.card('Anteprima', 'Aggiornata subito con le tue scelte.', preview, true),
    ),
  );
}

export function renderSistema(v: SettingsView): void {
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
      void v.setSettings({ username: value });
    } else {
      v.notify(
        'Nome non valido',
        'Usa da 1 a 20 caratteri tra lettere, numeri, punto, trattino e trattino basso.',
        'error',
      );
      nameInput.value = kernel.settings.get().username;
    }
  });

  const tabletNow = document.documentElement.classList.contains('mode-tablet');
  const modeCtl = segmented<UiMode>(
    [
      { value: 'auto', label: 'Automatica' },
      { value: 'desktop', label: 'Desktop' },
      { value: 'tablet', label: 'Tablet' },
    ],
    s.mode,
    (value) => void v.setSettings({ mode: value }),
    'Modalità',
  );

  const reboot = async (): Promise<void> => {
    const ok = await confirmDialog({
      title: 'Riavviare Atelier?',
      body: 'Le finestre aperte si chiudono. File, note, app e impostazioni restano.',
      confirmLabel: 'Riavvia',
    });
    if (ok) location.reload();
  };

  v.main.append(
    v.head('Sistema', 'Nome utente, modalità di uso e riavvio.'),
    h(
      'div',
      { class: 'set-cards' },
      v.card(
        'Nome utente',
        'Compare nel terminale, nel menu di avvio, nella schermata iniziale e nell’orologio.',
        nameInput,
      ),
      v.card(
        'Modalità',
        `Automatica sceglie in base al dispositivo. In uso ora: ${tabletNow ? 'Tablet' : 'Desktop'}.`,
        modeCtl,
      ),
      v.card(
        'Riavvio',
        'Ricarica l’interfaccia mantenendo tutti i dati.',
        h(
          'button',
          { class: 'btn', type: 'button', onclick: () => void reboot() },
          h('span', { html: icon('reset', 16) }),
          'Riavvia Atelier',
        ),
      ),
    ),
  );
}

export function renderInfo(v: SettingsView): void {
  const about = kernel.system.about();
  const s = kernel.settings.get();

  const uptimeValue = h('span', { class: 'set-about-value' }, formatUptime(kernel.system.uptime()));
  const procValue = h('span', { class: 'set-about-value' }, String(kernel.proc.list().length));
  const onlineValue = h(
    'span',
    { class: 'set-about-value' },
    navigator.onLine !== false ? 'Connesso' : 'Offline',
  );
  const storageValue = h('span', { class: 'set-about-value' }, '—');
  const offlineValue = h(
    'span',
    { class: 'set-about-value' },
    'serviceWorker' in navigator
      ? navigator.serviceWorker.controller
        ? 'Pronto (cache locale attiva)'
        : 'In preparazione'
      : 'Non supportato',
  );

  const rows: [string, string | HTMLElement][] = [
    ['Nome', about.name],
    ['Versione', about.version],
    ['Kernel', about.kernel],
    ['Rilascio', about.release],
    ['Utente', s.username],
    ['Tempo di attività', uptimeValue],
    ['Processi attivi', procValue],
    ['Spazio usato', storageValue],
    ['Rete', onlineValue],
    ['Modalità offline', offlineValue],
  ];
  const table = h('div', { class: 'set-about-rows' });
  for (const [label, value] of rows) {
    table.appendChild(
      h(
        'div',
        { class: 'set-about-row' },
        h('span', { class: 'set-about-label' }, label),
        typeof value === 'string' ? h('span', { class: 'set-about-value' }, value) : value,
      ),
    );
  }

  const updateStatus = h('div', { class: 'set-row-sub' }, 'Controlla se sul sito c’è una versione più recente.');
  const updateBtn = h(
    'button',
    {
      class: 'btn set-small-btn',
      type: 'button',
      onclick: () => {
        updateStatus.textContent = 'Controllo in corso…';
        void checkForUpdates().then((result) => {
          if (!v.isActive()) return;
          if (result === 'ok') {
            updateStatus.textContent = 'Sei alla versione più recente.';
            v.notify('Nessun aggiornamento', `Atelier Linux ${about.version} è aggiornato.`, 'success');
          } else if (result === 'update') {
            updateStatus.textContent = 'Nuova versione pronta: usa il pulsante «Aggiorna» in basso.';
            v.notify('Nuova versione pronta', 'Premi «Aggiorna» nella barra in basso per ricaricare.', 'info');
          } else if (result === 'unsupported') {
            updateStatus.textContent = 'Gli aggiornamenti automatici sono attivi solo nella versione pubblicata sul sito.';
          } else {
            updateStatus.textContent = 'Controllo non riuscito. Controlla la connessione e riprova.';
          }
        });
      },
    },
    h('span', { html: icon('reset', 15) }),
    'Controlla aggiornamenti',
  );

  const procList = h('div', { class: 'set-procs', role: 'list', 'aria-label': 'Processi attivi' });
  function refreshProcs(): void {
    clearProcs();
    const procs = kernel.proc.list();
    procValue.textContent = String(procs.length);
    for (const p of procs) {
      let ic: string;
      if (p.pid === 0) ic = icon('spark', 18);
      else if (p.pid === 1) ic = icon('sistema', 18);
      else if (getApp(p.appId)) ic = appIcon(p.appId, 26);
      else ic = icon('activity', 18);
      const own = p.pid === v.ctx.win.pid;
      const elapsed = Math.max(0, Math.floor((Date.now() - p.startedAt) / 1000));
      const killBtn =
        p.pid >= 2 && !own
          ? h(
              'button',
              {
                class: 'btn ghost set-small-btn set-danger-ghost',
                type: 'button',
                title: `Termina ${p.name}`,
                onclick: () => {
                  void kernel.proc.kill(p.pid).catch((error: unknown) => {
                    v.notify('Non riesco a terminare il processo', errorText(error), 'error');
                  });
                },
              },
              h('span', { html: icon('close', 13) }),
              'Termina',
            )
          : own
            ? badge('Questa finestra', 'core')
            : p.pid === 0
              ? badge('Kernel', 'core')
              : badge('Sistema', 'core');
      procList.appendChild(
        h(
          'div',
          { class: 'set-proc', role: 'listitem' },
          h('span', { class: 'set-proc-ic', html: ic }),
          h(
            'div',
            { class: 'set-proc-main' },
            h('div', { class: 'set-proc-name' }, p.name),
            h('div', { class: 'set-proc-sub' }, `PID ${p.pid} · attivo da ${formatUptime(elapsed)}`),
          ),
          h('div', { class: 'set-proc-act' }, killBtn),
        ),
      );
    }
  }
  function clearProcs(): void {
    procList.textContent = '';
  }

  const timer = window.setInterval(() => {
    if (!v.isActive()) return;
    uptimeValue.textContent = formatUptime(kernel.system.uptime());
    refreshProcs();
  }, 2000);
  v.cleanup(() => window.clearInterval(timer));

  const onNet = (): void => {
    onlineValue.textContent = navigator.onLine !== false ? 'Connesso' : 'Offline';
  };
  window.addEventListener('online', onNet);
  window.addEventListener('offline', onNet);
  v.cleanup(() => {
    window.removeEventListener('online', onNet);
    window.removeEventListener('offline', onNet);
  });

  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    void navigator.storage
      .estimate()
      .then((est) => {
        if (!v.isActive() || est.usage === undefined) return;
        storageValue.textContent = est.quota
          ? `${formatBytes(est.usage)} di ${formatBytes(est.quota)}`
          : formatBytes(est.usage);
      })
      .catch(() => undefined);
  }

  const stats = h(
    'div',
    { class: 'set-stats' },
    statTile('Finestre aperte', String(kernel.proc.list().filter((p) => p.pid >= 2).length)),
    statTile('App disponibili', String(listAvailableApps().length)),
    statTile('Versione', about.version),
  );

  refreshProcs();

  v.main.append(
    v.head('Informazioni e processi'),
    h(
      'div',
      { class: 'set-about' },
      h('div', {
        class: 'set-about-mark',
        html: '<svg width="68" height="68" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="set-mark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-strong)"/></linearGradient></defs><rect x="2" y="2" width="44" height="44" rx="14" fill="url(#set-mark)"/><g fill="none" stroke="var(--accent-contrast)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13 30c6-11 16-11 22 0"/><path d="M16 30h16"/><circle cx="24" cy="18" r="3.4"/></g></svg>',
      }),
      h('h2', { class: 'set-about-name' }, `${about.name} ${about.version}`),
      h('p', { class: 'set-about-tag' }, 'Una distro fatta a mano che vive nel browser.'),
    ),
    stats,
    h(
      'div',
      { class: 'set-cards' },
      v.card('Sistema', null, table, true),
      v.card(
        'Aggiornamenti',
        'La nuova versione si prepara in background e non tocca i tuoi dati. Quando è pronta compare «Aggiorna» in basso.',
        h('div', { class: 'set-update-box' }, updateStatus, updateBtn),
        true,
      ),
      v.card(
        'Monitoraggio processi',
        'Processi attivi nel sistema in questo momento. Termina un processo per chiudere la sua finestra.',
        procList,
        true,
      ),
    ),
    h(
      'p',
      { class: 'set-foot-note' },
      'Atelier Linux non è un vero kernel Linux: è un sistema che gira nel browser. I dati restano in questo browser: fai una copia da Backup e ripristino.',
    ),
  );
}
