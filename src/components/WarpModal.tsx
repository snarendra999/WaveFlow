import React, { useState, useEffect } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { getTodayIST } from '../lib/format';
import type { Warp } from '../types/domain';
import { ConfirmModal } from './ConfirmModal';

interface WarpModalProps {
  open: boolean;
  loomName: string;
  existingWarp: Warp | null;
  onSave: (data: {
    id?: string;
    startDate: string;
    sareesAlreadyWoven: number;
    blousePalluColour: string;
    bodyColours: string[];
    notes?: string;
  }) => void;
  onFinishEarly?: (warpId: string) => void;
  onClose: () => void;
}

export function WarpModal({
  open,
  loomName,
  existingWarp,
  onSave,
  onFinishEarly,
  onClose,
}: WarpModalProps) {
  const { t } = useI18n();
  const [startDate, setStartDate] = useState(getTodayIST());
  const [alreadyWoven, setAlreadyWoven] = useState('0');
  const [blousePallu, setBlousePallu] = useState('');
  const [bodyColours, setBodyColours] = useState<string[]>(['']);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmFinish(false);
    if (existingWarp) {
      setStartDate(existingWarp.start_date);
      setAlreadyWoven(String(existingWarp.sarees_already_woven));
      setBlousePallu(existingWarp.blouse_pallu_colour);
      setBodyColours(
        existingWarp.body_colours.length > 0 ? [...existingWarp.body_colours] : ['']
      );
      setNotes(existingWarp.notes ?? '');
    } else {
      setStartDate(getTodayIST());
      setAlreadyWoven('0');
      setBlousePallu('');
      setBodyColours(['']);
      setNotes('');
    }
  }, [open, existingWarp]);

  if (!open) return null;

  const handleAddColour = () => {
    if (bodyColours.length < 6) {
      setBodyColours([...bodyColours, '']);
    }
  };

  const handleRemoveColour = (idx: number) => {
    if (bodyColours.length > 1) {
      setBodyColours(bodyColours.filter((_, i) => i !== idx));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = bodyColours.map((c) => c.trim()).filter(Boolean);
    if (!blousePallu.trim() || cleaned.length === 0) {
      setError(t.warp.errorRequired);
      return;
    }
    onSave({
      id: existingWarp?.id,
      startDate,
      sareesAlreadyWoven: Math.max(0, Number.parseInt(alreadyWoven || '0', 10) || 0),
      blousePalluColour: blousePallu.trim(),
      bodyColours: cleaned,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={existingWarp ? t.warp.editTitle : t.warp.setupTitle}
          className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-2xl sm:rounded-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold">
                {existingWarp ? t.warp.editTitle : t.warp.setupTitle}
              </h2>
              <p className="text-sm text-[var(--weave-text-muted)]">{loomName}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.common.cancel}
              className="touch-target inline-flex items-center justify-center rounded-xl bg-[var(--weave-surface-muted)] px-3"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-semibold">
                  {t.warp.startDate}
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold">
                  {t.warp.alreadyWoven}
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={alreadyWoven}
                  onChange={(e) => setAlreadyWoven(e.target.value)}
                  className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3 py-2.5 text-base"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold">
                {t.warp.blousePalluLabel}
              </label>
              <input
                type="text"
                value={blousePallu}
                onChange={(e) => setBlousePallu(e.target.value)}
                placeholder={t.warp.blousePalluPlaceholder}
                className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-sm font-semibold">
                  {t.warp.bodyColoursLabel}
                </label>
                {bodyColours.length < 6 && (
                  <button
                    type="button"
                    onClick={handleAddColour}
                    className="touch-target inline-flex items-center gap-1 rounded-lg bg-indigo-100 px-3 py-1.5 text-xs font-bold text-indigo-900 dark:bg-indigo-950 dark:text-amber-300"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{t.warp.addColour}</span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {bodyColours.map((colour, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-6 text-center text-sm font-bold text-[var(--weave-text-muted)]">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={colour}
                      onChange={(e) => {
                        const next = [...bodyColours];
                        next[idx] = e.target.value;
                        setBodyColours(next);
                      }}
                      placeholder={`${t.warp.bodyColourPlaceholder} ${idx + 1}`}
                      className="touch-target flex-1 rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2.5 text-base"
                    />
                    {bodyColours.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveColour(idx)}
                        aria-label={t.warp.removeColour}
                        className="touch-target inline-flex items-center justify-center rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] px-3 text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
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

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700 dark:bg-red-950/60 dark:text-red-200"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="submit"
                className="touch-target w-full rounded-xl bg-indigo-900 px-5 py-3 text-base font-bold text-white shadow-sm hover:bg-indigo-800 dark:bg-amber-500 dark:text-slate-950"
              >
                {t.common.save}
              </button>

              {existingWarp && onFinishEarly && (
                <button
                  type="button"
                  onClick={() => setConfirmFinish(true)}
                  className="touch-target w-full rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
                >
                  {t.daily.finishWarpEarly}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      <ConfirmModal
        open={confirmFinish}
        message={t.daily.confirmFinishWarp}
        onCancel={() => setConfirmFinish(false)}
        onConfirm={() => {
          if (existingWarp && onFinishEarly) {
            onFinishEarly(existingWarp.id);
          }
          setConfirmFinish(false);
          onClose();
        }}
      />
    </>
  );
}
