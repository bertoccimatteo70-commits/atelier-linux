import { APP_LIST, isCoreApp } from '../../apps/registry';
import { kernel } from '../../kernel';
import { errorText } from '../../kernel/errors';
import type { WebOpenMode } from '../../kernel/types';
import { canInstall, isStandalone, promptInstall } from '../../system/install';
import {
  getInstalledApps,
  uninstallWebApp,
  webAppId,
  type InstalledWebApp,
} from '../../system/webapps';
import { confirmDialog, segmented, switchControl } from '../../ui/components';
import { h } from '../../ui/dom';
import { icon, appIcon } from '../../ui/icons';
import { openExternalUrl } from '../webapp';
import type { SettingsView } from './shared';
import { badge } from './shared';

function openExternal(v: SettingsView, url: string, name: string): void {
  if (!openExternalUrl(url)) {
    v.notify('Scheda bloccata', `Il browser ha bloccato l’apertura di ${name}. Consentile e riprova.`, 'error');
  }
}

async function confirmUninstall(v: SettingsView, app: InstalledWebApp): Promise<void> {
  const ok = await confirmDialog({
    title: `Disinstallare ${app.name}?`,
    body: 'L’app sparisce da Start, ricerca, scrivania e dock. I dati del sito restano nel browser.',
    confirmLabel: 'Disinstalla',
    danger: true,
  });
  if (!ok) return;
  try {
    await uninstallWebApp(app.id);
    v.notify(`${app.name} disinstallata`, 'Puoi installarla di nuovo dal Negozio.', 'success');
    v.render();
  } catch (error) {
    v.notify('Disinstallazione non riuscita', errorText(error), 'error');
  }
}

export function renderApplicazioni(v: SettingsView): void {
  const s = kernel.settings.get();
  const disabled = new Set(s.disabledApps);

  const builtinRows = h('div', { class: 'set-rows' });
  for (const app of APP_LIST) {
    const core = isCoreApp(app.id);
    const enabled = core || !disabled.has(app.id);
    const trailing = core
      ? badge('Essenziale', 'core')
      : switchControl(enabled, `Attiva ${app.name}`, (value) => {
          const next = new Set(kernel.settings.get().disabledApps);
          if (value) next.delete(app.id);
          else next.add(app.id);
          void v.setSettings({ disabledApps: [...next] });
        });
    builtinRows.appendChild(
      h(
        'div',
        { class: `set-row${enabled ? '' : ' is-off'}` },
        h('span', { class: 'set-row-appic', html: appIcon(app.id, 34) }),
        h(
          'div',
          { class: 'set-row-main' },
          h('div', { class: 'set-row-title' }, app.name),
          h('div', { class: 'set-row-sub' }, app.description),
        ),
        h('div', { class: 'set-row-actions' }, trailing),
      ),
    );
  }

  const installed = getInstalledApps();
  const webRows = h('div', { class: 'set-rows' });
  if (!installed.length) {
    webRows.appendChild(
      h(
        'div',
        { class: 'set-empty-row' },
        h('span', { html: icon('download', 20) }),
        h('span', {}, 'Non hai ancora installato app web. Apri il Negozio per aggiungerne.'),
      ),
    );
  } else {
    for (const app of installed) {
      webRows.appendChild(
        h(
          'div',
          { class: 'set-row' },
          h('span', { class: 'set-row-appic', html: appIcon(webAppId(app.id), 34) }),
          h(
            'div',
            { class: 'set-row-main' },
            h('div', { class: 'set-row-title' }, app.name),
            h('div', { class: 'set-row-sub' }, `${app.cat} · ${app.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}`),
          ),
          h(
            'div',
            { class: 'set-row-actions' },
            badge(app.pwa ? 'PWA' : 'Sito web', app.pwa ? 'pwa' : 'web'),
            h(
              'button',
              {
                class: 'btn set-small-btn',
                type: 'button',
                onclick: () => v.ctx.openApp(webAppId(app.id)),
              },
              h('span', { html: icon('play', 13) }),
              'Apri',
            ),
            h(
              'button',
              {
                class: 'btn ghost set-small-btn set-danger-ghost',
                type: 'button',
                onclick: () => void confirmUninstall(v, app),
              },
              h('span', { html: icon('trash', 13) }),
              'Disinstalla',
            ),
          ),
        ),
      );
    }
  }

  v.main.append(
    v.head('Applicazioni', 'Attiva o disattiva le app di sistema, gestisci quelle installate dal Negozio.'),
    h(
      'div',
      { class: 'set-cards' },
      v.card(
        'App di sistema',
        'Impostazioni e Negozio restano sempre attive. Le altre si possono disattivare: spariscono da Start, ricerca, scrivania e dock senza perdere i dati.',
        builtinRows,
        true,
      ),
      v.card(
        'App installate dal Negozio',
        'Ogni app ha la sua icona, la sua finestra e compare in Start, ricerca, scrivania e dock.',
        h(
          'div',
          { class: 'set-stack' },
          webRows,
          h(
            'div',
            { class: 'set-inline-actions' },
            h(
              'button',
              {
                class: 'btn primary',
                type: 'button',
                onclick: () => v.ctx.openApp('negozio'),
              },
              h('span', { html: icon('download', 16) }),
              'Apri Negozio',
            ),
          ),
        ),
        true,
      ),
    ),
  );
}

