import { kernel } from '../../kernel';
import type { FsNode } from '../../kernel/types';
import { NOTES_DIR } from '../../kernel/version';
import type { AppId } from '../../system/types';
import { listAvailableApps } from '../registry';

export type SearchAction =
  | { type: 'app'; id: AppId }
  | { type: 'file'; path: string }
  | { type: 'settings'; view: string }
  | { type: 'guide' };

export type SearchKind = 'app' | 'file' | 'note' | 'settings' | 'guide';

export interface SearchItem {
  kind: SearchKind;
  title: string;
  subtitle?: string;
  snippet?: string;
  action: SearchAction;
}

export interface SearchGroup {
  kind: SearchKind;
  label: string;
  items: SearchItem[];
}

const SETTINGS_INDEX = [
  {
    view: 'aspetto',
    title: 'Aspetto',
    words: 'sfondo sfondi wallpaper tema chiaro scuro automatico colore accento personalizzato vetro liquid glass blur trasparenza animazioni prestazioni icone dimensione interfaccia',
  },
  {
    view: 'scrivania',
    title: 'Scrivania e dock',
    words: 'scrivania desktop icone dock taskbar barra nomi dimensione',
  },
  {
    view: 'applicazioni',
    title: 'Applicazioni',
    words: 'applicazioni app installate disinstalla disattiva riattiva negozio',
  },
  {
    view: 'web',
    title: 'PWA e app web',
    words: 'pwa app web siti scheda finestra predefinite browser installa disinstalla',
  },
  {
    view: 'notifiche',
    title: 'Notifiche e permessi',
    words: 'notifiche avvisi permessi suoni toast browser memoria persistente',
  },
  {
    view: 'tempo',
    title: 'Lingua, data e ora',
    words: 'lingua data ora orologio 24 secondi formato locale fuso',
  },
  {
    view: 'spazio',
    title: 'Spazio e file',
    words: 'spazio file archivio memoria pulisci esporta occupato',
  },
  {
    view: 'dati',
    title: 'Backup e ripristino',
    words: 'dati backup copia ripristino importa esporta snapshot punto cancella tutto',
  },
  {
    view: 'sistema',
    title: 'Sistema',
    words: 'sistema nome utente modalità automatica desktop tablet riavvia',
  },
  {
    view: 'informazioni',
    title: 'Informazioni e processi',
    words: 'informazioni versione kernel rilascio tempo attività uptime processi monitor',
  },
];

async function walk(dir: string, acc: FsNode[]): Promise<void> {
  let children: FsNode[] = [];
  try {
    children = await kernel.fs.list(dir);
  } catch {
    return;
  }
  for (const c of children) {
    if (c.kind === 'dir') await walk(c.path, acc);
    else acc.push(c);
  }
}

function snippetAround(content: string, needle: string): string | undefined {
  const idx = content.toLowerCase().indexOf(needle);
  if (idx < 0) return undefined;
  const start = Math.max(0, idx - 36);
  const end = Math.min(content.length, idx + needle.length + 52);
  const piece = content.slice(start, end).replace(/\s+/g, ' ').trim();
  return `${start > 0 ? '…' : ''}${piece}${end < content.length ? '…' : ''}`;
}

export async function searchAll(rawQuery: string): Promise<SearchGroup[]> {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const groups: SearchGroup[] = [];

  const appItems: SearchItem[] = listAvailableApps()
    .filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        (a.category ?? '').toLowerCase().includes(q),
    )
    .map((a) => ({
      kind: 'app',
      title: a.name,
      subtitle:
        a.kind === 'web'
          ? `${a.category ?? 'App web'} · ${a.pwa ? 'PWA' : 'Sito web'}`
          : a.description,
      action: { type: 'app', id: a.id },
    }));
  if (appItems.length) groups.push({ kind: 'app', label: 'Applicazioni', items: appItems });

  const nodes: FsNode[] = [];
  await walk('/', nodes);
  const files: SearchItem[] = [];
  const notes: SearchItem[] = [];
  let guideContent = '';
  for (const n of nodes) {
    if (n.path === '/sistema/guida.txt') {
      guideContent = n.content ?? '';
      continue;
    }
    const name = kernel.paths.basename(n.path);
    const content = n.content ?? '';
    const inNotes = kernel.paths.dirname(n.path) === NOTES_DIR;
    const inName = name.toLowerCase().includes(q);
    const inContent = content.toLowerCase().includes(q);
    if (!inName && !inContent) continue;
    const title = inNotes ? name.replace(/\.txt$/i, '') : name;
    const item: SearchItem = {
      kind: inNotes ? 'note' : 'file',
      title,
      subtitle: n.path,
      snippet: inContent ? snippetAround(content, q) : undefined,
      action: { type: 'file', path: n.path },
    };
    if (inNotes) notes.push(item);
    else files.push(item);
  }
  if (files.length) groups.push({ kind: 'file', label: 'File', items: files.slice(0, 12) });
  if (notes.length) groups.push({ kind: 'note', label: 'Note', items: notes.slice(0, 12) });

  const settingsItems: SearchItem[] = SETTINGS_INDEX.filter(
    (s) => s.title.toLowerCase().includes(q) || s.words.includes(q),
  ).map((s) => ({
    kind: 'settings',
    title: s.title,
    subtitle: `Impostazioni › ${s.title}`,
    action: { type: 'settings', view: s.view },
  }));
  if (settingsItems.length) {
    groups.push({ kind: 'settings', label: 'Impostazioni', items: settingsItems });
  }

  if (!guideContent) {
    try {
      guideContent = await kernel.fs.read('/sistema/guida.txt');
    } catch {
      guideContent = '';
    }
  }
  const guideItems: SearchItem[] = [];
  if (guideContent) {
    const sections: { title: string; body: string }[] = [];
    for (const chunk of guideContent.split(/\n(?=## )/)) {
      const m = chunk.match(/^## (.+)\n?([\s\S]*)$/);
      if (m && m[1] && m[2]) sections.push({ title: m[1].trim(), body: m[2].trim() });
    }
    for (const sec of sections) {
      const hitTitle = sec.title.toLowerCase().includes(q);
      const hitBody = sec.body.toLowerCase().includes(q);
      if (!hitTitle && !hitBody) continue;
      guideItems.push({
        kind: 'guide',
        title: sec.title,
        subtitle: 'Guida di Atelier Linux',
        snippet: hitBody ? snippetAround(sec.body, q) : undefined,
        action: { type: 'guide' },
      });
    }
  }
  if (guideItems.length) groups.push({ kind: 'guide', label: 'Guida', items: guideItems });

  return groups;
}
