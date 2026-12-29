import { useState, useMemo } from 'react';
import { Calendar, CheckCircle2, Edit3, Layers, PlusCircle, Trash2, User } from 'lucide-react';
import { useI18n } from '../i18n';
import { useWeaveStore } from '../store/WeaveStore';
import { getTodayIST } from '../lib/format';
import { calculateWarpSareesCount, evaluateWarpStatus } from '../lib/rules';
import type { Loom, Warp } from '../types/domain';
import { WarpModal } from './WarpModal';
import { ConfirmModal } from './ConfirmModal';

export function DailyCountScreen() {
  const { t } = useI18n();
  const { db, saveDailyCount, deleteDailyCount, upsertWarp, finishWarp } = useWeaveStore();

  const [selectedDate, setSelectedDate] = useState<string>(getTodayIST);
  const [moreLoomId, setMoreLoomId] = useState<string | null>(null);
  const [moreValue, setMoreValue] = useState<string>('');
  const [moreNotes, setMoreNotes] = useState<string>('');
  const [weaverPickerLoomId, setWeaverPickerLoomId] = useState<string | null>(null);

  const [warpModalState, setWarpModalState] = useState<{
    loom: Loom;
    warp: Warp | null;
  } | null>(null);

  const [confirmFinishWarpId, setConfirmFinishWarpId] = useState<string | null>(null);
  const [confirmDeleteCountId, setConfirmDeleteCountId] = useState<string | null>(null);

  const activeLooms = useMemo(
    () =>
      db.looms
        .filter((l) => !l.deleted_at && l.is_active)
        .sort((a, b) => a.sort_order - b.sort_order),
    [db.looms]
  );

  const allWeavers = useMemo(
    () => db.weavers.filter((w) => !w.deleted_at),
    [db.weavers]
  );

  const activeWeavers = useMemo(
    () => allWeavers.filter((w) => w.is_active),
    [allWeavers]
  );

  const countsForDate = useMemo(() => {
    const map = new Map<string, (typeof db.daily_counts)[number]>();
    for (const c of db.daily_counts) {
      if (!c.deleted_at && c.count_date === selectedDate) {
        map.set(c.loom_id, c);
      }
    }
    return map;
  }, [db.daily_counts, selectedDate]);

  const dailyTotal = useMemo(() => {
    let sum = 0;
    for (const loom of activeLooms) {
      sum += countsForDate.get(loom.id)?.sarees_count ?? 0;
    }
    return sum;
  }, [activeLooms, countsForDate]);

  const getActiveWarpForLoom = (loomId: string): Warp | null => {
    return (
      db.warps.find(
        (w) => !w.deleted_at && w.loom_id === loomId && w.status === 'active'
      ) ?? null
    );
  };

  const getWeaverName = (weaverId: string | null): string => {
    if (!weaverId) return t.looms.unassigned;
    return allWeavers.find((w) => w.id === weaverId)?.name ?? t.looms.unassigned;
  };

  return (
    <div className="space-y-4">
      {/* Header & Date Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
        <div>
          <h1 className="text-xl font-bold">{t.daily.title}</h1>
          <p className="text-sm text-[var(--weave-text-muted)]">
            {t.daily.totalToday}:{' '}
            <strong className="text-lg text-indigo-800 dark:text-amber-400">
              {dailyTotal}
            </strong>
          </p>
        </div>

        <label className="flex items-center gap-2 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2">
          <Calendar className="h-4 w-4 text-[var(--weave-text-muted)]" aria-hidden="true" />
          <span className="sr-only">{t.daily.dateLabel}</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label={t.daily.dateLabel}
            className="bg-transparent text-base font-semibold focus:outline-none"
          />
        </label>
      </div>

      {/* Loom Cards */}
      <div className="space-y-3">
        {activeLooms.length === 0 && (
          <div className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-6 text-center shadow-sm">
            <p className="text-base font-bold">{t.daily.noLoomsYet}</p>
            <p className="mt-1 text-sm text-[var(--weave-text-muted)]">{t.daily.noLoomsHint}</p>
          </div>
        )}
        {activeLooms.map((loom) => {
          const entry = countsForDate.get(loom.id);
          const currentCount = entry?.sarees_count ?? null;
          const activeWeaverId = entry?.weaver_id ?? loom.default_weaver_id;
          const activeWarp = getActiveWarpForLoom(loom.id);

          const loomCounts = db.daily_counts.filter(
            (d) => !d.deleted_at && d.loom_id === loom.id
          );
          const warpN = activeWarp ? calculateWarpSareesCount(activeWarp, loomCounts) : 0;
          const warpStatus = activeWarp
            ? evaluateWarpStatus(warpN, activeWarp.body_colours)
            : null;

          const isMoreOpen = moreLoomId === loom.id;
          const isWeaverPickerOpen = weaverPickerLoomId === loom.id;

          return (
            <article
              key={loom.id}
              data-testid={`loom-card-${loom.id}`}
              className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm"
            >
              {/* Card Header: Loom Name + Weaver Switch */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold">{loom.name}</h2>
                  {currentCount !== null && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-bold text-green-800 dark:bg-green-950 dark:text-green-300">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {currentCount}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setWeaverPickerLoomId(isWeaverPickerOpen ? null : loom.id)
                  }
                  className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] px-3 py-1.5 text-sm font-semibold"
                  title={t.daily.tapToSwitch}
                >
                  <User className="h-4 w-4 text-indigo-700 dark:text-amber-400" aria-hidden="true" />
                  <span>{getWeaverName(activeWeaverId)}</span>
                </button>
              </div>

              {/* Inline Weaver Picker (for covering weaver) */}
              {isWeaverPickerOpen && (
                <div className="mb-3 flex flex-wrap gap-2 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] p-2.5">
                  {activeWeavers.map((w) => {
                    const selected = activeWeaverId === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          saveDailyCount({
                            loomId: loom.id,
                            countDate: selectedDate,
                            sareesCount: currentCount ?? 0,
                            weaverId: w.id,
                            notes: entry?.notes,
                          });
                          setWeaverPickerLoomId(null);
                        }}
                        className={`touch-target rounded-lg px-3 py-2 text-sm font-semibold ${
                          selected
                            ? 'bg-indigo-900 text-white dark:bg-amber-500 dark:text-slate-950'
                            : 'border border-[var(--weave-border)] bg-[var(--weave-surface)]'
                        }`}
                      >
                        {w.name}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 0-5 Quick Tap Buttons + More */}
              <div className="grid grid-cols-7 gap-1.5">
                {[0, 1, 2, 3, 4, 5].map((num) => {
                  const selected = currentCount === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        saveDailyCount({
                          loomId: loom.id,
                          countDate: selectedDate,
                          sareesCount: num,
                          weaverId: activeWeaverId,
                          notes: entry?.notes,
                        })
                      }
                      className={`touch-target rounded-xl border text-lg font-bold transition ${
                        selected
                          ? 'border-indigo-900 bg-indigo-900 text-white shadow-sm dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                          : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)] hover:border-indigo-500'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    if (isMoreOpen) {
                      setMoreLoomId(null);
                    } else {
                      setMoreLoomId(loom.id);
                      setMoreValue(currentCount !== null ? String(currentCount) : '');
                      setMoreNotes(entry?.notes ?? '');
                    }
                  }}
                  className={`touch-target rounded-xl border px-1 text-xs font-bold transition ${
                    currentCount !== null && currentCount > 5
                      ? 'border-indigo-900 bg-indigo-900 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                      : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)]'
                  }`}
                >
                  {currentCount !== null && currentCount > 5 ? currentCount : t.daily.more}
                </button>
              </div>

              {/* Expanded More Keypad / Notes / Delete */}
              {isMoreOpen && (
                <div className="mt-3 space-y-2 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] p-3">
                  <div className="flex gap-2">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={moreValue}
                      onChange={(e) => setMoreValue(e.target.value)}
                      placeholder={t.daily.enterCount}
                      aria-label={t.daily.enterCount}
                      className="touch-target w-28 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface)] px-3 text-base font-bold"
                    />
                    <input
                      type="text"
                      value={moreNotes}
                      onChange={(e) => setMoreNotes(e.target.value)}
                      placeholder={t.common.notes}
                      aria-label={t.common.notes}
                      className="touch-target flex-1 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface)] px-3 text-sm"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const parsed = Math.max(0, Number.parseInt(moreValue || '0', 10) || 0);
                        saveDailyCount({
                          loomId: loom.id,
                          countDate: selectedDate,
                          sareesCount: parsed,
                          weaverId: activeWeaverId,
                          notes: moreNotes.trim() || undefined,
                        });
                        setMoreLoomId(null);
                      }}
                      className="touch-target flex-1 rounded-xl bg-indigo-900 px-4 py-2 text-sm font-bold text-white dark:bg-amber-500 dark:text-slate-950"
                    >
                      {t.common.save}
                    </button>

                    {entry && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCountId(entry.id)}
                        aria-label={t.common.delete}
                        className="touch-target inline-flex items-center justify-center rounded-xl border border-red-300 bg-red-50 px-3 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Warp Status Block */}
              <div className="mt-3 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] p-3">
                {!activeWarp || !warpStatus ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm text-[var(--weave-text-muted)]">
                      <Layers className="h-4 w-4" aria-hidden="true" />
                      {t.daily.noWarp}
                    </span>
                    <button
                      type="button"
                      onClick={() => setWarpModalState({ loom, warp: null })}
                      className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-indigo-900 px-3.5 py-2 text-sm font-bold text-white dark:bg-amber-500 dark:text-slate-950"
                    >
                      <PlusCircle className="h-4 w-4" aria-hidden="true" />
                      <span>{t.daily.setupWarp}</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        {warpStatus.stage === 'under_60' && (
                          <div className="text-sm font-bold">
                            {t.daily.warpProgress} {warpStatus.n}/60{' '}
                            <span className="font-normal text-[var(--weave-text-muted)]">
                              • {t.daily.sareesLeft}: {warpStatus.minLeft} {t.daily.to}{' '}
                              {warpStatus.maxLeft}
                            </span>
                          </div>
                        )}
                        {warpStatus.stage === 'nearing_finish' && (
                          <div className="text-sm font-bold text-amber-800 dark:text-amber-300">
                            {t.daily.warpProgress} {warpStatus.n}{' '}
                            <span>
                              • {t.daily.left}: {warpStatus.minLeft} {t.daily.to}{' '}
                              {warpStatus.maxLeft}
                            </span>
                          </div>
                        )}
                        {warpStatus.stage === 'finished' && (
                          <div className="text-sm font-bold text-green-700 dark:text-green-400">
                            {t.daily.warpFinished} ({warpStatus.n})
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {warpStatus.showFinishButton && (
                          <button
                            type="button"
                            onClick={() => setConfirmFinishWarpId(activeWarp.id)}
                            className="touch-target rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                          >
                            {t.daily.finishWarp}
                          </button>
                        )}
                        {warpStatus.showStartNewButton && (
                          <button
                            type="button"
                            onClick={() => setWarpModalState({ loom, warp: null })}
                            className="touch-target rounded-xl bg-green-700 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            {t.daily.startNewWarp}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setWarpModalState({ loom, warp: activeWarp })}
                          className="touch-target inline-flex items-center gap-1 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface)] px-3 py-1.5 text-xs font-semibold"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.daily.editWarp}</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--weave-text-muted)]">
                      <span>
                        {t.daily.bodyColour}:{' '}
                        <strong className="text-[var(--weave-text)]">
                          {warpStatus.colour.currentColour} ({warpStatus.colour.position}{' '}
                          {t.daily.of} {warpStatus.colour.totalColours})
                        </strong>
                      </span>
                      <span>
                        {t.daily.nextIn}:{' '}
                        <strong className="text-[var(--weave-text)]">
                          {warpStatus.colour.nextChangeIn} {t.daily.sareesUnit}
                        </strong>
                      </span>
                      <span>
                        {t.daily.blousePallu}:{' '}
                        <strong className="text-[var(--weave-text)]">
                          {activeWarp.blouse_pallu_colour}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Warp Setup / Edit Modal */}
      {warpModalState && (
        <WarpModal
          open={true}
          loomName={warpModalState.loom.name}
          existingWarp={warpModalState.warp}
          onClose={() => setWarpModalState(null)}
          onSave={(data) =>
            upsertWarp({
              ...data,
              loomId: warpModalState.loom.id,
            })
          }
          onFinishEarly={(warpId) => finishWarp(warpId, selectedDate)}
        />
      )}

      {/* Confirm Finish Warp */}
      <ConfirmModal
        open={Boolean(confirmFinishWarpId)}
        danger={false}
        message={t.daily.confirmFinishWarp}
        onCancel={() => setConfirmFinishWarpId(null)}
        onConfirm={() => {
          if (confirmFinishWarpId) {
            finishWarp(confirmFinishWarpId, selectedDate);
          }
          setConfirmFinishWarpId(null);
        }}
      />

      {/* Confirm Delete Daily Count */}
      <ConfirmModal
        open={Boolean(confirmDeleteCountId)}
        message={t.daily.confirmDeleteCount}
        onCancel={() => setConfirmDeleteCountId(null)}
        onConfirm={() => {
          if (confirmDeleteCountId) {
            deleteDailyCount(confirmDeleteCountId);
          }
          setConfirmDeleteCountId(null);
          setMoreLoomId(null);
        }}
      />
    </div>
  );
}
