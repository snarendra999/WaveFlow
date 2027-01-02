import React, { useState, useMemo } from 'react';
import { Layers, MoreHorizontal, Trash2, UserPlus, Users, Wrench, Zap } from 'lucide-react';
import { useI18n } from '../i18n';
import { useWeaveStore } from '../store/WeaveStore';
import { formatActor, formatINR, getTodayIST } from '../lib/format';
import { themeTokens } from '../theme/tokens';
import type { ExpenseCategory } from '../types/domain';
import { ConfirmModal } from './ConfirmModal';

interface ExpensesScreenProps {
  onOpenWeavers?: () => void;
}

export function ExpensesScreen({ onOpenWeavers }: ExpensesScreenProps = {}) {
  const { t } = useI18n();
  const { db, addExpense, deleteExpense } = useWeaveStore();

  const [selectedMonth, setSelectedMonth] = useState<string>(() => getTodayIST().slice(0, 7));
  const [category, setCategory] = useState<ExpenseCategory>('yarn');
  const [loomId, setLoomId] = useState<string>(''); // '' = All looms
  const [expenseDate, setExpenseDate] = useState<string>(getTodayIST);
  const [amount, setAmount] = useState<string>('');
  const [weaverId, setWeaverId] = useState<string>('');
  const [sareesCount, setSareesCount] = useState<string>('');
  const [ratePerSaree, setRatePerSaree] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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

  const monthExpenses = useMemo(
    () =>
      db.expenses
        .filter((ex) => !ex.deleted_at && ex.expense_date.startsWith(selectedMonth))
        .sort((a, b) => {
          if (a.expense_date !== b.expense_date) {
            return b.expense_date.localeCompare(a.expense_date);
          }
          return b.created_at.localeCompare(a.created_at);
        }),
    [db.expenses, selectedMonth]
  );

  const monthTotal = useMemo(
    () => monthExpenses.reduce((sum, ex) => sum + ex.amount, 0),
    [monthExpenses]
  );

  const categories: { id: ExpenseCategory; label: string; icon: React.ReactNode }[] = [
    { id: 'yarn', label: t.expenses.yarn, icon: <Layers className="h-5 w-5" /> },
    { id: 'electricity', label: t.expenses.electricity, icon: <Zap className="h-5 w-5" /> },
    { id: 'repairs', label: t.expenses.repairs, icon: <Wrench className="h-5 w-5" /> },
    { id: 'wages', label: t.expenses.wages, icon: <Users className="h-5 w-5" /> },
    { id: 'other', label: t.expenses.other, icon: <MoreHorizontal className="h-5 w-5" /> },
  ];

  const getCategoryMeta = (cat: ExpenseCategory) =>
    categories.find((c) => c.id === cat) ?? categories[4];

  const getLoomLabel = (id: string | null) => {
    if (!id) return t.expenses.allLooms;
    return db.looms.find((l) => l.id === id)?.name ?? t.expenses.allLooms;
  };

  const handleLoomChange = (nextLoomId: string) => {
    setLoomId(nextLoomId);
    if (category === 'wages' && nextLoomId) {
      const loom = activeLooms.find((l) => l.id === nextLoomId);
      if (loom?.default_weaver_id) {
        // QA-007: always update weaver, rate, and auto-calculated amount when switching looms.
        handleWeaverChange(loom.default_weaver_id);
      }
    }
  };

  const handleWeaverChange = (nextWeaverId: string) => {
    setWeaverId(nextWeaverId);
    const w = allWeavers.find((x) => x.id === nextWeaverId);
    if (w) {
      const nextRate = String(w.default_rate_per_saree);
      setRatePerSaree(nextRate);
      const sCount = Number.parseFloat(sareesCount || '0') || 0;
      if (sCount > 0 && w.default_rate_per_saree > 0) {
        setAmount(String(Math.round(sCount * w.default_rate_per_saree)));
      }
    }
  };

  const handleWageSareesChange = (val: string) => {
    setSareesCount(val);
    const s = Number.parseFloat(val || '0') || 0;
    const r = Number.parseFloat(ratePerSaree || '0') || 0;
    if (s > 0 && r > 0) {
      setAmount(String(Math.round(s * r)));
    }
  };

  const handleWageRateChange = (val: string) => {
    setRatePerSaree(val);
    const s = Number.parseFloat(sareesCount || '0') || 0;
    const r = Number.parseFloat(val || '0') || 0;
    if (s > 0 && r > 0) {
      setAmount(String(Math.round(s * r)));
    }
  };

  const parsedWageSarees = Number.parseFloat(sareesCount || '0') || 0;
  const parsedWageRate = Number.parseFloat(ratePerSaree || '0') || 0;
  const wageCalcTotal =
    parsedWageSarees > 0 && parsedWageRate > 0
      ? Math.round(parsedWageSarees * parsedWageRate)
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);

    const parsedAmount = Number.parseFloat(amount || '0') || (category === 'wages' ? wageCalcTotal : 0);
    if (parsedAmount <= 0) {
      setError(t.expenses.errorAmount);
      return;
    }

    let finalDesc = description.trim();
    if (!finalDesc && category === 'wages') {
      const wName = allWeavers.find((w) => w.id === weaverId)?.name;
      const calcPart =
        parsedWageSarees > 0 && parsedWageRate > 0
          ? ` (${parsedWageSarees} × ${formatINR(parsedWageRate)})`
          : '';
      finalDesc = wName
        ? `${t.expenses.wages} — ${wName}${calcPart}`
        : `${t.expenses.wages}${calcPart}`;
    }

    addExpense({
      expenseDate,
      category,
      loomId: loomId || null,
      amount: parsedAmount,
      description: finalDesc || getCategoryMeta(category).label,
      notes: notes.trim() || undefined,
    });

    setAmount('');
    setSareesCount('');
    setDescription('');
    setNotes('');
    setSavedMsg(t.common.saved);
    globalThis.setTimeout(() => setSavedMsg(null), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Month Total Banner */}
      <section
        className="rounded-2xl p-5 text-white shadow-md"
        style={{ backgroundColor: themeTokens.colors.indigoDeep }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-indigo-200">{t.expenses.monthTotal}</p>
            <p data-testid="expenses-month-total" className="mt-1 text-4xl font-extrabold">
              {formatINR(monthTotal)}
            </p>
          </div>
          <label className="rounded-xl bg-white/10 px-3 py-2 text-sm">
            <span className="sr-only">{t.expenses.monthLabel}</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label={t.expenses.monthLabel}
              className="bg-transparent font-bold text-white focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* Add Expense Form */}
      <section className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-2 block text-sm font-semibold">
              {t.expenses.categoryLabel}
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {categories.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCategory(cat.id);
                      if (cat.id === 'wages' && loomId && !weaverId) {
                        const loom = activeLooms.find((l) => l.id === loomId);
                        if (loom?.default_weaver_id) {
                          handleWeaverChange(loom.default_weaver_id);
                        }
                      }
                    }}
                    className={`touch-target flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 text-sm font-bold transition ${
                      active
                        ? 'border-indigo-900 bg-indigo-900 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                        : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)]'
                    }`}
                  >
                    {cat.icon}
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {category === 'wages' && (
            <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-700/70 dark:bg-indigo-950/50">
              {activeWeavers.length === 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 dark:border-amber-600/70 dark:bg-amber-950/50">
                  <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                    {t.expenses.noWeaversYet}
                  </p>
                  {onOpenWeavers && (
                    <button
                      type="button"
                      onClick={onOpenWeavers}
                      className="touch-target inline-flex items-center gap-1.5 rounded-lg bg-indigo-900 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
                    >
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.expenses.addWeaverShortcut}</span>
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="exp-weaver" className="mb-1 block text-sm font-semibold">
                    {t.expenses.weaverLabel}
                  </label>
                  <select
                    id="exp-weaver"
                    value={weaverId}
                    onChange={(e) => handleWeaverChange(e.target.value)}
                    className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface)] px-3.5 py-2.5 text-base"
                  >
                    <option value="">{t.expenses.selectWeaver}</option>
                    {activeWeavers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="exp-sarees" className="mb-1 block text-sm font-semibold">
                      {t.expenses.sareesLabel}
                    </label>
                    <input
                      id="exp-sarees"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={sareesCount}
                      onChange={(e) => handleWageSareesChange(e.target.value)}
                      placeholder="0"
                      className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface)] px-3 py-2.5 text-lg font-bold"
                    />
                  </div>
                  <div>
                    <label htmlFor="exp-rate" className="mb-1 block text-sm font-semibold">
                      {t.expenses.ratePerSareeLabel}
                    </label>
                    <input
                      id="exp-rate"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      value={ratePerSaree}
                      onChange={(e) => handleWageRateChange(e.target.value)}
                      placeholder="0"
                      className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface)] px-3 py-2.5 text-lg font-bold"
                    />
                  </div>
                </div>
              </div>

              {wageCalcTotal > 0 && (
                <p className="text-xs font-bold text-indigo-900 dark:text-amber-300">
                  {t.expenses.calcPreview}: {parsedWageSarees} × {formatINR(parsedWageRate)} ={' '}
                  {formatINR(wageCalcTotal)}
                </p>
              )}

              <p className="text-[11px] text-[var(--weave-text-muted)]">
                {t.expenses.wagesNoDoubleNote}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="exp-amount" className="mb-1 block text-sm font-semibold">
                {t.expenses.amountLabel}
              </label>
              <input
                id="exp-amount"
                type="number"
                inputMode="decimal"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-lg font-bold"
              />
            </div>

            <div>
              <label htmlFor="exp-date" className="mb-1 block text-sm font-semibold">
                {t.owed.dateLabel}
              </label>
              <input
                id="exp-date"
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="exp-loom" className="mb-1 block text-sm font-semibold">
                {t.expenses.loomLabel}
              </label>
              <select
                id="exp-loom"
                value={loomId}
                onChange={(e) => handleLoomChange(e.target.value)}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              >
                <option value="">{t.expenses.allLooms}</option>
                {activeLooms.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="exp-desc" className="mb-1 block text-sm font-semibold">
                {t.expenses.descriptionLabel}
              </label>
              <input
                id="exp-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.expenses.descriptionPlaceholder}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
            </div>
          </div>

          <div>
            <label htmlFor="exp-notes" className="mb-1 block text-sm font-semibold">
              {t.common.notes}
            </label>
            <input
              id="exp-notes"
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
            {t.expenses.addExpense}
          </button>
        </form>
      </section>

      {/* Newest-first list */}
      <section className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
        <h2 className="mb-3 text-lg font-bold">{t.expenses.title}</h2>
        {monthExpenses.length === 0 ? (
          <p className="rounded-xl bg-[var(--weave-surface-muted)] p-4 text-center text-sm text-[var(--weave-text-muted)]">
            {t.expenses.emptyMonth}
          </p>
        ) : (
          <div className="divide-y divide-[var(--weave-border)]">
            {monthExpenses.map((ex) => {
              const meta = getCategoryMeta(ex.category);
              return (
                <div key={ex.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--weave-surface-muted)] text-indigo-800 dark:text-amber-400">
                      {meta.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold">{ex.description}</p>
                      <p className="text-xs text-[var(--weave-text-muted)]">
                        {meta.label} • {getLoomLabel(ex.loom_id)} • {ex.expense_date} •{' '}
                        {formatActor(ex.entered_by, ex.entered_by_name, t.roles)}
                      </p>
                      {ex.notes && (
                        <p className="mt-0.5 text-xs text-[var(--weave-text-muted)]">
                          {ex.notes}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-extrabold">{formatINR(ex.amount)}</span>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(ex.id)}
                      aria-label={t.common.delete}
                      className="touch-target inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50 px-2.5 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmModal
        open={Boolean(confirmDeleteId)}
        message={t.expenses.confirmDeleteExpense}
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) deleteExpense(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
      />
    </div>
  );
}
