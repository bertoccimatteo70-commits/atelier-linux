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
  'sysinfo',
  'df',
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
  sysinfo              mostra kernel, versione e processi
  df                   mostra lo spazio usato dai file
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

async function cmdRm(args: string[], h: CmdHooks): Promise<CmdResult> {
  let recursive = false;
  const targets: string[] = [];
  for (const a of args) {
    if (a === '-r' || a === '-R') recursive = true;
    else if (a.startsWith('-') && a.length > 1) return fail(`rm: opzione non riconosciuta: ${a}`);
    else targets.push(a);
  }
  if (!targets.length) return fail('rm: manca il file da eliminare.');
  let err = '';
  for (const t of targets) {
    const p = resolve(h, t);
    try {
      const st = await kernel.fs.stat(p);
      if (!st) {
        err += `rm: “${t}” non esiste.\n`;
        continue;
      }
      if (st.kind === 'dir' && !recursive) {
        err += `rm: “${t}” è una cartella. Usa “rm -r”.\n`;
        continue;
      }
      await kernel.fs.remove(p);
    } catch (error) {
      err += `rm: ${errorText(error)}\n`;
    }
  }
  return { out: '', err };
}

async function cmdMv(args: string[], h: CmdHooks): Promise<CmdResult> {
  if (args.length !== 2) return fail('mv: servono sorgente e destinazione.');
  try {
    await kernel.fs.move(resolve(h, args[0]!), resolve(h, args[1]!));
    return ok();
  } catch (error) {
    return fail(`mv: ${errorText(error)}`);
  }
}

async function cmdCp(args: string[], h: CmdHooks): Promise<CmdResult> {
  let recursive = false;
  const rest: string[] = [];
  for (const a of args) {
    if (a === '-r' || a === '-R') recursive = true;
    else if (a.startsWith('-') && a.length > 1) return fail(`cp: opzione non riconosciuta: ${a}`);
    else rest.push(a);
  }
  if (rest.length !== 2) return fail('cp: servono sorgente e destinazione.');
  const src = resolve(h, rest[0]!);
  const dst = resolve(h, rest[1]!);
  try {
    const st = await kernel.fs.stat(src);
    if (!st) return fail(`cp: “${rest[0]}” non esiste.`);
    if (st.kind === 'dir' && !recursive) {
      return fail(`cp: “${rest[0]}” è una cartella. Usa “cp -r”.`);
    }
    await kernel.fs.copy(src, dst);
    return ok();
  } catch (error) {
    return fail(`cp: ${errorText(error)}`);
  }
}

function cmdPs(): CmdResult {
  const procs = kernel.proc.list();
  const pidWidth = Math.max(3, ...procs.map((p) => String(p.pid).length));
  let out = `${'PID'.padStart(pidWidth)}  COMANDO\n`;
  for (const p of procs) {
    out += `${pad(p.pid, pidWidth)}  ${p.name}\n`;
  }
  return ok(out);
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function cmdSysinfo(): CmdResult {
  const a = kernel.system.about();
  // uptime() restituisce già i secondi.
  const secs = kernel.system.uptime();
  const hh = Math.floor(secs / 3600);
  const mm = Math.floor((secs % 3600) / 60);
  const ss = secs % 60;
  const user = kernel.settings.get().username;
  const procs = kernel.proc.list();
  const out =
    `${a.name} ${a.version} (${a.hostname})\n` +
    `Kernel:     ${a.kernel}\n` +
    `Rilascio:   ${a.release}\n` +
    `Utente:     ${user}\n` +
    `Attività:   ${hh}h ${mm}m ${ss}s\n` +
    `Processi:   ${procs.length}\n` +
    `Finestre:   ${procs.filter((p) => p.pid >= 2).length}\n`;
  return ok(out);
}

async function cmdDf(): Promise<CmdResult> {
  let files = 0;
  let dirs = 0;
  let bytes = 0;
  const walk = async (dir: string): Promise<void> => {
    let children: FsNode[];
    try {
      children = await kernel.fs.list(dir);
    } catch {
      return;
    }
    for (const c of children) {
      if (c.kind === 'dir') {
        dirs += 1;
        await walk(c.path);
      } else {
        files += 1;
        try {
          const text = await kernel.fs.read(c.path);
          bytes += new TextEncoder().encode(text).length;
        } catch {
          /* ignora */
        }
      }
    }
  };
  await walk('/');
  let quota = '';
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      if (est.quota) quota = `\nSpazio concesso dal browser: ${formatBytes(est.quota)}`;
    }
  } catch {
    /* ignora */
  }
  const out =
    `File: ${files}\n` +
    `Cartelle: ${dirs}\n` +
    `Testo salvato: ${formatBytes(bytes)}${quota}\n`;
  return ok(out);
}

