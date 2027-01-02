import { getSql } from './_lib/db.js';
import { json, requireSession } from './_lib/auth.js';

const TABLE_COLUMNS: Record<string, string[]> = {
  weavers: [
    'id', 'unit_id', 'name', 'phone', 'village', 'joined_date', 'left_date',
    'default_rate_per_saree', 'advance_given', 'is_active',
    'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at',
  ],
  looms: [
    'id', 'unit_id', 'name', 'default_weaver_id', 'is_active', 'sort_order',
    'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at',
  ],
  daily_counts: [
    'id', 'unit_id', 'loom_id', 'weaver_id', 'count_date', 'sarees_count',
    'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at',
  ],
  warps: [
    'id', 'unit_id', 'loom_id', 'start_date', 'end_date', 'sarees_already_woven',
    'blouse_pallu_colour', 'body_colours', 'status',
    'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at',
  ],
  owed_entries: [
    'id', 'unit_id', 'entry_date', 'type', 'sarees_count', 'rate_per_saree', 'amount',
    'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at',
  ],
  wage_weeks: [
    'id', 'unit_id', 'weaver_id', 'week_start', 'week_end', 'sarees_count',
    'rate_per_saree', 'earned', 'advance_cut', 'to_pay', 'is_paid',
    'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at',
  ],
  expenses: [
    'id', 'unit_id', 'expense_date', 'category', 'loom_id', 'amount', 'description',
    'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at',
  ],
  to_buy: [
    'id', 'unit_id', 'item_name', 'is_bought', 'expense_id',
    'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at',
  ],
  loans: [
    'id', 'unit_id', 'lender_name', 'loan_type', 'loom_id', 'principal_amount',
    'interest_rate_pct', 'monthly_emi', 'emi_due_day', 'start_date', 'tenure_months', 'status',
    'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at',
  ],
  loan_payments: [
    'id', 'unit_id', 'loan_id', 'payment_date', 'for_month', 'amount',
    'principal_part', 'interest_part',
    'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at',
  ],
  activity_log: [
    'id', 'unit_id', 'action', 'entity', 'entity_id', 'summary',
    'old_value', 'new_value', 'entered_by', 'entered_by_name', 'created_at',
  ],
};

export async function POST(req: Request): Promise<Response> {
  try {
    const member = await requireSession(req);
    if (!member) {
      return json({ error: 'Unauthorized' }, 401);
    }

    const body = (await req.json()) as {
      table?: string;
      operation?: 'upsert' | 'insert' | 'delete';
      record_id?: string;
      payload?: Record<string, unknown>;
    };

    const table = String(body.table ?? '');
    const allowedCols = TABLE_COLUMNS[table];
    if (!allowedCols) {
      return json({ error: 'Invalid table' }, 400);
    }

    const sql = getSql();
    const recordId = String(body.record_id ?? body.payload?.id ?? '').trim();
    if (!recordId) {
      return json({ error: 'Missing record_id' }, 400);
    }

    const now = new Date().toISOString();
    if (body.operation === 'delete' && table !== 'activity_log') {
      if (member.role === 'Helper' && !member.helper_can_delete) {
        return json({ error: 'Only the Owner can delete records.' }, 403);
      }
      const deletedAt =
        typeof body.payload?.deleted_at === 'string' ? body.payload.deleted_at : now;
      const updatedAt =
        typeof body.payload?.updated_at === 'string' ? body.payload.updated_at : now;

      await sql.query(
        `UPDATE public.${table} SET deleted_at = $1, updated_at = $2 WHERE id = $3 AND unit_id = $4`,
        [deletedAt, updatedAt, recordId, member.unit_id]
      );
      return json({ ok: true });
    }

    const raw = body.payload ?? {};

    // Verify any referenced foreign-key IDs belong to the caller's organization
    const fkChecks: Array<[string, string]> = [
      ['default_weaver_id', 'weavers'],
      ['weaver_id', 'weavers'],
      ['loom_id', 'looms'],
      ['expense_id', 'expenses'],
      ['loan_id', 'loans'],
    ];
    for (const [col, refTable] of fkChecks) {
      const val = raw[col];
      if (typeof val === 'string' && val.trim()) {
        const check = (await sql.query(
          `SELECT 1 FROM public.${refTable} WHERE id = $1 AND unit_id = $2 LIMIT 1`,
          [val.trim(), member.unit_id]
        )) as unknown[];
        if (check.length === 0) {
          return json({ error: `Invalid reference for ${col}` }, 403);
        }
      }
    }

    const sanitized: Record<string, unknown> = {
      ...raw,
      id: recordId,
      unit_id: member.unit_id,
      // Security (QA-006): always enforce authenticated actor identity server-side.
      entered_by: member.role,
      entered_by_name: member.username,
    };

    const cols = allowedCols.filter((c) => c in sanitized && sanitized[c] !== undefined);
    const values = cols.map((c) => sanitized[c]);
    const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(', ');
    const colList = cols.join(', ');

    if (table === 'activity_log') {
      await sql.query(
        `INSERT INTO public.activity_log (${colList}) VALUES (${placeholders}) ON CONFLICT (id) DO NOTHING`,
        values
      );
      return json({ ok: true });
    }

    const updates = cols
      .filter((c) => c !== 'id' && c !== 'unit_id')
      .map((c) => `${c} = EXCLUDED.${c}`)
      .join(', ');

    await sql.query(
      `INSERT INTO public.${table} (${colList}) VALUES (${placeholders})
       ON CONFLICT (id) DO UPDATE SET ${updates}
       WHERE public.${table}.unit_id = EXCLUDED.unit_id`,
      values
    );

    return json({ ok: true });
  } catch (err) {
    console.error('api/sync error:', err);
    return json({ error: 'Sync failed' }, 500);
  }
}
