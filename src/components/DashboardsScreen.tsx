import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Edit3,
  Factory,
  IndianRupee,
  Landmark,
  Layers,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { useAuth } from '../context/AuthContext';
import { useWeaveStore } from '../store/WeaveStore';
import { formatINR, getTodayIST } from '../lib/format';
import {
  calculateExpensesByLoom,
  calculateFactoryOverviewSnapshot,
  calculateLoansPortfolio,
  calculateLoomProduction,
  calculateMonthlySeries,
  calculatePeriodSummary,
  calculateRecentDailyHeatmap,
  calculateWeaverLeaderboard,
  formatMonthShort,
  type DashboardPeriod,
} from '../lib/analytics';
import {
  AreaTrendChart,
  DonutChart,
  GroupedBarChart,
  ProgressRing,
  StackedBarChart,
} from './charts/Charts';
import { LoanFormModal, PayEmiModal } from './LoanModals';
import { ConfirmModal } from './ConfirmModal';
import type { BankLoan } from '../types/domain';

export type DashboardTab =
  | 'overview'
  | 'earnings'
  | 'expenses'
  | 'wages'
  | 'loans'
  | 'production';

interface DashboardsScreenProps {
  initialTab?: DashboardTab;
}

const PALETTE = {
  turmeric: '#F59E0B',
  emerald: '#10B981',
  cyan: '#06B6D4',
  violet: '#7C3AED',
  rose: '#F43F5E',
  indigo: '#4F46E5',
  slate: '#64748B',
};

