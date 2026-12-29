import { useState, useMemo } from 'react';
import { Activity, Download, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n';
import { useWeaveStore } from '../store/WeaveStore';
import { formatActor, formatISTTimestamp } from '../lib/format';
import { downloadFullCSV } from '../lib/csvExport';
import type { ActivityLogEntry } from '../types/domain';

type WhoFilter = 'all' | 'Owner' | 'Helper' | 'deleted';

export function ActivityLogScreen() {
  const { t, lang } = useI18n();
  const { db } = useWeaveStore();

  const [whoFilter, setWhoFilter] = useState<WhoFilter>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [csvNotice, setCsvNotice] = useState<string | null>(null);

  const actionLabel = (action: ActivityLogEntry['action']) => {
    if (action === 'create') return t.activity.actionCreate;
    if (action === 'update') return t.activity.actionUpdate;
    if (action === 'delete') return t.activity.actionDelete;
    return t.activity.actionFinish;
  };

  const entityLabel = (entity: ActivityLogEntry['entity']) => {
    switch (entity) {
      case 'daily_count':
        return t.activity.entityDailyCount;
      case 'owed_entry':
        return t.activity.entityOwedEntry;
      case 'warp':
        return t.activity.entityWarp;
      case 'wage_week':
        return t.activity.entityWageWeek;
      case 'expense':
        return t.activity.entityExpense;
      case 'to_buy':
        return t.activity.entityToBuy;
      case 'loom':
        return t.activity.entityLoom;
      case 'weaver':
        return t.activity.entityWeaver;
      case 'loan':
        return t.activity.entityLoan;
      case 'loan_payment':
        return t.activity.entityLoanPayment;
    }
  };

  const entityOptions: ActivityLogEntry['entity'][] = [
    'daily_count',
    'owed_entry',
    'warp',
    'wage_week',
    'expense',
    'to_buy',
    'loan',
    'loan_payment',
    'loom',
    'weaver',
  ];

  const filtered = useMemo(() => {
    return db.activity_log.filter((entry) => {
      if (whoFilter === 'deleted' && entry.action !== 'delete') return false;
      if ((whoFilter === 'Owner' || whoFilter === 'Helper') && entry.entered_by !== whoFilter) {
        return false;
      }
      if (entityFilter !== 'all' && entry.entity !== entityFilter) return false;
      return true;
    });
  }, [db.activity_log, whoFilter, entityFilter]);

  const handleExport = () => {
    downloadFullCSV(db);
    setCsvNotice(t.app.csvDownloaded);
    globalThis.setTimeout(() => setCsvNotice(null), 2500);
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold">
              <Activity className="h-5 w-5 text-indigo-800 dark:text-amber-400" aria-hidden="true" />
              <span>{t.activity.title}</span>
            </h1>
            <p className="text-xs text-[var(--weave-text-muted)]">
              {t.activity.totalEntries}: <strong>{filtered.length}</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={handleExport}
            className="touch-target inline-flex items-center gap-2 rounded-xl bg-indigo-900 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-800 dark:bg-amber-500 dark:text-slate-950"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{t.app.exportCsv}</span>
          </button>
        </div>

        {csvNotice && (
          <p
            role="status"
            className="mt-3 rounded-xl bg-green-50 px-3 py-2 text-xs font-bold text-green-800 dark:bg-green-950/60 dark:text-green-200"
          >
            {csvNotice}
          </p>
        )}

        {/* Filter Chips */}
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: t.activity.filterAll },
              { id: 'Owner', label: t.roles.owner },
              { id: 'Helper', label: t.roles.helper },
              { id: 'deleted', label: t.activity.filterDeleted },
            ] as { id: WhoFilter; label: string }[]
          ).map((f) => {
            const active = whoFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => setWhoFilter(f.id)}
                className={`touch-target rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                  active
                    ? 'border-indigo-900 bg-indigo-900 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                    : 'border-[var(--weave-border)] bg-[var(--weave-surface-muted)]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3">
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            aria-label={t.activity.entityAll}
            className="touch-target w-full rounded-xl border border-[var(--weave-border)] bg-[var(--weave-bg)] px-3.5 py-2 text-sm font-semibold sm:w-64"
          >
            <option value="all">{t.activity.entityAll}</option>
            {entityOptions.map((ent) => (
              <option key={ent} value={ent}>
                {entityLabel(ent)}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Activity List */}
      <section className="rounded-2xl border border-[var(--weave-border)] bg-[var(--weave-surface)] p-4 shadow-sm">
        {filtered.length === 0 ? (
          <p className="rounded-xl bg-[var(--weave-surface-muted)] p-4 text-center text-sm text-[var(--weave-text-muted)]">
            {t.activity.empty}
          </p>
        ) : (
          <div className="divide-y divide-[var(--weave-border)]">
            {filtered.map((entry) => {
              const isDelete = entry.action === 'delete';
              return (
                <article
                  key={entry.id}
                  data-testid={`activity-item-${entry.id}`}
                  className="py-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold ${
                            isDelete
                              ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                              : entry.action === 'create'
                                ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
                                : 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200'
                          }`}
                        >
                          {isDelete && <Trash2 className="h-3 w-3" aria-hidden="true" />}
                          {actionLabel(entry.action)}
                        </span>
                        <span className="rounded-md bg-[var(--weave-surface-muted)] px-2 py-0.5 text-xs font-semibold">
                          {formatActor(entry.entered_by, entry.entered_by_name, t.roles)}
                        </span>
                        <span className="text-xs text-[var(--weave-text-muted)]">
                          {entityLabel(entry.entity)}
                        </span>
                        {isDelete && (
                          <span className="text-[11px] font-semibold text-red-700 dark:text-red-400">
                            ({t.activity.deletedBadge})
                          </span>
                        )}
                      </div>

                      <p className="mt-1 font-bold">{entry.summary}</p>

                      {(entry.old_value != null || entry.new_value != null) && (
                        <p className="mt-0.5 text-xs text-[var(--weave-text-muted)]">
                          {entry.old_value != null && (
                            <>
                              {t.activity.oldLabel}:{' '}
                              <span className="font-semibold text-[var(--weave-text)]">
                                {entry.old_value}
                              </span>
                            </>
                          )}
                          {entry.old_value != null && entry.new_value != null && ' → '}
                          {entry.new_value != null && (
                            <>
                              {t.activity.newLabel}:{' '}
                              <span className="font-semibold text-[var(--weave-text)]">
                                {entry.new_value}
                              </span>
                            </>
                          )}
                        </p>
                      )}
                    </div>

                    <span className="shrink-0 text-right text-[11px] text-[var(--weave-text-muted)]">
                      {formatISTTimestamp(entry.created_at, lang)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
