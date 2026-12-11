import type { CodeDiagnostic, CodeSymbolItem } from '../types/koda';

export function extractCodeSymbols(content: string, language: string): CodeSymbolItem[] {
  const lines = content.split('\n');
  const symbols: CodeSymbolItem[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNumber = i + 1;

    if (language === 'Markdown') {
      const mdMatch = line.match(/^(#{1,3})\s+(.+)$/);
      if (mdMatch) {
        symbols.push({
          name: mdMatch[2].trim(),
          kind: 'heading',
          line: lineNumber,
        });
      }
      continue;
    }

    const fnMatch = line.match(
      /^\s*(?:export\s+)?(?:async\s+)?function\s+([a-zA-Z0-9_$]+)/,
    );
    if (fnMatch) {
      symbols.push({ name: fnMatch[1], kind: 'function', line: lineNumber });
      continue;
    }

    const interfaceMatch = line.match(/^\s*(?:export\s+)?interface\s+([a-zA-Z0-9_$]+)/);
    if (interfaceMatch) {
      symbols.push({ name: interfaceMatch[1], kind: 'interface', line: lineNumber });
      continue;
    }

    const typeMatch = line.match(/^\s*(?:export\s+)?type\s+([a-zA-Z0-9_$]+)/);
    if (typeMatch) {
      symbols.push({ name: typeMatch[1], kind: 'type', line: lineNumber });
      continue;
    }

    const classMatch = line.match(/^\s*(?:export\s+)?class\s+([a-zA-Z0-9_$]+)/);
    if (classMatch) {
      symbols.push({ name: classMatch[1], kind: 'class', line: lineNumber });
      continue;
    }

    const constFnMatch = line.match(
      /^\s*export\s+const\s+([a-zA-Z0-9_$]+)\s*=/,
    );
    if (constFnMatch) {
      symbols.push({ name: constFnMatch[1], kind: 'const', line: lineNumber });
    }
  }

  return symbols;
}

export function runStaticDiagnostics(
  content: string,
  language: string,
): CodeDiagnostic[] {
  const diagnostics: CodeDiagnostic[] = [];
  const lines = content.split('\n');

  if (language === 'JSON') {
    try {
      JSON.parse(content);
    } catch (err) {
      diagnostics.push({
        severity: 'error',
        line: 1,
        message: err instanceof Error ? `JSON inválido: ${err.message}` : 'JSON inválido.',
      });
    }
    return diagnostics;
  }

  if (language === 'Markdown') {
    if (content.trim().length === 0) {
      diagnostics.push({
        severity: 'warning',
        line: 1,
        message: 'Documento Markdown vazio.',
      });
    }
    return diagnostics;
  }

  // Balanced delimiters check (ignoring basic strings and line comments)
  const stack: Array<{ char: string; line: number }> = [];
  const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  const closers: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;

    if (/\bany\b/.test(line) && (language === 'TypeScript' || language === 'TSX')) {
      diagnostics.push({
        severity: 'warning',
        line: lineNum,
        message: 'Uso de tipo "any" detectado; prefira tipagem explícita.',
      });
    }

    if (/\bconsole\.log\s*\(/.test(line)) {
      diagnostics.push({
        severity: 'info',
        line: lineNum,
        message: 'Chamada console.log presente neste trecho.',
      });
    }

    let inSingle = false;
    let inDouble = false;
    let inBacktick = false;
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      const prev = c > 0 ? line[c - 1] : '';
      if (!inSingle && !inDouble && !inBacktick && ch === '/' && line[c + 1] === '/') {
        break;
      }
      if (ch === "'" && !inDouble && !inBacktick && prev !== '\\') {
        inSingle = !inSingle;
        continue;
      }
      if (ch === '"' && !inSingle && !inBacktick && prev !== '\\') {
        inDouble = !inDouble;
        continue;
      }
      if (ch === '`' && !inSingle && !inDouble && prev !== '\\') {
        inBacktick = !inBacktick;
        continue;
      }
      if (inSingle || inDouble || inBacktick) continue;

      if (pairs[ch]) {
        stack.push({ char: ch, line: lineNum });
      } else if (closers[ch]) {
        const last = stack[stack.length - 1];
        if (!last || last.char !== closers[ch]) {
          diagnostics.push({
            severity: 'error',
            line: lineNum,
            message: `Delimitador "${ch}" inesperado sem abertura correspondente.`,
          });
        } else {
          stack.pop();
        }
      }
    }
  }

  for (const unclosed of stack.slice(0, 3)) {
    diagnostics.push({
      severity: 'error',
      line: unclosed.line,
      message: `Bloco "${unclosed.char}" aberto aqui não foi fechado.`,
    });
  }

  return diagnostics;
}
