export interface Redirect {
  path: string;
  append: boolean;
}

export interface ParsedCommand {
  argv: string[];
  redirect: Redirect | null;
}

export class ParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ParseError';
  }
}

function splitUnquoted(line: string, sep: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (quote) {
      cur += ch;
      if (ch === quote && line[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '\\' && i + 1 < line.length) {
      cur += ch + line[i + 1]!;
      i += 1;
      continue;
    }
    if (ch === sep) {
      parts.push(cur);
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (quote) throw new ParseError('Virgolette non chiuse.');
  parts.push(cur);
  return parts;
}

function tokenize(segment: string): string[] {
  const tokens: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  let has = false;
  const push = (): void => {
    if (has) {
      tokens.push(cur);
      cur = '';
      has = false;
    }
  };
  for (let i = 0; i < segment.length; i += 1) {
    const ch = segment[i]!;
    if (quote) {
      if (ch === quote) quote = null;
      else if (ch === '\\' && quote === '"' && i + 1 < segment.length) {
        i += 1;
        cur += segment[i]!;
      } else cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      has = true;
      continue;
    }
    if (ch === '\\' && i + 1 < segment.length) {
      i += 1;
      cur += segment[i]!;
      has = true;
      continue;
    }
    if (ch === '>') {
      push();
      if (segment[i + 1] === '>') {
        tokens.push('>>');
        i += 1;
      } else {
        tokens.push('>');
      }
      continue;
    }
    if (/\s/.test(ch)) {
      push();
      continue;
    }
    cur += ch;
    has = true;
  }
  if (quote) throw new ParseError('Virgolette non chiuse.');
  push();
  return tokens;
}

export function parseLine(line: string): ParsedCommand[] {
  const segments = splitUnquoted(line, '|');
  const commands: ParsedCommand[] = [];
  for (const segment of segments) {
    const tokens = tokenize(segment);
    if (!tokens.length) throw new ParseError('Manca un comando.');
    const cmd: ParsedCommand = { argv: [], redirect: null };
    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i]!;
      if (tok === '>' || tok === '>>') {
        const target = tokens[i + 1];
        if (!target || target === '>' || target === '>>') {
          throw new ParseError('Manca il nome del file dopo “>”.');
        }
        cmd.redirect = { path: target, append: tok === '>>' };
        i += 1;
      } else {
        cmd.argv.push(tok);
      }
    }
    if (!cmd.argv.length) throw new ParseError('Manca il comando.');
    commands.push(cmd);
  }
  return commands;
}
