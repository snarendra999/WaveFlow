import React, { useState } from 'react';
import {
  Building2,
  KeyRound,
  Languages,
  Lock,
  Mail,
  Moon,
  Sun,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { ORG_CODE_KEY, useAuth, type EnteredBy } from '../context/AuthContext';
import { isBackendConfigured } from '../lib/apiClient';
import { themeTokens } from '../theme/tokens';

type AuthTab = 'signin' | 'create' | 'join' | 'claim';

const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

export function LoginScreen() {
  const { t, toggleLang } = useI18n();
  const {
    signIn,
    claimMigratedAccount,
    createOrganization,
    joinOrganization,
    enterDemoMode,
    enteredBy,
    setEnteredBy,
    theme,
    toggleTheme,
  } = useAuth();

  const [tab, setTab] = useState<AuthTab>('signin');

  // Shared fields (remembers last Organization Code on this phone)
  const [orgCode, setOrgCode] = useState(() => {
    try {
      return localStorage.getItem(ORG_CODE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [orgName, setOrgName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [joinRole, setJoinRole] = useState<EnteredBy>('Helper');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const backendReady = isBackendConfigured();

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError(null);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !password) {
      setError(t.auth.errorMissing);
      return;
    }
    if (!identifier.trim().includes('@') && !orgCode.trim()) {
      setError(t.auth.errorOrgCodeForUsername);
      return;
    }
    setSubmitting(true);
    const res = await signIn(identifier.trim(), password, orgCode.trim());
    setSubmitting(false);
    if (res.code === 'MIGRATED_CLAIM_REQUIRED') {
      if (!identifier.includes('@')) {
        setUsername(identifier.trim().toLowerCase());
      } else {
        setEmail(identifier.trim().toLowerCase());
      }
      setPassword('');
      setTab('claim');
      setError(res.error);
      return;
    }
    if (res.error) {
      setError(res.error);
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanUser = username.trim().toLowerCase();
    if (orgName.trim().length < 2) {
      setError(t.auth.errorOrgRequired);
      return;
    }
    if (!USERNAME_RE.test(cleanUser)) {
      setError(t.auth.errorUsernameInvalid);
      return;
    }
    if (password.length < 6) {
      setError(t.auth.errorPasswordShort);
      return;
    }
    setSubmitting(true);
    const res = await createOrganization(orgName, cleanUser, password, email);
    setSubmitting(false);
    if (res.error) setError(res.error);
  };

  const handleJoinOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanUser = username.trim().toLowerCase();
    if (orgCode.trim().length < 4) {
      setError(t.auth.errorInviteRequired);
      return;
    }
    if (!USERNAME_RE.test(cleanUser)) {
      setError(t.auth.errorUsernameInvalid);
      return;
    }
    if (password.length < 6) {
      setError(t.auth.errorPasswordShort);
      return;
    }
    setSubmitting(true);
    const res = await joinOrganization(orgCode, cleanUser, password, joinRole, email);
    setSubmitting(false);
    if (res.error) setError(res.error);
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (orgCode.trim().length < 4 || !username.trim() || !email.includes('@')) {
      setError(t.auth.errorMissing);
      return;
    }
    if (password.length < 6) {
      setError(t.auth.errorPasswordShort);
      return;
    }
    setSubmitting(true);
    const res = await claimMigratedAccount({
      orgCode: orgCode.trim().toUpperCase(),
      username: username.trim().toLowerCase(),
      email: email.trim().toLowerCase(),
      newPassword: password,
    });
    setSubmitting(false);
    if (res.error) setError(res.error);
  };

  const roles: { value: EnteredBy; label: string }[] = [
    { value: 'Owner', label: t.roles.owner },
    { value: 'Helper', label: t.roles.helper },
  ];

  const headerTitle = tab === 'claim' ? t.auth.claimTitle : t.auth.title;
  const headerSubtitle = tab === 'claim' ? t.auth.claimSubtitle : t.auth.subtitle;

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[var(--weave-bg)] px-4 py-6 text-[var(--weave-text)]">
      {/* Top utility bar */}
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-lg font-bold text-amber-400"
            style={{ backgroundColor: themeTokens.colors.indigoDeep }}
            aria-hidden="true"
          >
            W
          </span>
          <span className="text-xl font-bold">{t.app.name}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLang}
            className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface)] px-3.5 py-2 text-sm font-semibold shadow-sm"
          >
            <Languages className="h-4 w-4" aria-hidden="true" />
            <span>{t.common.language}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? t.app.lightMode : t.app.darkMode}
            className="touch-target inline-flex items-center justify-center rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface)] px-3 py-2 shadow-sm"
          >
            {theme === 'dark' ? (
              <Sun className="h-5 w-5 text-amber-400" />
            ) : (
              <Moon className="h-5 w-5 text-indigo-900" />
            )}
          </button>
        </div>
      </div>

      {/* Main Card */}
      <main className="mx-auto my-6 w-full max-w-md rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-lg sm:p-6">
        <div
          className="mb-5 rounded-xl p-4 text-white"
          style={{ background: themeTokens.colors.loginGradient }}
        >
          <h1 className="text-2xl font-bold">{headerTitle}</h1>
          <p className="mt-1 text-sm text-white/90">{headerSubtitle}</p>
        </div>

        {tab !== 'claim' && (
          <div className="mb-5 grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--weave-surface-muted)] p-1">
            <button
              type="button"
              onClick={() => switchTab('signin')}
              aria-pressed={tab === 'signin'}
              className={`touch-target rounded-lg px-2 py-2 text-xs font-bold transition sm:text-sm ${
                tab === 'signin'
                  ? 'bg-[var(--weave-surface)] text-indigo-900 shadow-sm dark:text-amber-400'
                  : 'text-[var(--weave-text-muted)]'
              }`}
            >
              {t.auth.tabSignIn}
            </button>
            <button
              type="button"
              onClick={() => switchTab('create')}
              aria-pressed={tab === 'create'}
              className={`touch-target inline-flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-bold transition sm:text-sm ${
                tab === 'create'
                  ? 'bg-[var(--weave-surface)] text-indigo-900 shadow-sm dark:text-amber-400'
                  : 'text-[var(--weave-text-muted)]'
              }`}
            >
              <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.auth.tabCreateOrg}</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab('join')}
              aria-pressed={tab === 'join'}
              className={`touch-target inline-flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-bold transition sm:text-sm ${
                tab === 'join'
                  ? 'bg-[var(--weave-surface)] text-indigo-900 shadow-sm dark:text-amber-400'
                  : 'text-[var(--weave-text-muted)]'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.auth.tabJoinOrg}</span>
            </button>
          </div>
        )}

        {/* Demo Mode Role Picker (only in isolated test/demo mode) */}
        {!backendReady && tab === 'signin' && (
          <div className="mb-4">
            <label className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <UserCheck className="h-4 w-4 text-indigo-600 dark:text-amber-400" aria-hidden="true" />
              <span>{t.roles.whoIsEntering}</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              {roles.map((r) => {
                const active = enteredBy === r.value;
                return (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => setEnteredBy(r.value)}
                    aria-pressed={active}
                    className={`touch-target rounded-xl border-2 px-4 py-3 text-base font-semibold transition ${
                      active
                        ? 'border-indigo-700 bg-indigo-950 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                        : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)]'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 dark:border-red-700 dark:bg-red-950/50 dark:text-red-200"
          >
            {error}
          </div>
        )}

        {/* SIGN IN */}
        {tab === 'signin' && (
          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label htmlFor="signin-org-code" className="mb-1.5 block text-sm font-semibold">
                {t.auth.inviteCodeLabel}
              </label>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--weave-text-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="signin-org-code"
                  type="text"
                  autoCapitalize="characters"
                  value={orgCode}
                  onChange={(e) => setOrgCode(e.target.value.toUpperCase())}
                  placeholder={t.auth.inviteCodePlaceholder}
                  className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] py-3 pl-11 pr-4 text-base font-bold uppercase tracking-wider"
                />
              </div>
              <p className="mt-1 text-xs text-[var(--weave-text-muted)]">
                {t.auth.orgCodeSignInHint}
              </p>
            </div>

            <div>
              <label htmlFor="login-identifier" className="mb-1.5 block text-sm font-semibold">
                {t.auth.identifierLabel}
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--weave-text-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t.auth.identifierPlaceholder}
                  className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] py-3 pl-11 pr-4 text-base"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-sm font-semibold">
                {t.auth.passwordLabel}
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--weave-text-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] py-3 pl-11 pr-4 text-base"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !backendReady}
              style={{ background: themeTokens.colors.loginGradient }}
              className="touch-target w-full rounded-xl px-5 py-3.5 text-base font-bold text-white shadow-md transition hover:opacity-95 disabled:opacity-50"
            >
              {submitting ? t.auth.signingIn : t.auth.signIn}
            </button>

            {backendReady && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => switchTab('claim')}
                  className="touch-target text-sm font-semibold text-indigo-700 underline dark:text-amber-400"
                >
                  {t.auth.claimLink}
                </button>
              </div>
            )}
          </form>
        )}

        {/* CREATE ORG (instant 1-step) */}
        {tab === 'create' && (
          <form onSubmit={handleCreateOrg} className="space-y-3.5">
            <div>
              <label htmlFor="org-name" className="mb-1 block text-sm font-semibold">
                {t.auth.orgNameLabel}
              </label>
              <input
                id="org-name"
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder={t.auth.orgNamePlaceholder}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
            </div>

            <div>
              <label htmlFor="create-username" className="mb-1 block text-sm font-semibold">
                {t.auth.usernameLabel}
              </label>
              <input
                id="create-username"
                type="text"
                autoCapitalize="none"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder={t.auth.usernamePlaceholder}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
              <p className="mt-1 text-xs text-[var(--weave-text-muted)]">{t.auth.usernameHint}</p>
            </div>

            <div>
              <label htmlFor="create-password" className="mb-1 block text-sm font-semibold">
                {t.auth.newPasswordLabel}
              </label>
              <input
                id="create-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
            </div>

            <div>
              <label htmlFor="create-email" className="mb-1 block text-sm font-semibold">
                {t.auth.emailOptionalLabel}
              </label>
              <input
                id="create-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !backendReady}
              style={{ background: themeTokens.colors.loginGradient }}
              className="touch-target w-full rounded-xl px-5 py-3.5 text-base font-bold text-white shadow-md disabled:opacity-50"
            >
              {submitting ? t.auth.signingIn : t.auth.createOrgInstantBtn}
            </button>
          </form>
        )}

        {/* JOIN ORG (instant 1-step) */}
        {tab === 'join' && (
          <form onSubmit={handleJoinOrg} className="space-y-3.5">
            <div>
              <label htmlFor="join-code" className="mb-1 block text-sm font-semibold">
                {t.auth.inviteCodeLabel}
              </label>
              <input
                id="join-code"
                type="text"
                autoCapitalize="characters"
                value={orgCode}
                onChange={(e) => setOrgCode(e.target.value.toUpperCase())}
                placeholder={t.auth.inviteCodePlaceholder}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base font-bold uppercase tracking-wider"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold">{t.auth.roleLabel}</label>
              <div className="grid grid-cols-2 gap-3">
                {roles.map((r) => {
                  const active = joinRole === r.value;
                  return (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setJoinRole(r.value)}
                      aria-pressed={active}
                      className={`touch-target rounded-xl border-2 px-4 py-2.5 text-base font-semibold transition ${
                        active
                          ? 'border-indigo-700 bg-indigo-950 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                          : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)]'
                      }`}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="join-username" className="mb-1 block text-sm font-semibold">
                {t.auth.usernameLabel}
              </label>
              <input
                id="join-username"
                type="text"
                autoCapitalize="none"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder={t.auth.usernamePlaceholder}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
            </div>

            <div>
              <label htmlFor="join-password" className="mb-1 block text-sm font-semibold">
                {t.auth.newPasswordLabel}
              </label>
              <input
                id="join-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
            </div>

            <div>
              <label htmlFor="join-email" className="mb-1 block text-sm font-semibold">
                {t.auth.emailOptionalLabel}
              </label>
              <input
                id="join-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !backendReady}
              style={{ background: themeTokens.colors.loginGradient }}
              className="touch-target w-full rounded-xl px-5 py-3.5 text-base font-bold text-white shadow-md disabled:opacity-50"
            >
              {submitting ? t.auth.signingIn : t.auth.joinOrgInstantBtn}
            </button>
          </form>
        )}

        {/* CLAIM MIGRATED ACCOUNT (one-time password setup for SLV842 / narendra) */}
        {tab === 'claim' && (
          <form onSubmit={handleClaim} className="space-y-3.5">
            <div>
              <label htmlFor="claim-org-code" className="mb-1 block text-sm font-semibold">
                {t.auth.inviteCodeLabel}
              </label>
              <input
                id="claim-org-code"
                type="text"
                autoCapitalize="characters"
                value={orgCode}
                onChange={(e) => setOrgCode(e.target.value.toUpperCase())}
                placeholder="SLV842"
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base font-bold uppercase tracking-wider"
              />
            </div>

            <div>
              <label htmlFor="claim-username" className="mb-1 block text-sm font-semibold">
                {t.auth.usernameLabel}
              </label>
              <input
                id="claim-username"
                type="text"
                autoCapitalize="none"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="narendra"
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
            </div>

            <div>
              <label htmlFor="claim-email" className="mb-1 block text-sm font-semibold">
                {t.auth.emailLabel}
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--weave-text-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="claim-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] py-2.5 pl-11 pr-3.5 text-base"
                />
              </div>
            </div>

            <div>
              <label htmlFor="claim-password" className="mb-1 block text-sm font-semibold">
                {t.auth.newPasswordLabel}
              </label>
              <input
                id="claim-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{ background: themeTokens.colors.loginGradient }}
              className="touch-target w-full rounded-xl px-5 py-3.5 text-base font-bold text-white shadow-md disabled:opacity-50"
            >
              {submitting ? t.auth.signingIn : t.auth.claimBtn}
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => switchTab('signin')}
                className="touch-target text-sm font-semibold text-indigo-700 underline dark:text-amber-400"
              >
                {t.auth.backToSignIn}
              </button>
            </div>
          </form>
        )}

        {backendReady && tab === 'signin' && (
          <div className="mt-5 border-t border-[var(--weave-border)] pt-4">
            <button
              type="button"
              onClick={() => enterDemoMode(true)}
              className="touch-target w-full rounded-xl border-2 border-amber-500 bg-amber-50 px-4 py-3 text-base font-bold text-amber-900 transition hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200"
            >
              {t.auth.tryDemoBtn}
            </button>
            <p className="mt-2 text-center text-xs text-[var(--weave-text-muted)]">
              {t.auth.tryDemoHint}
            </p>
          </div>
        )}

        {!backendReady && tab === 'signin' && (
          <div className="mt-5 border-t border-[var(--weave-border)] pt-4">
            <p className="mb-3 text-center text-xs text-[var(--weave-text-muted)]">
              {t.auth.demoNote}
            </p>
            <button
              type="button"
              onClick={() => enterDemoMode(false)}
              className="touch-target w-full rounded-xl border-2 border-amber-500 bg-amber-50 px-4 py-3 text-base font-bold text-amber-900 transition hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200"
            >
              {t.auth.demoMode}
            </button>
          </div>
        )}
      </main>

      <footer className="text-center text-xs text-[var(--weave-text-muted)]">
        {t.app.name} • {t.app.tagline}
      </footer>
    </div>
  );
}
