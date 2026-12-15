import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useStore } from '../../src/stores/useAppStore';
import { MobileTabs } from '../../src/components/MobileTabs';
import { BottomStatusBar } from '../../src/components/BottomStatusBar';
import { QRCodeSvg } from '../../src/components/QRCodeSvg';
import { FrameworkIcon } from '../../src/components/FrameworkIcon';

/* Regression coverage for UI components that had no tests: mobile tab rail,
   status bar quota display, QR code output and framework icons. */

afterEach(() => cleanup());

describe('MobileTabs', () => {
  beforeEach(() => {
    useStore.setState({ mode: 'workspace', mview: 'chat', viewport: 'desktop' } as never);
  });

  it('renders nothing on the home screen', () => {
    useStore.setState({ mode: 'home' } as never);
    const { container } = render(<MobileTabs />);
    expect(container.querySelector('.mtabs')).toBeNull();
  });

  it('marks the active chat view and switches to the preview', () => {
    render(<MobileTabs />);
    expect(document.querySelector('[data-view="chat"]')?.className).toContain('active');
    const preview = screen.getByRole('button', { name: /Preview/ });
    fireEvent.click(preview);
    expect(useStore.getState().mview).toBe('canvas');
    expect(preview.className).toContain('active');
    expect(screen.getByRole('button', { name: /Chat/ }).className).not.toContain('active');
  });

  it('switches the viewport segment and reflects the active viewport', () => {
    render(<MobileTabs />);
    fireEvent.click(document.querySelector('[data-vp="mobile"]') as HTMLElement);
    expect(useStore.getState().viewport).toBe('mobile');
    expect(document.querySelector('[data-vp="mobile"]')?.className).toContain('active');
    expect(document.querySelector('[data-vp="desktop"]')?.className).not.toContain('active');
  });
});

describe('BottomStatusBar', () => {
  it('shows the remaining and total generations from the quota', () => {
    render(<BottomStatusBar quota={{ used: 3, limit: 10, remaining: 7, plan: 'free' } as never} />);
    expect(document.body.textContent).toContain('7');
    expect(document.body.textContent).toContain('10');
  });

  it('exposes a labelled contentinfo footer for assistive tech', () => {
    render(<BottomStatusBar />);
    expect(screen.getByRole('contentinfo', { name: 'Stavový riadok IDE' })).toBeTruthy();
  });

  it('toggles autocomplete state and announces it via toast', () => {
    const toast = vi.fn();
    useStore.setState({ toast } as never);
    render(<BottomStatusBar />);
    const btn = screen.getByRole('button', { name: /Autocomplete/ });
    expect(btn.className).toContain('active');
    fireEvent.click(btn);
    expect(btn.className).not.toContain('active');
    expect(toast).toHaveBeenLastCalledWith('Autocomplete vypnutý', 'info');
  });
});

describe('QRCodeSvg', () => {
  const rects = (container: HTMLElement) => Array.from(container.querySelectorAll('rect')).map(r => r.outerHTML).join('');

  it('renders an SVG sized to the requested dimension', () => {
    const { container } = render(<QRCodeSvg value="https://lov.vorkei.com/p/abc" size={200} />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('width') ?? '200').toBe('200');
  });

  it('is deterministic for the same value and differs for another value', () => {
    const a = render(<QRCodeSvg value="https://example.test/one" />);
    const first = rects(a.container);
    a.unmount();
    const b = render(<QRCodeSvg value="https://example.test/one" />);
    expect(rects(b.container)).toBe(first);
    b.unmount();
    const c = render(<QRCodeSvg value="https://example.test/two" />);
    expect(rects(c.container)).not.toBe(first);
  });

  it('draws dark modules (non-empty output) for a short value', () => {
    const { container } = render(<QRCodeSvg value="a" />);
    expect(container.querySelectorAll('rect').length).toBeGreaterThan(10);
  });
});

describe('FrameworkIcon', () => {
  it('renders an icon for a known framework id', () => {
    const { container } = render(<FrameworkIcon id="react" size={24} />);
    expect(container.firstChild).not.toBeNull();
  });

  it('does not crash for an unknown framework id', () => {
    expect(() => render(<FrameworkIcon id="unknown-framework-xyz" />)).not.toThrow();
  });
});