export function renderWeb(v: SettingsView): void {
  const s = kernel.settings.get();
  const installed = getInstalledApps();

  const modeCtl = segmented<WebOpenMode>(
    [
      { value: 'finestra', label: 'Dentro Atelier' },
      { value: 'scheda', label: 'Scheda del browser' },
    ],
    s.webOpenMode,
    (value) => void v.setSettings({ webOpenMode: value }),
    'Apertura app web',
  );

  const installCard = (() => {
    if (isStandalone()) {
      return v.card(
        'Atelier Linux installato',
        'Stai usando Atelier Linux come app installata sul dispositivo. Funziona anche senza rete.',
        badge('Installata', 'ok'),
      );
    }
    if (canInstall()) {
      return v.card(
        'Installa Atelier Linux',
        'Aggiungi Atelier Linux al dispositivo: si apre in una finestra propria e funziona offline.',
        h(
          'button',
          {
            class: 'btn primary',
            type: 'button',
            onclick: () => {
              void promptInstall().then((outcome) => {
                if (outcome === 'accepted') {
                  v.notify('Installazione avviata', 'Atelier Linux comparirà tra le app del dispositivo.', 'success');
                } else if (outcome === 'dismissed') {
                  v.notify('Installazione annullata', 'Puoi riprovare quando vuoi.', 'info');
                }
                v.render();
              });
            },
          },
          h('span', { html: icon('download', 16) }),
          'Installa app',
        ),
      );
    }
    return v.card(
      'Installa Atelier Linux',
      'Il browser non ha mostrato l’invito automatico. Su PC usa l’icona «Installa app» nella barra indirizzi di Chrome o Edge (oppure menu › Installa Atelier Linux). Su Android: menu a tre puntini › Installa app o Aggiungi a schermata Home.',
      null,
    );
  })();

  const pwas = installed.filter((a) => a.pwa);
  const sites = installed.filter((a) => !a.pwa);

  const listFor = (apps: InstalledWebApp[], emptyText: string): HTMLElement => {
    const box = h('div', { class: 'set-rows' });
    if (!apps.length) {
      box.appendChild(h('div', { class: 'set-empty-row' }, h('span', {}, emptyText)));
      return box;
    }
    for (const app of apps) {
      box.appendChild(
        h(
          'div',
          { class: 'set-row' },
          h('span', { class: 'set-row-appic', html: appIcon(webAppId(app.id), 34) }),
          h(
            'div',
            { class: 'set-row-main' },
            h('div', { class: 'set-row-title' }, app.name),
            h('div', { class: 'set-row-sub' }, app.desc || app.url),
          ),
          h(
            'div',
            { class: 'set-row-actions' },
            h(
              'button',
              {
                class: 'btn set-small-btn',
                type: 'button',
                onclick: () => v.ctx.openApp(webAppId(app.id)),
              },
              h('span', { html: icon('play', 13) }),
              'Apri',
            ),
            h(
              'button',
              {
                class: 'icon-btn',
                type: 'button',
                title: 'Apri in scheda',
                'aria-label': `Apri ${app.name} in scheda`,
                html: icon('external', 16),
                onclick: () => openExternal(v, app.url, app.name),
              },
            ),
            h(
              'button',
              {
                class: 'icon-btn set-danger-icon',
                type: 'button',
                title: 'Disinstalla',
                'aria-label': `Disinstalla ${app.name}`,
                html: icon('trash', 16),
                onclick: () => void confirmUninstall(v, app),
              },
            ),
          ),
        ),
      );
    }
    return box;
  };

  v.main.append(
    v.head('PWA e app web', 'Scegli come aprire le app web e gestisci quelle installate.'),
    h(
      'div',
      { class: 'set-cards' },
      v.card(
        'Apertura app web',
        s.webOpenMode === 'finestra'
          ? 'Dentro Atelier: ogni app si apre in una finestra del sistema. Se il sito blocca l’apertura incorporata, nella finestra trovi «Apri in scheda».'
          : 'Scheda del browser: le app web si aprono in una nuova scheda di Chrome o del browser in uso.',
        modeCtl,
      ),
      installCard,
      v.card(
        'Che differenza c’è?',
        'Una PWA ha un manifest e un service worker: può funzionare offline e comportarsi come un’app. Un sito web semplice richiede la rete. Atelier non può installare la PWA di un altro sito al posto del browser: la aggiunge al sistema e la apre in una finestra quando il sito lo consente.',
        null,
      ),
      v.card(
        `PWA installate (${pwas.length})`,
        'PWA indicate dal catalogo del Negozio: dichiarano manifest e uso offline.',
        listFor(pwas, 'Nessuna PWA installata.'),
        true,
      ),
      v.card(
        `Siti web installati (${sites.length})`,
        'Siti web aggiunti al sistema: si aprono in una finestra o in scheda come scegli sopra.',
        listFor(sites, 'Nessun sito web installato.'),
        true,
      ),
      h(
        'div',
        { class: 'set-inline-actions' },
        h(
          'button',
          { class: 'btn primary', type: 'button', onclick: () => v.ctx.openApp('negozio') },
          h('span', { html: icon('download', 16) }),
          'Apri Negozio',
        ),
        h(
          'button',
          {
            class: 'btn',
            type: 'button',
            onclick: () => v.ctx.openApp('impostazioni', { view: 'applicazioni' }),
          },
          h('span', { html: icon('start', 16) }),
          'Gestisci applicazioni',
        ),
      ),
    ),
  );
}