async function cmdKill(args: string[]): Promise<CmdResult> {
  if (!args.length) return fail('kill: manca il numero di processo. Prova “ps”.');
  const pid = Number(args[0]);
  if (!Number.isInteger(pid)) return fail(`kill: numero di processo non valido: ${args[0]}`);
  try {
    await kernel.proc.kill(pid);
    return ok();
  } catch (error) {
    return fail(`kill: ${errorText(error)}`);
  }
}

async function cmdOpen(args: string[], h: CmdHooks): Promise<CmdResult> {
  const target = (args[0] ?? '').trim();
  if (!target) return fail('open: manca l’app o il file da aprire.');
  const lower = target.toLowerCase();
  const app = h.listApps().find((a) => a.id === lower || a.name.toLowerCase() === lower);
  if (app) {
    h.openApp(app.id);
    return ok(`Apro ${app.name}…\n`);
  }
  const p = resolve(h, target);
  try {
    const st = await kernel.fs.stat(p);
    if (st) {
      h.openFile(p);
      return ok(`Apro ${kernel.paths.basename(p)}…\n`);
    }
  } catch {
    /* ignora */
  }
  return fail(`open: “${target}” non è un’app né un file. Prova “help”.`);
}

async function cmdGrep(args: string[], stdin: string, h: CmdHooks): Promise<CmdResult> {
  let insensitive = false;
  let numbered = false;
  const rest: string[] = [];
  for (const a of args) {
    if (a === '-i') insensitive = true;
    else if (a === '-n') numbered = true;
    else if (a.startsWith('-') && a.length > 1 && rest.length === 0) {
      for (const ch of a.slice(1)) {
        if (ch === 'i') insensitive = true;
        else if (ch === 'n') numbered = true;
        else return fail(`grep: opzione non riconosciuta: -${ch}`);
      }
    } else rest.push(a);
  }
  const pattern = rest.shift();
  if (!pattern) return fail('grep: manca il testo da cercare.');
  const errs: string[] = [];
  const inputs = await collectInputs(rest, stdin, h, 'grep', errs);
  const needle = insensitive ? pattern.toLowerCase() : pattern;
  let out = '';
  const multi = inputs.length > 1;
  for (const input of inputs) {
    const lines = splitLines(input.text);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i]!;
      const hay = insensitive ? line.toLowerCase() : line;
      if (!hay.includes(needle)) continue;
      let prefix = '';
      if (multi) prefix += `${input.name}:`;
      if (numbered) prefix += `${i + 1}:`;
      out += prefix + line + '\n';
    }
  }
  return { out, err: errs.join('') };
}

async function cmdWc(args: string[], stdin: string, h: CmdHooks): Promise<CmdResult> {
  let useL = false;
  let useW = false;
  let useC = false;
  const rest: string[] = [];
  for (const a of args) {
    if (a.startsWith('-') && a.length > 1 && rest.length === 0 && !/^-?\d/.test(a)) {
      for (const ch of a.slice(1)) {
        if (ch === 'l') useL = true;
        else if (ch === 'w') useW = true;
        else if (ch === 'c') useC = true;
        else return fail(`wc: opzione non riconosciuta: -${ch}`);
      }
    } else rest.push(a);
  }
  if (!useL && !useW && !useC) {
    useL = useW = useC = true;
  }
  const errs: string[] = [];
  const inputs = await collectInputs(rest, stdin, h, 'wc', errs);
  let out = '';
  for (const input of inputs) {
    const text = input.text;
    const lines = (text.match(/\n/g) ?? []).length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const chars = text.length;
    const cols: number[] = [];
    if (useL) cols.push(lines);
    if (useW) cols.push(words);
    if (useC) cols.push(chars);
    const nums = cols.map((n) => pad(n, 5)).join('');
    out += `${nums}${input.name ? ' ' + input.name : ''}\n`;
  }
  return { out, err: errs.join('') };
}

