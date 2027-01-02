import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  Check,
  CloudOff,
  Copy,
  Download,
  Grid,
  Home,
  IndianRupee,
  KeyRound,
  Landmark,
  Languages,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Moon,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { useAuth, type EnteredBy } from '../context/AuthContext';
import { apiGetTeam, apiRemoveMember, type ApiTeamMember } from '../lib/apiClient';
import { useWeaveStore } from '../store/WeaveStore';
import { downloadFullCSV } from '../lib/csvExport';
import { formatActor } from '../lib/format';
import { themeTokens } from '../theme/tokens';
import { ConfirmModal } from './ConfirmModal';

export type NavTab =
  | 'home'
  | 'owed'
  | 'daily'
  | 'spend'
  | 'wages'
  | 'toBuy'
  | 'dashboards'
  | 'loans'
  | 'profit'
  | 'weavers'
  | 'looms'
  | 'activity';

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}

export function AppShell({ activeTab, onSelectTab, children }: AppShellProps) {
  const { t, toggleLang } = useI18n();
  const {
    enteredBy,
    member,
    memberUsername,
    isDemoMode,
    canViewFinance,
    setEnteredBy,
    rotateInviteCode,
    changePassword,
    updatePermissions,
    justCreatedOrg,
    dismissOrgWelcome,
    theme,
    toggleTheme,
    signOut,
  } = useAuth();
  const { db, isOnline, isSyncing, pendingSyncCount, syncNow } = useWeaveStore();
  const [moreOpen, setMoreOpen] = useState(false);
  const [csvNotice, setCsvNotice] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [rotatingInvite, setRotatingInvite] = useState(false);
  const [confirmRotateOpen, setConfirmRotateOpen] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [teamMembers, setTeamMembers] = useState<ApiTeamMember[]>([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [teamNotice, setTeamNotice] = useState<string | null>(null);
  const [permFinance, setPermFinance] = useState(false);
  const [permDelete, setPermDelete] = useState(false);
  const [confirmRemoveMemberId, setConfirmRemoveMemberId] = useState<string | null>(null);

  const openTeamModal = async () => {
    setMoreOpen(false);
    setTeamModalOpen(true);
    setTeamError(null);
    setTeamNotice(null);
    setTeamLoading(true);
    const res = await apiGetTeam();
    setTeamLoading(false);
    if (res.error || !res.data) {
      setTeamError(res.error ?? t.auth.teamLoadError);
      return;
    }
    setTeamMembers(res.data.members);
    setPermFinance(res.data.helper_can_view_finance);
    setPermDelete(res.data.helper_can_delete);
  };

  const handleTogglePerm = async (kind: 'finance' | 'delete') => {
    const nextFinance = kind === 'finance' ? !permFinance : permFinance;
    const nextDelete = kind === 'delete' ? !permDelete : permDelete;
    setPermFinance(nextFinance);
    setPermDelete(nextDelete);
    setTeamNotice(null);
    setTeamError(null);
    const res = await updatePermissions({
      helper_can_view_finance: nextFinance,
      helper_can_delete: nextDelete,
    });
    if (res.error) {
      setPermFinance(permFinance);
      setPermDelete(permDelete);
      setTeamError(res.error);
      return;
    }
    setTeamNotice(t.auth.teamSaved);
    globalThis.setTimeout(() => setTeamNotice(null), 2000);
  };

  const handleRemoveHelper = async (memberId: string) => {
    setTeamError(null);
    const res = await apiRemoveMember(memberId);
    if (res.error) {
      setTeamError(res.error);
      return;
    }
    setTeamMembers((prev) => prev.filter((m) => m.id !== memberId));
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);
    if (!currentPwd) {
      setPwdError(t.auth.errorMissing);
      return;
    }
    if (newPwd.length < 6) {
      setPwdError(t.auth.errorPasswordShort);
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError(t.auth.passwordMismatch);
      return;
    }
    setSavingPwd(true);
    const res = await changePassword(currentPwd, newPwd);
    setSavingPwd(false);
    if (res.error) {
      setPwdError(res.error);
      return;
    }
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
    setPwdSuccess(t.auth.passwordChanged);
  };

  const actorLabel = formatActor(enteredBy, memberUsername, t.roles);

  const handleCopyInvite = async () => {
    if (!member?.invite_code) return;
    try {
      await navigator.clipboard.writeText(member.invite_code);
      setCopiedInvite(true);
      globalThis.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleRotateInvite = async () => {
    setRotatingInvite(true);
    await rotateInviteCode();
    setRotatingInvite(false);
  };

  const handleSignOutClick = () => {
    if (!isDemoMode && pendingSyncCount > 0) {
      setConfirmSignOutOpen(true);
      return;
    }
    void signOut();
  };

  const handleExportCsv = () => {
    downloadFullCSV(db);
    setCsvNotice(t.app.csvDownloaded);
    globalThis.setTimeout(() => setCsvNotice(null), 2500);
  };

  const primaryTabs: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: t.nav.home, icon: <Home className="h-5 w-5" /> },
    { id: 'owed', label: t.nav.owed, icon: <IndianRupee className="h-5 w-5" /> },
    { id: 'daily', label: t.nav.daily, icon: <BookOpen className="h-5 w-5" /> },
    { id: 'spend', label: t.nav.spend, icon: <Wallet className="h-5 w-5" /> },
  ];

  const allMoreTabs: { id: NavTab; label: string; icon: React.ReactNode; financeOnly?: boolean }[] = [
    { id: 'dashboards', label: t.nav.dashboards, icon: <Sparkles className="h-5 w-5" />, financeOnly: true },
    { id: 'loans', label: t.nav.loans, icon: <Landmark className="h-5 w-5" />, financeOnly: true },
    { id: 'weavers', label: t.nav.weavers, icon: <UserCheck className="h-5 w-5" /> },
    { id: 'wages', label: t.nav.wages, icon: <Users className="h-5 w-5" /> },
    { id: 'toBuy', label: t.nav.toBuy, icon: <ShoppingBag className="h-5 w-5" /> },
    { id: 'profit', label: t.nav.profit, icon: <BarChart3 className="h-5 w-5" />, financeOnly: true },
    { id: 'looms', label: t.nav.looms, icon: <Grid className="h-5 w-5" /> },
    { id: 'activity', label: t.nav.activity, icon: <Activity className="h-5 w-5" /> },
  ];
  const moreTabs = allMoreTabs.filter((tab) => !tab.financeOnly || canViewFinance);

  const isMoreTabActive = moreTabs.some((m) => m.id === activeTab);

  const handleRoleToggle = () => {
    const next: EnteredBy = enteredBy === 'Owner' ? 'Helper' : 'Owner';
    setEnteredBy(next);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--weave-bg)] text-[var(--weave-text)]">
      {/* Top Header */}
      <header
        className="sticky top-0 z-30 border-b border-indigo-900/40 text-white shadow-sm"
        style={{ backgroundColor: themeTokens.colors.indigoDeep }}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-1.5 px-2.5 py-2 sm:gap-2 sm:px-3 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-400 text-sm font-extrabold text-indigo-950 sm:h-9 sm:w-9 sm:text-base">
              W
            </span>
            <span className="truncate text-base font-bold tracking-tight sm:text-lg">
              {t.app.name}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {/* Member identity badge (tap-to-switch only in Demo Mode) */}
            {member ? (
              <span
                data-testid="header-actor-badge"
                className="inline-flex min-h-[36px] max-w-[96px] items-center truncate rounded-xl border border-white/25 bg-white/10 px-2 py-1 text-[11px] font-semibold text-white sm:max-w-[150px] sm:px-2.5 sm:text-xs"
                title={actorLabel}
              >
                {actorLabel}
              </span>
            ) : (
              <button
                type="button"
                onClick={handleRoleToggle}
                aria-label={t.roles.whoIsEntering}
                className="touch-target rounded-xl border border-white/25 bg-white/10 px-2 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 sm:px-3 sm:text-sm"
              >
                {enteredBy === 'Owner' ? t.roles.owner : t.roles.helper}
              </button>
            )}

            {/* EN / TE toggle */}
            <button
              type="button"
              onClick={toggleLang}
              aria-label={t.common.languageLabel}
              className="touch-target inline-flex items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-2 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-white/20 sm:px-3 sm:text-sm"
            >
              <Languages className="hidden h-4 w-4 sm:inline" aria-hidden="true" />
              <span>{t.common.language}</span>
            </button>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? t.app.lightMode : t.app.darkMode}
              className="touch-target inline-flex min-w-[40px] items-center justify-center rounded-xl border border-white/25 bg-white/10 px-2 py-1.5 text-white transition hover:bg-white/20 sm:min-w-[48px] sm:px-2.5"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Sign out */}
            <button
              type="button"
              onClick={handleSignOutClick}
              aria-label={t.auth.signOut}
              className="touch-target inline-flex min-w-[40px] items-center justify-center rounded-xl border border-white/25 bg-white/10 px-2 py-1.5 text-white transition hover:bg-white/20 sm:min-w-[48px] sm:px-2.5"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!isOnline && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
          >
            <WifiOff className="h-4 w-4" aria-hidden="true" />
            <span>
              {t.app.offline}
              {pendingSyncCount > 0 ? ` (${pendingSyncCount} ${t.app.syncPending})` : ''}
            </span>
          </div>
        )}

        {isOnline && pendingSyncCount > 0 && (
          <div
            role="status"
            className="flex items-center justify-center gap-3 bg-indigo-800 px-3 py-1.5 text-xs font-semibold text-white"
          >
            <CloudOff className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <span>
              {pendingSyncCount} {t.app.syncPending}
            </span>
            <button
              type="button"
              onClick={() => void syncNow()}
              disabled={isSyncing}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-bold text-indigo-950 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? t.app.syncing : t.app.syncNow}</span>
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-24 pt-4">{children}</main>

      {/* More Drawer / Sheet */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/50"
          onClick={() => setMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-label={t.nav.more}
            className="w-full max-w-3xl rounded-t-2xl border-t border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 pb-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">{t.nav.more}</h2>
                {member && (
                  <p className="flex items-center gap-1 text-xs text-[var(--weave-text-muted)]">
                    <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {member.org_name} • {actorLabel}
                    </span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label={t.common.cancel}
                className="touch-target inline-flex items-center justify-center rounded-xl bg-[var(--weave-surface-muted)] px-3"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {member?.role === 'Owner' && member.invite_code && (
              <div className="mb-4 rounded-2xl border border-indigo-200 bg-indigo-50 p-3.5 shadow-sm dark:border-indigo-700/70 dark:bg-indigo-950/60">
                <p className="text-xs font-extrabold uppercase tracking-wide text-indigo-900 dark:text-amber-300">
                  {t.auth.orgInviteTitle}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {t.auth.orgInviteHint}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span
                    data-testid="org-invite-code"
                    className="inline-flex min-h-[44px] items-center rounded-xl border border-indigo-300 bg-white px-4 py-2 font-mono text-lg font-extrabold tracking-[0.22em] text-indigo-950 shadow-sm select-all dark:border-indigo-600 dark:bg-[#0F1233] dark:text-amber-300"
                  >
                    {member.invite_code}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite()}
                    className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-indigo-900 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
                  >
                    {copiedInvite ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span>{copiedInvite ? t.auth.copiedCode : t.auth.copyCode}</span>
                  </button>
                  <button
                    type="button"
                    disabled={rotatingInvite}
                    onClick={() => setConfirmRotateOpen(true)}
                    className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${rotatingInvite ? 'animate-spin' : ''}`} />
                    <span>{t.auth.rotateCode}</span>
                  </button>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {moreTabs.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMoreOpen(false);
                    }}
                    className={`touch-target flex items-center gap-3 rounded-xl border p-3.5 text-left text-base font-semibold transition ${
                      active
                        ? 'border-indigo-700 bg-indigo-950 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                        : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)] text-[var(--weave-text)]'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleExportCsv}
                className="touch-target flex items-center gap-3 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] p-3.5 text-left text-base font-semibold text-[var(--weave-text)]"
              >
                <Download className="h-5 w-5 text-indigo-800 dark:text-amber-400" />
                <span>{t.app.exportCsv}</span>
              </button>

              {member && !isDemoMode && member.role === 'Owner' && (
                <button
                  type="button"
                  onClick={() => void openTeamModal()}
                  className="touch-target flex items-center gap-3 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] p-3.5 text-left text-base font-semibold text-[var(--weave-text)]"
                >
                  <ShieldCheck className="h-5 w-5 text-indigo-800 dark:text-amber-400" />
                  <span>{t.auth.teamTitle}</span>
                </button>
              )}

              {member && !isDemoMode && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setPwdError(null);
                    setPwdSuccess(null);
                    setCurrentPwd('');
                    setNewPwd('');
                    setConfirmPwd('');
                    setPwdModalOpen(true);
                  }}
                  className="touch-target flex items-center gap-3 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] p-3.5 text-left text-base font-semibold text-[var(--weave-text)]"
                >
                  <KeyRound className="h-5 w-5 text-indigo-800 dark:text-amber-400" />
                  <span>{t.auth.changePassword}</span>
                </button>
              )}
            </div>

            {csvNotice && (
              <p className="mt-3 rounded-xl bg-green-50 px-3 py-2 text-center text-xs font-bold text-green-800 dark:bg-green-950/60 dark:text-green-200">
                {csvNotice}
              </p>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-[var(--weave-border)] pt-3 text-xs text-[var(--weave-text-muted)]">
              <span>
                {isSyncing
                  ? t.app.syncing
                  : pendingSyncCount > 0
                    ? `${pendingSyncCount} ${t.app.syncPending}`
                    : t.app.synced}
              </span>
              {pendingSyncCount > 0 && isOnline && (
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  className="touch-target inline-flex items-center gap-1 rounded-lg bg-indigo-900 px-3 py-1.5 text-xs font-bold text-white dark:bg-amber-500 dark:text-slate-950"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{t.app.syncNow}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4-Item Bottom Bar + More */}
      <nav
        aria-label="Primary"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--weave-border)] bg-[var(--weave-surface)] shadow-lg"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-5">
          {primaryTabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`touch-target flex flex-col items-center justify-center gap-1 py-2 text-xs font-semibold transition ${
                  active
                    ? 'text-indigo-800 dark:text-amber-400'
                    : 'text-[var(--weave-text-muted)]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            className={`touch-target flex flex-col items-center justify-center gap-1 py-2 text-xs font-semibold transition ${
              isMoreTabActive || moreOpen
                ? 'text-indigo-800 dark:text-amber-400'
                : 'text-[var(--weave-text-muted)]'
            }`}
          >
            <Menu className="h-5 w-5" />
            <span>{t.nav.more}</span>
          </button>
        </div>
      </nav>

      <ConfirmModal
        open={confirmRotateOpen}
        danger={false}
        message={t.auth.confirmRotateCode}
        onCancel={() => setConfirmRotateOpen(false)}
        onConfirm={() => {
          setConfirmRotateOpen(false);
          void handleRotateInvite();
        }}
      />

      <ConfirmModal
        open={confirmSignOutOpen}
        message={t.auth.confirmSignOutPending}
        onCancel={() => setConfirmSignOutOpen(false)}
        onConfirm={() => {
          setConfirmSignOutOpen(false);
          void signOut();
        }}
      />

      {/* Save Organization Code Welcome Modal (shown once right after Create Org) */}
      {justCreatedOrg && member?.role === 'Owner' && member.invite_code && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.auth.orgWelcomeTitle}
        >
          <div className="w-full max-w-sm rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-2xl">
            <p className="text-xs font-extrabold uppercase tracking-wide text-indigo-800 dark:text-amber-300">
              {member.org_name}
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-[var(--weave-text)]">
              {t.auth.orgWelcomeTitle}
            </h2>
            <p className="mt-1 text-xs text-[var(--weave-text-muted)]">
              {t.auth.orgWelcomeHint}
            </p>

            <div className="mt-4 flex items-center justify-center rounded-xl border-2 border-indigo-300 bg-indigo-50 px-4 py-3 dark:border-indigo-600 dark:bg-[#0F1233]">
              <span className="select-all font-mono text-3xl font-extrabold tracking-[0.28em] text-indigo-950 dark:text-amber-300">
                {member.invite_code}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => void handleCopyInvite()}
                className="touch-target inline-flex flex-col items-center justify-center gap-1 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] px-2 py-2 text-xs font-bold text-[var(--weave-text)]"
              >
                {copiedInvite ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                <span>{copiedInvite ? t.auth.copiedCode : t.auth.copyCode}</span>
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Weave — ${member.org_name}\nOrganization Code: ${member.invite_code}\nUsername: ${member.username}\nLink: ${typeof window !== 'undefined' ? window.location.origin : ''}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="touch-target inline-flex flex-col items-center justify-center gap-1 rounded-xl border border-green-300 bg-green-50 px-2 py-2 text-xs font-bold text-green-900 dark:border-green-700 dark:bg-green-950/50 dark:text-green-200"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{t.auth.shareWhatsApp}</span>
              </a>
              <a
                href={`mailto:${encodeURIComponent(member.email || '')}?subject=${encodeURIComponent(
                  `Weave Organization Code — ${member.org_name}`
                )}&body=${encodeURIComponent(
                  `Organization: ${member.org_name}\nOrganization Code: ${member.invite_code}\nUsername: ${member.username}\nSign in: ${typeof window !== 'undefined' ? window.location.origin : ''}`
                )}`}
                className="touch-target inline-flex flex-col items-center justify-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2 py-2 text-xs font-bold text-indigo-900 dark:border-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200"
              >
                <Mail className="h-4 w-4" />
                <span>{t.auth.emailToMyself}</span>
              </a>
            </div>

            <button
              type="button"
              onClick={dismissOrgWelcome}
              className="touch-target mt-4 w-full rounded-xl bg-indigo-900 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-indigo-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
            >
              {t.auth.savedContinue}
            </button>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {pwdModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.auth.changePassword}
          onClick={() => setPwdModalOpen(false)}
        >
          <form
            onSubmit={handleChangePassword}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[var(--weave-text)]">
                {t.auth.changePassword}
              </h2>
              <button
                type="button"
                onClick={() => setPwdModalOpen(false)}
                aria-label={t.common.cancel}
                className="touch-target inline-flex items-center justify-center rounded-xl bg-[var(--weave-surface-muted)] px-2.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {pwdError && (
              <p className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 dark:border-red-700 dark:bg-red-950/60 dark:text-red-200">
                {pwdError}
              </p>
            )}
            {pwdSuccess && (
              <p className="rounded-xl border border-green-300 bg-green-50 px-3 py-2 text-xs font-semibold text-green-800 dark:border-green-700 dark:bg-green-950/60 dark:text-green-200">
                {pwdSuccess}
              </p>
            )}

            <div>
              <label htmlFor="pwd-current" className="mb-1 block text-xs font-semibold">
                {t.auth.currentPasswordLabel}
              </label>
              <input
                id="pwd-current"
                type="password"
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                autoComplete="current-password"
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
            </div>
            <div>
              <label htmlFor="pwd-new" className="mb-1 block text-xs font-semibold">
                {t.auth.newPasswordChangeLabel}
              </label>
              <input
                id="pwd-new"
                type="password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                autoComplete="new-password"
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
            </div>
            <div>
              <label htmlFor="pwd-confirm" className="mb-1 block text-xs font-semibold">
                {t.auth.confirmPasswordLabel}
              </label>
              <input
                id="pwd-confirm"
                type="password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                autoComplete="new-password"
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPwdModalOpen(false)}
                className="touch-target flex-1 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] px-4 py-2.5 text-sm font-bold"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={savingPwd}
                className="touch-target flex-1 rounded-xl bg-indigo-900 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-indigo-800 disabled:opacity-50 dark:bg-amber-400 dark:text-slate-950"
              >
                {savingPwd ? t.auth.savingPassword : t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Owner Team & Access Modal */}
      {teamModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.auth.teamTitle}
          onClick={() => setTeamModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[var(--weave-text)]">
                  {t.auth.teamTitle}
                </h2>
                <p className="text-xs text-[var(--weave-text-muted)]">
                  {t.auth.teamSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTeamModalOpen(false)}
                aria-label={t.common.cancel}
                className="touch-target inline-flex items-center justify-center rounded-xl bg-[var(--weave-surface-muted)] px-2.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {teamError && (
              <p className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 dark:border-red-700 dark:bg-red-950/60 dark:text-red-200">
                {teamError}
              </p>
            )}
            {teamNotice && (
              <p className="rounded-xl border border-green-300 bg-green-50 px-3 py-2 text-xs font-semibold text-green-800 dark:border-green-700 dark:bg-green-950/60 dark:text-green-200">
                {teamNotice}
              </p>
            )}

            {/* Helper Permission Toggles */}
            <div className="space-y-2 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] p-3">
              <label className="flex cursor-pointer items-center justify-between gap-3 py-1">
                <span className="text-xs font-semibold text-[var(--weave-text)]">
                  {t.auth.teamPermFinance}
                </span>
                <input
                  type="checkbox"
                  checked={permFinance}
                  onChange={() => void handleTogglePerm('finance')}
                  className="h-5 w-5 accent-indigo-900 dark:accent-amber-400"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-[var(--weave-border)] pt-2">
                <span className="text-xs font-semibold text-[var(--weave-text)]">
                  {t.auth.teamPermDelete}
                </span>
                <input
                  type="checkbox"
                  checked={permDelete}
                  onChange={() => void handleTogglePerm('delete')}
                  className="h-5 w-5 accent-indigo-900 dark:accent-amber-400"
                />
              </label>
            </div>

            {/* Active Members List */}
            {teamLoading ? (
              <p className="py-4 text-center text-sm text-[var(--weave-text-muted)]">
                {t.app.loading}
              </p>
            ) : (
              <div className="space-y-2">
                {teamMembers.map((tm) => (
                  <div
                    key={tm.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--weave-text)]">
                        {tm.username}
                      </p>
                      <p className="text-[11px] text-[var(--weave-text-muted)]">
                        {tm.role === 'Owner' ? t.roles.owner : t.roles.helper}
                        {tm.email ? ` • ${tm.email}` : ''}
                      </p>
                    </div>
                    {tm.role === 'Helper' && (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveMemberId(tm.id)}
                        className="touch-target inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t.auth.teamRemoveHelper}</span>
                      </button>
                    )}
                  </div>
                ))}
                {teamMembers.every((tm) => tm.role === 'Owner') && (
                  <p className="rounded-xl bg-[var(--weave-surface-muted)] p-3 text-center text-xs text-[var(--weave-text-muted)]">
                    {t.auth.teamEmptyHelpers}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmRemoveMemberId)}
        message={t.auth.teamConfirmRemove}
        onCancel={() => setConfirmRemoveMemberId(null)}
        onConfirm={() => {
          const id = confirmRemoveMemberId;
          setConfirmRemoveMemberId(null);
          if (id) void handleRemoveHelper(id);
        }}
      />
    </div>
  );
}
