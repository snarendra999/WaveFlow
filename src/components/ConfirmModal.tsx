import { AlertTriangle } from 'lucide-react';
import { useI18n } from '../i18n';

interface ConfirmModalProps {
  open: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  danger = true,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const { t } = useI18n();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="w-full max-w-sm rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center gap-3">
          <span
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${
              danger
                ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
            }`}
          >
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 id="confirm-title" className="text-lg font-bold">
            {title ?? t.common.confirm}
          </h2>
        </div>

        <p className="mb-5 text-sm text-[var(--weave-text-muted)]">{message}</p>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="touch-target rounded-xl border border-[var(--weave-border)] bg-[var(--weave-surface-muted)] px-4 py-3 text-base font-semibold"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`touch-target rounded-xl px-4 py-3 text-base font-bold text-white ${
              danger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-indigo-800 hover:bg-indigo-900'
            }`}
          >
            {confirmLabel ?? t.common.confirmYes}
          </button>
        </div>
      </div>
    </div>
  );
}
