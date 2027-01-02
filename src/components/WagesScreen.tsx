import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  MessageCircle,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { useAuth } from '../context/AuthContext';
import { useWeaveStore } from '../store/WeaveStore';
import { buildWhatsAppUrl, formatWeaverWageSlip } from '../lib/whatsappSlips';
import {
  addDaysToDateStr,
  calculateWeeklyWage,
  getWeaverSareesForWeek,
  getWeekBoundsMonSun,
} from '../lib/rules';
import { formatINR, getTodayIST } from '../lib/format';
import { themeTokens } from '../theme/tokens';
import type { WageWeek, Weaver } from '../types/domain';
import { ConfirmModal } from './ConfirmModal';

interface WageWeaverCardProps {
  weaver: Weaver;
  weekStart: string;
  weekEnd: string;
  savedRow: WageWeek | null;
  prefilledSarees: number;
  prefilledRate: number;
  otherWeeksAdvanceCut: number;
  onSave: (data: {
    weaverId: string;
    weekStart: string;
    weekEnd: string;
    sareesCount: number;
    ratePerSaree: number;
    advanceCut: number;
    isPaid: boolean;
    notes?: string;
  }) => void;
  onTogglePaid: (wageWeekId: string) => void;
}

function WageWeaverCard({
  weaver,
  weekStart,
  weekEnd,
  savedRow,
  prefilledSarees,
  prefilledRate,
  otherWeeksAdvanceCut,
  onSave,
  onTogglePaid,
}: WageWeaverCardProps) {
  const { t, lang } = useI18n();
  const { member } = useAuth();
  const orgName = member?.org_name ?? t.app.name;
  const [sarees, setSarees] = useState<string>(
    String(savedRow ? savedRow.sarees_count : prefilledSarees)
  );
  const [rate, setRate] = useState<string>(
    String(savedRow ? savedRow.rate_per_saree : prefilledRate)
  );
  const [advanceCut, setAdvanceCut] = useState<string>(
    String(savedRow ? savedRow.advance_cut : 0)
  );
  const [notes, setNotes] = useState<string>(savedRow?.notes ?? '');
  const [isPaid, setIsPaid] = useState<boolean>(savedRow?.is_paid ?? false);
  const [justSaved, setJustSaved] = useState(false);

  const parsedSarees = Math.max(0, Number.parseInt(sarees || '0', 10) || 0);
  const parsedRate = Math.max(0, Number.parseFloat(rate || '0') || 0);
  const parsedCut = Math.max(0, Number.parseFloat(advanceCut || '0') || 0);

  const calc = calculateWeeklyWage({
    sarees: parsedSarees,
    rate: parsedRate,
    advanceCut: parsedCut,
    advanceGiven: weaver.advance_given,
    otherWeeksAdvanceCut,
  });

  const handleSave = () => {
    onSave({
      weaverId: weaver.id,
      weekStart,
      weekEnd,
      sareesCount: parsedSarees,
      ratePerSaree: parsedRate,
      advanceCut: parsedCut,
      isPaid,
      notes: notes.trim() || undefined,
    });
    setJustSaved(true);
    globalThis.setTimeout(() => setJustSaved(false), 1800);
  };

  const handlePaidClick = () => {
    const nextPaid = !isPaid;
    setIsPaid(nextPaid);
    if (savedRow) {
      onTogglePaid(savedRow.id);
    } else {
      onSave({
        weaverId: weaver.id,
        weekStart,
        weekEnd,
        sareesCount: parsedSarees,
        ratePerSaree: parsedRate,
        advanceCut: parsedCut,
        isPaid: nextPaid,
        notes: notes.trim() || undefined,
      });
    }
  };

  return (
    <article
      data-testid={`wage-card-${weaver.id}`}
      className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold">{weaver.name}</h3>
          <p className="text-xs text-[var(--weave-text-muted)]">
            {t.wages.pendingAdvance}:{' '}
            <strong className="text-[var(--weave-text)]">
              {formatINR(calc.pendingAdvanceAfterCut)}
            </strong>
          </p>
        </div>

        <button
          type="button"
          onClick={handlePaidClick}
          aria-pressed={isPaid}
          className={`touch-target inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-bold transition ${
            isPaid
              ? 'border-green-700 bg-green-700 text-white'
              : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)] text-[var(--weave-text)]'
          }`}
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>{isPaid ? t.wages.paid : t.wages.unpaid}</span>
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--weave-text-muted)]">
            {t.wages.sareesLabel}
          </label>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            aria-label={`${weaver.name} ${t.wages.sareesLabel}`}
            value={sarees}
            onChange={(e) => setSarees(e.target.value)}
            className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-2.5 py-2 text-base font-bold"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--weave-text-muted)]">
            {t.wages.rateLabel}
          </label>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            aria-label={`${weaver.name} ${t.wages.rateLabel}`}
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-2.5 py-2 text-base font-bold"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--weave-text-muted)]">
            {t.wages.advanceCutLabel}
          </label>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            aria-label={`${weaver.name} ${t.wages.advanceCutLabel}`}
            value={advanceCut}
            onChange={(e) => setAdvanceCut(e.target.value)}
            className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-2.5 py-2 text-base font-bold"
          />
        </div>
      </div>

      {calc.exceedsPendingAdvance && (
        <div
          role="alert"
          className="mt-2.5 flex items-center gap-2 rounded-xl border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.wages.advanceWarning}</span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--weave-surface-muted)] px-3 py-2.5 text-sm">
        <span>
          {t.wages.earnedLabel}: <strong>{formatINR(calc.earned)}</strong>
        </span>
        <span>
          {t.wages.toPayLabel}:{' '}
          <strong className="text-base text-indigo-800 dark:text-amber-400">
            {formatINR(calc.toPay)}
          </strong>
        </span>
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t.common.notes}
          aria-label={`${weaver.name} ${t.common.notes}`}
          className="touch-target flex-1 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2 text-sm"
        />
        <a
          href={buildWhatsAppUrl(
            formatWeaverWageSlip({
              lang,
              orgName,
              weaver,
              weekStart,
              weekEnd,
              sarees: parsedSarees,
              rate: parsedRate,
              earned: calc.earned,
              advanceCut: parsedCut,
              toPay: calc.toPay,
              isPaid,
              savedRow,
            }),
            weaver.phone
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="touch-target inline-flex shrink-0 items-center gap-1 rounded-xl border border-green-300 bg-green-50 px-3 py-2 text-xs font-extrabold text-green-900 dark:border-green-700 dark:bg-green-950/50 dark:text-green-200"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          <span>{t.wages.shareSlipWhatsApp}</span>
        </a>
        <button
          type="button"
          onClick={handleSave}
          className="touch-target shrink-0 rounded-xl bg-indigo-900 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-indigo-800 dark:bg-amber-500 dark:text-slate-950"
        >
          {justSaved ? t.wages.savedBadge : t.wages.saveRow}
        </button>
      </div>
    </article>
  );
}

export function WagesScreen() {
  const { t } = useI18n();
  const { db, saveWeaver, deleteWeaver, saveWageWeek, toggleWageWeekPaid } = useWeaveStore();

  const [anchorDate, setAnchorDate] = useState<string>(getTodayIST);
  const { weekStart, weekEnd } = useMemo(() => getWeekBoundsMonSun(anchorDate), [anchorDate]);

  const [showManage, setShowManage] = useState(false);
  const [editingWeaver, setEditingWeaver] = useState<Weaver | null>(null);
  const [weaverName, setWeaverName] = useState('');
  const [weaverRate, setWeaverRate] = useState('350');
  const [weaverAdvance, setWeaverAdvance] = useState('0');
  const [weaverNotes, setWeaverNotes] = useState('');
  const [confirmDeleteWeaverId, setConfirmDeleteWeaverId] = useState<string | null>(null);

  const activeWeavers = useMemo(
    () => db.weavers.filter((w) => !w.deleted_at && w.is_active),
    [db.weavers]
  );

  const activeWageWeeks = useMemo(
    () => db.wage_weeks.filter((ww) => !ww.deleted_at),
    [db.wage_weeks]
  );

  const getSavedRow = (weaverId: string): WageWeek | null =>
    activeWageWeeks.find(
      (ww) =>
        ww.weaver_id === weaverId && ww.week_start === weekStart && ww.week_end === weekEnd
    ) ?? null;

  const getLastRateForWeaver = (weaver: Weaver): number => {
    const previous = activeWageWeeks
      .filter((ww) => ww.weaver_id === weaver.id && ww.week_end <= weekEnd)
      .sort((a, b) => b.week_end.localeCompare(a.week_end))[0];
    return previous ? previous.rate_per_saree : weaver.default_rate_per_saree;
  };

  const getOtherWeeksAdvanceCut = (weaverId: string): number =>
    activeWageWeeks
      .filter(
        (ww) =>
          ww.weaver_id === weaverId &&
          !(ww.week_start === weekStart && ww.week_end === weekEnd)
      )
      .reduce((sum, ww) => sum + ww.advance_cut, 0);

  const getTotalAdvanceCut = (weaverId: string): number =>
    activeWageWeeks
      .filter((ww) => ww.weaver_id === weaverId)
      .reduce((sum, ww) => sum + ww.advance_cut, 0);

  const weeklyTotals = useMemo(() => {
    let earned = 0;
    let toPay = 0;
    for (const w of activeWeavers) {
      const saved = getSavedRow(w.id);
      if (saved) {
        earned += saved.earned;
        toPay += saved.to_pay;
      } else {
        const sarees = getWeaverSareesForWeek(w.id, weekStart, weekEnd, db.daily_counts);
        const rate = getLastRateForWeaver(w);
        earned += sarees * rate;
        toPay += sarees * rate;
      }
    }
    return { earned, toPay };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWeavers, activeWageWeeks, db.daily_counts, weekStart, weekEnd]);

  const openAddWeaver = () => {
    setEditingWeaver(null);
    setWeaverName('');
    setWeaverRate('350');
    setWeaverAdvance('0');
    setWeaverNotes('');
  };

  const openEditWeaver = (w: Weaver) => {
    setEditingWeaver(w);
    setWeaverName(w.name);
    setWeaverRate(String(w.default_rate_per_saree));
    setWeaverAdvance(String(w.advance_given));
    setWeaverNotes(w.notes ?? '');
    setShowManage(true);
  };

  const handleSaveWeaver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!weaverName.trim()) return;
    saveWeaver({
      id: editingWeaver?.id,
      name: weaverName.trim(),
      defaultRatePerSaree: Math.max(0, Number.parseFloat(weaverRate || '0') || 0),
      advanceGiven: Math.max(0, Number.parseFloat(weaverAdvance || '0') || 0),
      notes: weaverNotes.trim() || undefined,
    });
    openAddWeaver();
  };

  return (
    <div className="space-y-4">
      {/* Header & Week Selector */}
      <section
        className="rounded-2xl p-4 text-white shadow-md"
        style={{ backgroundColor: themeTokens.colors.indigoDeep }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold">{t.wages.title}</h1>
            <p className="text-xs text-indigo-200">{t.wages.coveringHint}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowManage((v) => !v)}
            className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-sm font-bold text-indigo-950"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>{t.wages.manageWeavers}</span>
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-white/10 p-2">
          <button
            type="button"
            onClick={() => setAnchorDate((d) => addDaysToDateStr(d, -7))}
            aria-label={t.wages.prevWeek}
            className="touch-target inline-flex items-center justify-center rounded-lg bg-white/10 px-3 text-white hover:bg-white/20"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="text-center">
            <p className="text-xs text-indigo-200">{t.wages.weekLabel}</p>
            <p data-testid="wage-week-range" className="text-sm font-bold sm:text-base">
              {weekStart} → {weekEnd}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAnchorDate((d) => addDaysToDateStr(d, 7))}
            aria-label={t.wages.nextWeek}
            className="touch-target inline-flex items-center justify-center rounded-lg bg-white/10 px-3 text-white hover:bg-white/20"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-white/10 px-3 py-2">
            <p className="text-xs text-indigo-200">{t.wages.totalEarned}</p>
            <p className="text-lg font-extrabold">{formatINR(weeklyTotals.earned)}</p>
          </div>
          <div className="rounded-xl bg-white/10 px-3 py-2">
            <p className="text-xs text-indigo-200">{t.wages.totalToPay}</p>
            <p className="text-lg font-extrabold text-amber-300">
              {formatINR(weeklyTotals.toPay)}
            </p>
          </div>
        </div>
      </section>

      {/* Manage Weavers Panel */}
      {showManage && (
        <section className="space-y-4 rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">{t.wages.manageWeavers}</h2>
            {editingWeaver && (
              <button
                type="button"
                onClick={openAddWeaver}
                className="touch-target inline-flex items-center gap-1 rounded-lg bg-[var(--weave-surface-muted)] px-3 text-xs font-bold"
              >
                <Plus className="h-4 w-4" />
                <span>{t.wages.addWeaver}</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSaveWeaver} className="space-y-3 rounded-xl bg-[var(--weave-bg)] p-3">
            <h3 className="text-sm font-bold">
              {editingWeaver ? t.wages.editWeaver : t.wages.addWeaver}
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                required
                value={weaverName}
                onChange={(e) => setWeaverName(e.target.value)}
                placeholder={t.wages.weaverNamePlaceholder}
                aria-label={t.wages.weaverName}
                className="touch-target rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface)] px-3 py-2 text-base"
              />
              <input
                type="number"
                inputMode="decimal"
                min={0}
                value={weaverRate}
                onChange={(e) => setWeaverRate(e.target.value)}
                placeholder={t.wages.defaultRate}
                aria-label={t.wages.defaultRate}
                className="touch-target rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface)] px-3 py-2 text-base"
              />
              <input
                type="number"
                inputMode="decimal"
                min={0}
                value={weaverAdvance}
                onChange={(e) => setWeaverAdvance(e.target.value)}
                placeholder={t.wages.advanceGiven}
                aria-label={t.wages.advanceGiven}
                className="touch-target rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface)] px-3 py-2 text-base"
              />
            </div>
            <input
              type="text"
              value={weaverNotes}
              onChange={(e) => setWeaverNotes(e.target.value)}
              placeholder={t.common.notes}
              aria-label={t.common.notes}
              className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface)] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="touch-target w-full rounded-xl bg-indigo-900 px-4 py-2.5 text-sm font-bold text-white dark:bg-amber-500 dark:text-slate-950"
            >
              {editingWeaver ? t.wages.editWeaver : t.wages.addWeaver}
            </button>
          </form>

          <div className="divide-y divide-[var(--weave-border)]">
            {activeWeavers.map((w) => {
              const pending = w.advance_given - getTotalAdvanceCut(w.id);
              return (
                <div key={w.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-bold">{w.name}</p>
                    <p className="text-xs text-[var(--weave-text-muted)]">
                      {formatINR(w.default_rate_per_saree)} • {t.wages.pendingAdvance}:{' '}
                      {formatINR(pending)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditWeaver(w)}
                      aria-label={t.common.edit}
                      className="touch-target inline-flex items-center justify-center rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] px-3"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteWeaverId(w.id)}
                      aria-label={t.common.delete}
                      className="touch-target inline-flex items-center justify-center rounded-xl border border-red-300 bg-red-50 px-3 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Weekly Rows */}
      {activeWeavers.length === 0 ? (
        <p className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-6 text-center text-sm text-[var(--weave-text-muted)]">
          {t.wages.noWeavers}
        </p>
      ) : (
        <div className="space-y-3">
          {activeWeavers.map((weaver) => {
            const savedRow = getSavedRow(weaver.id);
            const prefilledSarees = getWeaverSareesForWeek(
              weaver.id,
              weekStart,
              weekEnd,
              db.daily_counts
            );
            const prefilledRate = getLastRateForWeaver(weaver);
            const otherCuts = getOtherWeeksAdvanceCut(weaver.id);

            return (
              <WageWeaverCard
                key={`${weaver.id}-${weekStart}-${savedRow?.updated_at ?? 'new'}-${prefilledSarees}`}
                weaver={weaver}
                weekStart={weekStart}
                weekEnd={weekEnd}
                savedRow={savedRow}
                prefilledSarees={prefilledSarees}
                prefilledRate={prefilledRate}
                otherWeeksAdvanceCut={otherCuts}
                onSave={saveWageWeek}
                onTogglePaid={toggleWageWeekPaid}
              />
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteWeaverId)}
        message={t.wages.confirmDeleteWeaver}
        onCancel={() => setConfirmDeleteWeaverId(null)}
        onConfirm={() => {
          if (confirmDeleteWeaverId) deleteWeaver(confirmDeleteWeaverId);
          setConfirmDeleteWeaverId(null);
        }}
      />
    </div>
  );
}
