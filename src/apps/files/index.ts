import { kernel } from '../../kernel';
import { errorText } from '../../kernel/errors';
import type { FsNode, NodeKind } from '../../kernel/types';
import { DOCS_DIR, HOME_DIR, NOTES_DIR, SYSTEM_DIR } from '../../kernel/version';
import { getClipboard, setClipboard, subscribeClipboard } from '../../system/clipboard';
import { formatBytes, formatDateTime } from '../../system/format';
import type { AppContext, AppDefinition, AppInstance, OpenArgs } from '../../system/types';
import { confirmDialog, emptyState, iconButton, openMenu, onLongPress, promptDialog } from '../../ui/components';
import { clear, h } from '../../ui/dom';
import { icon, type IconName } from '../../ui/icons';

interface DragState {
  path: string;
  kind: NodeKind;
  name: string;
  x: number;
  y: number;
  active: boolean;
  ghost: HTMLElement | null;
  drop: HTMLElement | null;
}

function mountFiles(ctx: AppContext, args?: OpenArgs): AppInstance {
  const root = h('div', { class: 'app files-app' });
  ctx.win.body.appendChild(root);

  let cwd: string = HOME_DIR;
  let items: FsNode[] = [];
  let selected: string | null = null;
  const historyStack: string[] = [];
  let drag: DragState | null = null;

  const places: { path: string; label: string; ic: IconName }[] = [
    { path: HOME_DIR, label: 'Home', ic: 'home' },
    { path: DOCS_DIR, label: 'Documenti', ic: 'folder' },
    { path: NOTES_DIR, label: 'Note', ic: 'file' },
    { path: SYSTEM_DIR, label: 'Sistema', ic: 'sistema' },
  ];

  const side = h('aside', { class: 'files-side', 'aria-label': 'Posti' });
  side.appendChild(h('div', { class: 'files-side-title' }, 'Posti'));
  for (const place of places) {
    side.appendChild(
      h(
        'button',
        {
          class: 'files-place',
          type: 'button',
          dataset: { place: place.path },
          onclick: () => void goTo(place.path),
        },
        h('span', { class: 'files-place-ic', html: icon(place.ic, 18) }),
        h('span', { class: 'files-place-label' }, place.label),
      ),
    );
  }

  const backBtn = iconButton('back', 'Indietro', () => void goBack());
  const upBtn = iconButton('up', 'Cartella superiore', () => void goUp());
  const crumb = h('div', { class: 'files-crumb', 'aria-label': 'Percorso' });

  function actButton(ic: IconName, label: string, run: () => void): HTMLButtonElement {
    return h(
      'button',
      {
        class: 'btn files-act',
        type: 'button',
        title: label,
        'aria-label': label,
        onclick: run,
      },
      h('span', { html: icon(ic, 16) }),
      h('span', { class: 'files-act-label' }, label),
    );
  }

  const newDirBtn = actButton('folder', 'Nuova cartella', () => void newFolder());
  const newFileBtn = actButton('file', 'Nuovo file', () => void newFile());
  const copyBtn = actButton('copy', 'Copia', () => copySelected());
  const cutBtn = actButton('cut', 'Taglia', () => cutSelected());
  const pasteBtn = actButton('paste', 'Incolla', () => void paste());
  const renameBtn = actButton('rename', 'Rinomina', () => void renameSelected());
  const delBtn = actButton('trash', 'Elimina', () => void deleteSelected());

  const nav = h('div', { class: 'files-nav' }, backBtn, upBtn, crumb);
  const actions = h(
    'div',
    { class: 'files-actions' },
    newDirBtn,
    newFileBtn,
    h('span', { class: 'files-actions-sep' }),
    copyBtn,
    cutBtn,
    pasteBtn,
    h('span', { class: 'files-actions-sep' }),
    renameBtn,
    delBtn,
  );
  const top = h('div', { class: 'files-top' }, nav, actions);
  const list = h('div', { class: 'files-list', role: 'listbox', 'aria-label': 'Contenuto della cartella' });
  const status = h('footer', { class: 'files-status' });
  const main = h('section', { class: 'files-main' }, top, list, status);
  root.append(side, main);

  function selectedNode(): FsNode | null {
    return items.find((n) => n.path === selected) ?? null;
  }

  function canModify(node: FsNode): boolean {
    return !node.readonly && !kernel.fs.isProtectedPath(node.path) && !kernel.fs.isReadonlyPath(node.path);
  }

  function syncButtons(): void {
    const node = selectedNode();
    const roCwd = kernel.fs.isReadonlyPath(cwd);
    const clip = getClipboard();
    backBtn.disabled = historyStack.length === 0;
    upBtn.disabled = cwd === '/';
    newDirBtn.disabled = roCwd;
    newFileBtn.disabled = roCwd;
    pasteBtn.disabled = !clip || roCwd;
    copyBtn.disabled = !node;
    cutBtn.disabled = !node || !canModify(node);
    renameBtn.disabled = !node || !canModify(node);
    delBtn.disabled = !node || !canModify(node);
  }

  function updateStatus(): void {
    const count = items.length === 1 ? '1 elemento' : `${items.length} elementi`;
    status.textContent = count;
  }

  function renderCrumb(): void {
    clear(crumb);
    crumb.appendChild(
      h(
        'button',
        { class: 'crumb-btn', type: 'button', onclick: () => void goTo('/') },
        kernel.paths.normalize(cwd) === '/' ? 'Radice' : '/',
      ),
    );
    const parts = cwd.split('/').filter(Boolean);
    let acc = '';
    for (const part of parts) {
      acc += '/' + part;
      const path = acc;
      crumb.append(
        h('span', { class: 'crumb-sep', html: icon('chevron-right', 13) }),
        h(
          'button',
          {
            class: `crumb-btn${path === cwd ? ' current' : ''}`,
            type: 'button',
            'aria-current': path === cwd ? 'page' : undefined,
            onclick: () => void goTo(path),
          },
          part,
        ),
      );
    }
    crumb.scrollLeft = crumb.scrollWidth;
  }

  function renderPlaces(): void {
    let best: string | null = null;
    for (const place of places) {
      if (cwd === place.path || cwd.startsWith(place.path + '/')) {
        if (!best || place.path.length > best.length) best = place.path;
      }
    }
    side.querySelectorAll<HTMLElement>('.files-place').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.place === best);
    });
  }

  function openRow(node: FsNode): void {
    if (node.kind === 'dir') void goTo(node.path);
    else ctx.openFile(node.path);
  }

  function selectRow(path: string | null): void {
    selected = path;
    list.querySelectorAll<HTMLElement>('.files-row').forEach((row) => {
      const on = row.dataset.path === selected;
      row.classList.toggle('selected', on);
      row.setAttribute('aria-selected', String(on));
    });
    if (selected) {
      const row = [...list.querySelectorAll<HTMLElement>('.files-row')].find(
        (r) => r.dataset.path === selected,
      );
      row?.scrollIntoView({ block: 'nearest' });
    }
    syncButtons();
  }

  function renderList(): void {
    clear(list);
    const roCwd = kernel.fs.isReadonlyPath(cwd);
    if (!items.length) {
      list.appendChild(
        emptyState({
          icon: 'folder',
          title: 'Cartella vuota',
          text: roCwd
            ? 'Qui ci sono i file di sola lettura del sistema.'
            : 'Crea una cartella o un file per iniziare.',
          action: roCwd
            ? undefined
            : { label: 'Nuovo file', icon: 'plus', run: () => void newFile() },
        }),
      );
      updateStatus();
      return;
    }
    const clip = getClipboard();
    for (const node of items) {
      const isDir = node.kind === 'dir';
      const name = kernel.paths.basename(node.path);
      const cutHere = clip?.mode === 'cut' && clip.path === node.path;
      const row = h(
        'div',
        {
          class: `files-row${selected === node.path ? ' selected' : ''}${cutHere ? ' cutting' : ''}`,
          role: 'option',
          tabindex: 0,
          'aria-selected': String(selected === node.path),
          dataset: { path: node.path, kind: node.kind },
        },
        h('span', {
          class: `files-row-ic ${isDir ? 'dir' : 'doc'}`,
          html: icon(isDir ? 'folder' : 'file', 20),
        }),
        h('span', { class: 'files-row-name' }, name),
        h(
          'span',
          { class: 'files-row-size' },
          isDir ? 'Cartella' : formatBytes((node.content ?? '').length),
        ),
        h('span', { class: 'files-row-date' }, formatDateTime(node.updatedAt)),
      );
      row.addEventListener('click', () => selectRow(node.path));
      row.addEventListener('dblclick', () => openRow(node));
      row.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          openRow(node);
        } else if (event.key === 'F2') {
          event.preventDefault();
          selectRow(node.path);
          void renameSelected();
        } else if (event.key === 'Delete') {
          event.preventDefault();
          selectRow(node.path);
          void deleteSelected();
        } else if (event.key === 'Backspace') {
          event.preventDefault();
          goUp();
        }
      });
      row.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        selectRow(node.path);
        openRowMenu(event.clientX, event.clientY, node);
      });
      onLongPress(row, (x, y) => {
        selectRow(node.path);
        openRowMenu(x, y, node);
      });
      row.addEventListener('pointerdown', (event) => {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        drag = { path: node.path, kind: node.kind, name, x: event.clientX, y: event.clientY, active: false, ghost: null, drop: null };
      });
      list.appendChild(row);
    }
    updateStatus();
  }

  async function refresh(): Promise<void> {
    try {
      items = await kernel.fs.list(cwd);
    } catch {
      items = [];
    }
    if (selected && !items.some((n) => n.path === selected)) selected = null;
    renderCrumb();
    renderPlaces();
    renderList();
    syncButtons();
  }

  async function navigate(path: string, selectPath?: string): Promise<void> {
    const p = kernel.paths.normalize(path);
    try {
      const st = await kernel.fs.stat(p);
      if (!st || st.kind !== 'dir') {
        ctx.notify({ title: 'Cartella non trovata', body: p, tone: 'error', icon: 'warning' });
        return;
      }
    } catch (error) {
      ctx.notify({ title: 'Impossibile aprire la cartella', body: errorText(error), tone: 'error', icon: 'warning' });
      return;
    }
    cwd = p;
    selected = selectPath ?? null;
    await refresh();
  }

  async function goTo(path: string): Promise<void> {
    const p = kernel.paths.normalize(path);
    if (p !== cwd) historyStack.push(cwd);
    await navigate(p);
  }

  async function goBack(): Promise<void> {
    const prev = historyStack.pop();
    if (prev !== undefined) await navigate(prev);
    syncButtons();
  }

  function goUp(): void {
    if (cwd === '/') return;
    void goTo(kernel.paths.dirname(cwd));
  }

  function cleanName(raw: string): string | null {
    const name = raw.trim();
    if (!name || name === '.' || name === '..' || name.includes('/') || name.length > 80) return null;
    return name;
  }

  function uniqueName(base: string): string {
    const names = new Set(items.map((i) => kernel.paths.basename(i.path)));
    if (!names.has(base)) return base;
    const dot = base.lastIndexOf('.');
    const stem = dot > 0 ? base.slice(0, dot) : base;
    const ext = dot > 0 ? base.slice(dot) : '';
    for (let n = 2; ; n += 1) {
      const candidate = `${stem} ${n}${ext}`;
      if (!names.has(candidate)) return candidate;
    }
  }

  function copyName(base: string): string {
    const names = new Set(items.map((i) => kernel.paths.basename(i.path)));
    const dot = base.lastIndexOf('.');
    const stem = dot > 0 ? base.slice(0, dot) : base;
    const ext = dot > 0 ? base.slice(dot) : '';
    for (let n = 2; ; n += 1) {
      const candidate = `${stem} (${n})${ext}`;
      if (!names.has(candidate)) return candidate;
    }
  }

  async function newFolder(): Promise<void> {
    const raw = await promptDialog({
      title: 'Nuova cartella',
      label: 'Nome della cartella',
      value: uniqueName('Nuova cartella'),
      confirmLabel: 'Crea',
    });
    if (raw === null) return;
    const name = cleanName(raw);
    if (!name) {
      ctx.notify({
        title: 'Nome non valido',
        body: 'Il nome non può essere vuoto, troppo lungo o contenere “/”.',
        tone: 'error',
        icon: 'warning',
      });
      return;
    }
    const target = kernel.paths.join(cwd, name);
    try {
      await kernel.fs.mkdir(target);
      selected = target;
      await refresh();
    } catch (error) {
      ctx.notify({ title: 'Cartella non creata', body: errorText(error), tone: 'error', icon: 'warning' });
    }
  }

  async function newFile(): Promise<void> {
    const raw = await promptDialog({
      title: 'Nuovo file',
      label: 'Nome del file',
      value: uniqueName('nuovo.txt'),
      confirmLabel: 'Crea',
    });
    if (raw === null) return;
    const name = cleanName(raw);
    if (!name) {
      ctx.notify({
        title: 'Nome non valido',
        body: 'Il nome non può essere vuoto, troppo lungo o contenere “/”.',
        tone: 'error',
        icon: 'warning',
      });
      return;
    }
    const target = kernel.paths.join(cwd, name);
    try {
      await kernel.fs.write(target, '');
      selected = target;
      await refresh();
    } catch (error) {
      ctx.notify({ title: 'File non creato', body: errorText(error), tone: 'error', icon: 'warning' });
    }
  }

  function copySelected(): void {
    const node = selectedNode();
    if (!node) return;
    setClipboard({ path: node.path, mode: 'copy' });
    renderList();
    syncButtons();
  }

  function cutSelected(): void {
    const node = selectedNode();
    if (!node || !canModify(node)) return;
    setClipboard({ path: node.path, mode: 'cut' });
    renderList();
    syncButtons();
  }

  async function paste(): Promise<void> {
    const clip = getClipboard();
    if (!clip) return;
    const src = clip.path;
    const base = kernel.paths.basename(src);
    let dest = kernel.paths.join(cwd, base);
    try {
      if (!(await kernel.fs.exists(src))) {
        setClipboard(null);
        ctx.notify({ title: 'Elemento non trovato', body: 'L’elemento copiato non esiste più.', tone: 'error', icon: 'warning' });
        return;
      }
      if (clip.mode === 'copy') {
        if (await kernel.fs.exists(dest)) dest = kernel.paths.join(cwd, copyName(base));
        await kernel.fs.copy(src, dest);
        selected = dest;
      } else {
        if (dest !== src && (await kernel.fs.exists(dest))) {
          ctx.notify({ title: 'Esiste già', body: `In questa cartella c’è già “${base}”.`, tone: 'error', icon: 'warning' });
          return;
        }
        await kernel.fs.move(src, dest);
        setClipboard(null);
        selected = dest;
      }
      await refresh();
    } catch (error) {
      ctx.notify({ title: 'Incolla non riuscito', body: errorText(error), tone: 'error', icon: 'warning' });
    }
  }

  async function renameSelected(): Promise<void> {
    const node = selectedNode();
    if (!node || !canModify(node)) return;
    const oldName = kernel.paths.basename(node.path);
    const raw = await promptDialog({
      title: 'Rinomina',
      label: 'Nuovo nome',
      value: oldName,
      confirmLabel: 'Rinomina',
    });
    if (raw === null) return;
    const name = cleanName(raw);
    if (!name) {
      ctx.notify({
        title: 'Nome non valido',
        body: 'Il nome non può essere vuoto, troppo lungo o contenere “/”.',
        tone: 'error',
        icon: 'warning',
      });
      return;
    }
    if (name === oldName) return;
    const target = kernel.paths.join(cwd, name);
    try {
      await kernel.fs.move(node.path, target);
      const clip = getClipboard();
      if (clip && clip.path === node.path) setClipboard({ ...clip, path: target });
      selected = target;
      await refresh();
    } catch (error) {
      ctx.notify({ title: 'Rinomina non riuscita', body: errorText(error), tone: 'error', icon: 'warning' });
    }
  }

  async function deleteSelected(): Promise<void> {
    const node = selectedNode();
    if (!node || !canModify(node)) return;
    const name = kernel.paths.basename(node.path);
    const body =
      node.kind === 'dir'
        ? `“${name}” e tutto ciò che contiene saranno eliminati.`
        : `“${name}” sarà eliminato.`;
    const ok = await confirmDialog({
      title: 'Eliminare?',
      body,
      confirmLabel: 'Elimina',
      danger: true,
    });
    if (!ok) return;
    try {
      await kernel.fs.remove(node.path);
      const clip = getClipboard();
      if (clip && (clip.path === node.path || clip.path.startsWith(node.path + '/'))) {
        setClipboard(null);
      }
      selected = null;
      await refresh();
    } catch (error) {
      ctx.notify({ title: 'Eliminazione non riuscita', body: errorText(error), tone: 'error', icon: 'warning' });
    }
  }

  function openRowMenu(x: number, y: number, node: FsNode): void {
    const mod = canModify(node);
    openMenu(
      [
        {
          label: node.kind === 'dir' ? 'Apri cartella' : 'Apri con Note',
          icon: node.kind === 'dir' ? 'folder' : 'file',
          action: () => openRow(node),
        },
        { separator: true },
        { label: 'Rinomina', icon: 'rename', disabled: !mod, action: () => void renameSelected() },
        {
          label: 'Copia',
          icon: 'copy',
          action: () => {
            setClipboard({ path: node.path, mode: 'copy' });
            renderList();
            syncButtons();
          },
        },
        {
          label: 'Taglia',
          icon: 'cut',
          disabled: !mod,
          action: () => {
            setClipboard({ path: node.path, mode: 'cut' });
            renderList();
            syncButtons();
          },
        },
        {
          label: 'Elimina',
          icon: 'trash',
          danger: true,
          disabled: !mod,
          action: () => void deleteSelected(),
        },
      ],
      x,
      y,
    );
  }

  function onDocMove(event: PointerEvent): void {
    if (!drag) return;
    if (!drag.active) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 8) return;
      drag.active = true;
      drag.ghost = h(
        'div',
        { class: 'files-ghost selectable' },
        h('span', { html: icon(drag.kind === 'dir' ? 'folder' : 'file', 16) }),
        drag.name,
      );
      document.body.appendChild(drag.ghost);
    }
    if (drag.ghost) {
      drag.ghost.style.left = `${event.clientX + 12}px`;
      drag.ghost.style.top = `${event.clientY + 12}px`;
    }
    const el = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
    const rowEl = el?.closest<HTMLElement>('.files-row[data-kind="dir"]') ?? null;
    const targetPath = rowEl?.dataset.path ?? null;
    const valid =
      !!targetPath &&
      !!drag &&
      targetPath !== drag.path &&
      !(drag.kind === 'dir' && targetPath.startsWith(drag.path + '/')) &&
      !kernel.fs.isReadonlyPath(targetPath);
    if (drag.drop && drag.drop !== rowEl) drag.drop.classList.remove('drop-target');
    drag.drop = valid ? rowEl : null;
    drag.drop?.classList.add('drop-target');
  }

  function onDocUp(): void {
    if (!drag) return;
    const d = drag;
    drag = null;
    d.drop?.classList.remove('drop-target');
    d.ghost?.remove();
    if (!d.active) return;
    const target = d.drop?.dataset.path;
    if (!target) return;
    const dest = kernel.paths.join(target, kernel.paths.basename(d.path));
    void (async () => {
      try {
        await kernel.fs.move(d.path, dest);
        selected = dest;
        await refresh();
      } catch (error) {
        ctx.notify({ title: 'Spostamento non riuscito', body: errorText(error), tone: 'error', icon: 'warning' });
      }
    })();
  }

  document.addEventListener('pointermove', onDocMove);
  document.addEventListener('pointerup', onDocUp);
  document.addEventListener('pointercancel', onDocUp);

  const unsubClip = subscribeClipboard(() => {
    renderList();
    syncButtons();
  });

  const unsubFs = kernel.fsEvents.subscribe((path) => {
    const inCwd =
      path === '/' ||
      path === cwd ||
      kernel.paths.dirname(path) === cwd ||
      path.startsWith(cwd + '/') ||
      cwd.startsWith(path + '/');
    if (!inCwd) return;
    void (async () => {
      const st = await kernel.fs.stat(cwd);
      if (!st || st.kind !== 'dir') {
        historyStack.push(HOME_DIR);
        await navigate(HOME_DIR);
        return;
      }
      await refresh();
    })();
  });

  function onReopen(nextArgs?: OpenArgs): void {
    if (!nextArgs?.file) return;
    void (async () => {
      const st = await kernel.fs.stat(nextArgs.file ?? '');
      if (!st) return;
      if (st.kind === 'dir') {
        await goTo(st.path);
        return;
      }
      const dir = kernel.paths.dirname(st.path);
      if (dir !== cwd) historyStack.push(cwd);
      await navigate(dir, st.path);
    })();
  }

  void (async () => {
    await refresh();
    if (args?.file) onReopen(args);
  })();

  return {
    onReopen,
    destroy() {
      unsubClip();
      unsubFs();
      document.removeEventListener('pointermove', onDocMove);
      document.removeEventListener('pointerup', onDocUp);
      document.removeEventListener('pointercancel', onDocUp);
      if (drag?.ghost) drag.ghost.remove();
      drag = null;
    },
  };
}

export const filesApp: AppDefinition = {
  id: 'file',
  name: 'File',
  description: 'Sfoglia, crea e organizza i tuoi file.',
  icon: 'file',
  size: { w: 900, h: 600 },
  min: { w: 560, h: 400 },
  mount: mountFiles,
};
