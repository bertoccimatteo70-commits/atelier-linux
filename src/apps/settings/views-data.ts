import { kernel } from '../../kernel';
import { isBackupShape } from '../../kernel/backup';
import { errorText } from '../../kernel/errors';
import { DOCS_DIR, NOTES_DIR, SYSTEM_DIR } from '../../kernel/version';
import { formatBytes, formatDateTime } from '../../system/format';
import { getInstalledApps } from '../../system/webapps';
import { confirmDialog, emptyState } from '../../ui/components';
import { h } from '../../ui/dom';
import { icon } from '../../ui/icons';
import type { SettingsView } from './shared';
import { exportBackup, statTile } from './shared';

const encoder = new TextEncoder();

function bytesOf(text: string): number {
  return encoder.encode(text).length;
}

function jsonBytes(value: unknown): number {
  try {
    return bytesOf(JSON.stringify(value));
  } catch {
    return 0;
  }
}

type Bucket = 'Note' | 'Documenti' | 'Sistema' | 'Altri';

function bucketOf(path: string): Bucket {
  if (path === NOTES_DIR || path.startsWith(NOTES_DIR + '/')) return 'Note';
  if (path === DOCS_DIR || path.startsWith(DOCS_DIR + '/')) return 'Documenti';
  if (path === SYSTEM_DIR || path.startsWith(SYSTEM_DIR + '/')) return 'Sistema';
  return 'Altri';
}

export function renderSpazio(v: SettingsView): void {
  const live = h('div', { class: 'set-space-live' }, h('div', { class: 'set-note' }, 'Calcolo dello spazio usato…'));

  const actions = h(
    'div',
    { class: 'set-inline-actions' },
    h(
      'button',
      { class: 'btn', type: 'button', onclick: () => v.ctx.openApp('file') },
      h('span', { html: icon('folder', 16) }),
      'Apri File',
    ),
    h(
      'button',
      { class: 'btn', type: 'button', onclick: () => v.ctx.openApp('note') },
      h('span', { html: icon('note', 16) }),
      'Apri Note',
    ),
    h(
      'button',
      { class: 'btn primary', type: 'button', onclick: () => void exportBackup(v.ctx) },
      h('span', { html: icon('download', 16) }),
      'Esporta copia',
    ),
  );

  v.main.append(
    v.head('Spazio e file', 'Quanto occupano file, impostazioni, app e copie.'),
    live,
    actions,
  );

  void (async () => {
    try {
      const backup = await kernel.exportAll();
      if (!v.isActive()) return;
      const files = backup.fs.filter((n) => n.kind === 'file');
      const buckets: Record<Bucket, { bytes: number; files: number }> = {
        Note: { bytes: 0, files: 0 },
        Documenti: { bytes: 0, files: 0 },
        Sistema: { bytes: 0, files: 0 },
        Altri: { bytes: 0, files: 0 },
      };
      let totalBytes = 0;
      const sized = files.map((n) => {
        const bytes = bytesOf(n.content ?? '');
        totalBytes += bytes;
        const b = buckets[bucketOf(n.path)];
        b.bytes += bytes;
        b.files += 1;
        return { node: n, bytes };
      });
      sized.sort((a, b) => b.bytes - a.bytes);

      const snapshot = await kernel.getLocalSnapshot();
      if (!v.isActive()) return;
      const settingsBytes = jsonBytes(backup.kv['settings'] ?? {});
      const installed = getInstalledApps();
      const customWall = backup.kv['settings']
        ? bytesOf(String((backup.kv['settings'] as { wallpaperCustom?: string }).wallpaperCustom ?? ''))
        : 0;
      const snapshotBytes = snapshot ? jsonBytes(snapshot) : 0;

      let estimateText = 'Non disponibile';
      let quotaText = '';
      let cacheText = 'Non disponibile';
      if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
        try {
          const est = await navigator.storage.estimate();
          if (!v.isActive()) return;
          if (est.usage !== undefined) {
            estimateText = formatBytes(est.usage);
            cacheText = formatBytes(est.usage);
          }
          if (est.quota !== undefined) quotaText = `di ${formatBytes(est.quota)} disponibili`;
        } catch {
          /* ignora */
        }
      }

      const bucketRows = (Object.keys(buckets) as Bucket[]).map((name) => {
        const b = buckets[name];
        return h(
          'div',
          { class: 'set-kv-row' },
          h('span', { class: 'set-kv-label' }, name),
          h('span', { class: 'set-kv-val' }, `${formatBytes(b.bytes)} · ${b.files} file`),
        );
      });

      const largest = sized.slice(0, 6);
      const largestList = h('div', { class: 'set-rows' });
      if (!largest.length) {
        largestList.appendChild(h('div', { class: 'set-empty-row' }, 'Nessun file salvato.'));
      }
      for (const item of largest) {
        largestList.appendChild(
          h(
            'div',
            { class: 'set-row' },
            h('span', { class: 'set-row-ic', html: icon('file', 17) }),
            h(
              'div',
              { class: 'set-row-main' },
              h('div', { class: 'set-row-title' }, kernel.paths.basename(item.node.path)),
              h(
                'div',
                { class: 'set-row-sub' },
                `${item.node.path} · ${formatBytes(item.bytes)} · ${formatDateTime(item.node.updatedAt)}`,
              ),
            ),
            h(
              'div',
              { class: 'set-row-actions' },
              h(
                'button',
                {
                  class: 'btn set-small-btn',
                  type: 'button',
                  onclick: () => v.ctx.openFile(item.node.path),
                },
                'Apri',
              ),
            ),
          ),
        );
      }

      const summary = h(
        'div',
        { class: 'set-cards' },
        h(
          'div',
          { class: 'set-stats' },
          statTile('File e note', formatBytes(totalBytes), `${files.length} file`),
          statTile('Dati del browser', estimateText, quotaText || 'Spazio usato da Atelier'),
          statTile('App web installate', String(installed.length), `${installed.filter((a) => a.pwa).length} PWA`),
          statTile('Copia locale', snapshot ? formatBytes(snapshotBytes) : 'Nessuna', snapshot ? formatDateTime(snapshot.at) : 'Crea un punto da Backup'),
        ),
        v.card('Cartelle', 'Testo salvato nei file del sistema (i file di Sistema sono di sola lettura).', h('div', { class: 'set-kv-list' }, bucketRows), true),
        v.card(
          'Altri dati',
          'Impostazioni, sfondo personalizzato, app installate e copia di ripristino.',
          h(
            'div',
            { class: 'set-kv-list' },
            h('div', { class: 'set-kv-row' }, h('span', { class: 'set-kv-label' }, 'Impostazioni'), h('span', { class: 'set-kv-val' }, formatBytes(settingsBytes))),
            h('div', { class: 'set-kv-row' }, h('span', { class: 'set-kv-label' }, 'Sfondo personalizzato'), h('span', { class: 'set-kv-val' }, customWall > 0 ? formatBytes(customWall) : 'Nessuno')),
            h('div', { class: 'set-kv-row' }, h('span', { class: 'set-kv-label' }, 'App installate'), h('span', { class: 'set-kv-val' }, `${installed.length} · ${formatBytes(jsonBytes(installed))}`)),
            h('div', { class: 'set-kv-row' }, h('span', { class: 'set-kv-label' }, 'Copia locale di ripristino'), h('span', { class: 'set-kv-val' }, snapshot ? `${formatBytes(snapshotBytes)} · ${formatDateTime(snapshot.at)}` : 'Nessuna')),
            h('div', { class: 'set-kv-row' }, h('span', { class: 'set-kv-label' }, 'Cache offline del browser'), h('span', { class: 'set-kv-val' }, cacheText)),
          ),
          true,
        ),
        v.card(
          'File più pesanti',
          'I file più grandi salvati in Atelier. Aprili per modificarli o eliminali da File.',
          largestList,
          true,
        ),
        h(
          'p',
          { class: 'set-foot-note' },
          'Lo spazio è condiviso con il sito: il browser può chiedere più spazio se serve. Per liberare spazio elimina file da File o rimuovi lo sfondo personalizzato da Aspetto.',
        ),
      );
      live.replaceWith(summary);
    } catch (error) {
      if (!v.isActive()) return;
      live.replaceChildren(
        emptyState({
          icon: 'warning',
          title: 'Non riesco a calcolare lo spazio',
          text: errorText(error),
        }),
      );
    }
  })();
}

