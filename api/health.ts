import { getSql } from './_lib/db.js';
import { json } from './_lib/auth.js';

export async function GET(): Promise<Response> {
  try {
    const sql = getSql();
    await sql`SELECT 1 AS ok`;
    return json({ ok: true, db: 'neon', region: 'sin1' });
  } catch (err) {
    console.error('health check error:', err);
    return json({ ok: false, error: 'Database unavailable' }, 500);
  }
}
