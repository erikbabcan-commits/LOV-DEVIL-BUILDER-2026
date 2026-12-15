import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { LandingPage } from '../../src/features/landing/LandingPage';
import { useStore } from '../../src/stores/useAppStore';
import { loadProjects, loadSnapshot, type StoredProject, type StoredSnapshot } from '../../src/services/persistence/db';

vi.mock('../../src/services/persistence/db', async importOriginal => {
  const actual = await importOriginal<typeof import('../../src/services/persistence/db')>();
  return {
    ...actual,
    loadProjects: vi.fn(),
    loadSnapshot: vi.fn(),
  };
});

const projects: StoredProject[] = [
  { id: 'project-board', title: 'Board', createdAt: 1, updatedAt: 1, liveSnapshotId: 'snapshot-board', publishedUrl: null, isPublic: false },
  { id: 'project-manual', title: 'Custom app', createdAt: 1, updatedAt: 1, liveSnapshotId: 'snapshot-manual', publishedUrl: null, isPublic: false },
];

const snapshots: Record<string, StoredSnapshot> = {
  'snapshot-board': {
    id: 'snapshot-board', projectId: 'project-board', v: 1, prompt: 'Kanban',
    kind: 'kanban', time: '10:00', html: '<main></main>', pinned: false,
  },
  'snapshot-manual': {
    id: 'snapshot-manual', projectId: 'project-manual', v: 1, prompt: 'Custom app',
    kind: 'manual', time: '10:00', html: '<main></main>', pinned: false,
  },
};

beforeEach(() => {
  useStore.getState().newProject();
  vi.mocked(loadProjects).mockResolvedValue(projects);
  vi.mocked(loadSnapshot).mockImplementation(async id => snapshots[id]);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('recent project cards', () => {
  it('shows the type from a known live snapshot and does not guess unknown kinds', async () => {
    render(<LandingPage />);

    const board = await screen.findByRole('button', { name: 'Otvoriť projekt Board, typ Kanban Board' });
    expect(board).toHaveTextContent('Kanban Board');
    expect(screen.getByRole('button', { name: 'Otvoriť projekt Custom app' })).toBeInTheDocument();
    expect(loadSnapshot).toHaveBeenCalledTimes(2);
  });
});
