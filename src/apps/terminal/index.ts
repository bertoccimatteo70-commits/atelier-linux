import { kernel } from '../../kernel';
import { errorText } from '../../kernel/errors';
import type { FsNode } from '../../kernel/types';
import { HOME_DIR } from '../../kernel/version';
import type { AppContext, AppDefinition, AppInstance, OpenArgs } from '../../system/types';
import { h, clear } from '../../ui/dom';
import { listAvailableApps } from '../registry';
import { COMMAND_NAMES, runCommand, type CmdHooks, type CmdResult } from './commands';
import { parseLine } from './parser';

function mountTerminal(ctx: AppContext, _args?: OpenArgs): AppInstance {
  const root = h('div', { class: 'app term-app' });
  const out = h('div', { class: 'term-out selectable', 'aria-live': 'polite' });
  const prompt = h('span', { class: 'term-prompt' });
  const input = h('input', {
    class: 'term-input',
    type: 'text',
    autocomplete: 'off',
    autocapitalize: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    'aria-label': 'Comando del terminale',
  });
  const line = h('div', { class: 'term-line' }, prompt, input);
  root.append(out, line);
  ctx.win.body.appendChild(root);
  ctx.win.setTitle('Terminale');

  let cwd = HOME_DIR;
  const history: string[] = [];
  let histIdx = -1;
  let draft = '';
  let busy = false;

  function updatePrompt(): void {
    const user = kernel.settings.get().username;
    prompt.textContent = `${user}@atelier:${kernel.paths.short(cwd)}$ `;
  }

  function scrollBottom(): void {
    root.scrollTop = root.scrollHeight;
  }

  function appendBlock(commandText: string, res: CmdResult, promptText: string): void {
    const block = h('div', { class: 'term-block' });
    block.appendChild(
      h(
        'div',
        { class: 'term-cmd' },
        h('span', { class: 'term-prompt-inline' }, promptText),
        h('span', { class: 'term-cmd-text' }, commandText),
      ),
    );
    if (res.out) block.appendChild(h('pre', { class: 'term-stdout' }, res.out));
    if (res.err) block.appendChild(h('pre', { class: 'term-stderr' }, res.err));
    out.appendChild(block);
    scrollBottom();
  }

  function appendInterrupt(text: string, promptText: string): void {
    out.appendChild(
      h(
        'div',
        { class: 'term-block' },
        h(
          'div',
          { class: 'term-cmd' },
          h('span', { class: 'term-prompt-inline' }, promptText),
          h('span', { class: 'term-cmd-text' }, text + '^C'),
        ),
      ),
    );
    scrollBottom();
  }

  function listMatches(names: string[]): void {
    appendBlock(
      names.join('   '),
      { out: '', err: '' },
      prompt.textContent ?? '',
    );
  }

  const hooks: CmdHooks = {
    getCwd: () => cwd,
    setCwd: (p) => {
      cwd = p;
      updatePrompt();
    },
    openApp: (id) => ctx.openApp(id),
    openFile: (path) => ctx.openFile(path),
    clearScreen: () => clear(out),
    listApps: () => listAvailableApps().map((a) => ({ id: a.id, name: a.name })),
  };

  async function execute(raw: string): Promise<void> {
    const promptText = prompt.textContent ?? '';
    let parsed;
    try {
      parsed = parseLine(raw);
    } catch (error) {
      appendBlock(raw, { out: '', err: `${errorText(error)}\n` }, promptText);
      return;
    }
    if (!parsed.length) {
      appendBlock(raw, { out: '', err: '' }, promptText);
      return;
    }
    let stdin = '';
    let errAcc = '';
    for (let i = 0; i < parsed.length; i += 1) {
      const pc = parsed[i]!;
      let res = await runCommand(pc.argv, stdin, hooks);
      if (pc.redirect) {
        const target = kernel.paths.resolve(hooks.getCwd(), pc.redirect.path);
        try {
          if (pc.redirect.append) await kernel.fs.append(target, res.out);
          else await kernel.fs.write(target, res.out);
          res = { out: '', err: res.err };
        } catch (error) {
          res = {
            out: '',
            err: res.err + `${pc.argv[0] ?? 'terminale'}: ${errorText(error)}\n`,
          };
        }
      }
      if (i < parsed.length - 1) {
        errAcc += res.err;
        stdin = res.out;
      } else {
        appendBlock(raw, { out: res.out, err: errAcc + res.err }, promptText);
      }
    }
  }

  function moveCaretEnd(): void {
    const end = input.value.length;
    try {
      input.setSelectionRange(end, end);
    } catch {
      /* ignora */
    }
  }

  function complete(): void {
    const value = input.value;
    const start = value.lastIndexOf(' ') + 1;
    const before = value.slice(0, start);
    const token = value.slice(start);
    const isFirstWord = value.slice(0, start).trim() === '';
    if (isFirstWord) {
      const matches = COMMAND_NAMES.filter((c) => c.startsWith(token));
      if (matches.length === 1) input.value = `${matches[0]} `;
      else if (matches.length > 1) listMatches([...matches]);
      moveCaretEnd();
      return;
    }
    if (token.includes('"') || token.includes("'")) return;
    const slash = token.lastIndexOf('/');
    const dirPart = slash >= 0 ? token.slice(0, slash + 1) : '';
    const base = slash >= 0 ? token.slice(slash + 1) : token;
    const resolvedDir = kernel.paths.resolve(cwd, dirPart || '.');
    void (async () => {
      let children: FsNode[] = [];
      try {
        children = await kernel.fs.list(resolvedDir);
      } catch {
        return;
      }
      const matches = children.filter((c) => kernel.paths.basename(c.path).startsWith(base));
      if (!matches.length) return;
      if (matches.length === 1) {
        const m = matches[0]!;
        const name = kernel.paths.basename(m.path);
        input.value = `${before}${dirPart}${name}${m.kind === 'dir' ? '/' : ' '}`;
        moveCaretEnd();
        return;
      }
      listMatches(matches.map((m) => kernel.paths.basename(m.path) + (m.kind === 'dir' ? '/' : '')));
      const names = matches.map((m) => kernel.paths.basename(m.path));
      let prefix = names[0] ?? '';
      for (const n of names) {
        while (prefix && !n.startsWith(prefix)) prefix = prefix.slice(0, -1);
      }
      if (prefix.length > base.length) {
        input.value = `${before}${dirPart}${prefix}`;
        moveCaretEnd();
      }
    })();
  }

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (busy) return;
      const raw = input.value;
      input.value = '';
      histIdx = -1;
      draft = '';
      if (raw.trim()) {
        if (history[history.length - 1] !== raw) history.push(raw);
        if (history.length > 200) history.shift();
      }
      void (async () => {
        busy = true;
        try {
          await execute(raw);
        } finally {
          busy = false;
          updatePrompt();
          input.focus();
        }
      })();
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!history.length) return;
      if (histIdx === -1) {
        draft = input.value;
        histIdx = history.length - 1;
      } else if (histIdx > 0) {
        histIdx -= 1;
      }
      input.value = history[histIdx] ?? '';
      moveCaretEnd();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (histIdx === -1) return;
      if (histIdx < history.length - 1) {
        histIdx += 1;
        input.value = history[histIdx] ?? '';
      } else {
        histIdx = -1;
        input.value = draft;
      }
      moveCaretEnd();
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      complete();
      return;
    }
    if (event.ctrlKey && (event.key === 'c' || event.key === 'C')) {
      event.preventDefault();
      appendInterrupt(input.value, prompt.textContent ?? '');
      input.value = '';
      histIdx = -1;
      return;
    }
    if (event.ctrlKey && (event.key === 'l' || event.key === 'L')) {
      event.preventDefault();
      clear(out);
    }
  });

  root.addEventListener('mousedown', (event) => {
    if (window.getSelection()?.toString()) return;
    if ((event.target as HTMLElement).closest('input')) return;
    input.focus();
  });

  const unsubSettings = kernel.settings.subscribe(() => updatePrompt());

  const about = kernel.system.about();
  out.appendChild(
    h(
      'div',
      { class: 'term-banner' },
      h(
        'div',
        { class: 'term-banner-title' },
        `${about.name} ${about.version} — benvenuto, ${kernel.settings.get().username}.`,
      ),
      h('div', { class: 'term-banner-hint' }, 'Scrivi "help" per l\'elenco dei comandi.'),
    ),
  );
  updatePrompt();

  return {
    onReopen() {
      input.focus();
    },
    destroy() {
      unsubSettings();
    },
  };
}

export const terminalApp: AppDefinition = {
  id: 'terminale',
  name: 'Terminale',
  description: 'Comandi veri sugli stessi file del sistema.',
  icon: 'terminale',
  size: { w: 740, h: 480 },
  min: { w: 420, h: 280 },
  mount: mountTerminal,
};
