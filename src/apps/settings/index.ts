import { kernel } from '../../kernel';
import { errorText } from '../../kernel/errors';
import type { Settings } from '../../kernel/types';
import { subscribeWebApps } from '../../system/webapps';
import type { AppContext, AppDefinition, AppInstance, OpenArgs } from '../../system/types';
import { clear, h } from '../../ui/dom';
import { icon, type IconName } from '../../ui/icons';
import type { SettingsView } from './shared';
import { renderApplicazioni, renderWeb } from './views-apps';
import { renderAspetto, renderScrivania } from './views-aspetto';
import { renderDati, renderSpazio } from './views-data';
import { renderInfo, renderNotifiche, renderSistema, renderTempo } from './views-system';

const SECTIONS: { id: string; label: string; short: string; ic: IconName }[] = [
  { id: 'aspetto', label: 'Aspetto', short: 'Tema, vetro, sfondi e colori', ic: 'aspetto' },
  { id: 'scrivania', label: 'Scrivania e dock', short: 'Icone, dock e barra', ic: 'monitor' },
  { id: 'applicazioni', label: 'Applicazioni', short: 'App di sistema e installate', ic: 'start' },
  { id: 'web', label: 'PWA e app web', short: 'Apertura, PWA e app predefinite', ic: 'globe' },
  { id: 'notifiche', label: 'Notifiche e permessi', short: 'Avvisi, suoni e permessi', ic: 'bell' },
  { id: 'tempo', label: 'Lingua, data e ora', short: 'Formato di date e orari', ic: 'calendar' },
  { id: 'spazio', label: 'Spazio e file', short: 'Uso dello spazio e file più pesanti', ic: 'spazio' },
  { id: 'dati', label: 'Backup e ripristino', short: 'Copia, ripristino e azzeramento', ic: 'archive' },
  { id: 'sistema', label: 'Sistema', short: 'Utente, modalità e riavvio', ic: 'sliders' },
  { id: 'informazioni', label: 'Info e processi', short: 'Versione, aggiornamenti e processi', ic: 'activity' },
];

const VIEWS: Record<string, (v: SettingsView) => void> = {
  aspetto: renderAspetto,
  scrivania: renderScrivania,
  applicazioni: renderApplicazioni,
  web: renderWeb,
  notifiche: renderNotifiche,
  tempo: renderTempo,
  spazio: renderSpazio,
  dati: renderDati,
  sistema: renderSistema,
  informazioni: renderInfo,
};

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
        title: sec.label,
        dataset: { view: sec.id },
        onclick: () => view.render(sec.id),
      },
      h('span', { class: 'set-nav-ic', html: icon(sec.ic, 18) }),
      h('span', { class: 'set-nav-label' }, sec.label),
    );
    navBtns.set(sec.id, btn);
    nav.appendChild(btn);
  }
  const main = h('section', { class: 'set-main' });
  root.append(nav, main);

  let currentView = 'aspetto';
  let destroyed = false;
  const cleanups: (() => void)[] = [];

  function runCleanups(): void {
    while (cleanups.length) {
      const fn = cleanups.pop();
      try {
        fn?.();
      } catch {
        /* ignora */
      }
    }
  }

  const view: SettingsView = {
    ctx,
    main,
    head(title, sub) {
      return h(
        'header',
        { class: 'set-head' },
        h('h1', { class: 'set-title' }, title),
        sub ? h('p', { class: 'set-sub' }, sub) : null,
      );
    },
    card(title, text, control, stack = false) {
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
    },
    async setSettings(patch: Partial<Settings>) {
      try {
        await kernel.settings.update(patch);
        if (!destroyed) view.render(currentView);
      } catch (error) {
        view.notify('Impostazione non salvata', errorText(error), 'error');
      }
    },
    async updateLive(patch: Partial<Settings>) {
      try {
        await kernel.settings.update(patch);
      } catch (error) {
        view.notify('Impostazione non salvata', errorText(error), 'error');
      }
    },
    render(target) {
      if (destroyed) return;
      const id = target ?? currentView;
      if (VIEWS[id]) currentView = id;
      else currentView = 'aspetto';
      runCleanups();
      for (const [key, btn] of navBtns) {
        btn.classList.toggle('active', key === currentView);
        btn.setAttribute('aria-current', key === currentView ? 'page' : 'false');
      }
      clear(main);
      main.scrollTop = 0;
      const sec = SECTIONS.find((s) => s.id === currentView);
      ctx.win.setTitle(`Impostazioni — ${sec?.label ?? 'Aspetto'}`);
      (VIEWS[currentView] ?? renderAspetto)(view);
    },
    notify(title, body, tone = 'info') {
      ctx.notify({
        title,
        body,
        tone,
        icon: tone === 'error' ? 'warning' : tone === 'success' ? 'check' : 'info',
      });
    },
    cleanup(fn) {
      cleanups.push(fn);
    },
    isActive() {
      return !destroyed && !!main.isConnected;
    },
  };

  const unsub = subscribeWebApps(() => {
    if (currentView === 'applicazioni' || currentView === 'web') view.render(currentView);
  });

  view.render(args?.view && VIEWS[args.view] ? args.view : 'aspetto');

  return {
    onReopen(nextArgs?: OpenArgs) {
      if (nextArgs?.view && VIEWS[nextArgs.view]) view.render(nextArgs.view);
      else view.render(currentView);
    },
    destroy() {
      destroyed = true;
      runCleanups();
      unsub();
    },
  };
}

export const settingsApp: AppDefinition = {
  id: 'impostazioni',
  name: 'Impostazioni',
  description: 'Aspetto, vetro, scrivania, app, PWA, notifiche, data, spazio, backup, sistema e processi.',
  icon: 'impostazioni',
  size: { w: 960, h: 660 },
  min: { w: 560, h: 420 },
  mount: mountSettings,
};
