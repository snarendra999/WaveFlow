import { useState, useMemo } from 'react';
import {
  FileDown,
  Info,
  Layers,
  MoreHorizontal,
  TrendingDown,
  TrendingUp,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { useAuth } from '../context/AuthContext';
import { useWeaveStore } from '../store/WeaveStore';
import { calculateMonthlyProfit } from '../lib/rules';
import { formatINR, getTodayIST } from '../lib/format';
import { openMonthlyPdfReport } from '../lib/pdfReport';
import { themeTokens } from '../theme/tokens';

export function ProfitScreen() {
  const { t, lang } = useI18n();
  const { member, memberUsername } = useAuth();
  const { db } = useWeaveStore();

  const [selectedMonth, setSelectedMonth] = useState<string>(() => getTodayIST().slice(0, 7));
  const [view, setView] = useState<'given' | 'received'>('given');
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  const handleDownloadPdf = () => {
    const ok = openMonthlyPdfReport({
      db,
      month: selectedMonth,
      orgName: member?.org_name ?? t.app.name,
      ownerName: memberUsername ?? t.roles.owner,
      lang,
    });
    if (!ok) {
      setPdfNotice(t.profit.pdfPopupBlocked);
      globalThis.setTimeout(() => setPdfNotice(null), 3500);
    }
  };

  const breakdown = useMemo(
    () =>
      calculateMonthlyProfit(
        selectedMonth,
        db.owed_entries,
        db.wage_weeks,
        db.expenses
      ),
    [selectedMonth, db.owed_entries, db.wage_weeks, db.expenses]
  );

  const revenue = view === 'given' ? breakdown.givenValue : breakdown.receivedValue;
  const profit = view === 'given' ? breakdown.profitGivenView : breakdown.profitReceivedView;
  const isLoss = profit < 0;
  const isProfit = profit > 0;

  const costRows = [
    {
      label: t.profit.weaverWages,
      value: breakdown.wagesEarned,
      icon: <Users className="h-5 w-5" aria-hidden="true" />,
    },
    {
      label: t.profit.yarn,
      value: breakdown.yarn,
      icon: <Layers className="h-5 w-5" aria-hidden="true" />,
    },
    {
      label: t.profit.electricity,
      value: breakdown.electricity,
      icon: <Zap className="h-5 w-5" aria-hidden="true" />,
    },
    {
      label: t.profit.repairs,
      value: breakdown.repairs,
      icon: <Wrench className="h-5 w-5" aria-hidden="true" />,
    },
    {
      label: t.profit.other,
      value: breakdown.other,
      icon: <MoreHorizontal className="h-5 w-5" aria-hidden="true" />,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header & Month Picker */}
      <section
        className="rounded-2xl p-5 text-white shadow-md"
        style={{ backgroundColor: themeTokens.colors.indigoDeep }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold">{t.profit.title}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <label className="rounded-xl bg-white/10 px-3 py-2 text-sm">
              <span className="sr-only">{t.profit.monthLabel}</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label={t.profit.monthLabel}
                className="bg-transparent font-bold text-white focus:outline-none"
              />
            </label>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold text-indigo-950 shadow-sm transition hover:bg-amber-300"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              <span>{t.profit.downloadPdf}</span>
            </button>
          </div>
        </div>
        {pdfNotice && (
          <p className="mt-2 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200">
            {pdfNotice}
          </p>
        )}

        {/* Given / Received Toggle */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setView('given')}
            aria-pressed={view === 'given'}
            className={`touch-target rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              view === 'given'
                ? 'bg-amber-400 text-indigo-950'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            {t.profit.givenView}
          </button>
          <button
            type="button"
            onClick={() => setView('received')}
            aria-pressed={view === 'received'}
            className={`touch-target rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              view === 'received'
                ? 'bg-amber-400 text-indigo-950'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            {t.profit.receivedView}
          </button>
        </div>

        {/* Signed Profit / Loss Result */}
        <div className="mt-5 flex items-center justify-between rounded-xl bg-white/10 p-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-indigo-200">
              {isProfit
                ? t.profit.profitLabel
                : isLoss
                  ? t.profit.lossLabel
                  : t.profit.breakEvenLabel}
            </p>
            <p
              data-testid="profit-signed-value"
              className={`mt-1 text-4xl font-extrabold ${
                isLoss ? 'text-red-300' : isProfit ? 'text-green-300' : 'text-white'
              }`}
            >
              {isProfit ? `+${formatINR(profit)}` : formatINR(profit)}
            </p>
          </div>
          {isLoss ? (
            <TrendingDown className="h-10 w-10 text-red-300" aria-hidden="true" />
          ) : (
            <TrendingUp className="h-10 w-10 text-green-300" aria-hidden="true" />
          )}
        </div>
      </section>

      {/* Revenue vs Costs Summary */}
      <section className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
        <div className="flex items-center justify-between border-b border-[var(--weave-border)] pb-3">
          <span className="font-semibold">
            {view === 'given' ? t.profit.revenueGiven : t.profit.revenueReceived}
          </span>
          <span className="text-lg font-extrabold text-green-700 dark:text-green-400">
            {formatINR(revenue)}
          </span>
        </div>

        <h2 className="mb-2 mt-4 text-sm font-bold uppercase tracking-wide text-[var(--weave-text-muted)]">
          {t.profit.costsBreakdown}
        </h2>

        <div className="divide-y divide-[var(--weave-border)]">
          {costRows.map((row) => (
            <div key={row.label} className="flex items-center justify-between py-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--weave-surface-muted)] text-indigo-800 dark:text-amber-400">
                  {row.icon}
                </span>
                <span className="font-medium">{row.label}</span>
              </div>
              <span className="text-base font-bold">{formatINR(row.value)}</span>
            </div>
          ))}
        </div>

        <div className="mt-2 flex items-center justify-between border-t-2 border-[var(--weave-border)] pt-3">
          <span className="text-base font-bold">{t.profit.totalCosts}</span>
          <span data-testid="profit-total-costs" className="text-lg font-extrabold text-red-700 dark:text-red-400">
            {formatINR(breakdown.totalCosts)}
          </span>
        </div>

        <p className="mt-4 flex items-start gap-2 rounded-xl bg-[var(--weave-surface-muted)] p-3 text-xs text-[var(--weave-text-muted)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.profit.weekRuleNote}</span>
        </p>
      </section>
    </div>
  );
}
