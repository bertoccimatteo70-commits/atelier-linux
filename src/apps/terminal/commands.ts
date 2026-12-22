import { kernel } from '../../kernel';
import { errorText } from '../../kernel/errors';
import type { FsNode } from '../../kernel/types';
import { HOME_DIR } from '../../kernel/version';
import type { AppId } from '../../system/types';

export interface CmdHooks {
  getCwd(): string;
  setCwd(path: string): void;
  openApp(id: AppId): void;
  openFile(path: string): void;
  clearScreen(): void;
  listApps(): { id: AppId; name: string }[];
}

export interface CmdResult {
  out: string;
  err: string;
}

export const COMMAND_NAMES = [
  'ls',
  'cd',
  'pwd',
  'mkdir',
  'touch',
  'cat',
  'echo',
  'rm',
  'mv',
  'cp',
  'ps',
  'kill',
  'open',
  'clear',
  'help',
  'whoami',
  'uname',
  'date',
  'grep',
  'wc',
  'head',
  'tail',
  'sort',
] as const;

const HELP_TEXT = `Comandi disponibili:
  ls [percorso]        elenca i file
  cd [cartella]        cambia cartella
  pwd                  mostra la cartella attuale
  mkdir <cartella>     crea una cartella
  touch <file>         crea un file vuoto
  cat [file]           mostra il contenuto
  echo <testo>         scrive del testo
  rm [-r] <file>       elimina (con -r anche cartelle)
  mv <a> <b>           sposta o rinomina
  cp [-r] <a> <b>      copia (con -r anche cartelle)
  ps                   elenca i processi
  kill <numero>        termina un processo
  open <app|file>      apre un'app o un file
  clear                pulisce lo schermo
  whoami               mostra l'utente
  uname                mostra il sistema
  date                 mostra data e ora
  help                 mostra questo elenco

Testo e tubi:
  comando > file       scrive l'uscita su un file
  comando >> file      aggiunge a un file
  comando | comando    passa l'uscita al comando dopo
  grep [-i] [-n] testo [file...]
  wc [-l] [-w] [-c] [file...]
  head [-n N] [file...]   prime righe
  tail [-n N] [file...]   ultime righe
  sort [-r] [file...]     ordina le righe
`;

function ok(out = ''): CmdResult {
  return { out, err: '' };
}

function fail(err: string): CmdResult {
  return { out: '', err: err.endsWith('\n') ? err : err + '\n' };
}

function resolve(h: CmdHooks, arg: string): string {
  return kernel.paths.resolve(h.getCwd(), arg);
}

function splitLines(text: string): string[] {
  const lines = text.split('\n');
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

async function collectInputs(
  files: string[],
  stdin: string,
  h: CmdHooks,
  cmd: string,
  errs: string[],
): Promise<{ name: string; text: string }[]> {
  if (!files.length) return [{ name: '', text: stdin }];
  const out: { name: string; text: string }[] = [];
  for (const f of files) {
    const p = resolve(h, f);
    try {
      const st = await kernel.fs.stat(p);
      if (!st) {
        errs.push(`${cmd}: “${f}” non esiste.\n`);
        continue;
      }
      if (st.kind !== 'file') {
        errs.push(`${cmd}: “${f}” è una cartella.\n`);
        continue;
      }
      out.push({ name: f, text: await kernel.fs.read(p) });
    } catch (error) {
      errs.push(`${cmd}: ${errorText(error)}\n`);
    }
  }
  return out;
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, ' ');
}

async function cmdLs(args: string[], h: CmdHooks): Promise<CmdResult> {
  const targets = args.length ? args : ['.'];
  let out = '';
  let err = '';
  for (const t of targets) {
    const p = resolve(h, t);
    try {
      const st = await kernel.fs.stat(p);
      if (!st) {
        err += `ls: “${t}” non esiste.\n`;
        continue;
      }
      if (st.kind === 'file') {
        out += kernel.paths.basename(p) + '\n';
        continue;
      }
      const children = await kernel.fs.list(p);
      if (targets.length > 1) out += `${t}:\n`;
      if (children.length) {
        out +=
          children
            .map((c: FsNode) => kernel.paths.basename(c.path) + (c.kind === 'dir' ? '/' : ''))
            .join('   ') + '\n';
      }
      if (targets.length > 1) out += '\n';
    } catch (error) {
      err += `ls: ${errorText(error)}\n`;
    }
  }
  return { out, err };
}

async function cmdCd(args: string[], h: CmdHooks): Promise<CmdResult> {
  const target = args[0] ? resolve(h, args[0]) : HOME_DIR;
  try {
    const st = await kernel.fs.stat(target);
    if (!st) return fail(`cd: “${args[0] ?? '~'}” non esiste.`);
    if (st.kind !== 'dir') return fail(`cd: “${args[0] ?? '~'}” non è una cartella.`);
    h.setCwd(target);
    return ok();
  } catch (error) {
    return fail(`cd: ${errorText(error)}`);
  }
}

async function cmdMkdir(args: string[], h: CmdHooks): Promise<CmdResult> {
  if (!args.length) return fail('mkdir: manca il nome della cartella.');
  let err = '';
  for (const a of args) {
    try {
      await kernel.fs.mkdir(resolve(h, a));
    } catch (error) {
      err += `mkdir: ${errorText(error)}\n`;
    }
  }
  return { out: '', err };
}

async function cmdTouch(args: string[], h: CmdHooks): Promise<CmdResult> {
  if (!args.length) return fail('touch: manca il nome del file.');
  let err = '';
  for (const a of args) {
    const p = resolve(h, a);
    try {
      const st = await kernel.fs.stat(p);
      if (st && st.kind === 'dir') {
        err += `touch: “${a}” è una cartella.\n`;
        continue;
      }
      if (st) {
        const content = await kernel.fs.read(p);
        await kernel.fs.write(p, content);
      } else {
        await kernel.fs.write(p, '');
      }
    } catch (error) {
      err += `touch: ${errorText(error)}\n`;
    }
  }
  return { out: '', err };
}

async function cmdCat(args: string[], stdin: string, h: CmdHooks): Promise<CmdResult> {
  if (!args.length) return ok(stdin);
  let out = '';
  let err = '';
  for (const a of args) {
    const p = resolve(h, a);
    try {
      const st = await kernel.fs.stat(p);
      if (!st) {
        err += `cat: “${a}” non esiste.\n`;
        continue;
      }
      if (st.kind !== 'file') {
        err += `cat: “${a}” è una cartella.\n`;
        continue;
      }
      const content = await kernel.fs.read(p);
      out += content;
      if (content && !content.endsWith('\n') && args.length > 1) out += '\n';
    } catch (error) {
      err += `cat: ${errorText(error)}\n`;
    }
  }
  return { out, err };
}