export function DashboardsScreen({ initialTab = 'overview' }: DashboardsScreenProps) {
  const { t, lang } = useI18n();
  const { isDemoMode } = useAuth();
  const {
    db,
    saveLoan,
    deleteLoan,
    addLoanPayment,
    deleteLoanPayment,
    loadSamplePreview,
    resetDemoData,
  } = useWeaveStore();

  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab);
  const [period, setPeriod] = useState<DashboardPeriod>('last_6_months');

  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<BankLoan | null>(null);
  const [payingLoan, setPayingLoan] = useState<{ loan: BankLoan; remaining: number } | null>(null);
  const [confirmDeleteLoanId, setConfirmDeleteLoanId] = useState<string | null>(null);
  const [confirmDeletePayId, setConfirmDeletePayId] = useState<string | null>(null);

  const todayIST = getTodayIST();
  const currentMonth = todayIST.slice(0, 7);

  const summary = useMemo(
    () => calculatePeriodSummary(db, period, currentMonth),
    [db, period, currentMonth]
  );

  const series = useMemo(
    () => calculateMonthlySeries(db, currentMonth, 6),
    [db, currentMonth]
  );

  const monthLabels = useMemo(
    () => series.map((pt) => formatMonthShort(pt.month, lang)),
    [series, lang]
  );

  const snapshot = useMemo(
    () => calculateFactoryOverviewSnapshot(db, todayIST),
    [db, todayIST]
  );

  const loansPortfolio = useMemo(
    () => calculateLoansPortfolio(db.loans ?? [], db.loan_payments ?? [], todayIST),
    [db.loans, db.loan_payments, todayIST]
  );

  const loomExpenses = useMemo(
    () => calculateExpensesByLoom(db, period, currentMonth, t.expenses.allLooms),
    [db, period, currentMonth, t.expenses.allLooms]
  );

  const weaverBoard = useMemo(
    () => calculateWeaverLeaderboard(db, period, currentMonth),
    [db, period, currentMonth]
  );

  const loomProd = useMemo(
    () => calculateLoomProduction(db, period, currentMonth),
    [db, period, currentMonth]
  );

  const heatmap = useMemo(
    () => calculateRecentDailyHeatmap(db, todayIST, 14),
    [db, todayIST]
  );

  const activeLooms = useMemo(
    () =>
      db.looms
        .filter((l) => !l.deleted_at && l.is_active)
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order),
    [db.looms]
  );

  const tabs: { id: DashboardTab; label: string; icon: React.ReactNode; accent: string }[] = [
    { id: 'overview', label: t.dashboards.tabOverview, icon: <Sparkles className="h-4 w-4" />, accent: 'from-indigo-700 to-violet-700' },
    { id: 'earnings', label: t.dashboards.tabEarnings, icon: <TrendingUp className="h-4 w-4" />, accent: 'from-emerald-600 to-teal-600' },
    { id: 'expenses', label: t.dashboards.tabExpenses, icon: <Receipt className="h-4 w-4" />, accent: 'from-rose-600 to-orange-500' },
    { id: 'wages', label: t.dashboards.tabWages, icon: <Users className="h-4 w-4" />, accent: 'from-amber-500 to-orange-600' },
    { id: 'loans', label: t.dashboards.tabLoans, icon: <Landmark className="h-4 w-4" />, accent: 'from-violet-700 to-fuchsia-600' },
    { id: 'production', label: t.dashboards.tabProduction, icon: <Factory className="h-4 w-4" />, accent: 'from-cyan-600 to-indigo-700' },
  ];

  const periods: { id: DashboardPeriod; label: string }[] = [
    { id: 'this_month', label: t.dashboards.periodThisMonth },
    { id: 'last_month', label: t.dashboards.periodLastMonth },
    { id: 'last_6_months', label: t.dashboards.period6Months },
    { id: 'all_time', label: t.dashboards.periodAllTime },
  ];

  const topCostCategory = useMemo(() => {
    const entries = [
      { label: t.profit.weaverWages, val: summary.wagesEarned },
      { label: t.profit.yarn, val: summary.yarn },
      { label: t.profit.electricity, val: summary.electricity },
      { label: t.profit.repairs, val: summary.repairs },
      { label: t.profit.other, val: summary.other },
      { label: t.dashboards.kpiEmisPaid, val: summary.loanEmiPaid },
    ];
    return entries.sort((a, b) => b.val - a.val)[0];
  }, [summary, t]);

  const maxHeatmapVal = Math.max(1, ...heatmap.map((d) => d.sarees));
  const totalAdvGiven = weaverBoard.reduce((s, w) => s + w.advanceGiven, 0);
  const totalAdvPending = weaverBoard.reduce((s, w) => s + w.pendingAdvance, 0);
  const totalAdvRecovered = Math.max(0, totalAdvGiven - totalAdvPending);
  const collectionPct =
    snapshot.buyerSummary.totalGivenValue > 0
      ? Math.min(
          100,
          (snapshot.buyerSummary.totalReceivedValue / snapshot.buyerSummary.totalGivenValue) * 100
        )
      : 0;

  const isNetPositive = summary.netAfterLoansGiven >= 0;

  const loanTypeLabel = (lt: BankLoan['loan_type']) => {
    if (lt === 'mudra') return t.dashboards.typeMudra;
    if (lt === 'cooperative') return t.dashboards.typeCoop;
    if (lt === 'private') return t.dashboards.typePrivate;
    return t.dashboards.typeBank;
  };

  return (
    <div className="space-y-4">
      {/* Grand Silk Hero Header */}
      <section
        className="relative overflow-hidden rounded-3xl p-5 text-white shadow-xl"
        style={{
          background:
            'linear-gradient(135deg, #1A1B4B 0%, #312E81 48%, #6D28D9 100%)',
        }}
      >
        {/* Subtle decorative silk weave glow circles */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-amber-400/20 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-12 left-8 h-36 w-36 rounded-full bg-cyan-400/20 blur-2xl"
        />

        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-lg">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold tracking-wide text-amber-300">
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Weave Intelligence</span>
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {t.dashboards.title}
            </h1>
            <p className="mt-1 text-xs text-indigo-100/90 sm:text-sm">
              {t.dashboards.subtitle}
            </p>
          </div>

          {isDemoMode && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={loadSamplePreview}
                className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-indigo-950 shadow-md transition hover:bg-amber-300"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{t.dashboards.loadSampleBtn}</span>
              </button>
              {(db.loans?.length ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={resetDemoData}
                  className="touch-target rounded-xl border border-white/30 bg-white/10 px-3 py-2 text-xs font-bold text-white"
                >
                  {t.dashboards.resetSampleBtn}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Period Filter Ribbon */}
        <div className="relative mt-4 flex flex-wrap gap-1.5">
          {periods.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={period === p.id}
              onClick={() => setPeriod(p.id)}
              className={`min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                period === p.id
                  ? 'bg-amber-400 text-indigo-950 shadow-sm'
                  : 'bg-white/12 text-white hover:bg-white/20'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </section>

      {/* 6 Dashboard Tabs (Horizontal scroll snap on 360px phones) */}
      <div
        role="tablist"
        aria-label={t.dashboards.title}
        className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`touch-target flex shrink-0 items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-extrabold transition sm:text-sm ${
                active
                  ? `border-transparent bg-gradient-to-r ${tab.accent} text-white shadow-md`
                  : 'border-[var(--weave-border)] bg-[var(--weave-surface)] text-[var(--weave-text)] hover:border-indigo-400'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* TAB 1: OVERVIEW COMMAND CENTER                                     */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          {/* 4 Glowing KPI Tiles */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label={t.dashboards.kpiEarnings}
              value={formatINR(summary.givenValue)}
              sub={`${t.dashboards.kpiReceived}: ${formatINR(summary.receivedValue)}`}
              icon={<IndianRupee className="h-5 w-5" />}
              accent="from-emerald-500 to-teal-600"
              testId="dash-kpi-earnings"
            />
            <KpiCard
              label={t.dashboards.kpiExpenses}
              value={formatINR(summary.operatingExpenses)}
              sub={`${t.dashboards.kpiWages}: ${formatINR(summary.wagesEarned)}`}
              icon={<Receipt className="h-5 w-5" />}
              accent="from-rose-500 to-orange-500"
              testId="dash-kpi-expenses"
            />
            <KpiCard
              label={t.dashboards.kpiEmisPaid}
              value={formatINR(summary.loanEmiPaid)}
              sub={`${t.dashboards.remainingBalance}: ${formatINR(loansPortfolio.totalRemaining)}`}
              icon={<Landmark className="h-5 w-5" />}
              accent="from-violet-600 to-fuchsia-600"
              testId="dash-kpi-emis"
            />
            <KpiCard
              label={t.dashboards.kpiNetAfterLoans}
              value={
                summary.netAfterLoansGiven > 0
                  ? `+${formatINR(summary.netAfterLoansGiven)}`
                  : formatINR(summary.netAfterLoansGiven)
              }
              sub={`${t.dashboards.kpiOperatingProfit}: ${formatINR(summary.operatingProfitGiven)}`}
              icon={isNetPositive ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
              accent={isNetPositive ? 'from-amber-500 to-yellow-500' : 'from-red-600 to-rose-600'}
              testId="dash-kpi-net"
            />
          </div>

          {/* Rupee Flow Donut */}
          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold">{t.dashboards.rupeeFlowTitle}</h2>
              <span className="text-[11px] font-medium text-[var(--weave-text-muted)]">
                {t.dashboards.tapBarHint}
              </span>
            </div>
            <DonutChart
              centerLabel={t.dashboards.totalOutflow}
              centerValue={formatINR(
                summary.totalOperatingCosts + summary.loanEmiPaid + Math.max(0, summary.netAfterLoansGiven)
              )}
              segments={[
                { id: 'wages', label: t.profit.weaverWages, value: summary.wagesEarned, color: PALETTE.turmeric },
                { id: 'yarn', label: t.profit.yarn, value: summary.yarn, color: PALETTE.indigo },
                { id: 'elec', label: t.profit.electricity, value: summary.electricity, color: PALETTE.cyan },
                { id: 'repairs', label: t.profit.repairs, value: summary.repairs, color: PALETTE.rose },
                { id: 'other', label: t.profit.other, value: summary.other, color: PALETTE.slate },
                { id: 'emi', label: t.dashboards.kpiEmisPaid, value: summary.loanEmiPaid, color: PALETTE.violet },
                {
                  id: 'net',
                  label: t.dashboards.netLeft,
                  value: Math.max(0, summary.netAfterLoansGiven),
                  color: PALETTE.emerald,
                },
              ]}
              emptyText={t.home.noActivity}
            />
          </section>

          {/* 6-Month Cashflow Combo */}
          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-lg font-extrabold">{t.dashboards.cashflow6mTitle}</h2>
            <GroupedBarChart
              labels={monthLabels}
              series={[
                { id: 'in', label: t.dashboards.kpiEarnings, color: PALETTE.emerald, values: series.map((s) => s.givenValue) },
                { id: 'out', label: t.dashboards.totalOutflow, color: PALETTE.rose, values: series.map((s) => s.totalOutflow) },
                { id: 'emi', label: t.dashboards.kpiEmisPaid, color: PALETTE.violet, values: series.map((s) => s.loanEmiPaid) },
              ]}
            />
          </section>

          {/* Smart Insights Strip */}
          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold">
              <Sparkles className="h-5 w-5 text-amber-500" aria-hidden="true" />
              <span>{t.dashboards.smartInsights}</span>
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <InsightTile
                label={t.dashboards.insightTopCost}
                value={topCostCategory.val > 0 ? `${topCostCategory.label} (${formatINR(topCostCategory.val)})` : '—'}
                tone="indigo"
              />
              <InsightTile
                label={t.dashboards.insightEmiShare}
                value={`${summary.emiShareOfIncomePct}%`}
                tone={
                  summary.emiShareOfIncomePct > 40
                    ? 'red'
                    : summary.emiShareOfIncomePct > 25
                      ? 'amber'
                      : 'green'
                }
              />
              <InsightTile
                label={t.dashboards.insightPendingBuyer}
                value={formatINR(snapshot.buyerBalance)}
                tone="amber"
              />
              <InsightTile
                label={t.dashboards.insightUnpaidWages}
                value={formatINR(summary.wagesUnpaid)}
                tone={summary.wagesUnpaid > 0 ? 'amber' : 'green'}
              />
              <InsightTile
                label={t.dashboards.insightOverdueLoans}
                value={
                  loansPortfolio.overdueCount > 0
                    ? `${loansPortfolio.overdueCount} (${formatINR(loansPortfolio.dueThisMonthAmount)})`
                    : t.dashboards.insightNoOverdue
                }
                tone={loansPortfolio.overdueCount > 0 ? 'red' : 'green'}
              />
              <InsightTile
                label={t.dashboards.kpiCostPerSaree}
                value={summary.costPerSaree > 0 ? formatINR(summary.costPerSaree) : '—'}
                tone="indigo"
              />
            </div>
          </section>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* TAB 2: EARNINGS & BUYER                                            */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'earnings' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <KpiCard
              label={t.dashboards.kpiEarnings}
              value={formatINR(summary.givenValue)}
              sub={`${summary.sareesGiven} ${t.owed.sareesShort}`}
              icon={<TrendingUp className="h-5 w-5" />}
              accent="from-emerald-600 to-teal-600"
            />
            <KpiCard
              label={t.dashboards.kpiReceived}
              value={formatINR(summary.receivedValue)}
              sub={`${t.dashboards.deductionsLabel}: ${formatINR(summary.deductionValue)}`}
              icon={<Wallet className="h-5 w-5" />}
              accent="from-cyan-600 to-blue-600"
            />
            <div className="col-span-2 sm:col-span-1">
              <KpiCard
                label={t.dashboards.insightPendingBuyer}
                value={formatINR(snapshot.buyerBalance)}
                sub={`${Math.round(snapshot.buyerSummary.pendingSareesEquiv)} ${t.owed.sareesShort}`}
                icon={<IndianRupee className="h-5 w-5" />}
                accent="from-amber-500 to-orange-500"
              />
            </div>
          </div>

          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-lg font-extrabold">{t.dashboards.earningsTrendTitle}</h2>
            <AreaTrendChart
              labels={monthLabels}
              valuesA={series.map((s) => s.givenValue)}
              labelA={t.dashboards.kpiEarnings}
              colorA={PALETTE.emerald}
              valuesB={series.map((s) => s.receivedValue)}
              labelB={t.dashboards.kpiReceived}
              colorB={PALETTE.turmeric}
            />
          </section>

          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-extrabold">{t.dashboards.collectionRateTitle}</h2>
            <div className="flex flex-wrap items-center justify-around gap-4">
              <ProgressRing
                pct={collectionPct}
                label={t.dashboards.collectedPctLabel}
                sublabel={formatINR(snapshot.buyerSummary.totalReceivedValue)}
                color={PALETTE.emerald}
                size={112}
              />
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-[var(--weave-bg)] p-3">
                  <p className="text-xs text-[var(--weave-text-muted)]">{t.home.givenLabel}</p>
                  <p className="text-xl font-extrabold">{snapshot.buyerSummary.totalGivenSarees}</p>
                </div>
                <div className="rounded-2xl bg-[var(--weave-bg)] p-3">
                  <p className="text-xs text-[var(--weave-text-muted)]">{t.owed.paidSarees}</p>
                  <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {Math.round(snapshot.buyerSummary.receivedSareesEquiv)}
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--weave-bg)] p-3">
                  <p className="text-xs text-[var(--weave-text-muted)]">{t.owed.deductedSarees}</p>
                  <p className="text-xl font-extrabold text-amber-600 dark:text-amber-400">
                    {Math.round(snapshot.buyerSummary.deductionSareesEquiv)}
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--weave-bg)] p-3">
                  <p className="text-xs text-[var(--weave-text-muted)]">{t.owed.pendingSarees}</p>
                  <p className="text-xl font-extrabold text-indigo-700 dark:text-amber-300">
                    {Math.round(snapshot.buyerSummary.pendingSareesEquiv)}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* TAB 3: EXPENSES BREAKDOWN                                          */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'expenses' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <KpiCard
              label={t.expenses.yarn}
              value={formatINR(summary.yarn)}
              icon={<Layers className="h-5 w-5" />}
              accent="from-amber-500 to-yellow-500"
            />
            <KpiCard
              label={t.expenses.electricity}
              value={formatINR(summary.electricity)}
              icon={<Sparkles className="h-5 w-5" />}
              accent="from-cyan-500 to-blue-600"
            />
            <KpiCard
              label={t.expenses.repairs}
              value={formatINR(summary.repairs)}
              icon={<Receipt className="h-5 w-5" />}
              accent="from-rose-500 to-pink-600"
            />
            <KpiCard
              label={t.expenses.wages}
              value={formatINR(summary.wagesExpense)}
              icon={<Users className="h-5 w-5" />}
              accent="from-emerald-500 to-teal-600"
            />
            <div className="col-span-2 sm:col-span-1">
              <KpiCard
                label={t.expenses.other}
                value={formatINR(summary.other)}
                icon={<Wallet className="h-5 w-5" />}
                accent="from-violet-600 to-indigo-600"
              />
            </div>
          </div>

          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-lg font-extrabold">{t.dashboards.expenseDonutTitle}</h2>
            <DonutChart
              centerLabel={t.dashboards.kpiExpenses}
              centerValue={formatINR(summary.operatingExpenses + summary.wagesExpense)}
              segments={[
                { id: 'yarn', label: t.expenses.yarn, value: summary.yarn, color: PALETTE.turmeric },
                { id: 'elec', label: t.expenses.electricity, value: summary.electricity, color: PALETTE.cyan },
                { id: 'repairs', label: t.expenses.repairs, value: summary.repairs, color: PALETTE.rose },
                { id: 'wages', label: t.expenses.wages, value: summary.wagesExpense, color: PALETTE.emerald },
                { id: 'other', label: t.expenses.other, value: summary.other, color: PALETTE.violet },
              ]}
              emptyText={t.dashboards.noExpensesPeriod}
            />
          </section>

          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-lg font-extrabold">{t.dashboards.expenseStackTitle}</h2>
            <StackedBarChart
              labels={monthLabels}
              series={[
                { id: 'yarn', label: t.expenses.yarn, color: PALETTE.turmeric, values: series.map((s) => s.yarn) },
                { id: 'elec', label: t.expenses.electricity, color: PALETTE.cyan, values: series.map((s) => s.electricity) },
                { id: 'repairs', label: t.expenses.repairs, color: PALETTE.rose, values: series.map((s) => s.repairs) },
                { id: 'wages', label: t.expenses.wages, color: PALETTE.emerald, values: series.map((s) => s.wagesExpense) },
                { id: 'other', label: t.expenses.other, color: PALETTE.violet, values: series.map((s) => s.other) },
              ]}
            />
          </section>

          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-lg font-extrabold">{t.dashboards.expenseByLoomTitle}</h2>
            {loomExpenses.length === 0 ? (
              <p className="text-center text-sm text-[var(--weave-text-muted)]">
                {t.dashboards.noExpensesPeriod}
              </p>
            ) : (
              <div className="space-y-3">
                {loomExpenses.map((row) => {
                  const maxT = Math.max(1, loomExpenses[0]?.total ?? 1);
                  return (
                    <div key={row.loomId ?? '__all__'} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-bold">{row.label}</span>
                        <span className="font-extrabold">{formatINR(row.total)}</span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-indigo-950">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-500 transition-all duration-500"
                          style={{ width: `${Math.max(4, Math.round((row.total / maxT) * 100))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* TAB 4: WAGES & WEAVERS                                             */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'wages' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label={t.dashboards.kpiWages}
              value={formatINR(summary.wagesEarned)}
              icon={<Users className="h-5 w-5" />}
              accent="from-amber-500 to-orange-600"
            />
            <KpiCard
              label={t.dashboards.wagesSummaryPaid}
              value={formatINR(summary.wagesPaid)}
              icon={<CheckCircle2 className="h-5 w-5" />}
              accent="from-emerald-500 to-teal-600"
            />
            <KpiCard
              label={t.dashboards.wagesSummaryUnpaid}
              value={formatINR(summary.wagesUnpaid)}
              icon={<AlertTriangle className="h-5 w-5" />}
              accent="from-rose-500 to-red-600"
            />
            <KpiCard
              label={t.dashboards.wagesTotalAdv}
              value={formatINR(totalAdvPending)}
              icon={<Wallet className="h-5 w-5" />}
              accent="from-cyan-600 to-indigo-700"
            />
          </div>

          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-lg font-extrabold">{t.dashboards.wagesWeeklyChartTitle}</h2>
            <GroupedBarChart
              labels={monthLabels}
              series={[
                { id: 'earned', label: t.dashboards.kpiWages, color: PALETTE.turmeric, values: series.map((s) => s.wagesEarned) },
                { id: 'paid', label: t.dashboards.wagesSummaryPaid, color: PALETTE.emerald, values: series.map((s) => s.wagesPaid) },
              ]}
            />
          </section>

          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-lg font-extrabold">{t.dashboards.weaverLeaderboardTitle}</h2>
            {weaverBoard.length === 0 ? (
              <p className="text-center text-sm text-[var(--weave-text-muted)]">
                {t.dashboards.noWeaversData}
              </p>
            ) : (
              <div className="space-y-3">
                {weaverBoard.map((row, idx) => {
                  const maxEarned = Math.max(1, ...weaverBoard.map((r) => r.earned));
                  return (
                    <div
                      key={row.weaverId}
                      className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-bg)] p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-indigo-900 text-xs font-extrabold text-amber-300">
                            {idx + 1}
                          </span>
                          <span className="font-bold">{row.name}</span>
                          <span className="text-xs text-[var(--weave-text-muted)]">
                            {row.sarees} {t.owed.sareesShort}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="block text-sm font-extrabold">{formatINR(row.earned)}</span>
                          {row.pendingAdvance > 0 && (
                            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                              Adv: {formatINR(row.pendingAdvance)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-indigo-950">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-500 transition-all duration-500"
                          style={{
                            width: `${row.earned > 0 ? Math.max(5, Math.round((row.earned / maxEarned) * 100)) : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {totalAdvGiven > 0 && (
            <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-sm">
              <div className="flex items-center justify-around gap-4">
                <ProgressRing
                  pct={(totalAdvRecovered / totalAdvGiven) * 100}
                  label={t.dashboards.advanceRecoveryTitle}
                  sublabel={`${formatINR(totalAdvRecovered)} / ${formatINR(totalAdvGiven)}`}
                  color={PALETTE.cyan}
                  size={104}
                />
              </div>
            </section>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* TAB 5: BANK LOANS & EMIs (MUDIR EDDYPALLI POWER LOOM LOANS)        */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'loans' && (
        <div className="space-y-4">
          <section
            className="rounded-3xl p-5 text-white shadow-lg"
            style={{
              background: 'linear-gradient(135deg, #4C1D95 0%, #6D28D9 52%, #BE185D 100%)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-xl font-extrabold">
                  <Landmark className="h-6 w-6 text-amber-300" aria-hidden="true" />
                  <span>{t.dashboards.loansHeroTitle}</span>
                </h2>
                <p className="mt-1 text-xs text-violet-100">{t.dashboards.loansHeroSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingLoan(null);
                  setLoanModalOpen(true);
                }}
                className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-extrabold text-indigo-950 shadow-md"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{t.dashboards.addLoan}</span>
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-2xl bg-white/12 p-3">
                <p className="text-[11px] text-violet-100">{t.dashboards.totalBorrowed}</p>
                <p data-testid="loans-total-borrowed" className="text-lg font-extrabold">
                  {formatINR(loansPortfolio.totalPrincipal)}
                </p>
              </div>
              <div className="rounded-2xl bg-white/12 p-3">
                <p className="text-[11px] text-violet-100">{t.dashboards.principalRepaid}</p>
                <p className="text-lg font-extrabold text-emerald-300">
                  {formatINR(loansPortfolio.totalPrincipalRepaid)}
                </p>
              </div>
              <div className="rounded-2xl bg-white/12 p-3">
                <p className="text-[11px] text-violet-100">{t.dashboards.interestPaid}</p>
                <p className="text-lg font-extrabold text-amber-300">
                  {formatINR(loansPortfolio.totalInterestPaid)}
                </p>
              </div>
              <div className="rounded-2xl bg-white/12 p-3">
                <p className="text-[11px] text-violet-100">{t.dashboards.remainingBalance}</p>
                <p data-testid="loans-total-remaining" className="text-lg font-extrabold">
                  {formatINR(loansPortfolio.totalRemaining)}
                </p>
              </div>
            </div>
          </section>

          {/* Repayment Progress + EMI Burden */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <section className="flex flex-col items-center justify-center rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-sm">
              <h3 className="mb-3 text-base font-extrabold">{t.dashboards.repaymentProgressTitle}</h3>
              <ProgressRing
                pct={loansPortfolio.overallProgressPct}
                label={t.dashboards.monthlyEmiTotal}
                sublabel={formatINR(loansPortfolio.monthlyEmiCommitment)}
                color={PALETTE.violet}
                size={120}
              />
            </section>

            <section className="flex flex-col justify-center rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-sm">
              <h3 className="mb-2 text-base font-extrabold">{t.dashboards.emiBurdenTitle}</h3>
              <p className="text-4xl font-extrabold">
                {summary.emiShareOfIncomePct}%
              </p>
              <div className="mt-3 h-4 overflow-hidden rounded-full bg-slate-200 dark:bg-indigo-950">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    summary.emiShareOfIncomePct > 40
                      ? 'bg-rose-500'
                      : summary.emiShareOfIncomePct > 25
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, summary.emiShareOfIncomePct)}%` }}
                />
              </div>
              <p className="mt-2 text-xs font-bold text-[var(--weave-text-muted)]">
                {summary.emiShareOfIncomePct > 40
                  ? t.dashboards.burdenHigh
                  : summary.emiShareOfIncomePct > 25
                    ? t.dashboards.burdenWatch
                    : t.dashboards.burdenSafe}
              </p>
            </section>
          </div>

          {/* 6-Month EMI Principal vs Interest Chart */}
          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm sm:p-5">
            <h3 className="mb-3 text-lg font-extrabold">{t.dashboards.emiTrendTitle}</h3>
            <StackedBarChart
              labels={monthLabels}
              series={[
                {
                  id: 'principal',
                  label: t.dashboards.principalRepaid,
                  color: PALETTE.emerald,
                  values: series.map((s) => s.loanPrincipalPaid),
                },
                {
                  id: 'interest',
                  label: t.dashboards.interestPaid,
                  color: PALETTE.rose,
                  values: series.map((s) => s.loanInterestPaid),
                },
              ]}
            />
          </section>

          {/* Individual Loan Cards */}
          {loansPortfolio.loanCards.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-violet-300 bg-[var(--weave-surface)] p-6 text-center dark:border-violet-800">
              <Landmark className="mx-auto h-10 w-10 text-violet-500" aria-hidden="true" />
              <p className="mt-2 text-base font-bold">{t.dashboards.noLoansYet}</p>
              <p className="mt-1 text-xs text-[var(--weave-text-muted)]">
                {t.dashboards.noLoansHint}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {loansPortfolio.loanCards.map((card) => {
                const { loan } = card;
                return (
                  <article
                    key={loan.id}
                    data-testid={`loan-card-${loan.id}`}
                    className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-extrabold">{loan.lender_name}</h3>
                          <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-300">
                            {loanTypeLabel(loan.loan_type)}
                          </span>
                          {card.paidThisMonth ? (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                              {t.dashboards.paidThisMonth}
                            </span>
                          ) : card.isOverdueThisMonth ? (
                            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                              {t.dashboards.overdueBadge}
                            </span>
                          ) : (
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              {t.dashboards.dueSoonBadge}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[var(--weave-text-muted)]">
                          {formatINR(loan.monthly_emi)}/mo • {loan.interest_rate_pct}% •{' '}
                          {t.dashboards.dueEvery}: {loan.emi_due_day}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setPayingLoan({ loan, remaining: card.remainingBalance })
                          }
                          className="touch-target rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm"
                        >
                          {t.dashboards.payEmi}
                        </button>
                        <button
                          type="button"
                          aria-label={t.common.edit}
                          onClick={() => {
                            setEditingLoan(loan);
                            setLoanModalOpen(true);
                          }}
                          className="touch-target inline-flex items-center justify-center rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] px-2.5"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={t.common.delete}
                          onClick={() => setConfirmDeleteLoanId(loan.id)}
                          className="touch-target inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50 px-2.5 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-xs font-bold">
                        <span>
                          {t.dashboards.principalRepaid}: {formatINR(card.principalRepaid)}
                        </span>
                        <span>{card.progressPct}%</span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-indigo-950">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-600 to-emerald-500 transition-all duration-700"
                          style={{ width: `${Math.max(card.progressPct > 0 ? 4 : 0, card.progressPct)}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-[var(--weave-text-muted)]">
                        {t.dashboards.remainingBalance}:{' '}
                        <strong className="text-[var(--weave-text)]">
                          {formatINR(card.remainingBalance)}
                        </strong>{' '}
                        • {t.dashboards.interestPaid}: {formatINR(card.interestPaid)}
                      </p>
                    </div>

                    {card.recentPayments.length > 0 && (
                      <div className="mt-3 border-t border-[var(--weave-border)] pt-2.5">
                        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--weave-text-muted)]">
                          {t.dashboards.recentPayments}
                        </p>
                        <div className="divide-y divide-[var(--weave-border)]">
                          {card.recentPayments.slice(0, 3).map((lp) => (
                            <div
                              key={lp.id}
                              className="flex items-center justify-between py-1.5 text-xs"
                            >
                              <span>
                                <strong>{lp.for_month}</strong> ({lp.payment_date})
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                  {formatINR(lp.amount)}
                                </span>
                                <button
                                  type="button"
                                  aria-label={t.common.delete}
                                  onClick={() => setConfirmDeletePayId(lp.id)}
                                  className="rounded-lg p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* TAB 6: LOOMS & PRODUCTION                                          */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'production' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label={t.dashboards.kpiActiveLooms}
              value={String(snapshot.activeLoomsCount)}
              icon={<Factory className="h-5 w-5" />}
              accent="from-cyan-600 to-indigo-700"
            />
            <KpiCard
              label={t.home.madeLabel}
              value={String(summary.sareesMade)}
              icon={<Layers className="h-5 w-5" />}
              accent="from-amber-500 to-orange-500"
            />
            <KpiCard
              label={t.dashboards.kpiActiveWarps}
              value={String(snapshot.activeWarpsCount)}
              icon={<Sparkles className="h-5 w-5" />}
              accent="from-violet-600 to-fuchsia-600"
            />
            <KpiCard
              label={t.home.sareesWithYou}
              value={String(snapshot.sareesWithYou)}
              icon={<CheckCircle2 className="h-5 w-5" />}
              accent="from-emerald-600 to-teal-600"
            />
          </div>

          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-lg font-extrabold">{t.dashboards.loomOutputTitle}</h2>
            {loomProd.length === 0 ? (
              <p className="text-center text-sm text-[var(--weave-text-muted)]">
                {t.daily.noLoomsYet}
              </p>
            ) : (
              <div className="space-y-3">
                {loomProd.map((lp) => {
                  const maxS = Math.max(1, ...loomProd.map((x) => x.sarees));
                  return (
                    <div key={lp.loomId} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-bold">{lp.name}</span>
                        <span className="font-extrabold">
                          {lp.sarees} {t.owed.sareesShort}
                        </span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-indigo-950">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-amber-400 transition-all duration-500"
                          style={{
                            width: `${lp.sarees > 0 ? Math.max(6, Math.round((lp.sarees / maxS) * 100)) : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-extrabold">{t.dashboards.heatmapTitle}</h2>
              <div className="flex items-center gap-1 text-[10px] font-bold text-[var(--weave-text-muted)]">
                <span>{t.dashboards.lessLabel}</span>
                <span className="h-3 w-3 rounded bg-slate-200 dark:bg-indigo-950" />
                <span className="h-3 w-3 rounded bg-amber-300" />
                <span className="h-3 w-3 rounded bg-emerald-500" />
                <span>{t.dashboards.moreLabel}</span>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {heatmap.map((pt) => {
                const ratio = pt.sarees / maxHeatmapVal;
                const bg =
                  pt.sarees === 0
                    ? 'bg-slate-100 text-slate-500 dark:bg-indigo-950/70 dark:text-slate-400'
                    : ratio > 0.66
                      ? 'bg-emerald-500 text-white shadow-sm'
                      : ratio > 0.33
                        ? 'bg-amber-400 text-indigo-950'
                        : 'bg-cyan-200 text-slate-900 dark:bg-cyan-800 dark:text-white';
                return (
                  <div
                    key={pt.date}
                    title={`${pt.date}: ${pt.sarees}`}
                    className={`flex aspect-square flex-col items-center justify-center rounded-xl text-center transition ${bg}`}
                  >
                    <span className="text-sm font-extrabold">{pt.sarees}</span>
                    <span className="text-[10px] opacity-80">{pt.label}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-3xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm sm:p-5">
            <h2 className="mb-4 text-lg font-extrabold">{t.dashboards.warpRingsTitle}</h2>
            {loomProd.filter((lp) => lp.warpStage !== 'none').length === 0 ? (
              <p className="text-center text-sm text-[var(--weave-text-muted)]">
                {t.dashboards.noWarpsActive}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                {loomProd
                  .filter((lp) => lp.warpStage !== 'none')
                  .map((lp) => (
                    <ProgressRing
                      key={lp.loomId}
                      pct={lp.warpPct}
                      label={lp.name}
                      sublabel={`${lp.warpN}/60${lp.activeColour ? ` • ${lp.activeColour}` : ''}`}
                      color={
                        lp.warpStage === 'finished'
                          ? PALETTE.emerald
                          : lp.warpStage === 'nearing_finish'
                            ? PALETTE.turmeric
                            : PALETTE.cyan
                      }
                    />
                  ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modals */}
      <LoanFormModal
        open={loanModalOpen}
        existingLoan={editingLoan}
        looms={activeLooms}
        onClose={() => setLoanModalOpen(false)}
        onSave={(data) => saveLoan(data)}
      />

      <PayEmiModal
        loan={payingLoan?.loan ?? null}
        remainingBalance={payingLoan?.remaining ?? 0}
        onClose={() => setPayingLoan(null)}
        onSubmit={(data) => addLoanPayment(data)}
      />

      <ConfirmModal
        open={Boolean(confirmDeleteLoanId)}
        message={t.dashboards.confirmDeleteLoan}
        onCancel={() => setConfirmDeleteLoanId(null)}
        onConfirm={() => {
          if (confirmDeleteLoanId) deleteLoan(confirmDeleteLoanId);
          setConfirmDeleteLoanId(null);
        }}
      />

      <ConfirmModal
        open={Boolean(confirmDeletePayId)}
        message={t.dashboards.confirmDeletePayment}
        onCancel={() => setConfirmDeletePayId(null)}
        onConfirm={() => {
          if (confirmDeletePayId) deleteLoanPayment(confirmDeletePayId);
          setConfirmDeletePayId(null);
        }}
      />
    </div>
  );
}

interface KpiCardProps {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  accent: string;
  testId?: string;
}

function KpiCard({ label, value, sub, icon, accent, testId }: KpiCardProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-3.5 shadow-sm sm:p-4">
      <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${accent} text-white shadow-sm`}>
        {icon}
      </div>
      <p className="mt-2.5 text-[11px] font-bold uppercase tracking-wide text-[var(--weave-text-muted)]">
        {label}
      </p>
      <p data-testid={testId} className="mt-0.5 truncate text-xl font-extrabold sm:text-2xl">
        {value}
      </p>
      {sub && (
        <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--weave-text-muted)]">
          {sub}
        </p>
      )}
    </div>
  );
}

interface InsightTileProps {
  label: string;
  value: string;
  tone: 'indigo' | 'green' | 'amber' | 'red';
}

function InsightTile({ label, value, tone }: InsightTileProps) {
  const styles =
    tone === 'green'
      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
      : tone === 'amber'
        ? 'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
        : tone === 'red'
          ? 'border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
          : 'border-indigo-200 bg-indigo-50/70 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200';
  return (
    <div className={`rounded-2xl border p-3 ${styles}`}>
      <p className="text-[11px] font-semibold opacity-80">{label}</p>
      <p className="mt-0.5 text-sm font-extrabold">{value}</p>
    </div>
  );
}
