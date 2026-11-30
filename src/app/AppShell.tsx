import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from '../stores/useAppStore';
import { LoginScreen } from '../components/LoginScreen';
import { AI_QUOTA_CHANGED } from '../services/ai/usage';
import { fetchAuthStatus, type AuthStatus } from '../services/auth';
import { selectPersistenceScope } from '../services/persistence/projectStore';
import { apiUrl } from '../lib/api';
import { AiModelsSchema } from '../../shared/aiModels';
const PublishDialog=lazy(()=>import('../features/publish/PublishDialog').then(module=>({default:module.PublishDialog})));
const ProjectLibrary=lazy(()=>import('../features/projects/ProjectLibrary').then(module=>({default:module.ProjectLibrary})));

/* E2E test hook */
(window as unknown as { __forgeStore: typeof useStore }).__forgeStore = useStore;
import { TopBar } from '../components/TopBar';
import { MobileTabs } from '../components/MobileTabs';
import { LandingPage } from '../features/landing/LandingPage';
import { Workspace } from '../features/workspace/Workspace';
import { EditorDashboard } from '../features/editor/EditorDashboard';
import { BottomStatusBar } from '../components/BottomStatusBar';
import { ShareModal } from '../components/ShareModal';

/* AppShell — rovnaké body[data-mode]/data-view správanie ako legacy. */
export function AppShell() {
  const mode = useStore(s => s.mode);
  const manualSnapshot = useStore(s => s.manualSnapshot);
  const restoreFromDb = useStore(s => s.restoreFromDb);
  const st = useStore();
  const [libraryOpen,setLibraryOpen]=useState(false);

  /* WS-1: auth gate — ak server vyžaduje login a užívateľ je anonymný, zobraz LoginScreen */
  const [authState, setAuthState] = useState<AuthStatus>({ state: 'checking' });
  const authRequest = useRef({ sequence: 0 });
  const checkAuth = useCallback((hideEditor = true) => {
    const request = ++authRequest.current.sequence;
    if (hideEditor) setAuthState({ state: 'checking' });
    void fetchAuthStatus().then(status => { if (request === authRequest.current.sequence) setAuthState(status); });
  }, []);
  /* OAuth návrat: ?github=connected|error → toast + refresh stavu + vyčistiť URL. */
  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get('github');
    if (result !== 'connected' && result !== 'error') return;
    const st = useStore.getState();
    st.toast(result === 'connected' ? 'GitHub účet pripojený' : 'GitHub pripojenie zlyhalo', result === 'connected' ? 'ok' : 'err');
    if (process.env.NODE_ENV !== 'test' && (authState.state === 'authenticated' || authState.state === 'disabled')) {
      void st.checkGitHubAuth();
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('github');
    window.history.replaceState(null, '', url.toString());
  }, [authState.state]);

  /* Stripe Checkout návrat: ?billing=success|cancel → toast + vyčistiť URL. */
  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get('billing');
    if (!result) return;
    const st = useStore.getState();
    if (result === 'success') {
      st.toast('Predplatné VORKEI Pro bolo úspešne aktivované! 🎉', 'ok');
      checkAuth(false);
    } else if (result === 'cancel') {
      st.toast('Platba predplatného bola zrušená.', 'warn');
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('billing');
    window.history.replaceState(null, '', url.toString());
  }, [checkAuth]);

  useEffect(() => {
    const requests = authRequest.current;
    checkAuth();
    const onFocus = () => checkAuth(false);
    const onVisibility = () => { if (document.visibilityState === 'visible') checkAuth(false); };
    window.addEventListener('focus', onFocus);
    window.addEventListener(AI_QUOTA_CHANGED, onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => { requests.sequence++; window.removeEventListener('focus', onFocus); window.removeEventListener(AI_QUOTA_CHANGED, onFocus); document.removeEventListener('visibilitychange', onVisibility); };
  }, [checkAuth]);

  /* M2: obnova projektu po refreshi (IndexedDB) */
  const mayOpenEditor = authState.state === 'disabled' || authState.state === 'authenticated';
  const accountKey = authState.state === 'checking' ? null : authState.state === 'authenticated' ? 'account:' + authState.user.id : authState.state === 'disabled' ? 'pilot' : 'locked';
  const [readyAccount, setReadyAccount] = useState<string | null>(null);
  useEffect(() => {
    if (accountKey === null) return;
    const changed = selectPersistenceScope(accountKey === 'pilot' ? { kind: 'pilot' } : accountKey === 'locked' ? { kind: 'locked' } : { kind: 'account', userId: accountKey.slice(8) });
    if (changed) {
      setLibraryOpen(false);
      useStore.getState().newProject();
      useStore.getState().setMode('home');
      useStore.getState().setMview('chat');
      useStore.setState({ console: [], toasts: [], githubAuthState: { authenticated: false }, githubExportInProgress: false, model:'Instant Draft', aiModelId:undefined, aiFallbackIds:[], modelMenuOpen: false, settingsOpen: false, publishModalOpen: false, isPublic: false, editMode: false, inspectedElement: null, historyExpanded: false, tab: 'preview', edTab: 'preview' });
    }
    setReadyAccount(null);
    if (!mayOpenEditor) return;
    let cancelled = false;
    void restoreFromDb().then(() => { if (!cancelled) { setReadyAccount(accountKey); void useStore.getState().resumeAgentJob(); } });
    return () => { cancelled = true; };
  }, [accountKey, mayOpenEditor, restoreFromDb]);

  useEffect(() => {
    if (process.env.NODE_ENV === 'test') return;
    if (!mayOpenEditor || readyAccount === null || readyAccount !== accountKey) return;
    void useStore.getState().checkGitHubAuth();
  }, [mayOpenEditor, readyAccount, accountKey]);

  /* Keď server ponúka AI modely a používateľ si ešte nevybral, predvoľ serverový default,
     aby prvé zadanie išlo cez AI agenta a nie cez šablóny Instant Draft. */
  useEffect(() => {
    /* VITE_AI_PRESELECT=0 ponechá štart v Instant Draft (používa ho šablónová E2E sada). */
    if (import.meta.env.VITE_AI_PRESELECT === '0') return;
    if (!mayOpenEditor || readyAccount === null || readyAccount !== accountKey) return;
    const controller = new AbortController();
    void fetch(apiUrl('/api/ai-models'), { credentials: 'include', cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (!response.ok) return;
        const parsed = AiModelsSchema.safeParse(await response.json());
        if (!parsed.success || controller.signal.aborted) return;
        const preferred = parsed.data.models.find(entry => entry.id === parsed.data.defaultId);
        const current = useStore.getState();
        if (preferred && current.model === 'Instant Draft' && current.aiModelId === undefined && !current.generating)
          useStore.setState({ model: preferred.label, aiModelId: preferred.id, aiFallbackIds: [] });
      })
      .catch(() => { /* ponuka modelov je voliteľná; Instant Draft ostáva dostupný */ });
    return () => controller.abort();
  }, [mayOpenEditor, readyAccount, accountKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 's'){ e.preventDefault(); if (mode === 'work'&&!libraryOpen) { if (st.tab === 'code') document.getElementById('codeSaveAll')?.click(); else manualSnapshot(); } }
      if ((e.ctrlKey || e.metaKey) && e.key === 'k'){ e.preventDefault(); (document.getElementById('promptInput') || document.getElementById('homeInput'))?.focus(); }
      if (e.key === 'Escape'){ st.setPublishModalOpen(false); st.setModelMenuOpen(false); st.setSettingsOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, manualSnapshot, st,libraryOpen]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      /* ignoruj kliky vnútri pop-wrap (model menu / settings) — inak by sa zatvoril hneď pri otvorení */
      if ((e.target as HTMLElement)?.closest?.('.pop-wrap')) return;
      st.setModelMenuOpen(false);
      st.setSettingsOpen(false);
    };
    document.addEventListener('click', onDoc);
    return () => document.removeEventListener('click', onDoc);
  }, [st]);

  if (authState.state === 'checking' || authState.state === 'unavailable' || (mayOpenEditor && readyAccount !== accountKey)) {
    return <main className="auth-gate" aria-label="Overenie prístupu"><div className="auth-card">
      <b className="auth-brand">VORKEI<i>.</i></b>
      {authState.state !== 'unavailable' ? <div role="status"><h1>Overujem prístup…</h1><p>Pripájam sa k serveru.</p></div> : <>
        <div role="alert"><h1>Server teraz neodpovedá.</h1><p>Prístup sa nepodarilo overiť. Skontroluj pripojenie a skús to znova.</p></div>
        <button type="button" onClick={() => checkAuth()}>Skúsiť znova</button>
      </>}
    </div></main>;
  }
  if (authState.state === 'anonymous') {
    return <LoginScreen onAuthenticated={() => checkAuth()} />;
  }

  return (
    <>
      <TopBar onOpenProjects={()=>setLibraryOpen(true)} quota={authState.state==='authenticated'?authState.quota:undefined} />
      {libraryOpen&&<Suspense fallback={<p role="status">Načítavam projekty…</p>}><ProjectLibrary key={accountKey} enabled={authState.state==='authenticated'} userId={authState.state==='authenticated'?authState.user.id:undefined} quota={authState.state==='authenticated'?authState.quota:undefined} onRefreshQuota={()=>checkAuth(false)} onClose={()=>setLibraryOpen(false)}/></Suspense>}
      {st.publishModalOpen&&<Suspense fallback={<p role="status">Načítavam publikovanie…</p>}><PublishDialog key={accountKey+':'+st.projectId} userId={authState.state==='authenticated'?authState.user.id:undefined} onClose={()=>st.setPublishModalOpen(false)}/></Suspense>}
      {st.shareModalOpen && <ShareModal />}
      <MobileTabs />
      {mode === 'home' && <LandingPage quota={authState.state === 'authenticated' ? authState.quota : undefined} />}
      {mode === 'work' && <Workspace />}
      {mode === 'editor' && <EditorDashboard />}
      {mode !== 'home' && <BottomStatusBar quota={authState.state === 'authenticated' ? authState.quota : undefined} />}
      <div className="toasts" id="toasts">
        {st.toasts.map(t => (
          <div key={t.id} className={'toast ' + t.kind}><span className="dot"></span>{t.msg}</div>
        ))}
      </div>
    </>
  );
}
