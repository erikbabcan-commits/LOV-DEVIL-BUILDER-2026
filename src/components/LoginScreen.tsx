import { useState, useEffect } from 'react';
import { authApi } from '../services/auth';

/* LoginScreen — zobrazený IBA keď server ohlási auth:'enabled' a užívateľ
   nie je prihlásený (401 na /api/auth/me). Responzívne, a11y, SK texty. */

interface Props {
  onAuthenticated: () => void;
}

export function LoginScreen({ onAuthenticated }: Props) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('reset_token')) {
      return 'reset';
    }
    return 'login';
  });
  const [resetToken, setResetToken] = useState<string>(() =>
    typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('reset_token') ?? '') : ''
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [emailTakenHint, setEmailTakenHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  useEffect(() => {
    if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'test' && !window.location.search.includes('google')) {
      return;
    }
    authApi.googleStatus().then((st) => {
      if (st.configured) setGoogleEnabled(true);
    });
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    setEmailTakenHint(false);

    if (mode === 'forgot') {
      const res = await authApi.forgotPassword(email);
      setBusy(false);
      if (res.ok) {
        setNotice('Ak účet s týmto e-mailom existuje, odoslali sme pokyny na obnovenie hesla.');
      } else {
        setError(res.error === 'invalid_email' ? 'Neplatný e-mail.' : 'Požiadavku sa nepodarilo odoslať. Skús znova.');
      }
      return;
    }

    if (mode === 'reset') {
      const res = await authApi.resetPassword(resetToken, password);
      setBusy(false);
      if (res.ok) {
        const url = new URL(window.location.href);
        url.searchParams.delete('reset_token');
        window.history.replaceState(null, '', url.toString());
        setResetToken('');
        setPassword('');
        setMode('login');
        setNotice('Heslo bolo úspešne zmenené. Teraz sa môžeš prihlásiť.');
      } else {
        const resetMessages: Record<string, string> = {
          invalid_or_expired_reset_token: 'Odkaz na reset hesla je neplatný alebo expiroval.',
          weak_password: 'Heslo musí mať aspoň 8 znakov.',
          invalid_reset_request: 'Neplatná požiadavka na reset hesla.',
          network_error: 'Server teraz neodpovedá. Skontroluj pripojenie a skús to znova.'
        };
        setError(resetMessages[res.error ?? ''] ?? 'Obnovenie hesla zlyhalo.');
      }
      return;
    }

    const res = mode === 'login'
      ? await authApi.login(email, password)
      : await authApi.register(email, password);
    setBusy(false);
    if (res.ok) {
      onAuthenticated();
    } else {
      const messages: Record<string, string> = {
        invalid_credentials: 'Nesprávny e-mail alebo heslo.',
        email_taken: 'Tento e-mail už je zaregistrovaný.',
        invalid_email: 'Neplatný e-mail.',
        weak_password: 'Heslo musí mať aspoň 8 znakov.',
        invalid_credentials_format: 'Skontroluj e-mail a heslo (min 8 znakov).',
        network_error: 'Server teraz neodpovedá. Skontroluj pripojenie a skús to znova.'
      };
      if (mode === 'register' && res.error === 'email_taken') setEmailTakenHint(true);
      setError(messages[res.error ?? ''] ?? 'Prihlásenie sa nepodarilo. Skús znova.');
    }
  };

  return (
    <div className="auth-gate" role="main" aria-label="Prihlásenie">
      <form className="auth-card" onSubmit={submit} aria-labelledby="authTitle">
        <b className="auth-brand">VORKEI<i>.</i></b>
        <h1 id="authTitle">
          {mode === 'login' ? 'Prihlásenie' : mode === 'register' ? 'Registrácia' : mode === 'forgot' ? 'Obnovenie hesla' : 'Nové heslo'}
        </h1>
        <p className="auth-sub">
          {mode === 'login'
            ? 'Zadaj účtovné údaje a pokračuj do editora.'
            : mode === 'register'
              ? 'Založ si účet — Free plán obsahuje 10 generácií mesačne.'
              : mode === 'forgot'
                ? 'Zadaj e-mail a pošleme ti odkaz na obnovenie hesla.'
                : 'Zadaj nové heslo pre svoj účet (min. 8 znakov).'}
        </p>

        {googleEnabled && (mode === 'login' || mode === 'register') && (
          <>
            <a href="/api/auth/google" className="auth-google-btn" id="authGoogleBtn">
              <svg className="google-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Pokračovať cez Google</span>
            </a>
            <div className="auth-divider">
              <span>alebo e-mailom</span>
            </div>
          </>
        )}

        {mode !== 'reset' && (
          <>
            <label htmlFor="authEmail">E-mail</label>
            <input
              id="authEmail"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              aria-invalid={error ? 'true' : undefined}
            />
          </>
        )}

        {mode !== 'forgot' && (
          <>
            <label htmlFor="authPassword">{mode === 'reset' ? 'Nové heslo (min. 8 znakov)' : 'Heslo (min. 8 znakov)'}</label>
            <input
              id="authPassword"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={8}
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </>
        )}

        {notice && (
          <p className="auth-notice" role="status" aria-live="polite" style={{ color: 'var(--primary)', fontSize: '0.88rem' }}>
            {notice}
          </p>
        )}

        {error && (
          <p className="auth-error" role="alert" aria-live="polite">
            {error}
            {emailTakenHint && (
              <>
                {' '}
                <button
                  type="button"
                  className="auth-switch"
                  onClick={() => { setMode('login'); setError(null); setEmailTakenHint(false); }}
                >
                  Prepnúť na prihlásenie
                </button>
              </>
            )}
          </p>
        )}

        <button type="submit" disabled={busy} aria-busy={busy}>
          {busy
            ? 'Prebieha…'
            : mode === 'login'
              ? 'Prihlásiť sa'
              : mode === 'register'
                ? 'Vytvoriť účet'
                : mode === 'forgot'
                  ? 'Odoslať odkaz na reset'
                  : 'Nastaviť nové heslo'}
        </button>

        {mode === 'login' && (
          <button
            type="button"
            className="auth-switch"
            onClick={() => { setMode('forgot'); setError(null); setNotice(null); setEmailTakenHint(false); }}
          >
            Zabudnuté heslo?
          </button>
        )}

        <button
          type="button"
          className="auth-switch"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setError(null);
            setNotice(null);
            setEmailTakenHint(false);
          }}
        >
          {mode === 'login' ? 'Nemáš účet? Zaregistruj sa' : 'Späť na prihlásenie'}
        </button>
      </form>
    </div>
  );
}
