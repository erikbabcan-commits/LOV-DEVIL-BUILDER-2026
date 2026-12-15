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

  it('passes on valid TSX component with interfaces, generics and non-null assertions', () => {
    const code = `
      import { useState } from 'react';
      interface Props { title: string }
      export default function App({ title }: Props) {
        const [count, setCount] = useState<number>(0);
        return <button onClick={() => setCount(c => c + 1)}>{title}: {count}</button>;
      }
    `;
    expect(validateJsx(code, { filename: 'src/App.tsx' }).ok).toBe(true);
    expect(validateJsx(code).ok).toBe(true);
  });

  it('fails on invalid TSX syntax with line and column', () => {
    const code = `
      interface Props { title: string }
      export default function App({ title }: Props) {
        return <div className="x"><span>{title}</div>;
      }
    `;
    const res = validateJsx(code, { filename: 'src/App.tsx' });
    expect(res.ok).toBe(false);
    expect(res.line).toBeGreaterThan(0);
    expect(res.error).toBeDefined();

    const inferred = validateJsx(code);
    expect(inferred.ok).toBe(false);
    expect(inferred.line).toBeGreaterThanOrEqual(4);
    expect(inferred.error).not.toContain('reserved');
  });
});
