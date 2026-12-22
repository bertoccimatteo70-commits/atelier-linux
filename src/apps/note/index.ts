import { kernel } from '../../kernel';
import { errorText } from '../../kernel/errors';
import { confirmDialog, emptyState } from '../../ui/components';
import { clear, h } from '../../ui/dom';
import { icon } from '../../ui/icons';
import type { AppContext, AppDefinition, AppInstance, OpenArgs } from '../../system/types';
import { NOTES_DIR } from '../../kernel/version';

interface NoteItem {
  name: string;
  path: string;
  updatedAt: number;
  content: string;
}

function displayTitle(name: string): string {
  return name.replace(/\.txt$/i, '');
}

function isInNotes(path: string): boolean {
  return kernel.paths.dirname(path) === NOTES_DIR;
}

function validTitle(name: string): boolean {
  return name.length > 0 && name.length <= 60 && !name.includes('/') && name !== '.' && name !== '..';
}

function mountNote(ctx: AppContext, args?: OpenArgs): AppInstance {
  const root = h('div', { class: 'app note-app' });
  ctx.win.body.appendChild(root);

  let notes: NoteItem[] = [];
  let current: string | null = null;
  let currentReadonly = false;
  let currentInNotes = false;
  let lastSaved = '';
  let dirty = false;
  let saveTimer: number | null = null;
  let query = '';
  let compact = false;

  const newBtn = h(
    'button',
    { class: 'btn primary note-new', type: 'button', onclick: () => void createNote() },
    h('span', { html: icon('plus', 16) }),
    'Nuova nota',
  );
  const searchInput = h('input', {
    class: 'input note-search',
    type: 'search',
    placeholder: 'Cerca nelle note',
    'aria-label': 'Cerca nelle note',
    autocomplete: 'off',
  });
  const list = h('div', { class: 'note-list', role: 'list' });
  const side = h('aside', { class: 'note-side' }, newBtn, searchInput, list);

  const backBtn = h('button', {
    class: 'icon-btn note-back',
    type: 'button',
    'aria-label': 'Torna all’elenco',
    title: 'Elenco note',
    html: icon('back', 18),
    onclick: () => showList(),
  });
  const titleInput = h('input', {
    class: 'note-title',
    type: 'text',
    placeholder: 'Titolo della nota',
    'aria-label': 'Titolo della nota',
    autocomplete: 'off',
    spellcheck: false,
  });
  const statusEl = h('span', { class: 'note-status' }, '');
  const delBtn = h('button', {
    class: 'icon-btn note-del',
    type: 'button',
    'aria-label': 'Elimina nota',
    title: 'Elimina nota',
    html: icon('trash', 18),
    onclick: () => void removeCurrent(),
  });
  const head = h('div', { class: 'note-head' }, backBtn, titleInput, statusEl, delBtn);
  const text = h('textarea', {
    class: 'note-text',
    placeholder: 'Scrivi qui…',
    'aria-label': 'Testo della nota',
    spellcheck: 'false',
  });
  const editor = h('section', { class: 'note-editor' }, head, text);
  const emptyMain = h('div', { class: 'note-empty' });
  const main = h('section', { class: 'note-main' }, emptyMain, editor);
  root.append(side, main);

  function setStatus(value: string): void {
    statusEl.textContent = value;
  }

  function updateEmpty(): void {
    clear(emptyMain);
    if (notes.length === 0) {
      emptyMain.appendChild(
        emptyState({
          icon: 'note',
          title: 'Nessuna nota',
          text: 'Le note sono file di testo nella cartella Note. Scrivi la prima.',
          action: { label: 'Nuova nota', icon: 'plus', run: () => void createNote() },
        }),
      );
    } else {
      emptyMain.appendChild(
        emptyState({
          icon: 'note',
          title: 'Scegli una nota',
          text: 'Scegli una nota dall’elenco o scrivine una nuova.',
          action: { label: 'Nuova nota', icon: 'plus', run: () => void createNote() },
        }),
      );
    }
  }

  function renderList(): void {
    clear(list);
    const q = query.trim().toLowerCase();
    const filtered = notes.filter(
      (n) =>
        !q || displayTitle(n.name).toLowerCase().includes(q) || n.content.toLowerCase().includes(q),
    );
    if (!filtered.length) {
      list.appendChild(
        h(
          'div',
          { class: 'note-list-empty' },
          q ? 'Nessuna nota trovata.' : 'Nessuna nota. Creane una per iniziare.',
        ),
      );
    } else {
      for (const n of filtered) {
        list.appendChild(
          h(
            'button',
            {
              class: `note-item${n.path === current ? ' active' : ''}`,
              type: 'button',
              'aria-current': n.path === current ? 'true' : undefined,
              onclick: () => void openNote(n.path),
            },
            h('span', { class: 'note-item-title' }, displayTitle(n.name)),
            h('span', { class: 'note-item-sub' }, n.content.trim().slice(0, 64) || 'Nota vuota'),
          ),
        );
      }
    }
    updateEmpty();
  }

  async function refreshList(): Promise<void> {
    try {
      const nodes = await kernel.fs.list(NOTES_DIR);
      notes = nodes
        .filter((n) => n.kind === 'file')
        .map((n) => ({
          name: kernel.paths.basename(n.path),
          path: n.path,
          updatedAt: n.updatedAt,
          content: n.content ?? '',
        }))
        .sort((a, b) => b.updatedAt - a.updatedAt);
    } catch {
      notes = [];
    }
    renderList();
  }

  async function saveNow(): Promise<void> {
    if (!current || currentReadonly || !dirty) return;
    const path = current;
    const value = text.value;
    dirty = false;
    try {
      await kernel.fs.write(path, value);
      lastSaved = value;
      setStatus('Salvato');
    } catch (error) {
      dirty = true;
      setStatus('Non salvato');
      ctx.notify({
        title: 'Salvataggio non riuscito',
        body: errorText(error),
        tone: 'error',
        icon: 'warning',
      });
    }
  }

  async function flushSave(): Promise<void> {
    if (saveTimer !== null) {
      window.clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (dirty) await saveNow();
  }

  function currentTitle(): string {
    return current ? kernel.paths.basename(current) : '';
  }

  function restoreTitle(): void {
    if (!current) return;
    const base = currentTitle();
    titleInput.value = currentInNotes ? displayTitle(base) : currentReadonly ? base : base;
  }

  async function openNote(path: string, focus = false): Promise<void> {
    await flushSave();
    let readOnly = false;
    let content = '';
    try {
      const st = await kernel.fs.stat(path);
      if (!st || st.kind !== 'file') {
        ctx.notify({ title: 'Nota non trovata', body: path, tone: 'error', icon: 'warning' });
        return;
      }
      content = await kernel.fs.read(path);
      readOnly = !!st.readonly || kernel.fs.isReadonlyPath(path);
    } catch (error) {
      ctx.notify({ title: 'Impossibile aprire la nota', body: errorText(error), tone: 'error', icon: 'warning' });
      return;
    }
    current = kernel.paths.normalize(path);
    currentReadonly = readOnly;
    currentInNotes = isInNotes(current) && !readOnly;
    lastSaved = content;
    dirty = false;
    text.value = content;
    text.readOnly = readOnly;
    titleInput.value = currentInNotes
      ? displayTitle(kernel.paths.basename(current))
      : kernel.paths.basename(current);
    titleInput.disabled = !currentInNotes;
    delBtn.hidden = !currentInNotes;
    root.classList.add('has-doc');
    root.classList.toggle('readonly', readOnly);
    setStatus(readOnly ? 'Sola lettura' : 'Salvato');
    ctx.win.setTitle(`Note — ${kernel.paths.basename(current)}`);
    renderList();
    if (focus) text.focus();
  }

  function clearDoc(): void {
    current = null;
    currentReadonly = false;
    currentInNotes = false;
    dirty = false;
    lastSaved = '';
    text.value = '';
    titleInput.value = '';
    titleInput.disabled = false;
    delBtn.hidden = false;
    root.classList.remove('has-doc', 'readonly');
    setStatus('');
    ctx.win.setTitle('Note');
    renderList();
  }

  function showList(): void {
    if (compact) root.classList.remove('has-doc');
  }

  async function createNote(): Promise<void> {
    await flushSave();
    let n = 1;
    while (await kernel.fs.exists(`${NOTES_DIR}/Nota ${n}.txt`)) n += 1;
    const path = `${NOTES_DIR}/Nota ${n}.txt`;
    try {
      await kernel.fs.write(path, '');
    } catch (error) {
      ctx.notify({ title: 'Impossibile creare la nota', body: errorText(error), tone: 'error', icon: 'warning' });
      return;
    }
    await refreshList();
    await openNote(path, true);
  }

  async function removeCurrent(): Promise<void> {
    if (!current || !currentInNotes) return;
    const name = displayTitle(kernel.paths.basename(current));
    const ok = await confirmDialog({
      title: 'Eliminare la nota?',
      body: `“${name}” sarà eliminata anche da File e dal terminale.`,
      confirmLabel: 'Elimina',
      danger: true,
    });
    if (!ok) return;
    const path = current;
    if (saveTimer !== null) {
      window.clearTimeout(saveTimer);
      saveTimer = null;
    }
    dirty = false;
    try {
      await kernel.fs.remove(path);
    } catch (error) {
      ctx.notify({ title: 'Eliminazione non riuscita', body: errorText(error), tone: 'error', icon: 'warning' });
      return;
    }
    clearDoc();
    if (compact) showList();
  }

  async function renameCurrent(): Promise<void> {
    if (!current || !currentInNotes || currentReadonly) return;
    const wanted = titleInput.value.trim().replace(/\.txt$/i, '');
    const oldTitle = current ? displayTitle(currentTitle()) : '';
    if (wanted === oldTitle) return;
    if (!validTitle(wanted)) {
      ctx.notify({
        title: 'Titolo non valido',
        body: 'Scrivi un titolo senza “/” e di al massimo 60 caratteri.',
        tone: 'error',
        icon: 'warning',
      });
      restoreTitle();
      return;
    }
    const target = `${NOTES_DIR}/${wanted}.txt`;
    if (await kernel.fs.exists(target)) {
      ctx.notify({
        title: 'Titolo già usato',
        body: 'Esiste già una nota con questo titolo.',
        tone: 'error',
        icon: 'warning',
      });
      restoreTitle();
      return;
    }
    const old = current;
    try {
      await flushSave();
      await kernel.fs.move(old, target);
    } catch (error) {
      ctx.notify({ title: 'Rinomina non riuscita', body: errorText(error), tone: 'error', icon: 'warning' });
      restoreTitle();
      return;
    }
    current = target;
    ctx.win.setTitle(`Note — ${kernel.paths.basename(target)}`);
    await refreshList();
  }

  titleInput.addEventListener('blur', () => void renameCurrent());
  titleInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      titleInput.blur();
    } else if (event.key === 'Escape') {
      restoreTitle();
      titleInput.blur();
    }
  });

  text.addEventListener('input', () => {
    if (!current || currentReadonly) return;
    dirty = true;
    setStatus('Salvataggio…');
    if (saveTimer !== null) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      saveTimer = null;
      void saveNow();
    }, 400);
  });

  searchInput.addEventListener('input', () => {
    query = searchInput.value;
    renderList();
  });

  let lastEventPath = '';
  let handling = false;
  async function onFsEvent(path: string): Promise<void> {
    if (path === '/' || path === NOTES_DIR) {
      await refreshList();
      return;
    }
    if (kernel.paths.dirname(path) !== NOTES_DIR) return;
    await refreshList();
    if (!current || handling) return;
    if (path !== current) return;
    handling = true;
    lastEventPath = path;
    try {
      const st = await kernel.fs.stat(current);
      if (!st || st.kind !== 'file') {
        if (current && !dirty) {
          clearDoc();
          if (compact) showList();
        }
        return;
      }
      const disk = await kernel.fs.read(current);
      if (currentReadonly) {
        lastSaved = disk;
        text.value = disk;
      } else if (disk !== lastSaved && !dirty) {
        lastSaved = disk;
        text.value = disk;
        setStatus('Aggiornato');
      }
      void lastEventPath;
    } catch {
      /* ignora */
    } finally {
      handling = false;
    }
  }

  const unsubFs = kernel.fsEvents.subscribe((path) => {
    void onFsEvent(path);
  });

  const layout = (): void => {
    const next = root.clientWidth < 660;
    if (next === compact) return;
    compact = next;
    root.classList.toggle('compact', compact);
    if (compact && !current) root.classList.remove('has-doc');
  };
  const observer = new ResizeObserver(layout);
  observer.observe(root);
  layout();

  function onReopen(nextArgs?: OpenArgs): void {
    if (nextArgs?.file) {
      void openNote(nextArgs.file, true);
      return;
    }
    if (nextArgs?.file === undefined && nextArgs?.query === undefined && nextArgs?.view === undefined) {
      text.focus();
    }
  }

  root.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      void flushSave();
    }
  });

  void (async () => {
    await refreshList();
    if (args?.file) await openNote(args.file);
  })();

  return {
    onReopen,
    destroy() {
      const pending = dirty;
      if (saveTimer !== null) {
        window.clearTimeout(saveTimer);
        saveTimer = null;
      }
      if (pending) void saveNow();
      unsubFs();
      observer.disconnect();
    },
  };
}

export const noteApp: AppDefinition = {
  id: 'note',
  name: 'Note',
  description: 'Scrivi e organizza le tue note.',
  icon: 'note',
  size: { w: 860, h: 580 },
  min: { w: 520, h: 380 },
  mount: mountNote,
};
