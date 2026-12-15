import { describe, it, expect } from 'vitest';
import { AiModelsSchema, ModelSelectionSchema, MAX_AI_MODELS } from '../../shared/aiModels';
import { AiUsageSchema } from '../../shared/aiUsage';
import { ConversationSchema, ConversationTurnSchema } from '../../shared/conversation';
import { GenerationQuotaSchema, GenerationQuotaUpdateSchema } from '../../shared/generationQuota';
import { ProjectStorageUsage } from '../../shared/projectStorage';
import {
  PrepareGitHubExport, ConfirmGitHubExport, CancelGitHubExport, ReadGitHubExport,
  GitHubRepoName, GitHubSnapshotSelection, GitHubExportError,
} from '../../shared/githubExportProtocol';

/* Regression coverage for shared client/server contracts that had no direct tests. */

const HASH = 'a'.repeat(64);
const UUID = '123e4567-e89b-42d3-a456-426614174000';
const SEL = { projectId: 'proj_1', snapshotId: 'snap-1', expectedRevision: 3 };

describe('AI model contracts', () => {
  const model = (id: string, extra: Record<string, unknown> = {}) => ({ id, label: id, provider: 'mistral', model: 'm', fallbackIds: [], ...extra });

  it('accepts a valid catalog with a default that exists', () => {
    expect(AiModelsSchema.safeParse({ defaultId: 'a', models: [model('a'), model('b', { fallbackIds: ['a'] })] }).success).toBe(true);
  });
  it('rejects a default that is not in the catalog', () => {
    expect(AiModelsSchema.safeParse({ defaultId: 'zzz', models: [model('a')] }).success).toBe(false);
  });
  it('rejects a null default when models exist, and requires one when empty', () => {
    expect(AiModelsSchema.safeParse({ defaultId: null, models: [model('a')] }).success).toBe(false);
    expect(AiModelsSchema.safeParse({ defaultId: null, models: [] }).success).toBe(true);
  });
  it('rejects duplicate ids, self-fallback and fallback to unknown models', () => {
    expect(AiModelsSchema.safeParse({ defaultId: 'a', models: [model('a'), model('a')] }).success).toBe(false);
    expect(AiModelsSchema.safeParse({ defaultId: 'a', models: [model('a', { fallbackIds: ['a'] })] }).success).toBe(false);
    expect(AiModelsSchema.safeParse({ defaultId: 'a', models: [model('a', { fallbackIds: ['ghost'] })] }).success).toBe(false);
  });
  it(`caps the catalog at ${MAX_AI_MODELS} models`, () => {
    const models = Array.from({ length: MAX_AI_MODELS + 1 }, (_, i) => model('m' + i));
    expect(AiModelsSchema.safeParse({ defaultId: 'm0', models }).success).toBe(false);
  });
  it('model selection accepts safe ids and at most two fallbacks', () => {
    expect(ModelSelectionSchema.safeParse({ modelId: 'mistral-large', allowFallback: true, fallbackIds: ['a', 'b'] }).success).toBe(true);
    expect(ModelSelectionSchema.safeParse({ fallbackIds: ['a', 'b', 'c'] }).success).toBe(false);
    expect(ModelSelectionSchema.safeParse({ modelId: 'has space' }).success).toBe(false);
    expect(ModelSelectionSchema.safeParse({ modelId: 'x'.repeat(41) }).success).toBe(false);
  });
});

describe('AI usage contract', () => {
  const base = { periodStart: '2026-06-01', periodEnd: '2026-07-01', calls: 3, reportedCalls: 2, unknownCalls: 1, pendingCalls: 0, promptTokens: 10, completionTokens: 5 };
  it('accepts consistent counts', () => {
    expect(AiUsageSchema.safeParse(base).success).toBe(true);
  });
  it('rejects calls that do not equal reported + unknown', () => {
    expect(AiUsageSchema.safeParse({ ...base, calls: 9 }).success).toBe(false);
  });
  it('rejects pending calls greater than unknown calls', () => {
    expect(AiUsageSchema.safeParse({ ...base, pendingCalls: 2 }).success).toBe(false);
  });
  it('requires month-start period bounds', () => {
    expect(AiUsageSchema.safeParse({ ...base, periodStart: '2026-06-15' }).success).toBe(false);
  });
});

describe('conversation contract', () => {
  it('accepts user and assistant turns', () => {
    expect(ConversationSchema.safeParse([{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'ok' }]).success).toBe(true);
  });
  it('rejects system or other roles, empty content and extra fields (no smuggled state)', () => {
    expect(ConversationTurnSchema.safeParse({ role: 'system', content: 'x' }).success).toBe(false);
    expect(ConversationTurnSchema.safeParse({ role: 'user', content: '' }).success).toBe(false);
    expect(ConversationTurnSchema.safeParse({ role: 'user', content: 'x', apiKey: 'leak' }).success).toBe(false);
  });
  it('caps turn length and history length', () => {
    expect(ConversationTurnSchema.safeParse({ role: 'user', content: 'x'.repeat(4001) }).success).toBe(false);
    expect(ConversationSchema.safeParse(Array.from({ length: 513 }, () => ({ role: 'user', content: 'x' }))).success).toBe(false);
  });
});

