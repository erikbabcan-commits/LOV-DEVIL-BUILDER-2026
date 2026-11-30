import { Parser } from 'acorn';
import jsx from 'acorn-jsx';

const JsxParser = Parser.extend(jsx());

export interface JsxValidationResult {
  ok: boolean;
  error?: string;
  line?: number;
  column?: number;
}

/**
 * Validates generated JSX/TSX syntax locally using Acorn AST parser
 * before passing the code to iframe/sandbox execution.
 */
export function validateJsx(code: string): JsxValidationResult {
  if (!code || !code.trim()) {
    return { ok: false, error: 'Kód je prázdny.' };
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
    return {
      ok: false,
      error: message,
      line: loc?.line,
      column: loc?.column,
    };
  }
}
