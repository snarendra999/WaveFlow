import { getSql } from './_lib/db.js';
import { json, requireSession } from './_lib/auth.js';

export async function GET(req: Request): Promise<Response> {
  try {
    const member = await requireSession(req);
    if (!member) {
      return json({ error: 'Unauthorized' }, 401);
    }
    const sql = getSql();
    const uid = member.unit_id;

    const [
      looms,
      weavers,
      daily_counts,
      warps,
      owed_entries,
      wage_weeks,
      expenses,
      to_buy,
      loans,
      loan_payments,
      activity_log,
    ] = await Promise.all([
      sql`SELECT * FROM public.looms WHERE unit_id = ${uid} ORDER BY sort_order ASC`,
      sql`SELECT * FROM public.weavers WHERE unit_id = ${uid}`,
      sql`SELECT * FROM public.daily_counts WHERE unit_id = ${uid}`,
      sql`SELECT * FROM public.warps WHERE unit_id = ${uid}`,
      sql`SELECT * FROM public.owed_entries WHERE unit_id = ${uid}`,
      sql`SELECT * FROM public.wage_weeks WHERE unit_id = ${uid}`,
      sql`SELECT * FROM public.expenses WHERE unit_id = ${uid}`,
      sql`SELECT * FROM public.to_buy WHERE unit_id = ${uid}`,
      sql`SELECT * FROM public.loans WHERE unit_id = ${uid}`,
      sql`SELECT * FROM public.loan_payments WHERE unit_id = ${uid}`,
      sql`SELECT * FROM public.activity_log WHERE unit_id = ${uid} ORDER BY created_at DESC`,
    ]);

    return json({
      looms,
      weavers,
      daily_counts,
      warps,
      owed_entries,
      wage_weeks,
      expenses,
      to_buy,
      loans,
      loan_payments,
      activity_log,
    });
  } catch (err) {
    console.error('api/data error:', err);
    return json({ error: 'Failed to load organization data' }, 500);
  }
}