describe('generation quota contract', () => {
  it('accepts a snapshot where remaining = limit - used', () => {
    expect(GenerationQuotaSchema.safeParse({ used: 3, limit: 10, remaining: 7, plan: 'free' }).success).toBe(true);
  });
  it('rejects inconsistent remaining, zero limit and unknown plans', () => {
    expect(GenerationQuotaSchema.safeParse({ used: 3, limit: 10, remaining: 9, plan: 'free' }).success).toBe(false);
    expect(GenerationQuotaSchema.safeParse({ used: 0, limit: 0, remaining: 0, plan: 'free' }).success).toBe(false);
    expect(GenerationQuotaSchema.safeParse({ used: 0, limit: 10, remaining: 10, plan: 'enterprise' }).success).toBe(false);
  });
  it('update requires a non-empty userId and a valid quota', () => {
    expect(GenerationQuotaUpdateSchema.safeParse({ userId: '', quota: { used: 0, limit: 10, remaining: 10, plan: 'free' } }).success).toBe(false);
  });
});

describe('project storage contract', () => {
  it('accepts a usage snapshot and rejects a missing warning flag', () => {
    const ok = { usedBytes: 1, limitBytes: 10, usedProjects: 1, limitProjects: 5, trashedProjects: 0, warning: false };
    expect(ProjectStorageUsage.safeParse(ok).success).toBe(true);
    const { warning: _w, ...noWarning } = ok;
    expect(ProjectStorageUsage.safeParse(noWarning).success).toBe(false);
    expect(ProjectStorageUsage.safeParse({ ...ok, limitBytes: 0 }).success).toBe(false);
  });
});

describe('GitHub export protocol', () => {
  it('repo names: allowed characters, no leading/trailing dot or dash, max 100', () => {
    expect(GitHubRepoName.safeParse('my-app_v2.0').success).toBe(true);
    expect(GitHubRepoName.safeParse('-leading').success).toBe(false);
    expect(GitHubRepoName.safeParse('trailing.').success).toBe(false);
    expect(GitHubRepoName.safeParse('has space').success).toBe(false);
    expect(GitHubRepoName.safeParse('../escape').success).toBe(false);
    expect(GitHubRepoName.safeParse('a'.repeat(101)).success).toBe(false);
  });

  it('snapshot selection is strict and bounds revision', () => {
    expect(GitHubSnapshotSelection.safeParse(SEL).success).toBe(true);
    expect(GitHubSnapshotSelection.safeParse({ ...SEL, extra: 1 }).success).toBe(false);
    expect(GitHubSnapshotSelection.safeParse({ ...SEL, expectedRevision: 0 }).success).toBe(false);
    expect(GitHubSnapshotSelection.safeParse({ ...SEL, projectId: '../x' }).success).toBe(false);
  });

  it('prepare requires a uuid request id and a valid selection', () => {
    expect(PrepareGitHubExport.safeParse({ requestId: UUID, repoName: 'app', selection: SEL }).success).toBe(true);
    expect(PrepareGitHubExport.safeParse({ requestId: 'nope', repoName: 'app', selection: SEL }).success).toBe(false);
  });

  it('confirm requires explicit public confirmation (literal true) and a sha256 fingerprint', () => {
    expect(ConfirmGitHubExport.safeParse({ requestId: UUID, fingerprint: HASH, publicConfirmed: true }).success).toBe(true);
    expect(ConfirmGitHubExport.safeParse({ requestId: UUID, fingerprint: HASH, publicConfirmed: false }).success).toBe(false);
    expect(ConfirmGitHubExport.safeParse({ requestId: UUID, fingerprint: HASH }).success).toBe(false);
    expect(ConfirmGitHubExport.safeParse({ requestId: UUID, fingerprint: 'XYZ', publicConfirmed: true }).success).toBe(false);
  });

  it('cancel does not accept the public confirmation flag', () => {
    expect(CancelGitHubExport.safeParse({ requestId: UUID, fingerprint: HASH }).success).toBe(true);
    expect(CancelGitHubExport.safeParse({ requestId: UUID, fingerprint: HASH, publicConfirmed: true }).success).toBe(false);
  });

  it('read accepts only a request id', () => {
    expect(ReadGitHubExport.safeParse({ requestId: UUID }).success).toBe(true);
    expect(ReadGitHubExport.safeParse({ requestId: UUID, fingerprint: HASH }).success).toBe(false);
  });

  it('error enum is closed (unknown codes are rejected)', () => {
    expect(GitHubExportError.safeParse('export_expired').success).toBe(true);
    expect(GitHubExportError.safeParse('something_else').success).toBe(false);
  });
});
