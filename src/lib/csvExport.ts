import type { WeaveDatabase } from '../types/domain';
import { getTodayIST } from './format';

/**
 * Escapes a single cell for RFC 4180 CSV output.
 */
export function escapeCSVCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str = Array.isArray(value) ? value.join(' | ') : String(value);

  // Neutralize spreadsheet formula triggers on non-numeric text values
  if (
    str.length > 0 &&
    (str.startsWith('=') || str.startsWith('@') || str.startsWith('\t') || str.startsWith('\r'))
  ) {
    str = `'${str}`;
  }

  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const HEADERS = [
  'table',
  'id',
  'date',
  'type_or_category',
  'loom_or_weaver',
  'summary_or_name',
  'count_or_rate',
  'amount',
  'extra',
  'entered_by',
  'notes',
  'deleted_at',
  'created_at',
  'updated_at',
] as const;

/**
 * Generates a single unified CSV containing all Weave tables (including soft-deleted rows)
 * with UTF-8 compatibility for Telugu text.
 */
export function buildFullExportCSV(db: WeaveDatabase): string {
  const rows: string[] = [HEADERS.join(',')];

  const push = (values: unknown[]) => {
    rows.push(values.map(escapeCSVCell).join(','));
  };

  for (const l of db.looms) {
    push([
      'looms',
      l.id,
      '',
      l.is_active ? 'active' : 'inactive',
      l.default_weaver_id ?? '',
      l.name,
      l.sort_order,
      '',
      '',
      l.entered_by,
      l.notes ?? '',
      l.deleted_at ?? '',
      l.created_at,
      l.updated_at,
    ]);
  }

  for (const w of db.weavers) {
    push([
      'weavers',
      w.id,
      '',
      w.is_active ? 'active' : 'inactive',
      w.name,
      w.name,
      w.default_rate_per_saree,
      w.advance_given,
      '',
      w.entered_by,
      w.notes ?? '',
      w.deleted_at ?? '',
      w.created_at,
      w.updated_at,
    ]);
  }

  for (const dc of db.daily_counts) {
    push([
      'daily_counts',
      dc.id,
      dc.count_date,
      'daily_count',
      `${dc.loom_id} / ${dc.weaver_id ?? ''}`,
      '',
      dc.sarees_count,
      '',
      '',
      dc.entered_by,
      dc.notes ?? '',
      dc.deleted_at ?? '',
      dc.created_at,
      dc.updated_at,
    ]);
  }

  for (const wp of db.warps) {
    push([
      'warps',
      wp.id,
      wp.start_date,
      wp.status,
      wp.loom_id,
      wp.blouse_pallu_colour,
      wp.sarees_already_woven,
      '',
      `body: ${wp.body_colours.join(' | ')}${wp.end_date ? `; end: ${wp.end_date}` : ''}`,
      wp.entered_by,
      wp.notes ?? '',
      wp.deleted_at ?? '',
      wp.created_at,
      wp.updated_at,
    ]);
  }

  for (const ow of db.owed_entries) {
    push([
      'owed_entries',
      ow.id,
      ow.entry_date,
      ow.type,
      '',
      '',
      ow.sarees_count != null ? `${ow.sarees_count} @ ${ow.rate_per_saree ?? ''}` : '',
      ow.amount,
      '',
      ow.entered_by,
      ow.notes ?? '',
      ow.deleted_at ?? '',
      ow.created_at,
      ow.updated_at,
    ]);
  }

  for (const ww of db.wage_weeks) {
    push([
      'wage_weeks',
      ww.id,
      `${ww.week_start}..${ww.week_end}`,
      ww.is_paid ? 'paid' : 'unpaid',
      ww.weaver_id,
      '',
      `${ww.sarees_count} @ ${ww.rate_per_saree}`,
      ww.to_pay,
      `earned: ${ww.earned}; cut: ${ww.advance_cut}`,
      ww.entered_by,
      ww.notes ?? '',
      ww.deleted_at ?? '',
      ww.created_at,
      ww.updated_at,
    ]);
  }

  for (const ex of db.expenses) {
    push([
      'expenses',
      ex.id,
      ex.expense_date,
      ex.category,
      ex.loom_id ?? 'all_looms',
      ex.description,
      '',
      ex.amount,
      '',
      ex.entered_by,
      ex.notes ?? '',
      ex.deleted_at ?? '',
      ex.created_at,
      ex.updated_at,
    ]);
  }

  for (const tb of db.to_buy) {
    push([
      'to_buy',
      tb.id,
      '',
      tb.is_bought ? 'bought' : 'pending',
      '',
      tb.item_name,
      '',
      '',
      tb.expense_id ?? '',
      tb.entered_by,
      tb.notes ?? '',
      tb.deleted_at ?? '',
      tb.created_at,
      tb.updated_at,
    ]);
  }

  for (const ln of db.loans ?? []) {
    push([
      'loans',
      ln.id,
      ln.start_date,
      `${ln.loan_type}:${ln.status}`,
      ln.loom_id ?? 'all_looms',
      ln.lender_name,
      `${ln.interest_rate_pct}% / ${ln.tenure_months}m`,
      ln.principal_amount,
      `emi: ${ln.monthly_emi}; due_day: ${ln.emi_due_day}`,
      ln.entered_by,
      ln.notes ?? '',
      ln.deleted_at ?? '',
      ln.created_at,
      ln.updated_at,
    ]);
  }

  for (const lp of db.loan_payments ?? []) {
    push([
      'loan_payments',
      lp.id,
      lp.payment_date,
      lp.for_month,
      lp.loan_id,
      'EMI',
      `P:${lp.principal_part} / I:${lp.interest_part}`,
      lp.amount,
      '',
      lp.entered_by,
      lp.notes ?? '',
      lp.deleted_at ?? '',
      lp.created_at,
      lp.updated_at,
    ]);
  }

  for (const act of db.activity_log) {
    push([
      'activity_log',
      act.id,
      act.created_at,
      `${act.action}:${act.entity}`,
      act.entity_id,
      act.summary,
      '',
      '',
      `${act.old_value ?? ''} -> ${act.new_value ?? ''}`,
      act.entered_by,
      '',
      '',
      act.created_at,
      act.created_at,
    ]);
  }

  return rows.join('\n');
}

/**
 * Triggers a browser file download of the full CSV export with a UTF-8 BOM
 * so Telugu script renders properly in Excel and Google Sheets.
 */
export function downloadFullCSV(db: WeaveDatabase): string {
  const csv = buildFullExportCSV(db);
  const filename = `weave-export-${getTodayIST()}.csv`;
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}
