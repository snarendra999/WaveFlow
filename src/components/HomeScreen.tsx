import { useState, useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Layers,
  Receipt,
  Sparkles,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { useAuth } from '../context/AuthContext';
import { useWeaveStore } from '../store/WeaveStore';
import {
  calculateAmountOwed,
  calculateBuyerSareeSummary,
  calculateMonthlyProfit,
  calculateSareesWithYou,
  formatSareeEquiv,
} from '../lib/rules';
import { formatActor, formatINR, formatISTTimestamp, getTodayIST } from '../lib/format';
import { themeTokens } from '../theme/tokens';
import type { NavTab } from './AppShell';
import type { OwedEntryMode } from './OwedScreen';

interface HomeScreenProps {
  onNavigate: (tab: NavTab, owedMode?: OwedEntryMode) => void;
}

export function HomeScreen({ onNavigate }: HomeScreenProps) {
  const { t, lang } = useI18n();
  const { canViewFinance } = useAuth();
  const { db } = useWeaveStore();
  const [profitView, setProfitView] = useState<'given' | 'received'>('given');
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  const currentMonth = getTodayIST().slice(0, 7);

  const amountOwed = useMemo(
    () => calculateAmountOwed(db.owed_entries),
    [db.owed_entries]
  );

  const buyerSummary = useMemo(
    () => calculateBuyerSareeSummary(db.owed_entries),
    [db.owed_entries]
  );

  const totalMade = useMemo(
    () =>
      db.daily_counts
        .filter((d) => !d.deleted_at)
        .reduce((sum, d) => sum + d.sarees_count, 0),
    [db.daily_counts]
  );

  const totalGiven = useMemo(
    () =>
      db.owed_entries
        .filter((e) => !e.deleted_at && e.type === 'given')
        .reduce((sum, e) => sum + (e.sarees_count ?? 0), 0),
    [db.owed_entries]
  );

  const sareesWithYou = useMemo(
    () => calculateSareesWithYou(db.daily_counts, db.owed_entries),
    [db.daily_counts, db.owed_entries]
  );

  const monthProfit = useMemo(
    () =>
      calculateMonthlyProfit(
        currentMonth,
        db.owed_entries,
        db.wage_weeks,
        db.expenses
      ),
    [currentMonth, db.owed_entries, db.wage_weeks, db.expenses]
  );

  const displayedProfit =
    profitView === 'given'
      ? monthProfit.profitGivenView
      : monthProfit.profitReceivedView;

  const recentActivity = useMemo(() => db.activity_log.slice(0, 5), [db.activity_log]);

  const hasWeavers = useMemo(
    () => db.weavers.some((w) => !w.deleted_at && w.is_active),
    [db.weavers]
  );
  const hasLooms = useMemo(
    () => db.looms.some((l) => !l.deleted_at && l.is_active),
    [db.looms]
  );
  const hasWarps = useMemo(
    () => db.warps.some((w) => !w.deleted_at && w.status === 'active'),
    [db.warps]
  );
  const showSetupChecklist = !hasWeavers || !hasLooms || !hasWarps;

  const handleListen = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechNotice(t.home.speechNotSupported);
      globalThis.setTimeout(() => setSpeechNotice(null), 3000);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const spokenNumber = Math.round(amountOwed);
      const text = `${t.home.speechOwedPrefix} ${spokenNumber} ${t.home.speechRupees}`;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === 'te' ? 'te-IN' : 'en-IN';
      window.speechSynthesis.speak(utterance);
      setSpeechNotice(null);
    } catch {
      setSpeechNotice(t.home.speechNotSupported);
    }
  };

  return (
    <div className="space-y-4">
      {/* Big Middleman Owed Card with Listen Button */}
      <section
        className="rounded-2xl p-5 text-white shadow-lg"
        style={{ backgroundColor: themeTokens.colors.indigoDeep }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-indigo-200">{t.home.amountOwed}</p>
            <p
              data-testid="home-owed-amount"
              className="mt-1 text-4xl font-extrabold tracking-tight text-white"
            >
              {formatINR(amountOwed)}
            </p>
          </div>

          <button
            type="button"
            onClick={handleListen}
            className="touch-target inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-indigo-950 shadow-sm transition hover:bg-amber-300"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
            <span>{t.home.listen}</span>
          </button>
        </div>

        {buyerSummary.totalGivenSarees > 0 && (
          <div
            data-testid="home-buyer-saree-summary"
            className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-white/10 px-3 py-2 text-xs text-indigo-100"
          >
            <span>
              {t.owed.paidSarees}:{' '}
              <strong className="text-green-300">
                {buyerSummary.hasMixedRates ? '~' : ''}
                {formatSareeEquiv(buyerSummary.receivedSareesEquiv)} {t.owed.sareesShort}
              </strong>
            </span>
            {buyerSummary.totalDeductionValue > 0 && (
              <span>
                • {t.owed.deductedSarees}:{' '}
                <strong className="text-white">
                  {buyerSummary.hasMixedRates ? '~' : ''}
                  {formatSareeEquiv(buyerSummary.deductionSareesEquiv)}
                </strong>
              </span>
            )}
            <span>
              • {t.owed.pendingSarees}:{' '}
              <strong className="text-amber-300">
                {buyerSummary.hasMixedRates ? '~' : ''}
                {formatSareeEquiv(buyerSummary.pendingSareesEquiv)} {t.owed.sareesShort}
              </strong>
            </span>
          </div>
        )}

        {speechNotice && (
          <p className="mt-2 rounded-lg bg-white/10 px-3 py-1.5 text-xs text-amber-200">
            {speechNotice}
          </p>
        )}
      </section>

      {/* Summary Row: Sarees With You + Profit This Month */}
      <div className={canViewFinance ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : 'grid grid-cols-1 gap-3'}>
        <section className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--weave-text-muted)]">
            <Layers className="h-4 w-4 text-indigo-700 dark:text-amber-400" aria-hidden="true" />
            <span>{t.home.sareesWithYou}</span>
          </div>
          <p data-testid="home-sarees-with-you" className="mt-2 text-3xl font-extrabold">
            {sareesWithYou}
          </p>
          <p className="mt-1 text-xs text-[var(--weave-text-muted)]">
            {t.home.madeLabel}: <strong>{totalMade}</strong> • {t.home.givenLabel}:{' '}
            <strong>{totalGiven}</strong>
          </p>
        </section>

        {canViewFinance && (
        <section className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--weave-text-muted)]">
              <TrendingUp className="h-4 w-4 text-green-700 dark:text-green-400" aria-hidden="true" />
              <span>{t.home.profitThisMonth}</span>
            </div>
          </div>

          <p
            data-testid="home-month-profit"
            className={`mt-2 text-3xl font-extrabold ${
              displayedProfit < 0
                ? 'text-red-700 dark:text-red-400'
                : 'text-green-700 dark:text-green-400'
            }`}
          >
            {formatINR(displayedProfit)}
          </p>

          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setProfitView('given')}
              aria-pressed={profitView === 'given'}
              className={`touch-target rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                profitView === 'given'
                  ? 'bg-indigo-900 text-white dark:bg-amber-500 dark:text-slate-950'
                  : 'bg-[var(--weave-surface-muted)] text-[var(--weave-text-muted)]'
              }`}
            >
              {t.home.givenView}
            </button>
            <button
              type="button"
              onClick={() => setProfitView('received')}
              aria-pressed={profitView === 'received'}
              className={`touch-target rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                profitView === 'received'
                  ? 'bg-indigo-900 text-white dark:bg-amber-500 dark:text-slate-950'
                  : 'bg-[var(--weave-surface-muted)] text-[var(--weave-text-muted)]'
              }`}
            >
              {t.home.receivedView}
            </button>
          </div>
        </section>
        )}
      </div>

      {/* Grand Dashboards & Bank Loans Entry Banner */}
      {canViewFinance && (
      <button
        type="button"
        onClick={() => onNavigate('dashboards')}
        className="touch-target flex w-full items-center justify-between gap-3 rounded-2xl p-4 text-left text-white shadow-lg transition hover:opacity-95"
        style={{
          background: 'linear-gradient(135deg, #312E81 0%, #6D28D9 58%, #BE185D 100%)',
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-indigo-950 shadow-sm">
            <BarChart3 className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-extrabold sm:text-base">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
              <span className="truncate">{t.dashboards.homeBannerTitle}</span>
            </p>
            <p className="truncate text-xs text-indigo-100">
              {t.dashboards.homeBannerSubtitle}
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-extrabold">
          {t.dashboards.openBtn}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </span>
      </button>
      )}

      {/* 1-2-3 First-Time Setup Checklist (auto-hides once complete) */}
      {showSetupChecklist && (
        <section
          aria-label={t.home.setupTitle}
          className="rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 shadow-sm dark:border-indigo-700/70 dark:bg-indigo-950/50"
        >
          <p className="text-sm font-extrabold text-indigo-950 dark:text-amber-300">
            {t.home.setupTitle}
          </p>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            {t.home.setupSubtitle}
          </p>
          <div className="mt-3 space-y-2">
            {(
              [
                { done: hasWeavers, label: `1. ${t.home.setupStep1}`, tab: 'weavers' as NavTab },
                { done: hasLooms, label: `2. ${t.home.setupStep2}`, tab: 'looms' as NavTab },
                { done: hasWarps, label: `3. ${t.home.setupStep3}`, tab: 'daily' as NavTab },
              ] as const
            ).map((step) => (
              <button
                key={step.tab}
                type="button"
                onClick={() => onNavigate(step.tab)}
                className={`touch-target flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition sm:text-sm ${
                  step.done
                    ? 'border-green-300 bg-green-50 text-green-900 dark:border-green-700 dark:bg-green-950/40 dark:text-green-200'
                    : 'border-indigo-200 bg-white text-indigo-950 hover:border-indigo-400 dark:border-indigo-700 dark:bg-[#0F1233] dark:text-white'
                }`}
              >
                <span className="flex items-center gap-2">
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      step.done ? 'text-green-600 dark:text-green-400' : 'text-slate-300 dark:text-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                  <span className={step.done ? 'line-through opacity-80' : ''}>{step.label}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-xs">
                  {step.done ? t.home.setupDoneLabel : <ChevronRight className="h-4 w-4" />}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 4 Quick Action Buttons */}
      <section>
        <h2 className="mb-2 text-sm font-bold text-[var(--weave-text-muted)]">
          {t.home.quickActions}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('daily')}
            className="touch-target flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 text-sm font-bold shadow-sm transition hover:border-indigo-500"
          >
            <BookOpen className="h-6 w-6 text-indigo-800 dark:text-amber-400" aria-hidden="true" />
            <span>{t.home.actionDaily}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('owed', 'given')}
            className="touch-target flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 text-sm font-bold shadow-sm transition hover:border-indigo-500"
          >
            <ArrowUpRight className="h-6 w-6 text-indigo-800 dark:text-amber-400" aria-hidden="true" />
            <span>{t.home.actionGiven}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('owed', 'received')}
            className="touch-target flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 text-sm font-bold shadow-sm transition hover:border-green-600"
          >
            <ArrowDownLeft className="h-6 w-6 text-green-700 dark:text-green-400" aria-hidden="true" />
            <span>{t.home.actionReceived}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('spend')}
            className="touch-target flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 text-sm font-bold shadow-sm transition hover:border-amber-500"
          >
            <Receipt className="h-6 w-6 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>{t.home.actionExpense}</span>
          </button>
        </div>
      </section>

      {/* Last 5 Activity Entries */}
      <section className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold">{t.home.recentActivity}</h2>
          <button
            type="button"
            onClick={() => onNavigate('activity')}
            className="touch-target inline-flex items-center gap-0.5 text-sm font-semibold text-indigo-800 dark:text-amber-400"
          >
            <span>{t.home.viewAll}</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {recentActivity.length === 0 ? (
          <p className="rounded-xl bg-[var(--weave-surface-muted)] p-4 text-center text-sm text-[var(--weave-text-muted)]">
            {t.home.noActivity}
          </p>
        ) : (
          <ul className="divide-y divide-[var(--weave-border)]">
            {recentActivity.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{item.summary}</p>
                  <p className="text-xs text-[var(--weave-text-muted)]">
                    {formatActor(item.entered_by, item.entered_by_name, t.roles)} •{' '}
                    {item.action}
                    {item.new_value ? ` → ${item.new_value}` : ''}
                  </p>
                </div>
                <span className="shrink-0 text-right text-[11px] text-[var(--weave-text-muted)]">
                  {formatISTTimestamp(item.created_at, lang)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
