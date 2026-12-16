import { useEffect, useState } from 'react';
import { useStore } from '../stores/useAppStore';
import { apiUrl } from '../lib/api';

interface GitHubRepoItem {
  id: number;
  name: string;
  fullName: string;
  private: boolean;
  htmlUrl: string;
}

/* ConnectionPanel — stav a akcie GitHub konektora priamo vo Workspace (chat panel). */

export function GitHubIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

export class RepoListError extends Error {
  constructor(readonly status: number) { super(`HTTP ${status}`); }
}

/** Rozlíšené hlášky namiesto jednej spoločnej chyby (exportované pre test). */
export function repoErrorMessage(e: unknown): string {
  if (!(e instanceof RepoListError)) return 'Server nie je dostupný. Skontroluj pripojenie a skús znova.';
  if (e.status === 401) return 'Prihlásenie na GitHub vypršalo. Pripoj GitHub znova.';
  if (e.status === 403) return 'Server odmietol požiadavku (adresa nie je povolená alebo chýba oprávnenie).';
  if (e.status === 429) return 'GitHub alebo server limituje požiadavky. Skús to o chvíľu.';
  if (e.status === 503) return 'GitHub integrácia nie je na serveri nastavená.';
  return 'Nepodarilo sa načítať repozitáre (HTTP ' + e.status + ').';
}

export function ConnectionPanel() {
  const gh = useStore(s => s.githubAuthState);
  const githubExportInProgress = useStore(s => s.githubExportInProgress);
  const githubLastExport = useStore(s => s.githubLastExport);
  const toggleGitHubConnection = useStore(s => s.toggleGitHubConnection);
  const exportToGitHub = useStore(s => s.exportToGitHub);

  const connected = gh.authenticated;
  const [repos, setRepos] = useState<GitHubRepoItem[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [reposError, setReposError] = useState<string | null>(null);
  const [selectedRepo, setSelectedRepo] = useState<string>('');

  useEffect(() => {
    if (!connected) {
      setRepos([]);
      setReposError(null);
      setSelectedRepo('');
      return;
    }
    let cancelled = false;
    setReposLoading(true);
    setReposError(null);
    fetch(apiUrl('/api/github/repos?per_page=20'), { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new RepoListError(res.status);
        return res.json() as Promise<{ repos?: GitHubRepoItem[] }>;
      })
      .then((data) => {
        if (cancelled) return;
        const list = data.repos ?? [];
        setRepos(list);
        if (list.length > 0) {
          setSelectedRepo(current => current || list[0].fullName);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setReposError(repoErrorMessage(e));
      })
      .finally(() => {
        if (!cancelled) setReposLoading(false);
      });
    return () => { cancelled = true; };
  }, [connected]);
  const statusText = connected
    ? `Pripojené${gh.username ? ' · @' + gh.username : ''}`
    : gh.configured === false
      ? 'Nenakonfigurované'
      : 'Nepripojené';

  return (
    <section className="conn-panel" id="connectionPanel" aria-label="Pripojenia — GitHub konektor">
      <div className="conn-head">
        <GitHubIcon />
        <b>GitHub</b>
        <span className={'conn-status' + (connected ? ' on' : '')} id="connGitHubStatus">{statusText}</span>
      </div>
      <p className="conn-note">
        {gh.mode === 'bridge'
          ? 'Režim bridge (BFF). Export vytvorí verejný repozitár — scope public_repo.'
          : 'Lokálny režim. Export vytvorí repozitár podľa udeleného scope.'}
      </p>
      <div className="conn-actions">
        <button type="button" className="chip" id="connGitHubToggle" onClick={() => { void toggleGitHubConnection(); }}>
          {connected ? 'Odpojiť GitHub' : 'Pripojiť GitHub'}
        </button>
        <button type="button" className="chip" id="connGitHubExport"
          disabled={!connected || githubExportInProgress}
          title={connected ? 'Exportovať aktuálny projekt na GitHub' : 'Najprv pripoj GitHub'}
          onClick={() => { void exportToGitHub(); }}>
          {githubExportInProgress ? 'Exportujem…' : 'Exportovať na GitHub'}
        </button>
      </div>
      {connected && (
        <div className="conn-repos" style={{ marginTop: 8 }}>
          {reposLoading && <span className="conn-note">Načítavam repozitáre…</span>}
          {reposError && <span className="conn-note">{reposError}</span>}
          {!reposLoading && !reposError && repos.length > 0 && (
            <select
              aria-label="GitHub repozitár"
              className="chip"
              style={{ width: '100%', textAlign: 'left' }}
              value={selectedRepo}
              onChange={(e) => setSelectedRepo(e.target.value)}
            >
              {repos.map(r => (
                <option key={r.id} value={r.fullName}>
                  {r.fullName}{r.private ? ' (private)' : ''}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {githubLastExport && (
        <a className="conn-link" id="connGitHubLastExport" href={githubLastExport} target="_blank" rel="noreferrer">
          Posledný export ↗
        </a>
      )}
    </section>
  );
}
