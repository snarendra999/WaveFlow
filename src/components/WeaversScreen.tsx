import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Edit3,
  Info,
  MapPin,
  Phone,
  Plus,
  Search,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { useWeaveStore } from '../store/WeaveStore';
import { calculateWeaverHistory } from '../lib/rules';
import { formatINR, getTodayIST } from '../lib/format';
import { themeTokens } from '../theme/tokens';
import type { Weaver } from '../types/domain';
import { ConfirmModal } from './ConfirmModal';

type StatusFilter = 'all' | 'active' | 'former';

export function WeaversScreen() {
  const { t } = useI18n();
  const { db, saveWeaver, setWeaverActive } = useWeaveStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Weaver | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [joinedDate, setJoinedDate] = useState(getTodayIST);
  const [defaultRate, setDefaultRate] = useState('350');
  const [advanceGiven, setAdvanceGiven] = useState('0');
  const [notes, setNotes] = useState('');

  const [confirmToggle, setConfirmToggle] = useState<{
    weaver: Weaver;
    nextActive: boolean;
  } | null>(null);

  const allWeavers = useMemo(
    () =>
      db.weavers
        .filter((w) => !w.deleted_at)
        .slice()
        .sort((a, b) => {
          if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
          return a.name.localeCompare(b.name);
        }),
    [db.weavers]
  );

  const filteredWeavers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allWeavers.filter((w) => {
      if (statusFilter === 'active' && !w.is_active) return false;
      if (statusFilter === 'former' && w.is_active) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        (w.phone ?? '').toLowerCase().includes(q) ||
        (w.village ?? '').toLowerCase().includes(q)
      );
    });
  }, [allWeavers, search, statusFilter]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setPhone('');
    setVillage('');
    setJoinedDate(getTodayIST());
    setDefaultRate('350');
    setAdvanceGiven('0');
    setNotes('');
    setShowForm(true);
  };

  const openEdit = (w: Weaver) => {
    setEditing(w);
    setName(w.name);
    setPhone(w.phone ?? '');
    setVillage(w.village ?? '');
    setJoinedDate(w.joined_date ?? getTodayIST());
    setDefaultRate(String(w.default_rate_per_saree));
    setAdvanceGiven(String(w.advance_given));
    setNotes(w.notes ?? '');
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    saveWeaver({
      id: editing?.id,
      name: name.trim(),
      phone: phone.trim() || undefined,
      village: village.trim() || undefined,
      joinedDate: joinedDate || undefined,
      defaultRatePerSaree: Math.max(0, Number.parseFloat(defaultRate || '0') || 0),
      advanceGiven: Math.max(0, Number.parseFloat(advanceGiven || '0') || 0),
      notes: notes.trim() || undefined,
    });
    setShowForm(false);
  };

  const getLoomName = (loomId: string) =>
    db.looms.find((l) => l.id === loomId)?.name ?? loomId;

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <section
        className="rounded-2xl p-4 text-white shadow-md"
        style={{ backgroundColor: themeTokens.colors.indigoDeep }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold">
              <Users className="h-5 w-5 text-amber-400" aria-hidden="true" />
              <span>{t.weaverHistory.title}</span>
            </h1>
            <p className="mt-1 text-xs text-indigo-200">{t.weaverHistory.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-sm font-bold text-indigo-950"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t.wages.addWeaver}</span>
          </button>
        </div>

        {/* Search & Status Filters */}
        <div className="relative mt-3">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-200"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.weaverHistory.searchPlaceholder}
            aria-label={t.weaverHistory.searchPlaceholder}
            className="touch-target w-full rounded-xl bg-white/15 py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-indigo-200 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {(
            [
              { id: 'all', label: t.weaverHistory.filterAll },
              { id: 'active', label: t.weaverHistory.filterActive },
              { id: 'former', label: t.weaverHistory.filterFormer },
            ] as { id: StatusFilter; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={statusFilter === f.id}
              onClick={() => setStatusFilter(f.id)}
              className={`touch-target rounded-xl px-2 py-2 text-xs font-bold transition sm:text-sm ${
                statusFilter === f.id
                  ? 'bg-amber-400 text-indigo-950'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {/* Add / Edit Weaver Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm"
        >
          <h2 className="text-lg font-bold">
            {editing ? t.wages.editWeaver : t.wages.addWeaver}
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-semibold">{t.wages.weaverName}</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.wages.weaverNamePlaceholder}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">
                {t.weaverHistory.phoneLabel}
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-semibold">
                {t.weaverHistory.villageLabel}
              </label>
              <input
                type="text"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">
                {t.weaverHistory.joinedDateLabel}
              </label>
              <input
                type="date"
                value={joinedDate}
                onChange={(e) => setJoinedDate(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-semibold">{t.wages.defaultRate}</label>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                value={defaultRate}
                onChange={(e) => setDefaultRate(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">{t.wages.advanceGiven}</label>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                value={advanceGiven}
                onChange={(e) => setAdvanceGiven(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base font-bold"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">{t.common.notes}</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.weaverHistory.notesPlaceholder}
              className="w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="touch-target rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] px-4 py-2.5 text-sm font-semibold"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="touch-target rounded-xl bg-indigo-900 px-4 py-2.5 text-sm font-bold text-white dark:bg-amber-500 dark:text-slate-950"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      )}

      {/* Weaver Cards */}
      {filteredWeavers.length === 0 ? (
        <p className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-6 text-center text-sm text-[var(--weave-text-muted)]">
          {t.weaverHistory.emptyList}
        </p>
      ) : (
        <div className="space-y-3">
          {filteredWeavers.map((weaver) => {
            const history = calculateWeaverHistory(
              weaver,
              db.daily_counts,
              db.wage_weeks
            );
            const isExpanded = expandedId === weaver.id;

            return (
              <article
                key={weaver.id}
                data-testid={`weaver-history-card-${weaver.id}`}
                className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold">{weaver.name}</h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          weaver.is_active
                            ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
                            : 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {weaver.is_active
                          ? t.weaverHistory.statusActive
                          : t.weaverHistory.statusFormer}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--weave-text-muted)]">
                      {weaver.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                          {weaver.phone}
                        </span>
                      )}
                      {weaver.village && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          {weaver.village}
                        </span>
                      )}
                      <span>
                        {t.weaverHistory.statSarees}: <strong>{history.totalSarees}</strong>
                      </span>
                      <span>
                        {t.weaverHistory.statAvgDay}: <strong>{history.avgSareesPerDay}</strong>
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEdit(weaver)}
                    aria-label={t.common.edit}
                    className="touch-target inline-flex items-center justify-center rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] px-3"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                </div>

                {/* Unpaid Advance Warning */}
                {history.pendingAdvance > 0 && (
                  <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-200">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {t.weaverHistory.statPendingAdv}: {formatINR(history.pendingAdvance)}
                      {!weaver.is_active ? ` — ${t.weaverHistory.unpaidAdvanceWarn}` : ''}
                    </span>
                  </div>
                )}

                {weaver.notes && (
                  <p className="mt-2 rounded-xl bg-[var(--weave-surface-muted)] px-3 py-2 text-xs text-[var(--weave-text)]">
                    {weaver.notes}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : weaver.id)}
                    className="touch-target inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-900 px-3 py-2 text-sm font-bold text-white dark:bg-amber-500 dark:text-slate-950"
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        <span>{t.weaverHistory.hideHistory}</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        <span>{t.weaverHistory.viewHistory}</span>
                      </>
                    )}
                  </button>

                  {weaver.is_active ? (
                    <button
                      type="button"
                      onClick={() => setConfirmToggle({ weaver, nextActive: false })}
                      className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
                    >
                      <UserMinus className="h-4 w-4" aria-hidden="true" />
                      <span>{t.weaverHistory.markLeft}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmToggle({ weaver, nextActive: true })}
                      className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-green-700 px-3 py-2 text-xs font-bold text-white"
                    >
                      <UserCheck className="h-4 w-4" aria-hidden="true" />
                      <span>{t.weaverHistory.rehire}</span>
                    </button>
                  )}
                </div>

                {/* Expanded History View */}
                {isExpanded && (
                  <div className="mt-4 space-y-3 border-t border-[var(--weave-border)] pt-3">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      <div className="rounded-xl bg-[var(--weave-bg)] p-2.5">
                        <p className="text-[11px] text-[var(--weave-text-muted)]">
                          {t.weaverHistory.statSarees}
                        </p>
                        <p className="text-lg font-extrabold">{history.totalSarees}</p>
                      </div>
                      <div className="rounded-xl bg-[var(--weave-bg)] p-2.5">
                        <p className="text-[11px] text-[var(--weave-text-muted)]">
                          {t.weaverHistory.statDays}
                        </p>
                        <p className="text-lg font-extrabold">{history.daysWorked}</p>
                      </div>
                      <div className="rounded-xl bg-[var(--weave-bg)] p-2.5">
                        <p className="text-[11px] text-[var(--weave-text-muted)]">
                          {t.weaverHistory.statAvgDay}
                        </p>
                        <p className="text-lg font-extrabold">{history.avgSareesPerDay}</p>
                      </div>
                      <div className="rounded-xl bg-[var(--weave-bg)] p-2.5">
                        <p className="text-[11px] text-[var(--weave-text-muted)]">
                          {t.weaverHistory.statEarned}
                        </p>
                        <p className="text-lg font-extrabold">{formatINR(history.totalEarned)}</p>
                      </div>
                      <div className="rounded-xl bg-[var(--weave-bg)] p-2.5">
                        <p className="text-[11px] text-[var(--weave-text-muted)]">
                          {t.weaverHistory.statPaid}
                        </p>
                        <p className="text-lg font-extrabold text-green-700 dark:text-green-400">
                          {formatINR(history.totalPaid)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[var(--weave-bg)] p-2.5">
                        <p className="text-[11px] text-[var(--weave-text-muted)]">
                          {t.weaverHistory.lastWorked}
                        </p>
                        <p className="text-sm font-bold">
                          {history.lastWorkedDate ?? t.weaverHistory.neverWorked}
                        </p>
                      </div>
                    </div>

                    {history.wageHistory.length === 0 && history.recentCounts.length === 0 ? (
                      <p className="rounded-xl bg-[var(--weave-surface-muted)] p-3 text-center text-xs text-[var(--weave-text-muted)]">
                        {t.weaverHistory.noHistory}
                      </p>
                    ) : (
                      <>
                        {history.wageHistory.length > 0 && (
                          <div>
                            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[var(--weave-text-muted)]">
                              {t.weaverHistory.wageHistoryTitle}
                            </h3>
                            <div className="divide-y divide-[var(--weave-border)] rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3">
                              {history.wageHistory.map((ww) => (
                                <div
                                  key={ww.id}
                                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                                >
                                  <span>
                                    <strong>
                                      {ww.week_start} → {ww.week_end}
                                    </strong>{' '}
                                    • {ww.sarees_count} {t.owed.sareesShort}
                                  </span>
                                  <span>
                                    {formatINR(ww.earned)} ({ww.is_paid ? t.wages.paid : t.wages.unpaid})
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {history.recentCounts.length > 0 && (
                          <div>
                            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[var(--weave-text-muted)]">
                              {t.weaverHistory.dailyHistoryTitle}
                            </h3>
                            <div className="divide-y divide-[var(--weave-border)] rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3">
                              {history.recentCounts.map((dc) => (
                                <div
                                  key={dc.id}
                                  className="flex items-center justify-between py-2 text-xs"
                                >
                                  <span>
                                    <strong>{dc.count_date}</strong> • {getLoomName(dc.loom_id)}
                                  </span>
                                  <span className="font-bold">
                                    {dc.sarees_count} {t.owed.sareesShort}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <p className="flex items-start gap-2 rounded-xl bg-[var(--weave-surface-muted)] p-3 text-xs text-[var(--weave-text-muted)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t.weaverHistory.privacyNote}</span>
      </p>

      <ConfirmModal
        open={Boolean(confirmToggle)}
        danger={confirmToggle ? !confirmToggle.nextActive : false}
        message={
          confirmToggle?.nextActive
            ? t.weaverHistory.confirmRehire
            : t.weaverHistory.confirmMarkLeft
        }
        onCancel={() => setConfirmToggle(null)}
        onConfirm={() => {
          if (confirmToggle) {
            setWeaverActive(confirmToggle.weaver.id, confirmToggle.nextActive);
          }
          setConfirmToggle(null);
        }}
      />
    </div>
  );
}