export function renderDati(v: SettingsView): void {
  const fileInput = h('input', {
    type: 'file',
    accept: 'application/json,.json',
    class: 'set-file-input',
    'aria-hidden': 'true',
    tabindex: '-1',
  });

  async function doImport(file: File): Promise<void> {
    try {
      if (file.size > 10 * 1024 * 1024) {
        v.notify('File troppo grande', 'Una copia di Atelier Linux pesa molto meno di 10 MB.', 'error');
        return;
      }
      const text = await file.text();
      let data: unknown;
      try {
        data = JSON.parse(text);
      } catch {
        v.notify('Copia non valida', 'Il file non è una copia di Atelier Linux.', 'error');
        return;
      }
      if (!isBackupShape(data)) {
        v.notify('Copia non valida', 'Il file non è una copia di Atelier Linux.', 'error');
        return;
      }
      const ok = await confirmDialog({
        title: 'Importare la copia?',
        body: 'File, note, impostazioni e app attuali saranno sostituiti con quelli della copia. Prima salvo un punto di ripristino locale del tuo stato. Il sistema si riavvierà.',
        confirmLabel: 'Importa',
        danger: true,
      });
      if (!ok) return;
      await kernel.importAll(data);
      v.notify('Copia importata', 'Il sistema si riavvia…', 'success');
      window.setTimeout(() => location.reload(), 700);
    } catch (error) {
      v.notify('Importazione non riuscita', errorText(error), 'error');
    }
  }

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (file) void doImport(file);
  });

  async function doReset(): Promise<void> {
    const ok = await confirmDialog({
      title: 'Cancellare tutto?',
      body: 'File, note, impostazioni e app installate tornano come all’inizio. Prima salvo un punto di ripristino locale, ma l’operazione non si può annullare da sola. Il sistema si riavvierà.',
      confirmLabel: 'Cancella tutto',
      danger: true,
    });
    if (!ok) return;
    try {
      await kernel.resetAll();
      v.notify('Sistema ripristinato', 'Il sistema si riavvia…', 'success');
      window.setTimeout(() => location.reload(), 700);
    } catch (error) {
      v.notify('Ripristino non riuscito', errorText(error), 'error');
    }
  }

  const exportBtn = h(
    'button',
    { class: 'btn primary', type: 'button', onclick: () => void exportBackup(v.ctx) },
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

  const snapBox = h('div', { class: 'set-note' }, 'Controllo del punto di ripristino…');
  const snapActions = h('div', { class: 'set-inline-actions' });

  async function refreshSnapshot(): Promise<void> {
    const snap = await kernel.getLocalSnapshot().catch(() => null);
    if (!v.isActive()) return;
    snapBox.className = 'set-row-sub';
    snapBox.textContent = snap
      ? `Ultimo punto: ${formatDateTime(snap.at)} · ${formatBytes(jsonBytes(snap))}. Contiene file, note, impostazioni e app.`
      : 'Nessun punto di ripristino locale. Creane uno prima di fare esperimenti.';
    snapActions.replaceChildren(
      h(
        'button',
        {
          class: 'btn set-small-btn',
          type: 'button',
          onclick: () => {
            void kernel
              .createLocalSnapshot()
              .then(() => {
                v.notify('Punto di ripristino creato', 'Puoi tornare a questo stato quando vuoi.', 'success');
                void refreshSnapshot();
              })
              .catch((error: unknown) => {
                v.notify('Punto non creato', errorText(error), 'error');
              });
          },
        },
        h('span', { html: icon('archive', 15) }),
        snap ? 'Aggiorna punto' : 'Crea punto',
      ),
    );
    if (snap) {
      snapActions.append(
        h(
          'button',
          {
            class: 'btn set-small-btn',
            type: 'button',
            onclick: () => {
              void (async () => {
                const ok = await confirmDialog({
                  title: 'Ripristinare il punto locale?',
                  body: `File, note, impostazioni e app tornano allo stato del ${formatDateTime(snap.at)}. Prima salvo un punto con lo stato attuale. Il sistema si riavvierà.`,
                  confirmLabel: 'Ripristina',
                });
                if (!ok) return;
                try {
                  await kernel.restoreLocalSnapshot();
                  v.notify('Ripristino fatto', 'Il sistema si riavvia…', 'success');
                  window.setTimeout(() => location.reload(), 700);
                } catch (error) {
                  v.notify('Ripristino non riuscito', errorText(error), 'error');
                }
              })();
            },
          },
          h('span', { html: icon('reset', 15) }),
          'Ripristina',
        ),
        h(
          'button',
          {
            class: 'btn ghost set-small-btn set-danger-ghost',
            type: 'button',
            onclick: () => {
              void (async () => {
                const ok = await confirmDialog({
                  title: 'Eliminare il punto di ripristino?',
                  body: 'Potrai crearne uno nuovo in seguito.',
                  confirmLabel: 'Elimina',
                  danger: true,
                });
                if (!ok) return;
                await kernel.deleteLocalSnapshot().catch(() => undefined);
                void refreshSnapshot();
              })();
            },
          },
          h('span', { html: icon('trash', 15) }),
          'Elimina',
        ),
      );
    }
  }
  void refreshSnapshot();

  v.main.append(
    v.head('Backup e ripristino', 'Porta i tuoi dati con te o torna indietro nel tempo. Tutto resta in questo browser.'),
    h(
      'div',
      { class: 'set-cards' },
      v.card(
        'Esporta copia',
        'Scarica un file con tutti i file, le note, le impostazioni, le app installate e il tuo sfondo.',
        exportBtn,
      ),
      v.card(
        'Importa copia',
        'Sostituisce i dati attuali con quelli di una copia esportata prima. Prima salvo un punto di ripristino locale.',
        h('div', { class: 'set-btn-row' }, importBtn, fileInput),
      ),
      v.card(
        'Punto di ripristino locale',
        'Una copia salvata dentro Atelier, senza file da scaricare. Atelier la aggiorna da sola prima di importare, ripristinare o azzerare.',
        h('div', { class: 'set-stack' }, snapBox, snapActions),
        true,
      ),
      v.card(
        'Cancella tutto',
        'Riporta il sistema ai dati di partenza: benvenuto, guida e impostazioni predefinite. Le app installate vengono rimosse.',
        resetBtn,
      ),
    ),
    h('p', { class: 'set-foot-note' }, 'Niente esce da questo browser. Nessun server, nessun account.'),
  );
}