async function cmdHeadTail(
  args: string[],
  stdin: string,
  h: CmdHooks,
  mode: 'head' | 'tail',
): Promise<CmdResult> {
  let count = 10;
  const rest: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i]!;
    if (a === '-n') {
      const raw = args[i + 1];
      const n = Number(raw);
      if (!raw || !Number.isInteger(n) || n < 0) return fail(`${mode}: serve un numero dopo “-n”.`);
      count = n;
      i += 1;
    } else if (/^-\d+$/.test(a)) {
      count = Number(a.slice(1));
    } else rest.push(a);
  }
  const errs: string[] = [];
  const inputs = await collectInputs(rest, stdin, h, mode, errs);
  let out = '';
  const multi = inputs.length > 1;
  for (const input of inputs) {
    const lines = splitLines(input.text);
    const picked = mode === 'head' ? lines.slice(0, count) : lines.slice(Math.max(0, lines.length - count));
    if (multi) out += `==> ${input.name} <==\n`;
    if (picked.length) out += picked.join('\n') + '\n';
  }
  return { out, err: errs.join('') };
}

async function cmdSort(args: string[], stdin: string, h: CmdHooks): Promise<CmdResult> {
  let reverse = false;
  const rest: string[] = [];
  for (const a of args) {
    if (a === '-r') reverse = true;
    else if (a.startsWith('-') && a.length > 1) return fail(`sort: opzione non riconosciuta: ${a}`);
    else rest.push(a);
  }
  const errs: string[] = [];
  const inputs = await collectInputs(rest, stdin, h, 'sort', errs);
  let out = '';
  for (const input of inputs) {
    const lines = splitLines(input.text);
    lines.sort((a, b) => a.localeCompare(b, 'it'));
    if (reverse) lines.reverse();
    if (lines.length) out += lines.join('\n') + '\n';
  }
  return { out, err: errs.join('') };
}

export async function runCommand(argv: string[], stdin: string, h: CmdHooks): Promise<CmdResult> {
  const [cmd, ...args] = argv;
  if (!cmd) return ok();
  switch (cmd) {
    case 'help':
      return ok(HELP_TEXT);
    case 'clear':
      h.clearScreen();
      return ok();
    case 'pwd':
      return ok(h.getCwd() + '\n');
    case 'whoami':
      return ok(kernel.settings.get().username + '\n');
    case 'uname': {
      const a = kernel.system.about();
      return ok(`${a.name} ${a.version} ${a.hostname} ${a.kernel}\n`);
    }
    case 'date':
      return ok(
        new Intl.DateTimeFormat('it-IT', { dateStyle: 'full', timeStyle: 'medium' }).format(new Date()) +
          '\n',
      );
    case 'echo': {
      const noNewline = args[0] === '-n';
      const parts = noNewline ? args.slice(1) : args;
      return ok(parts.join(' ') + (noNewline ? '' : '\n'));
    }
    case 'ls':
      return cmdLs(args, h);
    case 'cd':
      return cmdCd(args, h);
    case 'mkdir':
      return cmdMkdir(args, h);
    case 'touch':
      return cmdTouch(args, h);
    case 'cat':
      return cmdCat(args, stdin, h);
    case 'rm':
      return cmdRm(args, h);
    case 'mv':
      return cmdMv(args, h);
    case 'cp':
      return cmdCp(args, h);
    case 'ps':
      return cmdPs();
    case 'sysinfo':
      return cmdSysinfo();
    case 'df':
      return cmdDf();
    case 'kill':
      return cmdKill(args);
    case 'open':
      return cmdOpen(args, h);
    case 'grep':
      return cmdGrep(args, stdin, h);
    case 'wc':
      return cmdWc(args, stdin, h);
    case 'head':
      return cmdHeadTail(args, stdin, h, 'head');
    case 'tail':
      return cmdHeadTail(args, stdin, h, 'tail');
    case 'sort':
      return cmdSort(args, stdin, h);
    default:
      return fail(`Comando non trovato: ${cmd}. Prova “help” per l’elenco dei comandi.`);
  }
}
