import React, { useState, useMemo, useEffect } from 'react';
import { ArrowDownLeft, ArrowUpRight, MessageCircle, MinusCircle, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n';
import { useAuth } from '../context/AuthContext';
import { useWeaveStore } from '../store/WeaveStore';
import {
  buildWhatsAppUrl,
  formatBuyerBalanceSlip,
  formatBuyerEntrySlip,
} from '../lib/whatsappSlips';
import {
  buildPassbookRows,
  calculateAmountOwed,
  calculateBuyerSareeSummary,
  calculateSareesWithYou,
  formatSareeEquiv,
} from '../lib/rules';
import { formatActor, formatINR, getTodayIST } from '../lib/format';
import { themeTokens } from '../theme/tokens';
import { ConfirmModal } from './ConfirmModal';

export type OwedEntryMode = 'given' | 'received' | 'deduction';

interface OwedScreenProps {
  initialMode?: OwedEntryMode;
}

export function OwedScreen({ initialMode = 'given' }: OwedScreenProps) {
  const { t, lang } = useI18n();
  const { member, canDelete } = useAuth();
  const { db, addOwedEntry, deleteOwedEntry } = useWeaveStore();
  const orgName = member?.org_name ?? t.app.name;

  const [mode, setMode] = useState<OwedEntryMode>(initialMode);
  const [entryDate, setEntryDate] = useState<string>(getTodayIST);
  const [sareesCount, setSareesCount] = useState<string>('');
  const [ratePerSaree, setRatePerSaree] = useState<string>(() => {
    const lastGiven = db.owed_entries.find(
      (e) => !e.deleted_at && e.type === 'given' && e.rate_per_saree != null
    );
    return lastGiven?.rate_per_saree ? String(lastGiven.rate_per_saree) : '';
  });
  const [amount, setAmount] = useState<string>('');
  const [receivedSareesCount, setReceivedSareesCount] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const balance = useMemo(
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

  const sareesWithYou = useMemo(
    () => calculateSareesWithYou(db.daily_counts, db.owed_entries),
    [db.daily_counts, db.owed_entries]
  );

  const passbookRows = useMemo(
    () => buildPassbookRows(db.owed_entries),
    [db.owed_entries]
  );

  const parsedSarees = Number.parseInt(sareesCount || '0', 10) || 0;
  const parsedRate = Number.parseFloat(ratePerSaree || '0') || 0;
  const givenPreview = parsedSarees > 0 && parsedRate > 0 ? parsedSarees * parsedRate : 0;
  const parsedAmountInput = Number.parseFloat(amount || '0') || 0;
  const receivedSareesPreview =
    mode === 'received' && parsedAmountInput > 0 && buyerSummary.averageRate > 0
      ? parsedAmountInput / buyerSummary.averageRate
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);

    if (mode === 'given') {
      if (parsedSarees <= 0 || parsedRate <= 0) {
        setError(t.owed.errorPositive);
        return;
      }
      addOwedEntry({
        entryDate,
        type: 'given',
        sareesCount: parsedSarees,
        ratePerSaree: parsedRate,
        amount: parsedSarees * parsedRate,
        notes: notes.trim() || undefined,
      });
      setSareesCount('');
      setNotes('');
    } else {
      const parsedAmount = Number.parseFloat(amount || '0') || 0;
      if (parsedAmount <= 0) {
        setError(t.owed.errorPositive);
        return;
      }
      const parsedReceivedSarees = Number.parseInt(receivedSareesCount || '0', 10) || 0;
      addOwedEntry({
        entryDate,
        type: mode,
        sareesCount: mode === 'received' && parsedReceivedSarees > 0 ? parsedReceivedSarees : null,
        amount: parsedAmount,
        notes: notes.trim() || undefined,
      });
      setAmount('');
      setReceivedSareesCount('');
      setNotes('');
    }

    setSavedMsg(t.common.saved);
    window.setTimeout(() => setSavedMsg(null), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Balance Banner */}
      <section
        className="rounded-2xl p-5 text-white shadow-md"
        style={{ backgroundColor: themeTokens.colors.indigoDeep }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-indigo-200">{t.owed.currentBalance}</p>
            <p data-testid="owed-balance" className="mt-1 text-4xl font-extrabold tracking-tight">
              {formatINR(balance)}
            </p>
          </div>
          <a
            href={buildWhatsAppUrl(
              formatBuyerBalanceSlip({
                lang,
                orgName,
                date: getTodayIST(),
                balance,
                totalGivenSarees: buyerSummary.totalGivenSarees,
                paidSareesText: `${buyerSummary.hasMixedRates ? '~' : ''}${formatSareeEquiv(buyerSummary.receivedSareesEquiv)}`,
                pendingSareesText: `${buyerSummary.hasMixedRates ? '~' : ''}${formatSareeEquiv(buyerSummary.pendingSareesEquiv)}`,
              })
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-target inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-green-600 px-3 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-green-500"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>{t.owed.shareBalanceWhatsApp}</span>
          </a>
        </div>
        <p className="mt-2 text-xs text-indigo-200">
          {t.owed.hintMade}: <strong className="text-white">{totalMade}</strong> •{' '}
          {t.owed.hintWithYou}: <strong className="text-amber-300">{sareesWithYou}</strong>
        </p>

        {buyerSummary.totalGivenSarees > 0 && (
          <div
            data-testid="owed-buyer-saree-summary"
            className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-white/10 px-3 py-2 text-xs text-indigo-100"
          >
            <span>
              {t.home.givenLabel}: <strong className="text-white">{buyerSummary.totalGivenSarees}</strong>
            </span>
            <span>
              • {t.owed.paidSarees}:{' '}
              <strong className="text-green-300">
                {buyerSummary.hasMixedRates ? '~' : ''}
                {formatSareeEquiv(buyerSummary.receivedSareesEquiv)}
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
      </section>

      {/* Entry Form Card */}
      <section className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
        {/* Mode Switcher */}
        <div className="mb-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('given');
              setError(null);
            }}
            aria-pressed={mode === 'given'}
            className={`touch-target flex items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-center text-xs font-bold leading-tight transition sm:px-2 sm:text-sm ${
              mode === 'given'
                ? 'border-indigo-900 bg-indigo-900 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)]'
            }`}
          >
            <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.owed.tabGiven}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('received');
              setError(null);
            }}
            aria-pressed={mode === 'received'}
            className={`touch-target flex items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-center text-xs font-bold leading-tight transition sm:px-2 sm:text-sm ${
              mode === 'received'
                ? 'border-green-700 bg-green-700 text-white'
                : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)]'
            }`}
          >
            <ArrowDownLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.owed.tabReceived}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('deduction');
              setError(null);
            }}
            aria-pressed={mode === 'deduction'}
            className={`touch-target flex items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-center text-xs font-bold leading-tight transition sm:px-2 sm:text-sm ${
              mode === 'deduction'
                ? 'border-amber-600 bg-amber-600 text-white'
                : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)]'
            }`}
          >
            <MinusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.owed.tabDeduction}</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="owed-date" className="mb-1 block text-sm font-semibold">
              {t.owed.dateLabel}
            </label>
            <input
              id="owed-date"
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
            />
          </div>

          {mode === 'given' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="given-sarees" className="mb-1 block text-sm font-semibold">
                    {t.owed.sareesCountLabel}
                  </label>
                  <input
                    id="given-sarees"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={sareesCount}
                    onChange={(e) => setSareesCount(e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="0"
                    className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-lg font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="given-rate" className="mb-1 block text-sm font-semibold">
                    {t.owed.rateLabel}
                  </label>
                  <input
                    id="given-rate"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    value={ratePerSaree}
                    onChange={(e) => setRatePerSaree(e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="0"
                    className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-lg font-bold"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--weave-surface-muted)] px-3.5 py-2.5 text-sm">
                <span>
                  {t.owed.previewTotal}:{' '}
                  <strong className="text-base text-indigo-800 dark:text-amber-400">
                    {formatINR(givenPreview)}
                  </strong>
                </span>
                <span className="text-xs text-[var(--weave-text-muted)]">
                  {t.owed.hintMade}: {totalMade} / {t.owed.hintWithYou}: {sareesWithYou}
                </span>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className={mode === 'received' ? 'grid grid-cols-2 gap-3' : ''}>
                <div>
                  <label htmlFor="owed-amount" className="mb-1 block text-sm font-semibold">
                    {t.owed.amountLabel}
                  </label>
                  <input
                    id="owed-amount"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder="0"
                    className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-lg font-bold"
                  />
                </div>

                {mode === 'received' && (
                  <div>
                    <label
                      htmlFor="received-sarees"
                      className="mb-1 block text-sm font-semibold"
                    >
                      {t.owed.receivedSareesLabel}
                    </label>
                    <input
                      id="received-sarees"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={receivedSareesCount}
                      onChange={(e) => setReceivedSareesCount(e.target.value)}
                      onWheel={(e) => e.currentTarget.blur()}
                      placeholder="0"
                      className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-lg font-bold"
                    />
                  </div>
                )}
              </div>

              {mode === 'received' &&
                !amount &&
                (Number.parseInt(receivedSareesCount || '0', 10) || 0) > 0 &&
                buyerSummary.averageRate > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setAmount(
                        String(
                          Math.round(
                            (Number.parseInt(receivedSareesCount || '0', 10) || 0) *
                              buyerSummary.averageRate
                          )
                        )
                      )
                    }
                    className="touch-target rounded-xl border border-green-300 bg-green-50 px-3 py-2 text-xs font-bold text-green-800 dark:border-green-800 dark:bg-green-950/40 dark:text-green-300"
                  >
                    {t.owed.fillAmount}{' '}
                    {formatINR(
                      (Number.parseInt(receivedSareesCount || '0', 10) || 0) *
                        buyerSummary.averageRate
                    )}{' '}
                    ({receivedSareesCount} × {formatINR(buyerSummary.averageRate)})
                  </button>
                )}

              {receivedSareesPreview > 0 && (
                <p className="text-xs font-medium text-[var(--weave-text-muted)]">
                  {t.owed.receivedPreview}{' '}
                  <strong className="text-green-700 dark:text-green-400">
                    {formatSareeEquiv(receivedSareesPreview)} {t.owed.sareesShort}
                  </strong>{' '}
                  ({t.owed.avgRateNote}: {formatINR(buyerSummary.averageRate)})
                </p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="owed-notes" className="mb-1 block text-sm font-semibold">
              {t.common.notes}
            </label>
            <input
              id="owed-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-950/60 dark:text-red-200"
            >
              {error}
            </div>
          )}

          {savedMsg && (
            <div
              role="status"
              className="rounded-xl bg-green-50 px-3 py-2 text-sm font-semibold text-green-800 dark:bg-green-950/60 dark:text-green-200"
            >
              {savedMsg}
            </div>
          )}

          <button
            type="submit"
            className="touch-target w-full rounded-xl bg-indigo-900 px-5 py-3 text-base font-bold text-white shadow-sm hover:bg-indigo-800 dark:bg-amber-500 dark:text-slate-950"
          >
            {mode === 'given'
              ? t.owed.saveGiven
              : mode === 'received'
                ? t.owed.saveReceived
                : t.owed.saveDeduction}
          </button>
        </form>
      </section>

      {/* Passbook (newest first with running balance) */}
      <section className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
        <h2 className="mb-3 text-lg font-bold">{t.owed.passbookTitle}</h2>

        {passbookRows.length === 0 ? (
          <p className="rounded-xl bg-[var(--weave-surface-muted)] p-4 text-center text-sm text-[var(--weave-text-muted)]">
            {t.owed.emptyPassbook}
          </p>
        ) : (
          <div className="divide-y divide-[var(--weave-border)]">
            {passbookRows.map(({ entry, effectiveAmount, runningBalance }) => {
              const isGiven = entry.type === 'given';
              const isReceived = entry.type === 'received';

              return (
                <div
                  key={entry.id}
                  data-testid={`passbook-row-${entry.id}`}
                  className="flex items-start justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                          isGiven
                            ? 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200'
                            : isReceived
                              ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200'
                              : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                        }`}
                      >
                        {isGiven
                          ? t.owed.tabGiven
                          : isReceived
                            ? t.owed.tabReceived
                            : t.owed.tabDeduction}
                      </span>
                      <span className="text-xs font-medium text-[var(--weave-text-muted)]">
                        {entry.entry_date}
                      </span>
                      <span className="text-xs text-[var(--weave-text-muted)]">
                        • {formatActor(entry.entered_by, entry.entered_by_name, t.roles)}
                      </span>
                    </div>

                    {isGiven && entry.sarees_count != null && entry.rate_per_saree != null && (
                      <p className="mt-1 text-sm font-medium">
                        {entry.sarees_count} × {formatINR(entry.rate_per_saree)}
                      </p>
                    )}

                    {isReceived && entry.sarees_count != null && entry.sarees_count > 0 && (
                      <p className="mt-1 text-sm font-medium text-green-700 dark:text-green-400">
                        {t.owed.paidForSarees}: {entry.sarees_count} {t.owed.sareesShort}
                      </p>
                    )}

                    {entry.notes && (
                      <p className="mt-0.5 text-xs text-[var(--weave-text-muted)]">
                        {entry.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <p
                        className={`text-base font-extrabold ${
                          isGiven
                            ? 'text-indigo-900 dark:text-amber-300'
                            : 'text-green-700 dark:text-green-400'
                        }`}
                      >
                        {isGiven ? '+' : '-'}
                        {formatINR(effectiveAmount)}
                      </p>
                      <p className="text-xs text-[var(--weave-text-muted)]">
                        {t.owed.balanceAfter}: {formatINR(runningBalance)}
                      </p>
                    </div>

                    <a
                      href={buildWhatsAppUrl(
                        formatBuyerEntrySlip({
                          lang,
                          orgName,
                          entry,
                          effectiveAmount,
                          runningBalance,
                        })
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t.owed.shareSlipWhatsApp}
                      className="touch-target inline-flex items-center justify-center rounded-xl border border-green-300 bg-green-50 px-2.5 text-green-800 dark:border-green-700 dark:bg-green-950/50 dark:text-green-300"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(entry.id)}
                        aria-label={t.common.delete}
                        className="touch-target inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50 px-2.5 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmModal
        open={Boolean(confirmDeleteId)}
        message={t.owed.confirmDeleteEntry}
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) {
            deleteOwedEntry(confirmDeleteId);
          }
          setConfirmDeleteId(null);
        }}
      />
    </div>
  );
}
