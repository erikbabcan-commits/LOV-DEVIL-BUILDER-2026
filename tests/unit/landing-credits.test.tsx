import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { LandingPage } from '../../src/features/landing/LandingPage';
import { useStore } from '../../src/stores/useAppStore';
import { loadProjects } from '../../src/services/persistence/db';

vi.mock('../../src/services/persistence/db', async importOriginal => {
  const actual = await importOriginal<typeof import('../../src/services/persistence/db')>();
  return {
    ...actual,
    loadProjects: vi.fn(),
    loadSnapshot: vi.fn(),
  };
});

beforeEach(() => {
  useStore.getState().newProject();
  vi.mocked(loadProjects).mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('landing credit summary', () => {
  it('shows the remaining balance and quota limit with a compact progress indicator', () => {
    render(<LandingPage quota={{ used: 0, limit: 10, remaining: 10, plan: 'free' }} />);

    const credits = screen.getByRole('region', { name: 'Kredity' });
    expect(within(credits).getByText('10')).toBeInTheDocument();
    expect(within(credits).getByText('/ 10 kreditov')).toBeInTheDocument();
    expect(within(credits).getByRole('progressbar', { name: 'Zostávajúce kredity' }))
      .toHaveAttribute('aria-valuetext', '10 z 10 kreditov zostáva');
    expect(credits).not.toHaveTextContent(/obnova/i);
  });

  it('does not invent a balance or limit when quota data is absent', () => {
    render(<LandingPage />);

    const credits = screen.getByRole('region', { name: 'Kredity' });
    expect(within(credits).getByText('Pilot režim')).toBeInTheDocument();
    expect(within(credits).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(credits).not.toHaveTextContent(/1240|2000|obnova/i);
  });
});
