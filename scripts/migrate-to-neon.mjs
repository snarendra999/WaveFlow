import fs from 'node:fs';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';

function readEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

const env = { ...readEnvFile(path.resolve('.env.local')), ...process.env };
if (!env.DATABASE_URL) {
  console.error('DATABASE_URL missing in .env.local');
  process.exit(1);
}

const exportFile = process.argv[2];
if (!exportFile || !fs.existsSync(exportFile)) {
  console.error('Usage: node scripts/migrate-to-neon.mjs <supabase-export-output.txt>');
  process.exit(1);
}

const sql = neon(env.DATABASE_URL);

// 1. Apply schema.sql statement by statement
const schemaSql = fs.readFileSync(path.resolve('db/schema.sql'), 'utf8');
const cleaned = schemaSql
  .split(/\r?\n/)
  .filter((l) => !l.trim().startsWith('--'))
  .join('\n');
const statements = cleaned
  .split(';')
  .map((s) => s.trim())
  .filter(Boolean);

console.log(`Applying ${statements.length} schema statements to Neon...`);
for (const stmt of statements) {
  await sql.query(stmt);
}
console.log('Schema applied cleanly.');

// 2. Parse Supabase MCP output JSON
const rawText = fs.readFileSync(exportFile, 'utf8');
const outer = JSON.parse(rawText);
const match = outer.result.match(/\[\{"export_data":.*\}\]/s);
if (!match) {
  console.error('Could not locate export_data JSON array in file');
  process.exit(1);
}
const data = JSON.parse(match[0])[0].export_data;

async function upsertRows(table, cols, rows) {
  if (!rows || rows.length === 0) return;
  for (const row of rows) {
    const vals = cols.map((c) => (c in row ? row[c] : null));
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
    await sql.query(
      `INSERT INTO public.${table} (${cols.join(', ')}) VALUES (${placeholders}) ON CONFLICT (id) DO NOTHING`,
      vals
    );
  }
  console.log(`Imported ${rows.length} rows into ${table}`);
}

// Create app_users entries for migrated unit_members (password_hash NULL, is_migrated true)
const seenUsers = new Map();
for (const m of data.unit_members ?? []) {
  seenUsers.set(m.auth_user_id, m.email ?? null);
}
for (const u of data.units ?? []) {
  if (!seenUsers.has(u.auth_user_id)) seenUsers.set(u.auth_user_id, null);
}
for (const [id, email] of seenUsers.entries()) {
  await sql.query(
    `INSERT INTO public.app_users (id, email, password_hash, is_migrated)
     VALUES ($1, $2, NULL, true) ON CONFLICT (id) DO NOTHING`,
    [id, email]
  );
}
console.log(`Imported ${seenUsers.size} app_users (awaiting one-time password setup)`);

await upsertRows('units', ['id', 'auth_user_id', 'name', 'invite_code', 'default_language', 'created_at', 'updated_at', 'deleted_at'], data.units);
await upsertRows('unit_members', ['id', 'unit_id', 'auth_user_id', 'username', 'email', 'role', 'created_at', 'updated_at', 'deleted_at'], data.unit_members);
await upsertRows('weavers', ['id', 'unit_id', 'name', 'phone', 'village', 'joined_date', 'left_date', 'default_rate_per_saree', 'advance_given', 'is_active', 'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at'], data.weavers);
await upsertRows('looms', ['id', 'unit_id', 'name', 'default_weaver_id', 'is_active', 'sort_order', 'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at'], data.looms);
await upsertRows('daily_counts', ['id', 'unit_id', 'loom_id', 'weaver_id', 'count_date', 'sarees_count', 'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at'], data.daily_counts);
await upsertRows('warps', ['id', 'unit_id', 'loom_id', 'start_date', 'end_date', 'sarees_already_woven', 'blouse_pallu_colour', 'body_colours', 'status', 'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at'], data.warps);
await upsertRows('owed_entries', ['id', 'unit_id', 'entry_date', 'type', 'sarees_count', 'rate_per_saree', 'amount', 'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at'], data.owed_entries);
await upsertRows('wage_weeks', ['id', 'unit_id', 'weaver_id', 'week_start', 'week_end', 'sarees_count', 'rate_per_saree', 'earned', 'advance_cut', 'to_pay', 'is_paid', 'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at'], data.wage_weeks);
await upsertRows('expenses', ['id', 'unit_id', 'expense_date', 'category', 'loom_id', 'amount', 'description', 'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at'], data.expenses);
await upsertRows('to_buy', ['id', 'unit_id', 'item_name', 'is_bought', 'expense_id', 'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at'], data.to_buy);
await upsertRows('loans', ['id', 'unit_id', 'lender_name', 'loan_type', 'loom_id', 'principal_amount', 'interest_rate_pct', 'monthly_emi', 'emi_due_day', 'start_date', 'tenure_months', 'status', 'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at'], data.loans);
await upsertRows('loan_payments', ['id', 'unit_id', 'loan_id', 'payment_date', 'for_month', 'amount', 'principal_part', 'interest_part', 'entered_by', 'entered_by_name', 'notes', 'created_at', 'updated_at', 'deleted_at'], data.loan_payments);
await upsertRows('activity_log', ['id', 'unit_id', 'action', 'entity', 'entity_id', 'summary', 'old_value', 'new_value', 'entered_by', 'entered_by_name', 'created_at'], data.activity_log);

// 3. Verify final row counts
const counts = await sql`
  SELECT 'units' AS tbl, count(*)::int AS cnt FROM public.units
  UNION ALL SELECT 'unit_members', count(*)::int FROM public.unit_members
  UNION ALL SELECT 'app_users', count(*)::int FROM public.app_users
  UNION ALL SELECT 'weavers', count(*)::int FROM public.weavers
  UNION ALL SELECT 'looms', count(*)::int FROM public.looms
  UNION ALL SELECT 'daily_counts', count(*)::int FROM public.daily_counts
  UNION ALL SELECT 'warps', count(*)::int FROM public.warps
  UNION ALL SELECT 'owed_entries', count(*)::int FROM public.owed_entries
  UNION ALL SELECT 'expenses', count(*)::int FROM public.expenses
  UNION ALL SELECT 'activity_log', count(*)::int FROM public.activity_log
`;
console.log('NEON_ROW_COUNTS:', JSON.stringify(counts));
