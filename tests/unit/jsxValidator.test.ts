import { describe, it, expect } from 'vitest';
import { validateJsx } from '../../src/services/ai/jsxValidator';

describe('JSX AST Validator', () => {
  it('passes on valid JSX component', () => {
    const code = `
      export default function App() {
        return (
          <div className="p-4 bg-slate-900 text-white rounded-lg">
            <h1 className="text-xl font-bold">Hello World</h1>
            <button onClick={() => alert('hi')}>Click</button>
          </div>
        );
      }
    `;
    const res = validateJsx(code);
    expect(res.ok).toBe(true);
  });

  it('fails on unclosed JSX tag with line number', () => {
    const code = `
      export default function App() {
        return (
          <div className="unclosed">
            <span>Missing closing div
          </div>
        );
      }
    `;
    const res = validateJsx(code);
    expect(res.ok).toBe(false);
    expect(res.error).toBeDefined();
  });

  it('fails on empty code', () => {
    const res = validateJsx('');
    expect(res.ok).toBe(false);
  });
});
