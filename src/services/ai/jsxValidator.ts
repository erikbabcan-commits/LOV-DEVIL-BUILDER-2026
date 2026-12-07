import { Parser } from 'acorn';
import jsx from 'acorn-jsx';
import { javascript } from '@codemirror/lang-javascript';

const JsxParser = Parser.extend(jsx());
const TsxParser = javascript({ jsx: true, typescript: true }).language.parser;

export interface JsxValidationResult {
  ok: boolean;
  error?: string;
  line?: number;
  column?: number;
}

export interface JsxValidationOptions {
  filename?: string;
  typescript?: boolean;
}

function offsetToLineColumn(code: string, offset: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, code.length));
  const lines = code.slice(0, clamped).split('\n');
  return {
    line: lines.length,
    column: lines[lines.length - 1].length,
  };
}

function validateWithTsx(code: string): JsxValidationResult {
  const tree = TsxParser.parse(code);
  let firstError: { from: number; to: number } | null = null;
  tree.cursor().iterate(node => {
    if (firstError) return false;
    if (node.type.isError) {
      firstError = { from: node.from, to: node.to };
      return false;
    }
    return undefined;
  });
  if (!firstError) return { ok: true };
  const err = firstError as { from: number; to: number };
  const { line, column } = offsetToLineColumn(code, err.from);
  const snippet = code.slice(err.from, Math.min(code.length, err.from + 24)).split('\n')[0].trim();
  const detail = snippet ? `Syntaktická chyba pri "${snippet}"` : 'Syntaktická chyba JSX/TSX';
  return {
    ok: false,
    error: `${detail} (${line}:${column})`,
    line,
    column,
  };
}

/**
 * Validates generated JSX/TSX syntax locally using Acorn AST + Lezer TSX parser
 * before passing the code to iframe/sandbox execution.
 */
export function validateJsx(code: string, options?: JsxValidationOptions): JsxValidationResult {
  if (!code || !code.trim()) {
    return { ok: false, error: 'Kód je prázdny.' };
  }
  const isTs = options?.typescript ?? (options?.filename ? /\.tsx?$/i.test(options.filename) : undefined);
  if (isTs === true) {
    return validateWithTsx(code);
  }
  try {
    JsxParser.parse(code, {
      ecmaVersion: 2022,
      sourceType: 'module',
      locations: true,
    });
    return { ok: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const loc = (err as { loc?: { line: number; column: number } })?.loc;
    if (isTs === undefined) {
      const tsxRes = validateWithTsx(code);
      if (tsxRes.ok) {
        return { ok: true };
      }
      const isTsReserved = /The keyword '(?:interface|type|enum|implements|declare|abstract|readonly|private|protected|public|override)' is reserved/.test(message);
      if (isTsReserved || (loc?.line !== undefined && tsxRes.line !== undefined && tsxRes.line > loc.line && /\b(?:interface|type|enum|implements|as\s+const|satisfies)\b/.test(code.slice(0, code.split('\n').slice(0, loc.line).join('\n').length)))) {
        return tsxRes;
      }
    }
    return {
      ok: false,
      error: message,
      line: loc?.line,
      column: loc?.column,
    };
  }
}
