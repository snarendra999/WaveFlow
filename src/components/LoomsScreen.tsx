import React, { useState, useMemo } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n';
import { useWeaveStore } from '../store/WeaveStore';
import type { Loom } from '../types/domain';
import { ConfirmModal } from './ConfirmModal';

export function LoomsScreen() {
  const { t } = useI18n();
  const { db, saveLoom, deleteLoom } = useWeaveStore();

  const [editingLoom, setEditingLoom] = useState<Loom | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [defaultWeaverId, setDefaultWeaverId] = useState<string>('');
  const [notes, setNotes] = useState('');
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

  const openAdd = () => {
    setEditingLoom(null);
    setName('');
    setDefaultWeaverId('');
    setNotes('');
    setShowForm(true);
  };

  const openEdit = (loom: Loom) => {
    setEditingLoom(loom);
    setName(loom.name);
    setDefaultWeaverId(loom.default_weaver_id ?? '');
    setNotes(loom.notes ?? '');
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    saveLoom({
      id: editingLoom?.id,
      name: name.trim(),
      defaultWeaverId: defaultWeaverId || null,
      notes: notes.trim() || undefined,
    });
    setShowForm(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
        <div>
          <h1 className="text-xl font-bold">{t.looms.title}</h1>
          <p className="text-sm text-[var(--weave-text-muted)]">
            {t.looms.activeLooms}: <strong>{activeLooms.length}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-indigo-900 px-4 py-2.5 text-sm font-bold text-white dark:bg-amber-500 dark:text-slate-950"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t.looms.addLoom}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm"
        >
          <h2 className="text-lg font-bold">
            {editingLoom ? t.looms.editLoom : t.looms.addLoom}
          </h2>
          <div>
            <label className="mb-1 block text-sm font-semibold">
              {t.looms.loomName}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.looms.loomNamePlaceholder}
              className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">
              {t.looms.defaultWeaver}
            </label>
            <select
              value={defaultWeaverId}
              onChange={(e) => setDefaultWeaverId(e.target.value)}
              className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
            >
              <option value="">{t.looms.unassigned}</option>
              {activeWeavers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold">
              {t.common.notes}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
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

      <div className="space-y-2.5">
        {activeLooms.map((loom) => {
          const weaverName =
            allWeavers.find((w) => w.id === loom.default_weaver_id)?.name ??
            t.looms.unassigned;
          const activeWarp = db.warps.find(
            (w) => !w.deleted_at && w.loom_id === loom.id && w.status === 'active'
          );
          return (
            <div
              key={loom.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold">{loom.name}</h2>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      activeWarp
                        ? 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-amber-300'
                        : 'bg-[var(--weave-surface-muted)] text-[var(--weave-text-muted)]'
                    }`}
                  >
                    {activeWarp ? t.looms.warpActive : t.looms.warpNone}
                  </span>
                </div>
                <p className="text-sm text-[var(--weave-text-muted)]">
                  {t.looms.defaultWeaver}: {weaverName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(loom)}
                  aria-label={t.common.edit}
                  className="touch-target inline-flex items-center justify-center rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] px-3"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(loom.id)}
                  aria-label={t.common.delete}
                  className="touch-target inline-flex items-center justify-center rounded-xl border border-red-300 bg-red-50 px-3 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmModal
        open={Boolean(confirmDeleteId)}
        message={t.looms.confirmDeleteLoom}
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) deleteLoom(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
      />
    </div>
  );
}
