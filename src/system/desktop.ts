import { APP_LIST } from '../apps/registry';
import { kernel } from '../kernel';
import type { WallpaperId } from '../kernel/types';
import { openMenu, onLongPress } from '../ui/components';
import { clear, h } from '../ui/dom';
import { appIcon } from '../ui/icons';
import { openApp } from './shell';
import { WALLPAPER_OPTIONS } from './wallpapers';
import { isTabletActive } from './windows';

export function initDesktop(): void {
  const desk = document.getElementById('desktop');
  if (!desk) return;
  desk.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    openDesktopMenu(event.clientX, event.clientY);
  });
  onLongPress(desk, (x, y) => {
    if (isTabletActive()) openDesktopMenu(x, y);
  });
  kernel.settings.subscribe(() => {
    if (isTabletActive()) renderDesktopHome();
  });
  renderDesktopHome();
}

export function renderDesktopHome(): void {
  const desk = document.getElementById('desktop');
  if (!desk) return;
  clear(desk);
  const tablet = isTabletActive();
  desk.classList.toggle('home', tablet);
  if (!tablet) return;
  const settings = kernel.settings.get();
  desk.appendChild(
    h(
      'div',
      { class: 'home-wrap' },
      h(
        'div',
        { class: 'home-head' },
        h('h1', { class: 'home-title' }, 'Atelier Linux'),
        h('p', { class: 'home-sub' }, `Ciao, ${settings.username}. Scegli un’applicazione.`),
      ),
      h(
        'div',
        { class: 'home-grid' },
        APP_LIST.map((app) =>
          h(
            'button',
            { class: 'home-app', type: 'button', onclick: () => openApp(app.id) },
            h('span', { class: 'home-app-ic', html: appIcon(app.icon, 56) }),
            h('span', { class: 'home-app-name' }, app.name),
          ),
        ),
      ),
    ),
  );
}

function openDesktopMenu(x: number, y: number): void {
  const current = kernel.settings.get().wallpaper;
  const ids = WALLPAPER_OPTIONS.map((o) => o.id);
  const nextId = (ids[(ids.indexOf(current) + 1) % ids.length] ?? 'auto') as WallpaperId;
  const nextLabel = WALLPAPER_OPTIONS.find((o) => o.id === nextId)?.label ?? '';
  openMenu(
    [
      { label: 'Apri Note', icon: 'file', action: () => openApp('note') },
      { label: 'Apri File', icon: 'folder', action: () => openApp('file') },
      {
        label: `Cambia sfondo (${nextLabel})`,
        icon: 'wall',
        action: () => {
          void kernel.settings.update({ wallpaper: nextId });
        },
      },
      { separator: true },
      { label: 'Impostazioni', icon: 'sistema', action: () => openApp('impostazioni') },
    ],
    x,
    y,
  );
}
