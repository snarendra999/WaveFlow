import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  Layers,
  Mic,
  MoreHorizontal,
  Plus,
  ShoppingBag,
  Trash2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { useWeaveStore } from '../store/WeaveStore';
import { formatActor, getTodayIST } from '../lib/format';
import type { ExpenseCategory, ToBuyItem } from '../types/domain';
import { ConfirmModal } from './ConfirmModal';

export function ToBuyScreen() {
  const { t } = useI18n();
  const { db, addToBuyItem, markToBuyBought, deleteToBuyItem } = useWeaveStore();

  const [itemName, setItemName] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [buyingItem, setBuyingItem] = useState<ToBuyItem | null>(null);
  const [buyAmount, setBuyAmount] = useState('');
  const [buyCategory, setBuyCategory] = useState<ExpenseCategory>('yarn');
  const [buyLoomId, setBuyLoomId] = useState('');
  const [buyDate, setBuyDate] = useState(getTodayIST);
  const [buyNotes, setBuyNotes] = useState('');
  const [buyError, setBuyError] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeLooms = useMemo(
    () =>
      db.looms
        .filter((l) => !l.deleted_at && l.is_active)
        .sort((a, b) => a.sort_order - b.sort_order),
    [db.looms]
  );

  const pendingItems = useMemo(
    () => db.to_buy.filter((tb) => !tb.deleted_at && !tb.is_bought),
    [db.to_buy]
  );

  const boughtItems = useMemo(
    () => db.to_buy.filter((tb) => !tb.deleted_at && tb.is_bought),
    [db.to_buy]
  );

  const categories: { id: ExpenseCategory; label: string; icon: React.ReactNode }[] = [
    { id: 'yarn', label: t.expenses.yarn, icon: <Layers className="h-4 w-4" /> },
    { id: 'electricity', label: t.expenses.electricity, icon: <Zap className="h-4 w-4" /> },
    { id: 'repairs', label: t.expenses.repairs, icon: <Wrench className="h-4 w-4" /> },
    { id: 'other', label: t.expenses.other, icon: <MoreHorizontal className="h-4 w-4" /> },
  ];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!itemName.trim()) {
      setError(t.toBuy.errorItemName);
      return;
    }
    addToBuyItem({
      itemName: itemName.trim(),
      notes: notes.trim() || undefined,
    });
    setItemName('');
    setNotes('');
  };

  const openMarkBought = (item: ToBuyItem) => {
    setBuyingItem(item);
    setBuyAmount('');
    setBuyCategory('yarn');
    setBuyLoomId('');
    setBuyDate(getTodayIST());
    setBuyNotes(item.notes ?? '');
    setBuyError(null);
  };

  const handleConfirmBought = (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyingItem) return;
    const parsed = Number.parseFloat(buyAmount || '0') || 0;
    if (parsed <= 0) {
      setBuyError(t.expenses.errorAmount);
      return;
    }
    markToBuyBought({
      id: buyingItem.id,
      amount: parsed,
      category: buyCategory,
      loomId: buyLoomId || null,
      expenseDate: buyDate,
      notes: buyNotes.trim() || undefined,
    });
    setBuyingItem(null);
  };

  return (
    <div className="space-y-4">
      {/* Add Item Form */}
      <section className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
        <h1 className="mb-3 flex items-center gap-2 text-xl font-bold">
          <ShoppingBag className="h-5 w-5 text-indigo-800 dark:text-amber-400" aria-hidden="true" />
          <span>{t.toBuy.title}</span>
        </h1>

        <form onSubmit={handleAdd} className="space-y-3">
          <div>
            <label htmlFor="tobuy-item" className="mb-1 block text-sm font-semibold">
              {t.toBuy.addItemLabel}
            </label>
            <input
              id="tobuy-item"
              type="text"
              autoComplete="off"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder={t.toBuy.addItemPlaceholder}
              className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
            />
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--weave-text-muted)]">
              <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.toBuy.voiceHint}</span>
            </p>
          </div>

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t.common.notes}
            aria-label={t.common.notes}
            className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
          />

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-950/60 dark:text-red-200"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="touch-target inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-900 px-5 py-3 text-base font-bold text-white shadow-sm hover:bg-indigo-800 dark:bg-amber-500 dark:text-slate-950"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>{t.toBuy.addButton}</span>
          </button>
        </form>
      </section>

      {/* Pending Items */}
      <section className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
        <h2 className="mb-3 text-lg font-bold">
          {t.toBuy.pendingTitle} ({pendingItems.length})
        </h2>

        {pendingItems.length === 0 ? (
          <p className="rounded-xl bg-[var(--weave-surface-muted)] p-4 text-center text-sm text-[var(--weave-text-muted)]">
            {t.toBuy.emptyPending}
          </p>
        ) : (
          <div className="divide-y divide-[var(--weave-border)]">
            {pendingItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{item.item_name}</p>
                  {item.notes && (
                    <p className="text-xs text-[var(--weave-text-muted)]">{item.notes}</p>
                  )}
                  <p className="text-[11px] text-[var(--weave-text-muted)]">
                    {formatActor(item.entered_by, item.entered_by_name, t.roles)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openMarkBought(item)}
                    className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-green-700 px-3.5 py-2 text-sm font-bold text-white"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{t.toBuy.markBought}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(item.id)}
                    aria-label={t.common.delete}
                    className="touch-target inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50 px-2.5 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bought Items */}
      {boughtItems.length > 0 && (
        <section className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
          <h2 className="mb-3 text-base font-bold text-[var(--weave-text-muted)]">
            {t.toBuy.boughtTitle} ({boughtItems.length})
          </h2>
          <div className="divide-y divide-[var(--weave-border)]">
            {boughtItems.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-600" aria-hidden="true" />
                  <span className="text-sm font-medium line-through text-[var(--weave-text-muted)]">
                    {item.item_name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(item.id)}
                  aria-label={t.common.delete}
                  className="touch-target inline-flex items-center justify-center rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] px-2.5 text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Mark Bought Modal */}
      {buyingItem && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          onClick={() => setBuyingItem(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.toBuy.markBoughtTitle}
            className="w-full max-w-md rounded-t-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">{t.toBuy.markBoughtTitle}</h2>
                <p className="text-sm text-[var(--weave-text-muted)]">{buyingItem.item_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setBuyingItem(null)}
                aria-label={t.common.cancel}
                className="touch-target inline-flex items-center justify-center rounded-xl bg-[var(--weave-surface-muted)] px-3"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmBought} className="space-y-3">
              <div>
                <label className="mb-1.5 block text-sm font-semibold">
                  {t.expenses.categoryLabel}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={buyCategory === cat.id}
                      onClick={() => setBuyCategory(cat.id)}
                      className={`touch-target flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold ${
                        buyCategory === cat.id
                          ? 'border-indigo-900 bg-indigo-900 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                          : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)]'
                      }`}
                    >
                      {cat.icon}
                      <span>{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="buy-amount" className="mb-1 block text-sm font-semibold">
                    {t.expenses.amountLabel}
                  </label>
                  <input
                    id="buy-amount"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    value={buyAmount}
                    onChange={(e) => setBuyAmount(e.target.value)}
                    placeholder="500"
                    className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-lg font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="buy-date" className="mb-1 block text-sm font-semibold">
                    {t.owed.dateLabel}
                  </label>
                  <input
                    id="buy-date"
                    type="date"
                    value={buyDate}
                    onChange={(e) => setBuyDate(e.target.value)}
                    className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="buy-loom" className="mb-1 block text-sm font-semibold">
                  {t.expenses.loomLabel}
                </label>
                <select
                  id="buy-loom"
                  value={buyLoomId}
                  onChange={(e) => setBuyLoomId(e.target.value)}
                  className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
                >
                  <option value="">{t.expenses.allLooms}</option>
                  {activeLooms.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                value={buyNotes}
                onChange={(e) => setBuyNotes(e.target.value)}
                placeholder={t.common.notes}
                aria-label={t.common.notes}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
              />

              {buyError && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-950/60 dark:text-red-200"
                >
                  {buyError}
                </div>
              )}

              <button
                type="submit"
                className="touch-target w-full rounded-xl bg-green-700 px-5 py-3 text-base font-bold text-white"
              >
                {t.toBuy.saveAndExpense}
              </button>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmDeleteId)}
        message={t.toBuy.confirmDeleteItem}
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) deleteToBuyItem(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
      />
    </div>
  );
}
